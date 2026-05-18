import { NextResponse } from "next/server";
import { supabase } from "@/lib/supabase";

export const runtime = "nodejs";

const DAILY_THRESHOLD = 50;

export async function GET(req: Request) {
  const authHeader = req.headers.get("authorization");
  if (authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  if (!supabase) return NextResponse.json({ error: "DB not configured" }, { status: 500 });

  const results: Record<string, unknown> = {};

  // ── 1. Cleanup old logs ────────────────────────────────────────
  try {
    const { data, error } = await supabase.rpc("cleanup_old_usage_logs");
    if (error) throw error;
    results.cleanup = { deleted: data };
    console.log(`[cron/daily] cleanup: deleted ${data} old records`);
  } catch (err) {
    console.error("[cron/daily] cleanup error:", err);
    results.cleanup = { error: String(err) };
  }

  // ── 2. Anomaly detection ───────────────────────────────────────
  try {
    const since = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();

    const { data: logs } = await supabase
      .from("api_usage_logs")
      .select("user_id")
      .eq("api_type", "gemini")
      .gte("created_at", since)
      .not("user_id", "is", null);

    const counts: Record<string, number> = {};
    for (const log of logs ?? []) {
      counts[log.user_id] = (counts[log.user_id] ?? 0) + 1;
    }

    let flagged = 0;
    for (const [userId, count] of Object.entries(counts)) {
      if (count >= DAILY_THRESHOLD) {
        const { data: existing } = await supabase
          .from("anomaly_flags")
          .select("id")
          .eq("user_id", userId)
          .eq("flag_type", "high_usage")
          .eq("resolved", false)
          .gte("created_at", since)
          .single();

        if (!existing) {
          await supabase.from("anomaly_flags").insert({
            user_id:   userId,
            flag_type: "high_usage",
            count,
            window_h:  24,
            resolved:  false,
          });
          flagged++;
          console.warn(`[cron/daily] anomaly: flagged user=${userId} count=${count}`);
        }
      }
    }

    results.anomaly = { scanned: Object.keys(counts).length, flagged };
    console.log(`[cron/daily] anomaly: scanned ${Object.keys(counts).length} users, flagged ${flagged}`);
  } catch (err) {
    console.error("[cron/daily] anomaly error:", err);
    results.anomaly = { error: String(err) };
  }

  return NextResponse.json({ ...results, timestamp: new Date().toISOString() });
}
