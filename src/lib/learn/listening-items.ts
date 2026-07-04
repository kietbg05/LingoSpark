// Copyright (c) 2024-2026 Gia-Kiet Bui. All Rights Reserved. - lingospark.us
// Phase 3A is listening comprehension only: no speaking, correction, STT, TTS,
// pronunciation scoring, Gemini Live, or conversation unlock.
// Future B1 voice unlock must also require stable A1/A2 grammar, pronunciation
// readiness around 80%+, and enough receptive vocabulary; do not gate it here.

import type { CEFRBand } from "./cefr";
import {
  getLearningProgressionDisplay,
  type LearningProgressionDisplay,
} from "./progression";

export interface ListeningItem {
  id: string;
  cefrBand: CEFRBand;
  audioSrc: string;
  audioScript: string;
  question: string;
  choices: [string, string, string, string];
  correctIndex: 0 | 1 | 2 | 3;
}

export type ListeningItemMeta = Omit<ListeningItem, "audioScript" | "correctIndex"> & {
  levelDisplay: LearningProgressionDisplay;
};

export interface ListeningAnswerForScore {
  cefr_band: string;
  is_correct: boolean;
}

export const LISTENING_ITEMS: ListeningItem[] = [
  {
    id: "phase3a_a1_001",
    cefrBand: "A1",
    audioSrc: "/audio/listening/phase3a/a1-001.mp3",
    audioScript: "Hello, my name is Ben. I am in the park. I like apples, and I drink water every day.",
    question: "Ben đang ở đâu?",
    choices: ["Ở công viên", "Ở trường", "Ở chợ", "Ở nhà"],
    correctIndex: 0,
  },
  {
    id: "phase3a_a1_002",
    cefrBand: "A1",
    audioSrc: "/audio/listening/phase3a/a1-002.mp3",
    audioScript: "This is Anna. She gets up at seven. She eats breakfast at home. Then she goes to school.",
    question: "Anna thức dậy lúc mấy giờ?",
    choices: ["6 giờ", "7 giờ", "8 giờ", "9 giờ"],
    correctIndex: 1,
  },
  {
    id: "phase3a_a2_001",
    cefrBand: "A2",
    audioSrc: "/audio/listening/phase3a/a2-001.mp3",
    audioScript: "Hi Linh, I went to the supermarket yesterday, but it was closed. I will go again tomorrow morning to buy milk and bread.",
    question: "Khi nào người nói sẽ đi siêu thị lại?",
    choices: ["Sáng mai", "Tối nay", "Chiều hôm qua", "Tuần sau"],
    correctIndex: 0,
  },
  {
    id: "phase3a_b1_001",
    cefrBand: "B1",
    audioSrc: "/audio/listening/phase3a/b1-001.mp3",
    audioScript: "I started taking the bus to work last month. It is slower than driving, but I can read on the way and spend less money on petrol.",
    question: "Vì sao người nói vẫn thích đi xe buýt?",
    choices: [
      "Vì xe buýt luôn nhanh hơn lái xe",
      "Vì có thể đọc sách và tiết kiệm tiền xăng",
      "Vì nơi làm việc rất gần nhà",
      "Vì người nói không biết lái xe",
    ],
    correctIndex: 1,
  },
];

export function getListeningItem(itemId: string): ListeningItem | null {
  return LISTENING_ITEMS.find((item) => item.id === itemId) ?? null;
}

export function getListeningItemMetadata(): ListeningItemMeta[] {
  return LISTENING_ITEMS.map(({ audioScript, correctIndex, ...item }) => ({
    ...item,
    levelDisplay: getLearningProgressionDisplay(item.cefrBand),
  }));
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
