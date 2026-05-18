import { NextResponse } from "next/server";
import { verifyAdmin } from "@/lib/admin";
import { supabase } from "@/lib/supabase";

export async function GET(req: Request) {
  const admin = await verifyAdmin(req.headers.get("authorization"));
  if (!admin) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  if (!supabase) return NextResponse.json({ error: "DB not configured" }, { status: 500 });

  const url     = new URL(req.url);
  const page    = Math.max(0, Number(url.searchParams.get("page") ?? "0"));
  const filter  = url.searchParams.get("filter") ?? "all"; // all | success | failed
  const PAGE_SIZE = 50;

  // Combine successful lessons (user_lessons) + failed attempts (api_usage_logs)
  // Strategy: query both, normalize shape, sort merged by created_at, paginate in-memory

  const [{ data: successful }, { data: failed }] = await Promise.all([
    supabase
      .from("user_lessons")
      .select("id, user_id, topic, level, duration, session_type, tone, material_id, created_at")
      .order("created_at", { ascending: false })
      .limit(200),
    supabase
      .from("api_usage_logs")
      .select("id, user_id, topic, metadata, created_at")
      .eq("event_type", "generate_lesson_failed")
      .order("created_at", { ascending: false })
      .limit(200),
  ]);

  type Row = {
    id: string;
    user_id: string | null;
    topic: string;
    level: string | null;
    duration: string | null;
    material_id: string | null;
    status: "success" | "failed";
    error: string | null;
    created_at: string;
  };

  const rows: Row[] = [];

  for (const s of successful ?? []) {
    rows.push({
      id: s.id,
      user_id: s.user_id,
      topic: s.topic ?? "",
      level: s.level,
      duration: s.duration,
      material_id: s.material_id,
      status: "success",
      error: null,
      created_at: s.created_at,
    });
  }

  for (const f of failed ?? []) {
    rows.push({
      id: f.id,
      user_id: f.user_id,
      topic: f.topic ?? "",
      level: null,
      duration: null,
      material_id: null,
      status: "failed",
      error: (f.metadata as any)?.error ?? "Unknown error",
      created_at: f.created_at,
    });
  }

  rows.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());

  const filtered = filter === "success"
    ? rows.filter(r => r.status === "success")
    : filter === "failed"
    ? rows.filter(r => r.status === "failed")
    : rows;

  // Enrich with user emails — only for users in current page
  const pageStart = page * PAGE_SIZE;
  const pageRows  = filtered.slice(pageStart, pageStart + PAGE_SIZE);
  const userIds   = Array.from(new Set(pageRows.map(r => r.user_id).filter(Boolean))) as string[];
  const emailMap: Record<string, string> = {};
  if (userIds.length > 0) {
    const results = await Promise.allSettled(
      userIds.map(id => supabase!.auth.admin.getUserById(id))
    );
    for (const r of results) {
      if (r.status === "fulfilled" && r.value.data.user) {
        emailMap[r.value.data.user.id] = r.value.data.user.email ?? "—";
      }
    }
  }

  const enriched = pageRows.map(r => ({
    ...r,
    email: r.user_id ? (emailMap[r.user_id] ?? "—") : "Guest",
  }));

  return NextResponse.json({
    lessons: enriched,
    total:   filtered.length,
    page,
    has_more: pageStart + PAGE_SIZE < filtered.length,
  });
}
