// Copyright (c) 2024-2026 Gia-Kiet Bui. All Rights Reserved. — lingospark.us
import { NextResponse } from "next/server";
import { GoogleGenerativeAI } from "@google/generative-ai";
import { sanitizeContent } from "@/lib/sanitizeContent";
import { ratelimit } from "@/lib/ratelimit";
import { DEFAULT_INTERNAL_LESSON_LEVEL, normalizeLessonLevelForApi } from "@/lib/lesson-levels";

export const maxDuration = 45;

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY!);
const GEMINI_MODEL = process.env.GEMINI_MODEL ?? "gemini-3.5-flash-lite";
const GEMINI_TIMEOUT_MS = 25_000;

const VALID_SECTIONS = ["vocabulary", "discussion_questions", "idioms", "simplify", "natural_examples"] as const;
const VALID_LANGUAGES = ["English", "Vietnamese"] as const;

type Section = typeof VALID_SECTIONS[number];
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

class RegenerateError extends Error {
  constructor(message: string, public status = 500) {
    super(message);
    this.name = "RegenerateError";
  }
}

export async function POST(req: Request) {
  try {
    if (ratelimit) {
      const ip =
        req.headers.get("x-forwarded-for")?.split(",")[0].trim() ??
        req.headers.get("x-real-ip") ??
        "anonymous";
      // Fail-open: if Redis is unreachable, skip rate limiting instead of crashing the route.
      const rl = await ratelimit.limit(`regen:${ip}`).catch((err) => {
        console.error("Rate limiter unavailable, skipping:", err);
        return null;
      });
      if (rl && !rl.success) {
        return NextResponse.json({ error: "rate_limit", limit: rl.limit, remaining: rl.remaining, reset: rl.reset }, { status: 429 });
      }
    }

    const body = await req.json();
    const section = body.section as Section;
    const language = body.language as Language;
    if (!VALID_SECTIONS.includes(section)) {
      return NextResponse.json({ error: "Invalid section" }, { status: 400 });
    }
    if (!VALID_LANGUAGES.includes(language)) {
      return NextResponse.json({ error: "Invalid language" }, { status: 400 });
    }

    const content = sanitizeContent(body.content) as LessonContent;
    validateBaseLesson(content, language, false);

    const topic = sanitizeInputForPrompt(body.topic ?? content.topic ?? "Untitled lesson", 200);
    const level = sanitizeInputForPrompt(
      normalizeLessonLevelForApi(body.level) ?? DEFAULT_INTERNAL_LESSON_LEVEL,
      80
    );
    const duration = sanitizeInputForPrompt(body.duration ?? "60 mins", 40);
    const sessionType = sanitizeInputForPrompt(body.sessionType ?? "Group Discussion", 80);
    const tone = sanitizeInputForPrompt(body.tone ?? "Standard", 80);
    const prompt = buildRegeneratePrompt({ content, section, topic, level, duration, sessionType, tone, language });

    const model = genAI.getGenerativeModel({
      model: GEMINI_MODEL,
      generationConfig: { maxOutputTokens: section === "simplify" ? 8192 : 4096 },
    });
    const result = await withTimeout(
      model.generateContent(prompt),
      GEMINI_TIMEOUT_MS,
      new RegenerateError("AI is taking too long. Please try again.", 504)
    );
    const patch = parsePatch(result.response.text(), section);
    const updated = applyPatch(content, section, patch);
    validateBaseLesson(updated, language, true);
    validatePatch(updated, section, language);

    return NextResponse.json({ section, patch, content: updated });
  } catch (err: any) {
    console.error("Regenerate section error:", err);
    const status = err instanceof RegenerateError ? err.status : 500;
    return NextResponse.json(
      { error: err?.message || "Could not regenerate this section. Please try again." },
      { status }
    );
  }
}

