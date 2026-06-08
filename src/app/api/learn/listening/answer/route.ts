// Copyright (c) 2024-2026 Gia-Kiet Bui. All Rights Reserved. - lingospark.us
import { NextResponse } from "next/server";
import { supabase } from "@/lib/supabase";
import {
  getListeningItem,
  isValidSelectedIndex,
} from "@/lib/learn/listening-items";

interface ListeningAnswerBody {
  session_id?: unknown;
  item_id?: unknown;
  selected_index?: unknown;
}

export async function POST(req: Request) {
  if (!supabase) return NextResponse.json({ error: "Service unavailable" }, { status: 503 });

  const token = req.headers.get("authorization")?.replace("Bearer ", "") ?? "";
  if (!token) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { data: { user } } = await supabase.auth.getUser(token);
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const body = await req.json() as ListeningAnswerBody;
    const sessionId = typeof body.session_id === "string" ? body.session_id.trim() : "";
    const itemId = typeof body.item_id === "string" ? body.item_id.trim() : "";

    if (!sessionId || !itemId || !isValidSelectedIndex(body.selected_index)) {
      return NextResponse.json({ error: "Missing or invalid fields" }, { status: 400 });
    }

    const item = getListeningItem(itemId);
    if (!item) return NextResponse.json({ error: "Item not found" }, { status: 404 });

    const { data: session, error: sessionError } = await supabase
      .from("learner_listening_sessions")
      .select("id, status")
      .eq("id", sessionId)
      .eq("user_id", user.id)
      .single();

    if (sessionError && sessionError.code !== "PGRST116") {
      return NextResponse.json({ error: "DB error" }, { status: 500 });
    }
    if (!session) return NextResponse.json({ error: "Session not found" }, { status: 404 });
    if (session.status !== "in_progress") {
      return NextResponse.json({ error: "Session is not in progress" }, { status: 409 });
    }

    const selectedIndex = body.selected_index;
    const isCorrect = selectedIndex === item.correctIndex;
    const now = new Date().toISOString();

    const { error: insertError } = await supabase
      .from("learner_listening_answers")
      .insert({
        session_id: sessionId,
        user_id: user.id,
        item_id: item.id,
        cefr_band: item.cefrBand,
        is_correct: isCorrect,
        answered_at: now,
      });

    if (insertError?.code === "23505") {
      return NextResponse.json({ error: "Item already answered" }, { status: 409 });
    }
    if (insertError) return NextResponse.json({ error: "DB error" }, { status: 500 });

    const { data: answers, error: answersError } = await supabase
      .from("learner_listening_answers")
      .select("is_correct")
      .eq("session_id", sessionId)
      .eq("user_id", user.id);

    if (answersError) return NextResponse.json({ error: "DB error" }, { status: 500 });

    const totalAsked = answers?.length ?? 0;
    const totalCorrect = (answers ?? []).filter((answer) => answer.is_correct === true).length;

    const { error: updateError } = await supabase
      .from("learner_listening_sessions")
      .update({
        total_asked: totalAsked,
        total_correct: totalCorrect,
        updated_at: now,
      })
      .eq("id", sessionId)
      .eq("user_id", user.id);

    if (updateError) return NextResponse.json({ error: "DB error" }, { status: 500 });

    return NextResponse.json({
      ok: true,
      is_correct: isCorrect,
      total_asked: totalAsked,
      total_correct: totalCorrect,
    });
  } catch {
    return NextResponse.json({ error: "Bad request" }, { status: 400 });
  }
}
