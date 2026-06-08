// Copyright (c) 2024-2026 Gia-Kiet Bui. All Rights Reserved. — lingospark.us
import { NextResponse } from "next/server";
import { supabase } from "@/lib/supabase";

interface AnswerPayload {
  question_id: string;
  skill_area:  string;
  cefr_band:   string;
  is_correct:  boolean;
}

const VALID_SKILLS = ["vocabulary", "grammar", "listening"] as const;
const VALID_BANDS  = ["A1", "A2", "B1", "B2", "C1"] as const;
const NOT_LEARNED_QUESTION_ID_SUFFIX = "__not_learned";

export async function POST(req: Request) {
  if (!supabase) return NextResponse.json({ error: "Service unavailable" }, { status: 503 });

  const token = req.headers.get("authorization")?.replace("Bearer ", "") ?? "";
  if (!token) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { data: { user } } = await supabase.auth.getUser(token);
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const { session_id, answers } = await req.json();

    if (!session_id || !Array.isArray(answers) || answers.length === 0) {
      return NextResponse.json({ error: "Missing fields" }, { status: 400 });
    }

    // Validate the session belongs to this user
    const { data: session } = await supabase
      .from("assessment_sessions")
      .select("id")
      .eq("id", session_id)
      .eq("user_id", user.id)
      .single();

    if (!session) return NextResponse.json({ error: "Session not found" }, { status: 404 });

    // Validate and shape each answer row
    const rows = (answers as AnswerPayload[]).map(a => {
      const questionId = typeof a.question_id === "string" ? a.question_id.trim() : "";
      const baseQuestionId = questionId.endsWith(NOT_LEARNED_QUESTION_ID_SUFFIX)
        ? questionId.slice(0, -NOT_LEARNED_QUESTION_ID_SUFFIX.length)
        : questionId;

      if (
        !baseQuestionId ||
        !VALID_SKILLS.includes(a.skill_area as typeof VALID_SKILLS[number]) ||
        !VALID_BANDS.includes(a.cefr_band as typeof VALID_BANDS[number]) ||
        typeof a.is_correct !== "boolean"
      ) throw new Error("Invalid answer payload");

      return {
        session_id:  session_id,
        user_id:     user.id,
        question_id: questionId,
        skill_area:  a.skill_area,
        cefr_band:   a.cefr_band,
        is_correct:  a.is_correct,
      };
    });

    const { error: insertError } = await supabase.from("assessment_answers").insert(rows);
    if (insertError) return NextResponse.json({ error: "DB error" }, { status: 500 });

    // Update session totals — user_id guard matches the ownership check above
    const correct = rows.filter(r => r.is_correct).length;
    await supabase
      .from("assessment_sessions")
      .update({ total_asked: rows.length, total_correct: correct })
      .eq("id", session_id)
      .eq("user_id", user.id);

    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Bad request" }, { status: 400 });
  }
}
