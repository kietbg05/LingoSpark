import { NextResponse } from "next/server";
import { verifyAdmin } from "@/lib/admin";
import { supabase } from "@/lib/supabase";

export async function GET(req: Request) {
  const admin = await verifyAdmin(req.headers.get("authorization"));
  if (!admin) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  if (!supabase) return NextResponse.json({ error: "DB not configured" }, { status: 500 });

  const url = new URL(req.url);
  const showAll = url.searchParams.get("all") === "1";

  const [{ data: flags }, { data: auditLogs }] = await Promise.all([
    supabase
      .from("anomaly_flags")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(showAll ? 200 : 20),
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

  const { id, resolved = true } = await req.json();

  const { error } = await supabase
    .from("anomaly_flags")
    .update({ resolved, resolved_at: new Date().toISOString() })
    .eq("id", id);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  await supabase.from("admin_audit_logs").insert({
    admin_email: admin.email,
    action: "resolve_anomaly",
    metadata: { anomaly_id: id, resolved },
  });

  return NextResponse.json({ success: true });
}
