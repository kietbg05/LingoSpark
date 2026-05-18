import { NextResponse } from "next/server";
import { verifyAdmin } from "@/lib/admin";
import { supabase } from "@/lib/supabase";

export async function GET(req: Request) {
  const admin = await verifyAdmin(req.headers.get("authorization"));
  if (!admin) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  if (!supabase) return NextResponse.json({ error: "DB not configured" }, { status: 500 });

  const { data: subs } = await supabase
    .from("subscriptions")
    .select("status, plan, created_at, updated_at, current_period_end")
    .order("created_at", { ascending: true });

  const allSubs = subs ?? [];

  // Current MRR
  const activeSubs = allSubs.filter((s) => s.status === "active");
  const monthlyCount = activeSubs.filter((s) => s.plan === "monthly").length;
  const yearlyCount = activeSubs.filter((s) => s.plan === "yearly").length;
  const mrr = monthlyCount * 4.99 + yearlyCount * 4.0;

  // Group by month
  const byMonth: Record<string, { new: number; canceled: number }> = {};
  for (const sub of allSubs) {
    const month = (sub.created_at as string).slice(0, 7);
    if (!byMonth[month]) byMonth[month] = { new: 0, canceled: 0 };
    byMonth[month].new++;
    if (sub.status === "canceled") {
      const cancelMonth = ((sub.updated_at as string | null) ?? (sub.created_at as string)).slice(0, 7);
      if (!byMonth[cancelMonth]) byMonth[cancelMonth] = { new: 0, canceled: 0 };
      byMonth[cancelMonth].canceled++;
    }
  }

  const months = Object.entries(byMonth)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([month, data]) => ({ month, ...data, net: data.new - data.canceled }));

  const totalRevenue = allSubs.reduce((sum, s) => {
    return sum + (s.plan === "yearly" ? 48 : 4.99);
  }, 0);

  const churnRate =
    allSubs.length > 0
      ? ((allSubs.filter((s) => s.status === "canceled").length / allSubs.length) * 100).toFixed(1)
      : "0.0";

  return NextResponse.json({
    mrr,
    monthlyCount,
    yearlyCount,
    totalRevenue,
    churnRate,
    months,
    totalSubs: allSubs.length,
    activeSubs: activeSubs.length,
  });
}
