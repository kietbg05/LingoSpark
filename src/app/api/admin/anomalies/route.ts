import { NextResponse } from "next/server";
import { verifyAdmin } from "@/lib/admin";
import { supabase } from "@/lib/supabase";

export async function GET(req: Request) {
  const admin = await verifyAdmin(req.headers.get("authorization"));
  if (!admin) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  if (!supabase) return NextResponse.json({ error: "DB not configured" }, { status: 500 });

  const [{ data: flags }, { data: auditLogs }] = await Promise.all([
    supabase
      .from("anomaly_flags")
      .select("*")
      .eq("resolved", false)
      .order("created_at", { ascending: false })
      .limit(20),
    supabase
      .from("admin_audit_logs")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(10),
  ]);

  // Enrich anomaly flags with user emails
  const userIds = Array.from(new Set((flags ?? []).map(f => f.user_id).filter(Boolean)));
  const emailMap: Record<string, string> = {};
  if (userIds.length > 0) {
    const { data: { users } } = await supabase.auth.admin.listUsers({ perPage: 1000 });
    for (const u of users ?? []) emailMap[u.id] = u.email ?? "—";
  }

  const enrichedFlags = (flags ?? []).map(f => ({
    ...f,
    email: emailMap[f.user_id] ?? "—",
  }));

  return NextResponse.json({
    anomalies:  enrichedFlags,
    auditLogs:  auditLogs ?? [],
  });
}

export async function PATCH(req: Request) {
  const admin = await verifyAdmin(req.headers.get("authorization"));
  if (!admin) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  if (!supabase) return NextResponse.json({ error: "DB not configured" }, { status: 500 });

  const { id } = await req.json();
  await supabase.from("anomaly_flags").update({ resolved: true }).eq("id", id);
  return NextResponse.json({ success: true });
}
