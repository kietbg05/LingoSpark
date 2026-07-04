// Copyright (c) 2024-2026 Gia-Kiet Bui. All Rights Reserved. - lingospark.us
import { NextResponse } from "next/server";
import { supabase } from "@/lib/supabase";
import {
  getPronunciationItemMetadata,
  isPronunciationPracticeLevel,
} from "@/lib/learn/pronunciation-items";
import { getLearningProgressionDisplay } from "@/lib/learn/progression";

export async function POST(req: Request) {
  if (!supabase) return NextResponse.json({ error: "Service unavailable" }, { status: 503 });

  const token = req.headers.get("authorization")?.replace("Bearer ", "") ?? "";
  if (!token) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { data: { user } } = await supabase.auth.getUser(token);
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const { data: profile, error: profileError } = await supabase
      .from("learner_profiles")
      .select("cefr_level, onboarded_at")
      .eq("user_id", user.id)
      .single();

    if (profileError && profileError.code !== "PGRST116") {
      return NextResponse.json({ error: "DB error" }, { status: 500 });
    }

    if (!profile?.onboarded_at) {
      return NextResponse.json({ error: "Onboarding required" }, { status: 412 });
    }

    if (!isPronunciationPracticeLevel(profile.cefr_level)) {
      return NextResponse.json({ error: "Pronunciation practice is for early-step learners" }, { status: 403 });
    }

    const now = new Date().toISOString();

    await supabase
      .from("learner_pronunciation_sessions")
      .update({ status: "abandoned", updated_at: now })
      .eq("user_id", user.id)
      .eq("status", "in_progress");

    const { data, error } = await supabase
      .from("learner_pronunciation_sessions")
      .insert({ user_id: user.id, status: "in_progress", updated_at: now })
      .select("id")
      .single();

    if (error || !data) return NextResponse.json({ error: "DB error" }, { status: 500 });

    return NextResponse.json({
      session_id: data.id,
      cefr_level: profile.cefr_level,
      levelDisplay: getLearningProgressionDisplay(profile.cefr_level),
      items: getPronunciationItemMetadata(profile.cefr_level),
    });
  } catch {
    return NextResponse.json({ error: "Bad request" }, { status: 400 });
  }
}
