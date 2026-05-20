import { NextResponse } from "next/server";
import { verifyAdmin } from "@/lib/admin";
import { supabase } from "@/lib/supabase";

export async function GET(req: Request) {
  const admin = await verifyAdmin(req.headers.get("authorization"));
  if (!admin) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  if (!supabase) return NextResponse.json({ error: "DB not configured" }, { status: 500 });

  const url     = new URL(req.url);
  const page    = Math.max(0, Number(url.searchParams.get("page") ?? "0"));
  const limit   = 50;
  const apiType = url.searchParams.get("api_type") ?? "all";

  let query = supabase
    .from("api_usage_logs")
    .select("*", { count: "exact" })
    .order("created_at", { ascending: false })
    .range(page * limit, (page + 1) * limit - 1);

  if (apiType !== "all") query = query.eq("api_type", apiType);

  const { data: logs, count } = await query;

  // Enrich with user emails — fetch only users that appear in current page
  // (avoids the 1000-user cap and reduces memory footprint at scale)
  const userIds = Array.from(new Set((logs ?? []).map(l => l.user_id).filter(Boolean))) as string[];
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

  const enriched = (logs ?? []).map(l => ({
    ...l,
    topic: l.topic_preview ?? l.topic,
    email: l.user_id ? (emailMap[l.user_id] ?? "—") : "Guest",
  }));

  return NextResponse.json({
    logs:     enriched,
    total:    count ?? 0,
    page,
    has_more: (page + 1) * limit < (count ?? 0),
  });
}
