import { NextResponse } from "next/server";
import { verifyAdmin } from "@/lib/admin";
import { supabase } from "@/lib/supabase";
import { logAdminAction } from "@/lib/audit";

export async function GET(req: Request) {
  const admin = await verifyAdmin(req.headers.get("authorization"));
  if (!admin) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  if (!supabase) return NextResponse.json({ error: "DB not configured" }, { status: 500 });

  const { data } = await supabase.from("model_pricing").select("*").order("model_name");
  return NextResponse.json({ pricing: data ?? [] });
}

export async function PUT(req: Request) {
  const admin = await verifyAdmin(req.headers.get("authorization"));
  if (!admin) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  if (!supabase) return NextResponse.json({ error: "DB not configured" }, { status: 500 });

  const body = await req.json();
  const { model_name, input_price_per_1m, output_price_per_1m, is_free, notes } = body;

  if (!model_name) return NextResponse.json({ error: "model_name required" }, { status: 400 });

  const { error } = await supabase.from("model_pricing").upsert({
    model_name,
    input_price_per_1m:  Number(input_price_per_1m  ?? 0),
    output_price_per_1m: Number(output_price_per_1m ?? 0),
    is_free:             Boolean(is_free),
    notes:               notes ?? null,
    updated_at:          new Date().toISOString(),
  }, { onConflict: "model_name" });

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  const ip = req.headers.get("x-forwarded-for")?.split(",")[0].trim() ?? null;
  await logAdminAction({
    adminEmail: admin.email,
    action:     "pricing_updated",
    resource:   "model_pricing",
    metadata:   { model_name, input_price_per_1m, output_price_per_1m, is_free },
    ip,
  });

  return NextResponse.json({ success: true });
}
