// Copyright (c) 2024-2026 Gia-Kiet Bui. All Rights Reserved. — lingospark.us
import { NextResponse } from "next/server";
import { supabase } from "@/lib/supabase";
import { getLearningProgressionDisplay } from "@/lib/learn/progression";

const VALID_BANDS = ["A1", "A2", "B1", "B2", "C1"] as const;

export async function POST(req: Request) {
  if (!supabase) return NextResponse.json({ error: "Service unavailable" }, { status: 503 });

  const token = req.headers.get("authorization")?.replace("Bearer ", "") ?? "";
  if (!token) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { data: { user } } = await supabase.auth.getUser(token);
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const { session_id, cefr_result } = await req.json();

    if (!session_id || !VALID_BANDS.includes(cefr_result)) {
      return NextResponse.json({ error: "Missing or invalid fields" }, { status: 400 });
    }

    // Confirm session belongs to this user
    const { data: session } = await supabase
      .from("assessment_sessions")
      .select("id")
      .eq("id", session_id)
      .eq("user_id", user.id)
      .single();

    if (!session) return NextResponse.json({ error: "Session not found" }, { status: 404 });

    // Close session
    const { error: sessionError } = await supabase
      .from("assessment_sessions")
      .update({
        status:       "completed",
        cefr_result,
        completed_at: new Date().toISOString(),
      })
      .eq("id", session_id);

    if (sessionError) return NextResponse.json({ error: "DB error" }, { status: 500 });

    // Update or create learner profile with new CEFR level
    const { error: profileError } = await supabase
      .from("learner_profiles")
      .upsert(
        {
          user_id:     user.id,
          cefr_level:  cefr_result,
          updated_at:  new Date().toISOString(),
        },
        { onConflict: "user_id", ignoreDuplicates: false }
      );

    if (profileError) return NextResponse.json({ error: "DB error" }, { status: 500 });

    return NextResponse.json({
      cefr_result,
      levelDisplay: getLearningProgressionDisplay(cefr_result),
    });
  } catch {
    return NextResponse.json({ error: "Bad request" }, { status: 400 });
  }
}
