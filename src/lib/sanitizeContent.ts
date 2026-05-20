export function sanitizeContent(raw: unknown): object {
  const obj = (typeof raw === "object" && raw !== null && !Array.isArray(raw))
    ? raw as Record<string, unknown>
    : {};

  const toStringArray = (v: unknown): string[] =>
    Array.isArray(v) ? v.filter((i): i is string => typeof i === "string") : [];

  const firstArray = (...values: unknown[]): unknown[] => {
    for (const value of values) {
      if (Array.isArray(value)) return value;
    }
    return [];
  };

  const isVocab = (i: unknown): i is { word: string; meaning: string; example?: string } =>
    typeof i === "object" && i !== null &&
    typeof (i as any).word === "string" &&
    typeof (i as any).meaning === "string";

  const normalizeIdiom = (i: unknown): { idiom: string; meaning: string; example?: string } | null => {
    if (typeof i !== "object" || i === null) return null;
    const item = i as Record<string, unknown>;
    const idiom = item.idiom ?? item.expression ?? item.phrase ?? item.fixed_expression;
    if (typeof idiom !== "string" || typeof item.meaning !== "string") return null;
    return {
      idiom,
      meaning: item.meaning,
      ...(typeof item.example === "string" ? { example: item.example } : {}),
    };
  };

  const isTonePair = (i: unknown): i is { word: string; tone: string; meaning: string } =>
    typeof i === "object" && i !== null &&
    typeof (i as any).word === "string" &&
    typeof (i as any).tone === "string" &&
    typeof (i as any).meaning === "string";

  const isTonePractice = (i: unknown): i is { base: string; pairs: unknown[] } =>
    typeof i === "object" && i !== null &&
    typeof (i as any).base === "string" &&
    Array.isArray((i as any).pairs);

  const rp = obj.role_play ?? obj.roleplay ?? obj.rolePlay;
  const role_play = (typeof rp === "object" && rp !== null && !Array.isArray(rp))
    ? {
        scenario: typeof (rp as any).scenario === "string" ? (rp as any).scenario : "",
        roles:    toStringArray((rp as any).roles),
      }
    : { scenario: "", roles: [] };

  const rawTonePractice = obj.tone_practice ?? obj.tonePractice;
  const tone_practice = Array.isArray(rawTonePractice)
    ? rawTonePractice.filter(isTonePractice).map(tp => ({
        base:  tp.base,
        pairs: (tp.pairs as unknown[]).filter(isTonePair),
      }))
    : undefined;

  return {
    topic:                typeof obj.topic === "string" ? obj.topic : "",
    intro:                typeof obj.intro === "string" ? obj.intro : "",
    ice_breakers:         toStringArray(obj.ice_breakers ?? obj.iceBreakers),
    vocabulary:           firstArray(obj.vocabulary, obj.key_vocabulary, obj.keyVocabulary).filter(isVocab),
    ...(tone_practice ? { tone_practice } : {}),
    idioms:               firstArray(obj.idioms, obj.related_idioms, obj.relatedIdioms, obj.expressions, obj.fixed_expressions, obj.fixedExpressions)
      .map(normalizeIdiom)
      .filter((i): i is { idiom: string; meaning: string; example?: string } => i !== null),
    discussion_questions: toStringArray(obj.discussion_questions ?? obj.discussionQuestions),
    role_play,
  };
}
