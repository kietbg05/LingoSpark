import { NextResponse } from "next/server";
import { stripe } from "@/lib/stripe";
import { supabase } from "@/lib/supabase";
import type Stripe from "stripe";

export const runtime = "nodejs";

export async function POST(req: Request) {
  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!webhookSecret) {
    console.error("[webhook] STRIPE_WEBHOOK_SECRET is not set");
    return NextResponse.json({ error: "Webhook secret not configured" }, { status: 500 });
  }

  const body = await req.text();
  const sig  = req.headers.get("stripe-signature");

  if (!sig) {
    return NextResponse.json({ error: "Missing stripe-signature" }, { status: 400 });
  }

  let event: Stripe.Event;
  try {
    event = stripe.webhooks.constructEvent(body, sig, webhookSecret);
  } catch (err: any) {
    console.error("[webhook] Signature verification failed:", err.message);
    return NextResponse.json({ error: `Webhook error: ${err.message}` }, { status: 400 });
  }

  // ── CRITICAL: Return 500 if DB not configured so Stripe retries ──
  if (!supabase) {
    console.error(`[webhook] event=${event.id} type=${event.type} — SUPABASE not configured, returning 500 for Stripe retry`);
    return NextResponse.json({ error: "Database not configured" }, { status: 500 });
  }

  // Log every Stripe event (fire-and-forget)
  const stripeUserId = (event.data.object as any)?.metadata?.user_id ?? null;
  supabase.from("api_usage_logs").insert({
    user_id:      stripeUserId,
    api_type:     "stripe",
    event_type:   "webhook_received",
    stripe_event: event.type,
    metadata: {
      event_id: event.id,
      amount:   (event.data.object as any)?.amount_total ?? null,
      currency: (event.data.object as any)?.currency ?? null,
      livemode: event.livemode,
    },
  }).then(({ error }) => {
    if (error) console.error(`[webhook] Usage log error for event=${event.id}:`, error);
  });

  try {
    switch (event.type) {

      case "checkout.session.completed": {
        const session = event.data.object as Stripe.Checkout.Session;
        if (session.mode !== "subscription") break;

        const userId = session.metadata?.user_id;
        const subId  = session.subscription as string;
        if (!userId || !subId) {
          console.error(`[webhook] event=${event.id} missing userId or subId`);
          break;
        }

        // ── Idempotency: skip if already processed ────────────────
        const { data: existing } = await supabase
          .from("subscriptions")
          .select("stripe_subscription_id, status")
          .eq("stripe_subscription_id", subId)
          .single();

        if (existing?.status === "active") {
          console.log(`[webhook] event=${event.id} subId=${subId} already active — skipping`);
          break;
        }

        const subscription = await stripe.subscriptions.retrieve(subId);
        const interval     = subscription.items.data[0]?.price.recurring?.interval;

        const { error: upsertError } = await supabase.from("subscriptions").upsert(
          {
            user_id:                userId,
            stripe_customer_id:     session.customer as string,
            stripe_subscription_id: subId,
            status:                 subscription.status,
            plan:                   interval === "year" ? "yearly" : "monthly",
            current_period_end:     new Date((subscription as any).current_period_end * 1000).toISOString(),
            updated_at:             new Date().toISOString(),
          },
          { onConflict: "user_id" }
        );

        if (upsertError) {
          // Return 500 → Stripe will retry automatically
          console.error(`[webhook] event=${event.id} DB upsert FAILED:`, upsertError);
          return NextResponse.json({ error: "DB write failed" }, { status: 500 });
        }

        console.log(`[webhook] event=${event.id} ✓ subscription activated user=${userId} sub=${subId} plan=${interval}`);
        break;
      }

      case "customer.subscription.updated": {
        const subscription = event.data.object as Stripe.Subscription;
        if (!subscription.customer) break;
        const interval = subscription.items.data[0]?.price.recurring?.interval;

        const { error: updateError } = await supabase.from("subscriptions").update({
          stripe_subscription_id: subscription.id,
          status:                 subscription.status,
          plan:                   interval === "year" ? "yearly" : "monthly",
          current_period_end:     new Date((subscription as any).current_period_end * 1000).toISOString(),
          updated_at:             new Date().toISOString(),
        }).eq("stripe_customer_id", subscription.customer as string);

        if (updateError) {
          console.error(`[webhook] event=${event.id} subscription update FAILED:`, updateError);
          return NextResponse.json({ error: "DB write failed" }, { status: 500 });
        }

        console.log(`[webhook] event=${event.id} ✓ subscription updated cus=${subscription.customer} status=${subscription.status}`);
        break;
      }

      case "customer.subscription.deleted": {
        const subscription = event.data.object as Stripe.Subscription;
        if (!subscription.customer) break;

        const { error: cancelError } = await supabase.from("subscriptions").update({
          status:     "canceled",
          updated_at: new Date().toISOString(),
        }).eq("stripe_customer_id", subscription.customer as string);

        if (cancelError) {
          console.error(`[webhook] event=${event.id} subscription cancel FAILED:`, cancelError);
          return NextResponse.json({ error: "DB write failed" }, { status: 500 });
        }

        console.log(`[webhook] event=${event.id} ✓ subscription canceled cus=${subscription.customer}`);
        break;
      }

      default:
        console.log(`[webhook] event=${event.id} type=${event.type} — no handler, ignoring`);
    }
  } catch (err) {
    // Return 500 so Stripe retries on unexpected errors
    console.error(`[webhook] event=${event.id} Unexpected error:`, err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }

  return NextResponse.json({ received: true });
}
