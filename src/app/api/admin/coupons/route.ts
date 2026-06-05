import { NextResponse } from "next/server";
import { verifyAdmin } from "@/lib/admin";
import { getStripe } from "@/lib/stripe";

export async function GET(req: Request) {
  const admin = await verifyAdmin(req.headers.get("authorization"));
  if (!admin) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const coupons = await getStripe().coupons.list({ limit: 50 });
  return NextResponse.json({ coupons: coupons.data });
}

export async function POST(req: Request) {
  const admin = await verifyAdmin(req.headers.get("authorization"));
  if (!admin) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const { name, percent_off, duration, max_redemptions } = await req.json();

  const coupon = await getStripe().coupons.create({
    name,
    percent_off: Number(percent_off),
    duration: duration || "once",
    ...(max_redemptions ? { max_redemptions: Number(max_redemptions) } : {}),
  });

  return NextResponse.json({ coupon });
}
