import Stripe from "stripe";
import { supabase } from "@/lib/supabase";
import { NextRequest, NextResponse } from "next/server";

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!);

export async function POST(req: NextRequest) {
  const body = await req.text();
  const sig  = req.headers.get("stripe-signature");

  if (!sig || !process.env.STRIPE_WEBHOOK_SECRET) {
    return NextResponse.json({ error: "Missing signature" }, { status: 400 });
  }

  let event: Stripe.Event;
  try {
    event = stripe.webhooks.constructEvent(body, sig, process.env.STRIPE_WEBHOOK_SECRET);
  } catch (err: any) {
    console.error("Webhook signature error:", err.message);
    return NextResponse.json({ error: "Invalid signature" }, { status: 400 });
  }

  if (!supabase) return NextResponse.json({ received: true });

  switch (event.type) {
    case "checkout.session.completed": {
      const session = event.data.object as Stripe.Checkout.Session;
      const userId  = session.metadata?.userId;
      const subId   = session.subscription as string;
      if (userId) {
        await supabase.from("usage").update({
          plan: "pro",
          stripe_subscription_id: subId,
        }).eq("user_id", userId);
      }
      break;
    }

    case "customer.subscription.deleted": {
      const sub    = event.data.object as Stripe.Subscription;
      const custId = sub.customer as string;
      await supabase.from("usage").update({ plan: "free", stripe_subscription_id: null })
        .eq("stripe_customer_id", custId);
      break;
    }

    case "invoice.payment_failed": {
      const inv    = event.data.object as Stripe.Invoice;
      const custId = inv.customer as string;
      await supabase.from("usage").update({ plan: "free" })
        .eq("stripe_customer_id", custId);
      break;
    }
  }

  return NextResponse.json({ received: true });
}
