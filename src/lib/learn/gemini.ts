// Copyright (c) 2024-2026 Gia-Kiet Bui. All Rights Reserved. - lingospark.us
import { GoogleGenerativeAI } from "@google/generative-ai";

export const GEMINI_MODEL = process.env.GEMINI_MODEL ?? "gemini-3.1-flash-lite";

const GEMINI_TIMEOUT_MS = 25_000;
const MAX_TUTOR_OUTPUT_TOKENS = 1_024;

export type TutorGeminiUsage = {
  promptTokenCount?: number;
  candidatesTokenCount?: number;
  totalTokenCount?: number;
};

type TutorGeminiResult = {
  response: {
    text(): string;
    usageMetadata?: TutorGeminiUsage;
  };
};

export interface GenerateTutorReplyInput {
  prompt: string;
}

export interface GenerateTutorReplyResult {
  reply: string;
  model: string;
  usageMetadata?: TutorGeminiUsage;
}

export class TutorGeminiError extends Error {
  constructor(
    message: string,
    public code: "missing_key" | "timeout" | "empty_reply" | "generation_failed",
  ) {
    super(message);
    this.name = "TutorGeminiError";
  }
}

export function hasGeminiApiKey(): boolean {
  return Boolean(process.env.GEMINI_API_KEY);
}

export async function generateTutorReply({
  prompt,
}: GenerateTutorReplyInput): Promise<GenerateTutorReplyResult> {
  if (!hasGeminiApiKey()) {
    throw new TutorGeminiError("Gemini API key is not configured.", "missing_key");
  }
  const apiKey = process.env.GEMINI_API_KEY as string;

  try {
    const genAI = new GoogleGenerativeAI(apiKey);
    const model = genAI.getGenerativeModel({
      model: GEMINI_MODEL,
      generationConfig: { maxOutputTokens: MAX_TUTOR_OUTPUT_TOKENS },
    });

    const result: TutorGeminiResult = await withTimeout(
      model.generateContent(prompt),
      GEMINI_TIMEOUT_MS,
      new TutorGeminiError("Gemini tutor request timed out.", "timeout"),
    );
    const reply = result.response.text().trim();

    if (!reply) {
      throw new TutorGeminiError("Gemini returned an empty tutor reply.", "empty_reply");
    }

    return {
      reply,
      model: GEMINI_MODEL,
      usageMetadata: result.response.usageMetadata,
    };
  } catch (error) {
    if (error instanceof TutorGeminiError) throw error;
    throw new TutorGeminiError("Gemini tutor generation failed.", "generation_failed");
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