function buildRegeneratePrompt(params: {
  content: LessonContent;
  section: Section;
  topic: string;
  level: string;
  duration: string;
  sessionType: string;
  tone: string;
  language: Language;
}): string {
  const { content, section, topic, level, duration, sessionType, tone, language } = params;
  const isVietnamese = language === "Vietnamese";
  const lessonJson = sanitizeInputForPrompt(JSON.stringify(content), 12000);
  const languageRules = isVietnamese
    ? `Write all user-facing values in Vietnamese only. Do not include English translations or English UI words. Useful phrase examples must sound natural and learner-friendly.`
    : `Write all user-facing values in English only. Do not include Vietnamese translations. Examples must sound spoken and classroom-ready, not essay-like.`;
  const sectionInstruction: Record<Section, string> = {
    vocabulary: isVietnamese
      ? `Return only a JSON array of 3 to 7 Vietnamese vocabulary objects with "word", "tone_name", "meaning", and "example". Choose practical words students can reuse in this lesson.`
      : `Return only a JSON array of 3 to 7 vocabulary objects with "word", "meaning", and "example". Choose practical words students can reuse in discussion or role play.`,
    discussion_questions: `Return only a JSON array of 5 specific discussion questions ordered from easier personal experience to deeper opinion or problem-solving. Avoid generic questions.`,
    idioms: isVietnamese
      ? `Return only a JSON array of at least 3 useful Vietnamese idioms, common expressions, or fixed phrases using "idiom", "meaning", and "example". Prefer common phrases learners can actually say.`
      : `Return only a JSON array of 3 to 5 idioms, phrasal verbs, or fixed expressions using "idiom", "meaning", and "example". Prefer expressions that fit the topic and level.`,
    simplify: `Return the full lesson as one raw JSON object with the same schema. Make wording simpler while preserving all required sections and the original teaching purpose.`,
    natural_examples: `Return only a JSON object with keys "vocabulary" and "idioms". Keep the same words/phrases, but rewrite only the examples so they are natural, spoken, and easy to use in class.`,
  };

  return `
You are improving an existing LingoSpark lesson for a teacher.
Topic: ${topic}
Level: ${level}
Duration: ${duration}
Session type: ${sessionType}
Tone: ${tone}
Language: ${language}

${languageRules}
Keep the lesson schema compatible with the current app.
Do not add markdown or explanations outside JSON.

Current lesson JSON:
${lessonJson}

Task:
${sectionInstruction[section]}
`;
}

function parsePatch(raw: string, section: Section): unknown {
  let json = raw.replace(/```json/gi, "").replace(/```/g, "").trim();
  const start = section === "simplify" || section === "natural_examples" ? json.indexOf("{") : json.indexOf("[");
  const end = section === "simplify" || section === "natural_examples" ? json.lastIndexOf("}") : json.lastIndexOf("]");
  if (start === -1 || end < start) throw new RegenerateError("AI returned an unexpected format.", 500);
  json = json.slice(start, end + 1).replace(/,\s*([}\]])/g, "$1");
  return JSON.parse(json);
}

function applyPatch(content: LessonContent, section: Section, patch: unknown): LessonContent {
  const updated = structuredClone(content) as LessonContent;
  if (section === "simplify") {
    return sanitizeContent(patch) as LessonContent;
  }
  if (section === "natural_examples") {
    if (typeof patch !== "object" || patch === null || Array.isArray(patch)) {
      throw new RegenerateError("AI returned an unexpected format.", 500);
    }
    const p = patch as Partial<LessonContent>;
    updated.vocabulary = mergeVocabularyExamples(updated.vocabulary, Array.isArray(p.vocabulary) ? p.vocabulary : []);
    updated.idioms = mergeIdiomExamples(updated.idioms, Array.isArray(p.idioms) ? p.idioms : []);
    return updated;
  }
  if (!Array.isArray(patch)) throw new RegenerateError("AI returned an unexpected format.", 500);
  if (section === "vocabulary") updated.vocabulary = patch as LessonContent["vocabulary"];
  if (section === "discussion_questions") updated.discussion_questions = patch.filter((item): item is string => typeof item === "string");
  if (section === "idioms") updated.idioms = patch as LessonContent["idioms"];
  return sanitizeContent(updated) as LessonContent;
}

function mergeVocabularyExamples(current: LessonContent["vocabulary"], next: unknown[]): LessonContent["vocabulary"] {
  return current.map((item, index) => {
    const replacement = next[index] as Partial<LessonContent["vocabulary"][number]> | undefined;
    return { ...item, example: typeof replacement?.example === "string" ? replacement.example : item.example };
  });
}

function mergeIdiomExamples(current: LessonContent["idioms"], next: unknown[]): LessonContent["idioms"] {
  return current.map((item, index) => {
    const replacement = next[index] as Partial<LessonContent["idioms"][number]> | undefined;
    return { ...item, example: typeof replacement?.example === "string" ? replacement.example : item.example };
  });
}

