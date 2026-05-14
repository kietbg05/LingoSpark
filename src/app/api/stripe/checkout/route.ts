import Stripe from "stripe";
import { supabase } from "@/lib/supabase";
import { NextRequest, NextResponse } from "next/server";

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!);

export async function POST(req: NextRequest) {
  try {
    const { priceId, userId, email } = await req.json();
    if (!priceId || !userId || !email) {
      return NextResponse.json({ error: "Missing fields" }, { status: 400 });
    }

    // Get or create Stripe customer
    let customerId: string | undefined;
    if (supabase) {
      const { data } = await supabase
        .from("usage")
        .select("stripe_customer_id")
        .eq("user_id", userId)
        .single();
      customerId = data?.stripe_customer_id ?? undefined;
    }

    if (!customerId) {
      const customer = await stripe.customers.create({ email, metadata: { userId } });
      customerId = customer.id;
      if (supabase) {
        await supabase.from("usage").update({ stripe_customer_id: customerId }).eq("user_id", userId);
      }
    }

    const session = await stripe.checkout.sessions.create({
      customer: customerId,
      payment_method_types: ["card"],
      line_items: [{ price: priceId, quantity: 1 }],
      mode: "subscription",
      success_url: `${process.env.NEXT_PUBLIC_SITE_URL}/dashboard?upgraded=true`,
      cancel_url: `${process.env.NEXT_PUBLIC_SITE_URL}/dashboard`,
      metadata: { userId },
      allow_promotion_codes: true,
    });

    return NextResponse.json({ url: session.url });
  } catch (err: any) {
    console.error("Stripe checkout error:", err);
    return NextResponse.json({ error: "Failed to create checkout session" }, { status: 500 });
  }
}
