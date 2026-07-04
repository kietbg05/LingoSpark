// Copyright (c) 2024-2026 Gia-Kiet Bui. All Rights Reserved. - lingospark.us
import { NextResponse } from "next/server";
import { supabase } from "@/lib/supabase";
import {
  calculateListeningScore,
  deriveListeningCEFR,
} from "@/lib/learn/listening-items";
import { getLearningProgressionDisplay } from "@/lib/learn/progression";

interface ListeningCompleteBody {
  session_id?: unknown;
}

export async function POST(req: Request) {
  if (!supabase) return NextResponse.json({ error: "Service unavailable" }, { status: 503 });

  const token = req.headers.get("authorization")?.replace("Bearer ", "") ?? "";
  if (!token) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { data: { user } } = await supabase.auth.getUser(token);
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const body = await req.json() as ListeningCompleteBody;
    const sessionId = typeof body.session_id === "string" ? body.session_id.trim() : "";

    if (!sessionId) {
      return NextResponse.json({ error: "Missing fields" }, { status: 400 });
    }

    const { data: session, error: sessionError } = await supabase
      .from("learner_listening_sessions")
      .select("id")
      .eq("id", sessionId)
      .eq("user_id", user.id)
      .single();

    if (sessionError && sessionError.code !== "PGRST116") {
      return NextResponse.json({ error: "DB error" }, { status: 500 });
    }
    if (!session) return NextResponse.json({ error: "Session not found" }, { status: 404 });

    const { data: answers, error: answersError } = await supabase
      .from("learner_listening_answers")
      .select("cefr_band, is_correct")
      .eq("session_id", sessionId)
      .eq("user_id", user.id);

    if (answersError) return NextResponse.json({ error: "DB error" }, { status: 500 });

    const savedAnswers = answers ?? [];
    const totalAsked = savedAnswers.length;
    const totalCorrect = savedAnswers.filter((answer) => answer.is_correct === true).length;
    const listeningScore = calculateListeningScore(totalAsked, totalCorrect);
    const listeningCEFR = deriveListeningCEFR(savedAnswers);
    const now = new Date().toISOString();

    const { error: sessionUpdateError } = await supabase
      .from("learner_listening_sessions")
      .update({
        status: "completed",
        total_asked: totalAsked,
        total_correct: totalCorrect,
        listening_cefr: listeningCEFR,
        listening_score: listeningScore,
        completed_at: now,
        updated_at: now,
      })
      .eq("id", sessionId)
      .eq("user_id", user.id);

    if (sessionUpdateError) return NextResponse.json({ error: "DB error" }, { status: 500 });

    const { error: profileError } = await supabase
      .from("learner_profiles")
      .upsert(
        {
          user_id: user.id,
          listening_cefr: listeningCEFR,
          listening_score: listeningScore,
          listening_updated_at: now,
        },
        { onConflict: "user_id", ignoreDuplicates: false }
      );

    if (profileError) return NextResponse.json({ error: "DB error" }, { status: 500 });

    return NextResponse.json({
      listening_cefr: listeningCEFR,
      levelDisplay: getLearningProgressionDisplay(listeningCEFR),
      listening_score: listeningScore,
      total_asked: totalAsked,
      total_correct: totalCorrect,
    });
  } catch {
    return NextResponse.json({ error: "Bad request" }, { status: 400 });
  }
}
