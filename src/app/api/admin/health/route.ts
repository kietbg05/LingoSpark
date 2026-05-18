import { NextResponse } from "next/server";
import { verifyAdmin } from "@/lib/admin";
import { supabase } from "@/lib/supabase";

export async function GET(req: Request) {
  const admin = await verifyAdmin(req.headers.get("authorization"));
  if (!admin) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  if (!supabase) return NextResponse.json({ error: "DB not configured" }, { status: 500 });

  const [
    { count: userCount },
    { count: lessonCount },
    { count: usageLogCount },
    { count: materialCount },
    { data: lastCron },
  ] = await Promise.all([
    supabase.from("subscriptions").select("*", { count: "exact", head: true }),
    supabase.from("user_lessons").select("*", { count: "exact", head: true }),
    supabase.from("api_usage_logs").select("*", { count: "exact", head: true }),
    supabase.from("materials").select("*", { count: "exact", head: true }),
    supabase
      .from("anomaly_flags")
      .select("created_at")
      .order("created_at", { ascending: false })
      .limit(1),
  ]);

  return NextResponse.json({
    tables: {
      subscriptions: userCount ?? 0,
      user_lessons: lessonCount ?? 0,
      api_usage_logs: usageLogCount ?? 0,
      materials: materialCount ?? 0,
    },
    lastCronRun: lastCron?.[0]?.created_at ?? null,
    timestamp: new Date().toISOString(),
  });
}
