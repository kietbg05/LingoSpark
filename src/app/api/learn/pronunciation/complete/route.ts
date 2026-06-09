// Copyright (c) 2024-2026 Gia-Kiet Bui. All Rights Reserved. - lingospark.us
import { NextResponse } from "next/server";
import { supabase } from "@/lib/supabase";
import { calculatePronunciationReadinessScore } from "@/lib/learn/pronunciation-items";

interface PronunciationCompleteBody {
  session_id?: unknown;
}

export async function POST(req: Request) {
  if (!supabase) return NextResponse.json({ error: "Service unavailable" }, { status: 503 });

  const token = req.headers.get("authorization")?.replace("Bearer ", "") ?? "";
  if (!token) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { data: { user } } = await supabase.auth.getUser(token);
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const body = await req.json() as PronunciationCompleteBody;
    const sessionId = typeof body.session_id === "string" ? body.session_id.trim() : "";

    if (!sessionId) {
      return NextResponse.json({ error: "Missing fields" }, { status: 400 });
    }

    const { data: session, error: sessionError } = await supabase
      .from("learner_pronunciation_sessions")
      .select("id")
      .eq("id", sessionId)
      .eq("user_id", user.id)
      .single();

    if (sessionError && sessionError.code !== "PGRST116") {
      return NextResponse.json({ error: "DB error" }, { status: 500 });
    }
    if (!session) return NextResponse.json({ error: "Session not found" }, { status: 404 });

    const { data: attempts, error: attemptsError } = await supabase
      .from("learner_pronunciation_attempts")
      .select("self_rating")
      .eq("session_id", sessionId)
      .eq("user_id", user.id);

    if (attemptsError) return NextResponse.json({ error: "DB error" }, { status: 500 });

    const savedAttempts = attempts ?? [];
    const totalItems = savedAttempts.length;
    const totalRating = savedAttempts.reduce((sum, attempt) => sum + Number(attempt.self_rating ?? 0), 0);
    const readinessScore = calculatePronunciationReadinessScore(savedAttempts);
    const now = new Date().toISOString();

    const { error: sessionUpdateError } = await supabase
      .from("learner_pronunciation_sessions")
      .update({
        status: "completed",
        total_items: totalItems,
        total_rating: totalRating,
        readiness_score: readinessScore,
        completed_at: now,
        updated_at: now,
      })
      .eq("id", sessionId)
      .eq("user_id", user.id);

    if (sessionUpdateError) return NextResponse.json({ error: "DB error" }, { status: 500 });

    const { error: profileError } = await supabase
      .from("learner_profiles")
      .update({
        pronunciation_readiness_score: readinessScore,
        pronunciation_readiness_updated_at: now,
      })
      .eq("user_id", user.id);

    if (profileError) return NextResponse.json({ error: "DB error" }, { status: 500 });

    return NextResponse.json({
      readiness_score: readinessScore,
      total_items: totalItems,
      total_rating: totalRating,
    });
  } catch {
    return NextResponse.json({ error: "Bad request" }, { status: 400 });
  }
}
