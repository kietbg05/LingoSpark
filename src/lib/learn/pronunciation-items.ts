// Copyright (c) 2024-2026 Gia-Kiet Bui. All Rights Reserved. - lingospark.us
// Phase 3B is pronunciation readiness practice only: no STT, TTS generation,
// Gemini Live, audio upload/storage, AI scoring, harsh correction, or unlocks.

import type { CEFRBand } from "./cefr";
import {
  getLearningProgressionDisplay,
  type LearningProgressionDisplay,
} from "./progression";

export type PronunciationPracticeBand = Extract<CEFRBand, "A1" | "A2">;

export interface PronunciationItem {
  id: string;
  cefrBand: PronunciationPracticeBand;
  phrase: string;
  vietnameseHint: string;
  focus: string;
}

export type PronunciationItemMeta = PronunciationItem & {
  levelDisplay: LearningProgressionDisplay;
};

export interface PronunciationRatingForScore {
  self_rating: number;
}

export const PRONUNCIATION_ITEMS: PronunciationItem[] = [
  {
    id: "phase3b_a1_001",
    cefrBand: "A1",
    phrase: "My name is Linh.",
    vietnameseHint: "Tên tôi là Linh.",
    focus: "Clear short sentence rhythm",
  },
  {
    id: "phase3b_a1_002",
    cefrBand: "A1",
    phrase: "I live in Vietnam.",
    vietnameseHint: "Tôi sống ở Việt Nam.",
    focus: "Final sounds in live and Vietnam",
  },
  {
    id: "phase3b_a1_003",
    cefrBand: "A1",
    phrase: "Can I have water, please?",
    vietnameseHint: "Cho tôi nước được không?",
    focus: "Polite question intonation",
  },
  {
    id: "phase3b_a1_004",
    cefrBand: "A1",
    phrase: "She goes to school by bus.",
    vietnameseHint: "Cô ấy đi học bằng xe buýt.",
    focus: "Third-person s in goes",
  },
  {
    id: "phase3b_a2_001",
    cefrBand: "A2",
    phrase: "I went to the market yesterday.",
    vietnameseHint: "Hôm qua tôi đã đi chợ.",
    focus: "Past tense ending in went/yesterday",
  },
  {
    id: "phase3b_a2_002",
    cefrBand: "A2",
    phrase: "Could you say that again?",
    vietnameseHint: "Bạn có thể nói lại được không?",
    focus: "Helpful classroom phrase",
  },
  {
    id: "phase3b_a2_003",
    cefrBand: "A2",
    phrase: "I usually study English after dinner.",
    vietnameseHint: "Tôi thường học tiếng Anh sau bữa tối.",
    focus: "Sentence stress on usually and English",
  },
  {
    id: "phase3b_a2_004",
    cefrBand: "A2",
    phrase: "The bus is slower than the train.",
    vietnameseHint: "Xe buýt chậm hơn tàu.",
    focus: "Comparative phrase slower than",
  },
];

export function getPronunciationItem(itemId: string): PronunciationItem | null {
  return PRONUNCIATION_ITEMS.find((item) => item.id === itemId) ?? null;
}

export function getPronunciationItemMetadata(level: string): PronunciationItemMeta[] {
  const normalizedLevel = level.trim().toUpperCase();
  const allowedBands: PronunciationPracticeBand[] =
    normalizedLevel === "A2" ? ["A1", "A2"] : ["A1"];

  return PRONUNCIATION_ITEMS
    .filter((item) => allowedBands.includes(item.cefrBand))
    .map((item) => ({
      ...item,
      levelDisplay: getLearningProgressionDisplay(item.cefrBand),
    }));
}

export function isPronunciationPracticeLevel(level: unknown): level is PronunciationPracticeBand {
  return level === "A1" || level === "A2";
}

export function isValidSelfRating(value: unknown): value is 1 | 2 | 3 | 4 | 5 {
  return Number.isInteger(value) && Number(value) >= 1 && Number(value) <= 5;
}

export function calculatePronunciationReadinessScore(
  ratings: PronunciationRatingForScore[],
): number {
  if (ratings.length === 0) return 0;
  const total = ratings.reduce((sum, rating) => sum + rating.self_rating, 0);
  return Math.round((total / (ratings.length * 5)) * 100);
}
