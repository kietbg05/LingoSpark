// Copyright (c) 2024-2026 Gia-Kiet Bui. All Rights Reserved. - lingospark.us

export interface LearningProgressionDisplay {
  internalLevel: string;
  displayStep: string;
  displayTitle: string;
  displayDescription: string;
}

const BASIC_COMMUNICATION = {
  displayStep: "01",
  displayTitle: "Basic communication",
  displayDescription:
    "You can use basic everyday words and phrases, introduce yourself, ask simple questions, and communicate when others speak slowly and clearly.",
};

const FAMILIAR_EVERYDAY_TOPICS = {
  displayStep: "02",
  displayTitle: "Familiar everyday topics",
  displayDescription:
    "You can talk about familiar topics such as family, shopping, work, and daily routines using simple language.",
};

const MOST_EVERYDAY_SITUATIONS = {
  displayStep: "03",
  displayTitle: "Most everyday situations",
  displayDescription:
    "You can handle most everyday situations, understand clear main ideas, and talk or write about experiences, interests, and future plans.",
};

const MORE_CONFIDENT_COMMUNICATION = {
  displayStep: "04",
  displayTitle: "More confident communication",
  displayDescription:
    "You can communicate more confidently, understand more complex texts and conversations, and explain opinions and ideas in detail.",
};

const FLEXIBLE_LANGUAGE_USE = {
  displayStep: "05",
  displayTitle: "Flexible language use",
  displayDescription:
    "You can use the language effectively in study, work, and social situations, understand difficult texts, speak fluently, and adjust language for different contexts.",
};

const LEARNING_PROGRESSIONS: Record<string, Omit<LearningProgressionDisplay, "internalLevel">> = {
  STEP_01: BASIC_COMMUNICATION,
  "STEP 01": BASIC_COMMUNICATION,
  A1: BASIC_COMMUNICATION,
  BEGINNER: BASIC_COMMUNICATION,
  STEP_02: FAMILIAR_EVERYDAY_TOPICS,
  "STEP 02": FAMILIAR_EVERYDAY_TOPICS,
  A2: FAMILIAR_EVERYDAY_TOPICS,
  STEP_03: MOST_EVERYDAY_SITUATIONS,
  "STEP 03": MOST_EVERYDAY_SITUATIONS,
  B1: MOST_EVERYDAY_SITUATIONS,
  STEP_04: MORE_CONFIDENT_COMMUNICATION,
  "STEP 04": MORE_CONFIDENT_COMMUNICATION,
  B2: MORE_CONFIDENT_COMMUNICATION,
  STEP_05: FLEXIBLE_LANGUAGE_USE,
  "STEP 05": FLEXIBLE_LANGUAGE_USE,
  C1: FLEXIBLE_LANGUAGE_USE,
  C2: FLEXIBLE_LANGUAGE_USE,
};

export function getLearningProgressionDisplay(level: unknown): LearningProgressionDisplay {
  const rawLevel = String(level ?? "A1").trim().toUpperCase() || "A1";
  const extractedLevel = rawLevel.match(/\b(A1|A2|B1|B2|C1|C2)\b/)?.[1];
  const extractedStep = rawLevel.match(/\bSTEP[\s_-]?0?([1-5])\b/)?.[1];
  const normalizedLevel = extractedLevel ?? (extractedStep ? `STEP_0${extractedStep}` : rawLevel);
  const progression = LEARNING_PROGRESSIONS[normalizedLevel] ?? BASIC_COMMUNICATION;

  return {
    internalLevel: normalizedLevel,
    ...progression,
  };
}

export function getLearningProgressionLabel(level: unknown): string {
  const display = getLearningProgressionDisplay(level);
  return `Step ${display.displayStep} · ${display.displayTitle}`;
}
