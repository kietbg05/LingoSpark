import { NextResponse } from "next/server";
import { verifyAdmin } from "@/lib/admin";
import { supabase } from "@/lib/supabase";

type Range = "day" | "week" | "month" | "quarter" | "year";

function rangeToInterval(range: Range): string {
  const map: Record<Range, string> = {
    day:     "1 day",
    week:    "7 days",
    month:   "30 days",
    quarter: "90 days",
    year:    "365 days",
  };
  return map[range];
}

function rangeTrunc(range: Range): string {
  const map: Record<Range, string> = {
    day:     "hour",
    week:    "day",
    month:   "day",
    quarter: "week",
    year:    "month",
  };
  return map[range];
}

export async function GET(req: Request) {
  const admin = await verifyAdmin(req.headers.get("authorization"));
  if (!admin) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  if (!supabase) return NextResponse.json({ error: "DB not configured" }, { status: 500 });

  const url      = new URL(req.url);
  const range    = (url.searchParams.get("range")    ?? "week")  as Range;
  const groupBy  = url.searchParams.get("group_by")  ?? "all";
  const apiType  = url.searchParams.get("api_type")  ?? "all";

  const interval = rangeToInterval(range);
  const trunc    = rangeTrunc(range);

  // Build api_type filter
  const typeFilter = apiType !== "all" ? `AND api_type = '${apiType}'` : "";

  // Summary totals
  const { data: summary } = await supabase.rpc("usage_summary", {
    p_interval:   interval,
    p_api_filter: apiType !== "all" ? apiType : null,
  }).catch(() => ({ data: null }));

  // Fallback manual summary if RPC not available
  const { data: rawLogs } = await supabase
    .from("api_usage_logs")
    .select("api_type, input_tokens, output_tokens, total_tokens, estimated_cost_usd, user_id, created_at, event_type, model_name, stripe_event, topic")
    .gte("created_at", new Date(Date.now() - ms(interval)).toISOString())
    .order("created_at", { ascending: true });

  const logs = (rawLogs ?? []).filter(l => apiType === "all" || l.api_type === apiType);

  // Summary cards
  const totalCalls       = logs.length;
  const totalInputTokens = logs.reduce((s, l) => s + (l.input_tokens ?? 0), 0);
  const totalOutputTokens= logs.reduce((s, l) => s + (l.output_tokens ?? 0), 0);
  const totalCost        = logs.reduce((s, l) => s + parseFloat(l.estimated_cost_usd ?? "0"), 0);
  const uniqueUsers      = new Set(logs.map(l => l.user_id).filter(Boolean)).size;
  const geminiCalls      = logs.filter(l => l.api_type === "gemini").length;
  const stripeCalls      = logs.filter(l => l.api_type === "stripe").length;

  // Chart data — group by time bucket
  const buckets: Record<string, { date: string; calls: number; input_tokens: number; output_tokens: number; cost_usd: number }> = {};

  for (const log of logs) {
    const d   = new Date(log.created_at);
    const key = bucketKey(d, trunc);
    if (!buckets[key]) buckets[key] = { date: key, calls: 0, input_tokens: 0, output_tokens: 0, cost_usd: 0 };
    buckets[key].calls++;
    buckets[key].input_tokens  += log.input_tokens  ?? 0;
    buckets[key].output_tokens += log.output_tokens ?? 0;
    buckets[key].cost_usd      += parseFloat(log.estimated_cost_usd ?? "0");
  }
  const chartData = Object.values(buckets).sort((a, b) => a.date.localeCompare(b.date));

  // Per-user breakdown (when group_by=user)
  let byUser: Record<string, { user_id: string; calls: number; input_tokens: number; output_tokens: number; cost_usd: number }> | null = null;
  if (groupBy === "user") {
    byUser = {};
    for (const log of logs) {
      const uid = log.user_id ?? "guest";
      if (!byUser[uid]) byUser[uid] = { user_id: uid, calls: 0, input_tokens: 0, output_tokens: 0, cost_usd: 0 };
      byUser[uid].calls++;
      byUser[uid].input_tokens  += log.input_tokens  ?? 0;
      byUser[uid].output_tokens += log.output_tokens ?? 0;
      byUser[uid].cost_usd      += parseFloat(log.estimated_cost_usd ?? "0");
    }
  }

  // Enrich per-user with emails
  let byUserList = null;
  if (byUser) {
    const userIds = Object.keys(byUser).filter(id => id !== "guest");
    const { data: { users } } = userIds.length > 0
      ? await supabase.auth.admin.listUsers({ perPage: 1000 })
      : { data: { users: [] } };
    const emailMap = Object.fromEntries((users ?? []).map(u => [u.id, u.email ?? "—"]));

    byUserList = Object.values(byUser)
      .map(u => ({ ...u, email: u.user_id === "guest" ? "Guest" : (emailMap[u.user_id] ?? "—") }))
      .sort((a, b) => b.calls - a.calls);
  }

  return NextResponse.json({
    summary: { totalCalls, totalInputTokens, totalOutputTokens, totalCost, uniqueUsers, geminiCalls, stripeCalls },
    chartData,
    byUser: byUserList,
  });
}

function ms(interval: string): number {
  const map: Record<string, number> = {
    "1 day":    86_400_000,
    "7 days":   7  * 86_400_000,
    "30 days":  30 * 86_400_000,
    "90 days":  90 * 86_400_000,
    "365 days": 365 * 86_400_000,
  };
  return map[interval] ?? 7 * 86_400_000;
}

function bucketKey(d: Date, trunc: string): string {
  if (trunc === "hour") {
    return `${d.toISOString().slice(0, 13)}:00`;
  }
  if (trunc === "day") {
    return d.toISOString().slice(0, 10);
  }
  if (trunc === "week") {
    const day  = d.getDay();
    const diff = d.getDate() - day + (day === 0 ? -6 : 1);
    const mon  = new Date(d.setDate(diff));
    return mon.toISOString().slice(0, 10);
  }
  if (trunc === "month") {
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
  }
  return d.toISOString().slice(0, 10);
}
