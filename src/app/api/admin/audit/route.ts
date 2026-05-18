import { NextResponse } from "next/server";
import { verifyAdmin } from "@/lib/admin";
import { supabase } from "@/lib/supabase";

export async function GET(req: Request) {
  const admin = await verifyAdmin(req.headers.get("authorization"));
  if (!admin) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  if (!supabase) return NextResponse.json({ error: "DB not configured" }, { status: 500 });

  const url   = new URL(req.url);
  const limit = Math.min(Number(url.searchParams.get("limit") ?? "50"), 100);

  const { data: logs } = await supabase
    .from("admin_audit_logs")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(limit);

  return NextResponse.json({ logs: logs ?? [] });
}

export async function POST(req: Request) {
  const admin = await verifyAdmin(req.headers.get("authorization"));
  if (!admin) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  if (!supabase) return NextResponse.json({ error: "DB not configured" }, { status: 500 });

  const { action, resource, metadata } = await req.json();
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0].trim() ?? null;

  await supabase.from("admin_audit_logs").insert({
    admin_email: admin.email,
    action,
    resource:    resource ?? null,
    metadata:    metadata ?? {},
    ip,
  });

  return NextResponse.json({ success: true });
}
