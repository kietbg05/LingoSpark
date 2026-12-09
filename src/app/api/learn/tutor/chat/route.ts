// Copyright (c) 2024-2026 Gia-Kiet Bui. All Rights Reserved. - lingospark.us
import { NextResponse } from "next/server";
import { ratelimit } from "@/lib/ratelimit";
import { supabase } from "@/lib/supabase";
import {
  generateTutorReply,
  hasGeminiApiKey,
  TutorGeminiError,
} from "@/lib/learn/gemini";
import {
  buildTutorPrompt,
  type LearnerTutorProfile,
  type TutorPromptMessage,
} from "@/lib/learn/tutor-prompt";

const MAX_MESSAGE_CHARS = 2_000;
const HISTORY_LIMIT = 10;
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

interface TutorChatBody {
  thread_id?: string | null;
  message?: unknown;
}

export async function POST(req: Request) {
  if (!supabase) return NextResponse.json({ error: "Service unavailable" }, { status: 503 });

  const authHeader = req.headers.get("authorization");
  const token = authHeader?.startsWith("Bearer ") ? authHeader.slice(7) : null;
  if (!token) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { data: { user } } = await supabase.auth.getUser(token);
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  if (!hasGeminiApiKey()) {
    return NextResponse.json({ error: "AI tutor unavailable" }, { status: 503 });
  }

  if (ratelimit) {
    // Fail-open: if Redis is unreachable, skip rate limiting instead of crashing the route.
    const rl = await ratelimit.limit(user.id).catch((err) => {
      console.error("Rate limiter unavailable, skipping:", err);
      return null;
    });
    if (rl && !rl.success) {
      return NextResponse.json(
        { error: "rate_limit", limit: rl.limit, remaining: rl.remaining, reset: rl.reset },
        { status: 429 },
      );
    }
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Bad request" }, { status: 400 });
  }

  if (!isRecord(body)) return NextResponse.json({ error: "Bad request" }, { status: 400 });

  const message = normalizeMessage(body.message);
  if (!message) return NextResponse.json({ error: "Invalid message" }, { status: 400 });

  const requestedThreadId = body.thread_id ?? null;
  if (requestedThreadId !== null && !isUuid(requestedThreadId)) {
    return NextResponse.json({ error: "Invalid thread_id" }, { status: 400 });
  }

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

  let threadId = requestedThreadId;
  if (threadId) {
    const { data: thread, error: threadError } = await supabase
      .from("tutor_threads")
      .select("id")
      .eq("id", threadId)
      .eq("user_id", user.id)
      .single();

    if (threadError && threadError.code !== "PGRST116") {
      return NextResponse.json({ error: "DB error" }, { status: 500 });
    }

    if (!thread) return NextResponse.json({ error: "Thread not found" }, { status: 404 });
  } else {
    const { data: thread, error: createThreadError } = await supabase
      .from("tutor_threads")
      .insert({
        user_id: user.id,
        title: makeThreadTitle(message),
      })
      .select("id")
      .single();

    if (createThreadError || !thread) {
      return NextResponse.json({ error: "DB error" }, { status: 500 });
    }

    threadId = thread.id;
  }

  const { data: historyRows, error: historyError } = await supabase
    .from("tutor_messages")
    .select("role, content")
    .eq("thread_id", threadId)
    .eq("user_id", user.id)
    .order("created_at", { ascending: false })
    .limit(HISTORY_LIMIT);

  if (historyError) return NextResponse.json({ error: "DB error" }, { status: 500 });

  const history: TutorPromptMessage[] = (historyRows ?? [])
    .reverse()
    .map((row) => ({
      role: row.role === "assistant" ? "assistant" : "user",
      content: String(row.content ?? ""),
    }));

  const prompt = buildTutorPrompt({
    profile: profile as LearnerTutorProfile,
    message,
    history,
  });

  let reply: string;
  try {
    ({ reply } = await generateTutorReply({ prompt }));
  } catch (error) {
    const status = error instanceof TutorGeminiError && error.code === "timeout" ? 504 : 502;
    return NextResponse.json({ error: "AI tutor unavailable" }, { status });
  }

  const userCreatedAt = new Date().toISOString();
  const assistantCreatedAt = new Date(Date.now() + 1).toISOString();

  const { error: insertMessagesError } = await supabase
    .from("tutor_messages")
    .insert([
      {
        thread_id: threadId,
        user_id: user.id,
        role: "user",
        content: message,
        created_at: userCreatedAt,
      },
      {
        thread_id: threadId,
        user_id: user.id,
        role: "assistant",
        content: reply,
        created_at: assistantCreatedAt,
      },
    ]);

  if (insertMessagesError) return NextResponse.json({ error: "DB error" }, { status: 500 });

  await supabase
    .from("tutor_threads")
    .update({ updated_at: assistantCreatedAt })
    .eq("id", threadId)
    .eq("user_id", user.id);

  return NextResponse.json({
    thread_id: threadId,
    reply,
    created_at: assistantCreatedAt,
  });
}

function normalizeMessage(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const message = value
    .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, "")
    .trim();

  if (!message || message.length > MAX_MESSAGE_CHARS) return null;
  return message;
}

function isUuid(value: unknown): value is string {
  return typeof value === "string" && UUID_RE.test(value);
}

function isRecord(value: unknown): value is TutorChatBody {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function makeThreadTitle(message: string): string {
  return message.replace(/\s+/g, " ").slice(0, 80);
}
