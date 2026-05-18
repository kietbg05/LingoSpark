import { NextResponse } from "next/server";
import { verifyAdmin } from "@/lib/admin";
import { supabase } from "@/lib/supabase";

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const admin = await verifyAdmin(req.headers.get("authorization"));
  if (!admin) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  if (!supabase) return NextResponse.json({ error: "DB not configured" }, { status: 500 });

  const { id } = await params;

  // Try as user_lessons.id first to get material_id, then fetch material content
  const { data: lesson } = await supabase
    .from("user_lessons")
    .select("id, user_id, topic, level, duration, session_type, tone, material_id, created_at")
    .eq("id", id)
    .single();

  if (!lesson) return NextResponse.json({ error: "Lesson not found" }, { status: 404 });

  let content = null;
  if (lesson.material_id) {
    const { data: material } = await supabase
      .from("materials")
      .select("content")
      .eq("id", lesson.material_id)
      .single();
    content = material?.content ?? null;
  }

  return NextResponse.json({ lesson, content });
}
