// Copyright (c) 2024-2026 Gia-Kiet Bui. All Rights Reserved. — lingospark.us
// Pure affective-filter logic — no I/O, fully unit-testable.

export const CEFR_BANDS = ["A1", "A2", "B1", "B2", "C1"] as const;
export type CEFRBand = (typeof CEFR_BANDS)[number];

// Tuning knobs in one place
export const PASS_THRESHOLD         = 0.80; // correct rate needed to advance a band
export const MIN_QUESTIONS_PER_BAND = 4;    // minimum questions before any upward move
export const CONSECUTIVE_FAIL_CAP   = 3;    // stop after N wrong answers in a row
export const QUESTION_CAP_PER_BAND  = 5;    // max questions shown per band

export interface BandState {
  band:             CEFRBand;
  correct:          number;
  asked:            number;
  consecutiveFails: number;
}

export function freshBandState(band: CEFRBand): BandState {
  return { band, correct: 0, asked: 0, consecutiveFails: 0 };
}

export function recordAnswer(state: BandState, isCorrect: boolean): BandState {
  return {
    ...state,
    correct:          state.correct + (isCorrect ? 1 : 0),
    asked:            state.asked + 1,
    consecutiveFails: isCorrect ? 0 : state.consecutiveFails + 1,
  };
}

/** True when the learner has demonstrated mastery of this band. */
export function shouldAdvance(state: BandState): boolean {
  if (state.asked < MIN_QUESTIONS_PER_BAND) return false;
  return state.correct / state.asked >= PASS_THRESHOLD;
}

/** True when the test should stop (struggling or band cap reached). */
export function shouldStop(state: BandState): boolean {
  if (state.consecutiveFails >= CONSECUTIVE_FAIL_CAP) return true;
  if (state.asked >= QUESTION_CAP_PER_BAND)           return true;
  return false;
}

export function nextBand(current: CEFRBand): CEFRBand | null {
  const idx = CEFR_BANDS.indexOf(current);
  return idx < CEFR_BANDS.length - 1 ? CEFR_BANDS[idx + 1] : null;
}

/**
 * Derives the final CEFR placement from the ordered list of bands the learner
 * passed. Returns "A1" when nothing was passed (still a valid placement).
 */
export function deriveCEFRResult(passedBands: CEFRBand[]): CEFRBand {
  if (passedBands.length === 0) return "A1";
  return passedBands[passedBands.length - 1];
}
