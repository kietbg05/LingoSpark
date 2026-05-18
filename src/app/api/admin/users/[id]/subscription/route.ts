import { NextResponse } from "next/server";
import { verifyAdmin } from "@/lib/admin";
import { supabase } from "@/lib/supabase";

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const admin = await verifyAdmin(req.headers.get("authorization"));
  if (!admin) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  if (!supabase) return NextResponse.json({ error: "DB not configured" }, { status: 500 });

  const { id } = await params;
  const { action } = await req.json(); // "grant" | "revoke"

  if (action === "grant") {
    const periodEnd = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString();
    await supabase.from("subscriptions").upsert(
      {
        user_id: id,
        status: "active",
        plan: "monthly",
        current_period_end: periodEnd,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "user_id" }
    );
  } else if (action === "revoke") {
    await supabase
      .from("subscriptions")
      .update({ status: "canceled", updated_at: new Date().toISOString() })
      .eq("user_id", id);
  }

  await supabase.from("admin_audit_logs").insert({
    admin_email: admin.email,
    action: `subscription_${action}`,
    target_user_id: id,
    metadata: { action },
  });

  return NextResponse.json({ success: true });
}
