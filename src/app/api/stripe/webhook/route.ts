import { NextResponse } from "next/server";
import { stripe } from "@/lib/stripe";
import { supabase } from "@/lib/supabase";
import type Stripe from "stripe";

export const runtime = "nodejs";

export async function POST(req: Request) {
  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!webhookSecret) {
    console.error("STRIPE_WEBHOOK_SECRET is not set");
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
    console.error("Webhook signature error:", err.message);
    return NextResponse.json({ error: `Webhook error: ${err.message}` }, { status: 400 });
  }

  if (!supabase) return NextResponse.json({ received: true });

  // Log every Stripe event (fire-and-forget)
  const stripeUserId = (event.data.object as any)?.metadata?.user_id ?? null;
  supabase.from("api_usage_logs").insert({
    user_id:      stripeUserId,
    api_type:     "stripe",
    event_type:   "webhook_received",
    stripe_event: event.type,
    metadata: {
      amount:   (event.data.object as any)?.amount_total ?? null,
      currency: (event.data.object as any)?.currency ?? null,
      livemode: event.livemode,
    },
  }).then(({ error }) => { if (error) console.error("Stripe usage log error:", error); });

  try {
    switch (event.type) {
      case "checkout.session.completed": {
        const session = event.data.object as Stripe.Checkout.Session;
        if (session.mode !== "subscription") break;

        const userId = session.metadata?.user_id;
        const subId  = session.subscription as string;
        if (!userId || !subId) break;

        const subscription = await stripe.subscriptions.retrieve(subId);
        const interval = subscription.items.data[0]?.price.recurring?.interval;

        await supabase.from("subscriptions").upsert(
          {
            user_id:                user_id_from(session, userId),
            stripe_customer_id:     session.customer as string,
            stripe_subscription_id: subId,
            status:                 subscription.status,
            plan:                   interval === "year" ? "yearly" : "monthly",
            current_period_end:     new Date((subscription as any).current_period_end * 1000).toISOString(),
            updated_at:             new Date().toISOString(),
          },
          { onConflict: "user_id" }
        );
        break;
      }

      case "customer.subscription.updated": {
        const subscription = event.data.object as Stripe.Subscription;
        if (!subscription.customer) break;
        const interval = subscription.items.data[0]?.price.recurring?.interval;

        await supabase.from("subscriptions").update({
          stripe_subscription_id: subscription.id,
          status:                 subscription.status,
          plan:                   interval === "year" ? "yearly" : "monthly",
          current_period_end:     new Date((subscription as any).current_period_end * 1000).toISOString(),
          updated_at:             new Date().toISOString(),
        }).eq("stripe_customer_id", subscription.customer as string);
        break;
      }

      case "customer.subscription.deleted": {
        const subscription = event.data.object as Stripe.Subscription;
        if (!subscription.customer) break;

        await supabase.from("subscriptions").update({
          status:     "canceled",
          updated_at: new Date().toISOString(),
        }).eq("stripe_customer_id", subscription.customer as string);
        break;
      }
    }
  } catch (err) {
    console.error("Webhook handler error:", err);
  }

  return NextResponse.json({ received: true });
}

function user_id_from(session: Stripe.Checkout.Session, fallback: string): string {
  return (session.metadata?.user_id ?? fallback);
}
