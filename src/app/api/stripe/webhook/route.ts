import { NextResponse } from "next/server";
import * as Sentry from "@sentry/nextjs";
import { getStripe } from "@/lib/stripe";
import { supabase } from "@/lib/supabase";
import type Stripe from "stripe";

export const runtime = "nodejs";

/**
 * Safely convert a Stripe subscription's period_end to ISO string.
 * Newer Stripe API versions (2024+) moved `current_period_end` from the subscription
 * object to the subscription item. Missing or invalid values must fail so Stripe retries.
 */
function getPeriodEndISO(sub: Stripe.Subscription): string {
  const subAny = sub as any;
  const itemAny = sub.items?.data?.[0] as any;
  const ts = subAny.current_period_end ?? itemAny?.current_period_end;
  if (typeof ts !== "number" || ts <= 0) {
    throw new Error("MISSING_PERIOD_END");
  }
  const date = new Date(ts * 1000);
  if (Number.isNaN(date.getTime()) || date < new Date()) {
    throw new Error("INVALID_PERIOD_END");
  }
  return date.toISOString();
}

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
    event = getStripe().webhooks.constructEvent(body, sig, webhookSecret);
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

        const subscription = await getStripe().subscriptions.retrieve(subId);
        const interval     = subscription.items.data[0]?.price.recurring?.interval;

        const { error: upsertError } = await supabase.from("subscriptions").upsert(
          {
            user_id:                userId,
            stripe_customer_id:     session.customer as string,
            stripe_subscription_id: subId,
            status:                 subscription.status,
            plan:                   interval === "year" ? "yearly" : "monthly",
            current_period_end:     getPeriodEndISO(subscription),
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
          current_period_end:     getPeriodEndISO(subscription),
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

      // ── Payment failed on renewal ─────────────────────────────
      // Stripe sets status to "past_due" when card is declined
      // We mark subscription as past_due — user loses Pro access
      case "invoice.payment_failed": {
        const invoice = event.data.object as Stripe.Invoice;
        if (!invoice.customer) break;

        const { error: failError } = await supabase.from("subscriptions").update({
          status:     "past_due",
          updated_at: new Date().toISOString(),
        }).eq("stripe_customer_id", invoice.customer as string);

        if (failError) {
          console.error(`[webhook] event=${event.id} payment_failed update FAILED:`, failError);
          return NextResponse.json({ error: "DB write failed" }, { status: 500 });
        }

        console.warn(`[webhook] event=${event.id} ⚠ payment failed cus=${invoice.customer} attempt=${(invoice as any).attempt_count}`);
        break;
      }

      // ── Payment recovered (user updated card, retry succeeded) ─
      case "invoice.paid": {
        const invoice = event.data.object as any;
        if (!invoice.customer || !invoice.subscription) break;

        // Only handle subscription renewals, not initial checkout
        // (initial checkout handled by checkout.session.completed)
        if (invoice.billing_reason === "subscription_create") break;

        const subId = invoice.subscription as string;
        const subscription = await getStripe().subscriptions.retrieve(subId);
        const interval = subscription.items.data[0]?.price.recurring?.interval;

        const { error: paidError } = await supabase.from("subscriptions").update({
          status:             "active",
          plan:               interval === "year" ? "yearly" : "monthly",
          current_period_end: getPeriodEndISO(subscription),
          updated_at:         new Date().toISOString(),
        }).eq("stripe_customer_id", invoice.customer as string);

        if (paidError) {
          console.error(`[webhook] event=${event.id} invoice.paid update FAILED:`, paidError);
          return NextResponse.json({ error: "DB write failed" }, { status: 500 });
        }

        console.log(`[webhook] event=${event.id} ✓ invoice paid — subscription renewed cus=${invoice.customer}`);
        break;
      }

      // ── Refund issued — revoke Pro access ────────────────────
      case "charge.refunded": {
        const charge = event.data.object as Stripe.Charge;
        if (!charge.customer) break;

        // Only revoke if fully refunded (partial refunds keep access)
        if (charge.amount_refunded < charge.amount) {
          console.log(`[webhook] event=${event.id} partial refund — keeping access cus=${charge.customer}`);
          break;
        }

        const { error: refundError } = await supabase.from("subscriptions").update({
          status:     "canceled",
          updated_at: new Date().toISOString(),
        }).eq("stripe_customer_id", charge.customer as string);

        if (refundError) {
          console.error(`[webhook] event=${event.id} refund revoke FAILED:`, refundError);
          return NextResponse.json({ error: "DB write failed" }, { status: 500 });
        }

        console.log(`[webhook] event=${event.id} ✓ full refund — Pro access revoked cus=${charge.customer}`);
        break;
      }

      case "charge.dispute.created": {
        const dispute = event.data.object as Stripe.Dispute;
        const expandedCustomer = typeof dispute.charge === "string"
          ? null
          : (dispute.charge as Stripe.Charge).customer;
        const customerId: string | null =
          typeof expandedCustomer === "string"
            ? expandedCustomer
            : expandedCustomer?.id ?? null;

        // dispute.charge may be a string ID — fetch the charge to get customer
        let cusId: string | null = customerId;
        if (!cusId && typeof dispute.charge === "string") {
          try {
            const charge = await getStripe().charges.retrieve(dispute.charge);
            cusId = typeof charge.customer === "string" ? charge.customer : charge.customer?.id ?? null;
          } catch (err) {
            console.error(`[webhook] event=${event.id} failed to fetch charge:`, err);
          }
        }

        if (!cusId) break;

        // Revoke Pro access immediately on dispute — money is held by Stripe
        const { error: disputeError } = await supabase.from("subscriptions").update({
          status:     "canceled",
          updated_at: new Date().toISOString(),
        }).eq("stripe_customer_id", cusId);

        if (disputeError) {
          console.error(`[webhook] event=${event.id} dispute revoke FAILED:`, disputeError);
          return NextResponse.json({ error: "DB write failed" }, { status: 500 });
        }

        console.warn(`[webhook] event=${event.id} ⚠ DISPUTE CREATED cus=${cusId} amount=${dispute.amount} reason=${dispute.reason}`);
        break;
      }

      case "charge.dispute.closed": {
        const dispute = event.data.object as Stripe.Dispute;
        const expandedCustomer = typeof dispute.charge === "string"
          ? null
          : (dispute.charge as Stripe.Charge).customer;
        const customerId: string | null =
          typeof expandedCustomer === "string"
            ? expandedCustomer
            : expandedCustomer?.id ?? null;

        let cusId: string | null = customerId;
        if (!cusId && typeof dispute.charge === "string") {
          try {
            const charge = await getStripe().charges.retrieve(dispute.charge);
            cusId = typeof charge.customer === "string" ? charge.customer : charge.customer?.id ?? null;
          } catch {}
        }

        if (!cusId) break;

        // If we won the dispute, restore Pro access (active sub still in Stripe)
        if (dispute.status === "won") {
          // Fetch active subscription from Stripe to verify still active before restoring
          const stripeSubs = await getStripe().subscriptions.list({ customer: cusId, status: "active", limit: 1 });
          if (stripeSubs.data.length > 0) {
            const sub = stripeSubs.data[0];
            const interval = sub.items.data[0]?.price.recurring?.interval;
            await supabase.from("subscriptions").update({
              status:             "active",
              plan:               interval === "year" ? "yearly" : "monthly",
              current_period_end: getPeriodEndISO(sub),
              updated_at:         new Date().toISOString(),
            }).eq("stripe_customer_id", cusId);
            console.log(`[webhook] event=${event.id} ✓ dispute WON — Pro restored cus=${cusId}`);
          }
        } else if (dispute.status === "lost") {
          console.warn(`[webhook] event=${event.id} ⚠ dispute LOST cus=${cusId} — sub remains canceled`);
        }
        break;
      }

      default:
        console.log(`[webhook] event=${event.id} type=${event.type} — no handler, ignoring`);
    }
  } catch (err) {
    // Return 500 so Stripe retries on unexpected errors
    console.error(`[webhook] event=${event.id} Unexpected error:`, err);
    Sentry.captureException(err, {
      tags: { stripe_event_type: event.type },
      extra: { event_id: event.id },
    });
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }

  return NextResponse.json({ received: true });
}
