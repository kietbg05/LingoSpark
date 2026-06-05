import { NextResponse } from "next/server";
import { verifyAdmin } from "@/lib/admin";
import { supabase } from "@/lib/supabase";
import { getStripe } from "@/lib/stripe";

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

  // Stripe: paginate all active subscriptions (Stripe caps each page at 100)
  let stripeActiveCount = 0;
  let stripeSubs: { id: string; customer: string; status: string }[] = [];
  try {
    let starting_after: string | undefined;
    // Safety cap at 50 pages = 5000 subs to avoid runaway loops
    for (let page = 0; page < 50; page++) {
      const stripeList = await getStripe().subscriptions.list({
        status: "active",
        limit: 100,
        starting_after,
      });
      for (const s of stripeList.data) {
        stripeSubs.push({
          id:       s.id,
          customer: typeof s.customer === "string" ? s.customer : s.customer.id,
          status:   s.status,
        });
      }
      if (!stripeList.has_more) break;
      starting_after = stripeList.data[stripeList.data.length - 1]?.id;
    }
    stripeActiveCount = stripeSubs.length;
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

// Auto-fix: pull missing subscriptions from Stripe and upsert into DB
export async function POST(req: Request) {
  const admin = await verifyAdmin(req.headers.get("authorization"));
  if (!admin) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  if (!supabase) return NextResponse.json({ error: "DB not configured" }, { status: 500 });

  const { subIds: rawSubIds } = await req.json() as { subIds: unknown };

  // Validate: must be array of strings matching Stripe subscription ID format (sub_XXXX)
  if (!Array.isArray(rawSubIds)) {
    return NextResponse.json({ error: "subIds must be an array" }, { status: 400 });
  }
  const SUB_ID_RE = /^sub_[A-Za-z0-9]{14,32}$/;
  const subIds = rawSubIds.filter((id): id is string =>
    typeof id === "string" && SUB_ID_RE.test(id)
  );
  if (subIds.length === 0) return NextResponse.json({ fixed: 0 });
  if (subIds.length > 100) {
    return NextResponse.json({ error: "Max 100 subscriptions per batch" }, { status: 400 });
  }

  let fixed = 0;
  const errors: string[] = [];

  for (const subId of subIds) {
    try {
      // Fetch full subscription from Stripe
      const sub = await getStripe().subscriptions.retrieve(subId);
      const customerId = typeof sub.customer === "string" ? sub.customer : sub.customer.id;
      const interval   = sub.items.data[0]?.price.recurring?.interval;

      // Find user_id by stripe_customer_id in DB
      const { data: existing } = await supabase
        .from("subscriptions")
        .select("user_id")
        .eq("stripe_customer_id", customerId)
        .single();

      // If no user found by customer_id, try to find via Stripe customer email
      let userId = existing?.user_id ?? null;
      if (!userId) {
        const customer = await getStripe().customers.retrieve(customerId);
        const email = "deleted" in customer ? null : customer.email;
        if (email) {
          const { data: { users } } = await supabase.auth.admin.listUsers({ perPage: 1000 });
          const match = users.find(u => u.email === email);
          userId = match?.id ?? null;
        }
      }

      if (!userId) {
        errors.push(`${subId}: no matching user found for customer ${customerId}`);
        continue;
      }

      await supabase.from("subscriptions").upsert({
        user_id:                userId,
        stripe_customer_id:     customerId,
        stripe_subscription_id: sub.id,
        status:                 sub.status,
        plan:                   interval === "year" ? "yearly" : "monthly",
        current_period_end:     (sub as any).current_period_end
          ? new Date((sub as any).current_period_end * 1000).toISOString()
          : new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(),
        updated_at:             new Date().toISOString(),
      }, { onConflict: "user_id" });

      // Log audit
      await supabase.from("admin_audit_logs").insert({
        admin_email: admin.email,
        action:      "auto_fix_subscription",
        target_user_id: userId,
        metadata:    { sub_id: subId, customer_id: customerId },
      });

      fixed++;
    } catch (err: any) {
      errors.push(`${subId}: ${err.message}`);
    }
  }

  return NextResponse.json({ fixed, errors });
}
