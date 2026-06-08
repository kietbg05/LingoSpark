// Copyright (c) 2024-2026 Gia-Kiet Bui. All Rights Reserved. - lingospark.us
// Phase 3A is listening comprehension only: no speaking, correction, STT, TTS,
// pronunciation scoring, Gemini Live, or conversation unlock.
// Future B1 voice unlock must also require stable A1/A2 grammar, pronunciation
// readiness around 80%+, and enough receptive vocabulary; do not gate it here.

import type { CEFRBand } from "./cefr";

export interface ListeningItem {
  id: string;
  cefrBand: CEFRBand;
  audioSrc: string;
  question: string;
  choices: [string, string, string, string];
  correctIndex: 0 | 1 | 2 | 3;
}

export type ListeningItemMeta = Omit<ListeningItem, "correctIndex">;

export interface ListeningAnswerForScore {
  cefr_band: string;
  is_correct: boolean;
}

export const LISTENING_ITEMS: ListeningItem[] = [
  {
    id: "phase3a_a1_001",
    cefrBand: "A1",
    audioSrc: "/audio/listening/phase3a/a1-001.mp3",
    question: "Người nói muốn uống gì?",
    choices: ["Nước", "Cà phê", "Trà", "Sữa"],
    correctIndex: 0,
  },
  {
    id: "phase3a_a1_002",
    cefrBand: "A1",
    audioSrc: "/audio/listening/phase3a/a1-002.mp3",
    question: "Cuộc hẹn bắt đầu lúc mấy giờ?",
    choices: ["7 giờ", "8 giờ", "9 giờ", "10 giờ"],
    correctIndex: 2,
  },
  {
    id: "phase3a_a2_001",
    cefrBand: "A2",
    audioSrc: "/audio/listening/phase3a/a2-001.mp3",
    question: "Vì sao Mai đến muộn?",
    choices: ["Xe buýt đến trễ", "Cô ấy bị ốm", "Trời mưa to", "Cô ấy quên lịch"],
    correctIndex: 0,
  },
  {
    id: "phase3a_b1_001",
    cefrBand: "B1",
    audioSrc: "/audio/listening/phase3a/b1-001.mp3",
    question: "Người nói nghĩ gì về khóa học mới?",
    choices: [
      "Quá dễ cho mọi học viên",
      "Hữu ích nhưng cần thêm thời gian luyện tập",
      "Không phù hợp với người mới bắt đầu",
      "Chỉ tập trung vào ngữ pháp",
    ],
    correctIndex: 1,
  },
];

export function getListeningItem(itemId: string): ListeningItem | null {
  return LISTENING_ITEMS.find((item) => item.id === itemId) ?? null;
}

export function getListeningItemMetadata(): ListeningItemMeta[] {
  return LISTENING_ITEMS.map(({ correctIndex, ...item }) => item);
}

export function isValidSelectedIndex(value: unknown): value is 0 | 1 | 2 | 3 {
  return Number.isInteger(value) && Number(value) >= 0 && Number(value) <= 3;
}

export function calculateListeningScore(totalAsked: number, totalCorrect: number): number {
  if (totalAsked <= 0) return 0;
  return Math.round((totalCorrect / totalAsked) * 100);
}

export function deriveListeningCEFR(answers: ListeningAnswerForScore[]): CEFRBand {
  const correctBands = answers
    .filter((answer) => answer.is_correct)
    .map((answer) => answer.cefr_band);

  if (correctBands.includes("B1")) return "B1";
  if (correctBands.includes("A2")) return "A2";
  return "A1";
}
