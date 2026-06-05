// Copyright (c) 2024-2026 Gia-Kiet Bui. All Rights Reserved. — lingospark.us
import { NextResponse } from "next/server";
import { supabase } from "@/lib/supabase";

export async function POST(req: Request) {
  if (!supabase) return NextResponse.json({ error: "Service unavailable" }, { status: 503 });

  const token = req.headers.get("authorization")?.replace("Bearer ", "") ?? "";
  if (!token) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { data: { user } } = await supabase.auth.getUser(token);
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    // Abandon any existing in_progress session so retakes work cleanly
    await supabase
      .from("assessment_sessions")
      .update({ status: "abandoned" })
      .eq("user_id", user.id)
      .eq("status", "in_progress");

    const { data, error } = await supabase
      .from("assessment_sessions")
      .insert({ user_id: user.id, status: "in_progress" })
      .select("id")
      .single();

    if (error || !data) return NextResponse.json({ error: "DB error" }, { status: 500 });
    return NextResponse.json({ session_id: data.id });
  } catch {
    return NextResponse.json({ error: "Bad request" }, { status: 400 });
  }
}
