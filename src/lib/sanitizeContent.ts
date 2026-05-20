export function sanitizeContent(raw: unknown): object {
  const obj = (typeof raw === "object" && raw !== null && !Array.isArray(raw))
    ? raw as Record<string, unknown>
    : {};

  const toStringArray = (v: unknown): string[] =>
    Array.isArray(v) ? v.filter((i): i is string => typeof i === "string") : [];

  const isVocab = (i: unknown): i is { word: string; meaning: string; example?: string } =>
    typeof i === "object" && i !== null &&
    typeof (i as any).word === "string" &&
    typeof (i as any).meaning === "string";

  const isIdiom = (i: unknown): i is { idiom: string; meaning: string; example?: string } =>
    typeof i === "object" && i !== null &&
    typeof (i as any).idiom === "string" &&
    typeof (i as any).meaning === "string";

  const isTonePair = (i: unknown): i is { word: string; tone: string; meaning: string } =>
    typeof i === "object" && i !== null &&
    typeof (i as any).word === "string" &&
    typeof (i as any).tone === "string" &&
    typeof (i as any).meaning === "string";

  const isTonePractice = (i: unknown): i is { base: string; pairs: unknown[] } =>
    typeof i === "object" && i !== null &&
    typeof (i as any).base === "string" &&
    Array.isArray((i as any).pairs);

  const rp = obj.role_play;
  const role_play = (typeof rp === "object" && rp !== null && !Array.isArray(rp))
    ? {
        scenario: typeof (rp as any).scenario === "string" ? (rp as any).scenario : "",
        roles:    toStringArray((rp as any).roles),
      }
    : { scenario: "", roles: [] };

  const rawTonePractice = obj.tone_practice;
  const tone_practice = Array.isArray(rawTonePractice)
    ? rawTonePractice.filter(isTonePractice).map(tp => ({
        base:  tp.base,
        pairs: (tp.pairs as unknown[]).filter(isTonePair),
      }))
    : undefined;

  return {
    topic:                typeof obj.topic === "string" ? obj.topic : "",
    intro:                typeof obj.intro === "string" ? obj.intro : "",
    ice_breakers:         toStringArray(obj.ice_breakers),
    vocabulary:           Array.isArray(obj.vocabulary) ? obj.vocabulary.filter(isVocab) : [],
    ...(tone_practice ? { tone_practice } : {}),
    idioms:               Array.isArray(obj.idioms) ? obj.idioms.filter(isIdiom) : [],
    discussion_questions: toStringArray(obj.discussion_questions),
    role_play,
  };
}
