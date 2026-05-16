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

  const rp = obj.role_play;
  const role_play = (typeof rp === "object" && rp !== null && !Array.isArray(rp))
    ? {
        scenario: typeof (rp as any).scenario === "string" ? (rp as any).scenario : "",
        roles:    toStringArray((rp as any).roles),
      }
    : { scenario: "", roles: [] };

  return {
    topic:                typeof obj.topic === "string" ? obj.topic : "",
    intro:                typeof obj.intro === "string" ? obj.intro : "",
    ice_breakers:         toStringArray(obj.ice_breakers),
    vocabulary:           Array.isArray(obj.vocabulary) ? obj.vocabulary.filter(isVocab) : [],
    idioms:               Array.isArray(obj.idioms) ? obj.idioms.filter(isIdiom) : [],
    discussion_questions: toStringArray(obj.discussion_questions),
    role_play,
  };
}
