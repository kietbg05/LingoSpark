import { NextResponse } from "next/server";
import { supabase } from "@/lib/supabase";

export const runtime = "nodejs";

const DAILY_THRESHOLD = 50; // lessons/day — flag as anomaly

// Called by Vercel cron daily at 8AM UTC
// Scans for users with unusually high usage in the last 24h
export async function GET(req: Request) {
  const authHeader = req.headers.get("authorization");
  if (authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  if (!supabase) return NextResponse.json({ error: "DB not configured" }, { status: 500 });

  const since = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();

  // Count per-user Gemini calls in last 24h
  const { data: logs } = await supabase
    .from("api_usage_logs")
    .select("user_id")
    .eq("api_type", "gemini")
    .gte("created_at", since)
    .not("user_id", "is", null);

  // Aggregate counts
  const counts: Record<string, number> = {};
  for (const log of logs ?? []) {
    counts[log.user_id] = (counts[log.user_id] ?? 0) + 1;
  }

  // Flag high-usage users
  let flagged = 0;
  for (const [userId, count] of Object.entries(counts)) {
    if (count >= DAILY_THRESHOLD) {
      // Check if already flagged today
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
        console.warn(`[anomaly-check] Flagged user=${userId} with ${count} calls in 24h`);
      }
    }
  }

  console.log(`[anomaly-check] Scanned ${Object.keys(counts).length} users, flagged ${flagged}`);
  return NextResponse.json({
    scanned: Object.keys(counts).length,
    flagged,
    timestamp: new Date().toISOString(),
  });
}
