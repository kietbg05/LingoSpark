import { NextResponse } from "next/server";
import { verifyAdmin } from "@/lib/admin";
import { supabase } from "@/lib/supabase";
import { stripe } from "@/lib/stripe";

export async function GET(req: Request) {
  const admin = await verifyAdmin(req.headers.get("authorization"));
  if (!admin) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  if (!supabase) return NextResponse.json({ error: "DB not configured" }, { status: 500 });

  // DB: count active subscriptions
  const { data: dbSubs } = await supabase
    .from("subscriptions")
    .select("user_id, stripe_customer_id, stripe_subscription_id, status, plan, current_period_end")
    .eq("status", "active");

  const dbActiveCount = dbSubs?.length ?? 0;

  // Stripe: count active subscriptions
  let stripeActiveCount = 0;
  let stripeSubs: { id: string; customer: string; status: string }[] = [];
  try {
    const stripeList = await stripe.subscriptions.list({ status: "active", limit: 100 });
    stripeActiveCount = stripeList.data.length;
    stripeSubs = stripeList.data.map(s => ({
      id:       s.id,
      customer: typeof s.customer === "string" ? s.customer : s.customer.id,
      status:   s.status,
    }));
  } catch (err) {
    console.error("[sync-check] Stripe API error:", err);
  }

  // Find mismatches: active in Stripe but not in DB
  const dbSubIds = new Set((dbSubs ?? []).map(s => s.stripe_subscription_id).filter(Boolean));
  const missingInDb = stripeSubs.filter(s => !dbSubIds.has(s.id));

  // Find ghost: active in DB but subscription_id is NULL
  const ghostSubs = (dbSubs ?? []).filter(s => !s.stripe_subscription_id);

  const inSync    = dbActiveCount === stripeActiveCount && missingInDb.length === 0;

  return NextResponse.json({
    inSync,
    dbActiveCount,
    stripeActiveCount,
    mismatchCount:   missingInDb.length,
    ghostCount:      ghostSubs.length,
    missingInDb,
    ghostSubs,
  });
}
