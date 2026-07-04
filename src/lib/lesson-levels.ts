// Copyright (c) 2024-2026 Gia-Kiet Bui. All Rights Reserved. - lingospark.us

const INTERNAL_LESSON_LEVELS = [
  "CEFR A1 Beginner",
  "CEFR A2 Beginner",
  "CEFR B1 Intermediate",
  "CEFR B2 Upper Intermediate",
  "CEFR C1 Advanced",
] as const;

const STEP_TO_INTERNAL_LEVEL: Record<string, InternalLessonLevel> = {
  STEP_01: "CEFR A1 Beginner",
  STEP_02: "CEFR A2 Beginner",
  STEP_03: "CEFR B1 Intermediate",
  STEP_04: "CEFR B2 Upper Intermediate",
  STEP_05: "CEFR C1 Advanced",
};

export type InternalLessonLevel = (typeof INTERNAL_LESSON_LEVELS)[number];

export const DEFAULT_INTERNAL_LESSON_LEVEL: InternalLessonLevel = "CEFR B1 Intermediate";

export function normalizeLessonLevelForApi(level: unknown): InternalLessonLevel | null {
  const rawLevel = String(level ?? "").trim();
  const upperLevel = rawLevel.toUpperCase().replace(/\s+/g, "_");

  if (upperLevel in STEP_TO_INTERNAL_LEVEL) {
    return STEP_TO_INTERNAL_LEVEL[upperLevel];
  }

  return INTERNAL_LESSON_LEVELS.find(item => item.toUpperCase() === rawLevel.toUpperCase()) ?? null;
}
