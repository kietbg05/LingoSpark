// Copyright (c) 2024-2026 Gia-Kiet Bui. All Rights Reserved. - lingospark.us
import { NextResponse } from "next/server";
import { supabase } from "@/lib/supabase";
import {
  calculatePronunciationReadinessScore,
  getPronunciationItem,
  getPronunciationItemMetadata,
  isValidSelfRating,
} from "@/lib/learn/pronunciation-items";

interface PronunciationAnswerBody {
  session_id?: unknown;
  item_id?: unknown;
  self_rating?: unknown;
}

export async function POST(req: Request) {
  if (!supabase) return NextResponse.json({ error: "Service unavailable" }, { status: 503 });

  const token = req.headers.get("authorization")?.replace("Bearer ", "") ?? "";
  if (!token) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { data: { user } } = await supabase.auth.getUser(token);
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const body = await req.json() as PronunciationAnswerBody;
    const sessionId = typeof body.session_id === "string" ? body.session_id.trim() : "";
    const itemId = typeof body.item_id === "string" ? body.item_id.trim() : "";

    if (!sessionId || !itemId || !isValidSelfRating(body.self_rating)) {
      return NextResponse.json({ error: "Missing or invalid fields" }, { status: 400 });
    }

    const item = getPronunciationItem(itemId);
    if (!item) return NextResponse.json({ error: "Item not found" }, { status: 404 });

    const { data: profile, error: profileError } = await supabase
      .from("learner_profiles")
      .select("cefr_level")
      .eq("user_id", user.id)
      .single();

    if (profileError && profileError.code !== "PGRST116") {
      return NextResponse.json({ error: "DB error" }, { status: 500 });
    }
    if (!profile || typeof profile.cefr_level !== "string") {
      return NextResponse.json({ error: "Pronunciation practice is not available" }, { status: 403 });
    }

    const allowedItems = getPronunciationItemMetadata(profile.cefr_level);
    if (!allowedItems.some((allowedItem) => allowedItem.id === item.id)) {
      return NextResponse.json({ error: "Item is not allowed for this learner" }, { status: 403 });
    }

    const { data: session, error: sessionError } = await supabase
      .from("learner_pronunciation_sessions")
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

    const selfRating = body.self_rating;
    const now = new Date().toISOString();

    const { error: insertError } = await supabase
      .from("learner_pronunciation_attempts")
      .insert({
        session_id: sessionId,
        user_id: user.id,
        item_id: item.id,
        cefr_band: item.cefrBand,
        phrase_text: item.phrase,
        focus_text: item.focus,
        self_rating: selfRating,
        answered_at: now,
      });

    if (insertError?.code === "23505") {
      return NextResponse.json({ error: "Item already answered" }, { status: 409 });
    }
    if (insertError) return NextResponse.json({ error: "DB error" }, { status: 500 });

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

    const { error: updateError } = await supabase
      .from("learner_pronunciation_sessions")
      .update({
        total_items: totalItems,
        total_rating: totalRating,
        readiness_score: readinessScore,
        updated_at: now,
      })
      .eq("id", sessionId)
      .eq("user_id", user.id);

    if (updateError) return NextResponse.json({ error: "DB error" }, { status: 500 });

    return NextResponse.json({
      ok: true,
      self_rating: selfRating,
      total_items: totalItems,
      total_rating: totalRating,
      readiness_score: readinessScore,
    });
  } catch {
    return NextResponse.json({ error: "Bad request" }, { status: 400 });
  }
}
