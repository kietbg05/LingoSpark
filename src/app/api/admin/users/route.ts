import { NextResponse } from "next/server";
import { verifyAdmin } from "@/lib/admin";
import { supabase } from "@/lib/supabase";

export async function GET(req: Request) {
  const admin = await verifyAdmin(req.headers.get("authorization"));
  if (!admin) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  if (!supabase) return NextResponse.json({ error: "DB not configured" }, { status: 500 });

  const [
    { data: { users: authUsers } },
    { data: subs },
    { data: usageRows },
    { data: lessonCounts },
  ] = await Promise.all([
    supabase.auth.admin.listUsers({ perPage: 1000 }),
    supabase.from("subscriptions").select("user_id, stripe_customer_id, status, plan, current_period_end, updated_at"),
    supabase.from("usage").select("user_id, count, reset_at"),
    supabase.from("user_lessons").select("user_id"),
  ]);

  const subMap    = Object.fromEntries((subs    ?? []).map((s) => [s.user_id, s]));
  const usageMap  = Object.fromEntries((usageRows ?? []).map((u) => [u.user_id, u]));

  const lessonCountMap: Record<string, number> = {};
  for (const row of lessonCounts ?? []) {
    lessonCountMap[row.user_id] = (lessonCountMap[row.user_id] ?? 0) + 1;
  }

  const users = (authUsers ?? []).map((u) => ({
    id:           u.id,
    email:        u.email ?? "—",
    created_at:   u.created_at,
    last_sign_in: u.last_sign_in_at ?? null,
    subscription: subMap[u.id] ?? null,
    usage:        usageMap[u.id] ?? null,
    lesson_count: lessonCountMap[u.id] ?? 0,
  }));

  // Sort: active subs first, then by signup date desc
  users.sort((a, b) => {
    const aActive = a.subscription?.status === "active" ? 1 : 0;
    const bActive = b.subscription?.status === "active" ? 1 : 0;
    if (bActive !== aActive) return bActive - aActive;
    return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
  });

  return NextResponse.json({ users });
}
