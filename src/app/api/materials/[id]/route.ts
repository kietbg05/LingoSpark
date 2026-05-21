import { NextResponse } from "next/server";
import { supabase } from "@/lib/supabase";
import { sanitizeContent } from "@/lib/sanitizeContent";

const VALID_LEVELS = ["CEFR A1 Beginner", "CEFR A2 Beginner", "CEFR B1 Intermediate", "CEFR B2 Upper Intermediate", "CEFR C1 Advanced"] as const;
const VALID_DURATIONS = ["60 mins", "90 mins"] as const;
const VALID_SESSION_TYPES = ["Group Discussion", "1-on-1 Tutoring"] as const;
const VALID_TONES = ["Standard", "Humorous", "Business/Corporate", "Academic"] as const;
const VALID_LANGUAGES = ["English", "Vietnamese"] as const;

type Language = typeof VALID_LANGUAGES[number];
type LessonContent = {
  topic: string;
  intro: string;
  ice_breakers: string[];
  vocabulary: { word: string; tone_name?: string; meaning: string; example?: string }[];
  tone_practice?: { base: string; pairs: { word: string; tone: string; meaning: string }[] }[];
  idioms: { idiom: string; meaning: string; example?: string }[];
  discussion_questions: string[];
  role_play: { scenario: string; roles: string[] };
};

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!supabase) return NextResponse.json({ error: "DB not configured" }, { status: 500 });

  const authHeader = req.headers.get("authorization");
  const token = authHeader?.startsWith("Bearer ") ? authHeader.slice(7) : null;
  if (!token) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { data: { user }, error: userError } = await supabase.auth.getUser(token);
  if (userError || !user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await params;
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id)) {
    return NextResponse.json({ error: "Invalid lesson id" }, { status: 400 });
  }

  const body = await req.json().catch(() => null);
  if (!body || typeof body !== "object") {
    return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
  }

  const level = validOrDefault(body.level, VALID_LEVELS, "CEFR B1 Intermediate");
  const duration = validOrDefault(body.duration, VALID_DURATIONS, "60 mins");
  const sessionType = validOrDefault(body.sessionType, VALID_SESSION_TYPES, "Group Discussion");
  const tone = validOrDefault(body.tone, VALID_TONES, "Standard");
  const language = validOrDefault(body.language, VALID_LANGUAGES, "English") as Language;
  const content = sanitizeContent(body.content) as LessonContent;

  try {
    validateLessonForSave(content, language);
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || "Invalid lesson content" }, { status: 400 });
  }

  const { data: lessons, error: ownerError } = await supabase
    .from("user_lessons")
    .select("id")
    .eq("user_id", user.id)
    .eq("material_id", id)
    .limit(1);

  if (ownerError) {
    console.error("Lesson ownership check failed:", ownerError);
    return NextResponse.json({ error: "Could not verify lesson ownership" }, { status: 500 });
  }
  const lesson = lessons?.[0];
  if (!lesson) {
    return NextResponse.json({ error: "Only the lesson owner can save changes" }, { status: 403 });
  }

  const topic = makeLessonTitle(content.topic, body.topic);

  const { error: materialError } = await supabase
    .from("materials")
    .update({
      content,
      level,
      duration,
      session_type: sessionType,
      tone,
      language,
    })
    .eq("id", id);

  if (materialError) {
    console.error("Material update failed:", materialError);
    return NextResponse.json({ error: "Could not save lesson" }, { status: 500 });
  }

  const { error: historyError } = await supabase
    .from("user_lessons")
    .update({
      topic,
      level,
      duration,
      session_type: sessionType,
      tone,
      language,
    })
    .eq("id", lesson.id)
    .eq("user_id", user.id);

  if (historyError) {
    console.error("Lesson history update failed:", historyError);
  }

  return NextResponse.json({
    id,
    content,
    topic,
    level,
    duration,
    sessionType,
    tone,
    language,
    saved: true,
  });
}

function validOrDefault<T extends readonly string[]>(value: unknown, valid: T, fallback: T[number]): T[number] {
  return valid.includes(value as T[number]) ? value as T[number] : fallback;
}

function makeLessonTitle(contentTopic: unknown, fallback: unknown): string {
  const raw =
    typeof contentTopic === "string" && contentTopic.trim()
      ? contentTopic
      : typeof fallback === "string"
        ? fallback
        : "Untitled lesson";
  return raw.replace(/\s+/g, " ").trim().slice(0, 200);
}

function validateLessonForSave(content: LessonContent, language: Language): void {
  const serializedSize = JSON.stringify(content).length;
  if (serializedSize > 50_000) throw new Error("Lesson content is too large");
  if (!content.intro?.trim()) throw new Error("Lesson is missing intro");
  if (content.ice_breakers.length < 3) throw new Error("Lesson is missing ice breakers");
  if (content.vocabulary.length < 3 || content.vocabulary.length > 7) throw new Error("Vocabulary must have 3 to 7 items");
  if (content.vocabulary.some(item => !item.word.trim() || !item.meaning.trim() || !item.example?.trim())) {
    throw new Error("Vocabulary items are incomplete");
  }
  if (content.idioms.length < 3) throw new Error("Lesson is missing useful phrases");
  if (content.idioms.some(item => !item.idiom.trim() || !item.meaning.trim() || !item.example?.trim())) {
    throw new Error("Useful phrase items are incomplete");
  }
  if (content.discussion_questions.length < 3) throw new Error("Lesson is missing discussion questions");
  if (!content.role_play?.scenario?.trim() || content.role_play.roles.length < 2) {
    throw new Error("Lesson is missing role play");
  }
  if (language === "Vietnamese") validateVietnameseOnly(content);
  else validateEnglishOnly(content);
}

function validateVietnameseOnly(content: LessonContent): void {
  const text = lessonText(content);
  const vietnameseChars = text.match(/[ăâđêôơưáàảãạấầẩẫậắằẳẵặéèẻẽẹếềểễệíìỉĩịóòỏõọốồổỗộớờởỡợúùủũụứừửữựýỳỷỹỵ]/gi)?.length ?? 0;
  if (vietnameseChars < 8) throw new Error("Vietnamese lesson is not Vietnamese enough");
  const englishLeakPattern = /\b(teacher|student|tutor|discussion|question|role play|scenario|meaning|example|vocabulary|ice breaker|warm[- ]?up|pronunciation|translate|translation)\b/i;
  if (englishLeakPattern.test(text)) throw new Error("Vietnamese lesson contains English UI/content words");
}

function validateEnglishOnly(content: LessonContent): void {
  const text = lessonText(content);
  const vietnameseChars = text.match(/[ăâđêôơưáàảãạấầẩẫậắằẳẵặéèẻẽẹếềểễệíìỉĩịóòỏõọốồổỗộớờởỡợúùủũụứừửữựýỳỷỹỵ]/gi)?.length ?? 0;
  if (vietnameseChars > 5) throw new Error("English lesson contains Vietnamese text");
}

function lessonText(content: LessonContent): string {
  return [
    content.topic,
    content.intro,
    ...content.ice_breakers,
    ...content.vocabulary.flatMap(v => [v.word, v.tone_name ?? "", v.meaning, v.example ?? ""]),
    ...(content.tone_practice ?? []).flatMap(item => [
      item.base,
      ...item.pairs.flatMap(pair => [pair.word, pair.tone, pair.meaning]),
    ]),
    ...content.idioms.flatMap(i => [i.idiom, i.meaning, i.example ?? ""]),
    ...content.discussion_questions,
    content.role_play.scenario,
    ...content.role_play.roles,
  ].join(" ");
}
