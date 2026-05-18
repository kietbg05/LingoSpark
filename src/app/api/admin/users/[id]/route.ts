import { NextResponse } from "next/server";
import { verifyAdmin } from "@/lib/admin";
import { supabase } from "@/lib/supabase";

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const admin = await verifyAdmin(req.headers.get("authorization"));
  if (!admin) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  if (!supabase) return NextResponse.json({ error: "DB not configured" }, { status: 500 });

  const { id } = await params;

  const [
    { data: { user: authUser } },
    { data: sub },
    { data: usage },
    { data: lessons },
  ] = await Promise.all([
    supabase.auth.admin.getUserById(id),
    supabase.from("subscriptions").select("*").eq("user_id", id).single(),
    supabase.from("usage").select("*").eq("user_id", id).single(),
    supabase
      .from("user_lessons")
      .select("id, topic, level, duration, created_at")
      .eq("user_id", id)
      .order("created_at", { ascending: false })
      .limit(10),
  ]);

  if (!authUser) return NextResponse.json({ error: "User not found" }, { status: 404 });

  return NextResponse.json({ user: authUser, subscription: sub, usage, lessons: lessons ?? [] });
}