function validatePatch(content: LessonContent, section: Section, language: Language): void {
  if (section === "vocabulary" && (content.vocabulary.length < 3 || content.vocabulary.length > 7)) {
    throw new RegenerateError("Vocabulary must have 3 to 7 items.", 500);
  }
  if (section === "discussion_questions" && content.discussion_questions.length < 3) {
    throw new RegenerateError("Discussion questions are incomplete.", 500);
  }
  if (section === "idioms" && content.idioms.length < 3) {
    throw new RegenerateError("Useful phrases are incomplete.", 500);
  }
  if (language === "Vietnamese") validateVietnameseOnly(content);
  else validateEnglishOnly(content);
}

function validateBaseLesson(content: LessonContent, language: Language, checkLanguage = true): void {
  if (!content.intro?.trim()) throw new RegenerateError("Current lesson is missing intro.", 400);
  if (content.ice_breakers.length < 3) throw new RegenerateError("Current lesson is missing ice breakers.", 400);
  if (content.vocabulary.length < 3 || content.vocabulary.length > 7) throw new RegenerateError("Current lesson has invalid vocabulary.", 400);
  if (content.idioms.length < 3) throw new RegenerateError("Current lesson is missing useful phrases.", 400);
  if (content.discussion_questions.length < 3) throw new RegenerateError("Current lesson is missing discussion questions.", 400);
  if (!content.role_play?.scenario?.trim()) throw new RegenerateError("Current lesson is missing role play.", 400);
  if (!checkLanguage) return;
  if (language === "Vietnamese") validateVietnameseOnly(content);
  else validateEnglishOnly(content);
}

function validateVietnameseOnly(content: LessonContent): void {
  const text = lessonText(content);
  const vietnameseChars = text.match(/[ăâđêôơưáàảãạấầẩẫậắằẳẵặéèẻẽẹếềểễệíìỉĩịóòỏõọốồổỗộớờởỡợúùủũụứừửữựýỳỷỹỵ]/gi)?.length ?? 0;
  if (vietnameseChars < 8) throw new RegenerateError("Vietnamese output is not Vietnamese enough.", 500);
  const englishLeakPattern = /\b(teacher|student|tutor|discussion|question|role play|scenario|meaning|example|vocabulary|ice breaker|warm[- ]?up|pronunciation|translate|translation)\b/i;
  if (englishLeakPattern.test(text)) throw new RegenerateError("Vietnamese output contains English UI/content words.", 500);
  validateNaturalVietnameseExpressions(content);
}

function validateEnglishOnly(content: LessonContent): void {
  const text = lessonText(content);
  const vietnameseChars = text.match(/[ăâđêôơưáàảãạấầẩẫậắằẳẵặéèẻẽẹếềểễệíìỉĩịóòỏõọốồổỗộớờởỡợúùủũụứừửữựýỳỷỹỵ]/gi)?.length ?? 0;
  if (vietnameseChars > 5) throw new RegenerateError("English output contains Vietnamese text.", 500);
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

function sanitizeInputForPrompt(value: unknown, max: number): string {
  return decodeHtmlEntities(String(value ?? ""))
    .replace(/<script[\s\S]*?<\/script>/gi, "")
    .replace(/<style[\s\S]*?<\/style>/gi, "")
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/<[^>]+>/g, " ")
    .replace(/\[INPUT_(START|END)\]/gi, "")
    .replace(/[\x00-\x1F\x7F]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, max);
}

function decodeHtmlEntities(value: string): string {
  return value
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&#x27;/g, "'");
}

function validateNaturalVietnameseExpressions(content: LessonContent): void {
  const roboticPattern = /(chúng ta phải .* để (họ|mọi người) (thể hiện|phát huy) hết khả năng|khi làm việc với các .* chúng ta phải)/i;
  const roboticItem = content.idioms.find(item =>
    roboticPattern.test(item.meaning) || roboticPattern.test(item.example ?? "")
  );
  if (roboticItem) {
    throw new RegenerateError("Vietnamese useful expression examples sound robotic.", 500);
  }
}

async function withTimeout<T>(promise: Promise<T>, ms: number, error: Error): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(error), ms);
  });
  try {
    return await Promise.race([promise, timeout]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}
