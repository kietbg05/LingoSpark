import { NextResponse } from "next/server";
import { verifyAdmin } from "@/lib/admin";
import { supabase } from "@/lib/supabase";
import { getStripe } from "@/lib/stripe";

export async function GET(req: Request) {
  const admin = await verifyAdmin(req.headers.get("authorization"));
  if (!admin) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  if (!supabase) return NextResponse.json({ error: "DB not configured" }, { status: 500 });

  const [
    { count: totalLessons },
    { data: activeSubs },
    { data: allUsage },
    stripeBalance,
  ] = await Promise.all([
    supabase.from("user_lessons").select("*", { count: "exact", head: true }),
    supabase
      .from("subscriptions")
      .select("plan, stripe_customer_id")
      .eq("status", "active"),
    supabase.from("usage").select("count"),
    getStripe().balance.retrieve().catch(() => null),
  ]);

  const activeCount = activeSubs?.length ?? 0;
  const monthlyCount = activeSubs?.filter((s: { plan: string | null }) => s.plan === "monthly").length ?? 0;
  const yearlyCount  = activeSubs?.filter((s: { plan: string | null }) => s.plan === "yearly").length  ?? 0;
  const estimatedMRR = monthlyCount * 4.99 + yearlyCount * 4;

  const totalUsage = allUsage?.reduce((sum: number, r: { count: number | null }) => sum + (r.count ?? 0), 0) ?? 0;
  const totalUsers = allUsage?.length ?? 0;

  const availableBalance = stripeBalance
    ? stripeBalance.available.reduce((s: number, b: { amount: number }) => s + b.amount, 0)
    : null;

  return NextResponse.json({
    totalUsers,
    totalLessons: totalLessons ?? 0,
    activeSubscriptions: activeCount,
    monthlySubscriptions: monthlyCount,
    yearlySubscriptions: yearlyCount,
    estimatedMRR,
    totalUsageCount: totalUsage,
    stripeAvailableBalance: availableBalance,
  });
}
