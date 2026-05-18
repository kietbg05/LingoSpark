import { NextResponse } from "next/server";
import { supabase } from "@/lib/supabase";

export const runtime = "nodejs";

// Called by Vercel cron daily — cleans up logs older than 90 days
export async function GET(req: Request) {
  // Verify this is a legitimate Vercel cron call
  const authHeader = req.headers.get("authorization");
  if (authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  if (!supabase) return NextResponse.json({ error: "DB not configured" }, { status: 500 });

  try {
    const { data, error } = await supabase.rpc("cleanup_old_usage_logs");
    if (error) throw error;

    console.log(`[cron/cleanup] Deleted ${data} old usage log records`);
    return NextResponse.json({ deleted: data, timestamp: new Date().toISOString() });
  } catch (err) {
    console.error("[cron/cleanup] Error:", err);
    return NextResponse.json({ error: "Cleanup failed" }, { status: 500 });
  }
}
