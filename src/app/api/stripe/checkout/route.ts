import { NextResponse } from "next/server";
import { getStripe, PRICE_IDS, type Plan } from "@/lib/stripe";
import { supabase } from "@/lib/supabase";

export async function POST(req: Request) {
  try {
    const authHeader = req.headers.get("authorization");
    const token = authHeader?.startsWith("Bearer ") ? authHeader.slice(7) : null;

    if (!token || !supabase) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { data: { user } } = await supabase.auth.getUser(token);
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const { plan }: { plan: Plan } = await req.json();
    if (!PRICE_IDS[plan]) {
      return NextResponse.json({ error: "Invalid plan" }, { status: 400 });
    }

    // Get existing Stripe customer ID if any
    const { data: sub } = await supabase
      .from("subscriptions")
      .select("stripe_customer_id, status")
      .eq("user_id", user.id)
      .single();

    // Block if already active — user should use billing portal to change plan
    if (sub?.status === "active") {
      return NextResponse.json({ error: "Already subscribed" }, { status: 409 });
    }

    let customerId = sub?.stripe_customer_id;

    if (!customerId) {
      const customer = await getStripe().customers.create({
        email: user.email,
        metadata: { user_id: user.id },
      });
      customerId = customer.id;

      await supabase.from("subscriptions").upsert(
        { user_id: user.id, stripe_customer_id: customerId, status: "inactive" },
        { onConflict: "user_id" }
      );
    }

    const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? "https://lingospark.us";

    const session = await getStripe().checkout.sessions.create({
      customer: customerId,
      mode: "subscription",
      line_items: [{ price: PRICE_IDS[plan], quantity: 1 }],
      success_url: `${appUrl}/dashboard?upgraded=1`,
      cancel_url:  `${appUrl}/dashboard`,
      metadata: { user_id: user.id },
      allow_promotion_codes: true,
    });

    return NextResponse.json({ url: session.url });
  } catch (err: any) {
    console.error("Stripe checkout error:", err);
    return NextResponse.json({ error: "Failed to create checkout session. Please try again." }, { status: 500 });
  }
}
