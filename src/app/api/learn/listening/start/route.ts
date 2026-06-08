// Copyright (c) 2024-2026 Gia-Kiet Bui. All Rights Reserved. - lingospark.us
import { NextResponse } from "next/server";
import { supabase } from "@/lib/supabase";
import { getListeningItemMetadata } from "@/lib/learn/listening-items";

export async function POST(req: Request) {
  if (!supabase) return NextResponse.json({ error: "Service unavailable" }, { status: 503 });

  const token = req.headers.get("authorization")?.replace("Bearer ", "") ?? "";
  if (!token) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { data: { user } } = await supabase.auth.getUser(token);
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const now = new Date().toISOString();

    await supabase
      .from("learner_listening_sessions")
      .update({ status: "abandoned", updated_at: now })
      .eq("user_id", user.id)
      .eq("status", "in_progress");

    const { data, error } = await supabase
      .from("learner_listening_sessions")
      .insert({ user_id: user.id, status: "in_progress", updated_at: now })
      .select("id")
      .single();

    if (error || !data) return NextResponse.json({ error: "DB error" }, { status: 500 });

    return NextResponse.json({
      session_id: data.id,
      items: getListeningItemMetadata(),
    });
  } catch {
    return NextResponse.json({ error: "Bad request" }, { status: 400 });
  }
}
