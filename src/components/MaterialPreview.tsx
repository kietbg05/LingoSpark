// Copyright (c) 2024-2026 Gia-Kiet Bui. All Rights Reserved. — lingospark.us
"use client";

import { useState, useRef, useCallback, memo } from "react";
import { useTranslations } from "next-intl";
import { getLearningProgressionLabel } from "@/lib/learn/progression";

// Escape HTML so dangerouslySetInnerHTML is safe with AI-generated text
const esc = (s: string) => s.replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;");
import { Sparkles, MessageCircle, BookOpen, Users, UserRound, Flame, Volume2, Music } from "lucide-react";

interface MaterialPreviewProps {
  topic: string;
  level: string;
  duration: string;
  tone?: string;
  language?: string;
  content: any;
}

type VocabItem      = { word: string; tone_name?: string; meaning: string; example?: string };
type IdiomItem      = { idiom: string; meaning: string; example?: string };
type TonePair       = { word: string; tone: string; meaning: string };
type TonePracticeItem = { base: string; pairs: TonePair[] };

/* ── Section heading ─────────────────────────────────────────── */
function SectionHead({ icon, label, color }: { icon: React.ReactNode; label: string; color: string }) {
  return (
    <div className="flex items-center gap-3 mb-5">
      <div className={`w-9 h-9 rounded-xl flex items-center justify-center ${color}`}>
        {icon}
      </div>
      <h2 className="text-lg font-bold text-slate-800 print:text-black">{label}</h2>
    </div>
  );
}

/* ── Vocab card ──────────────────────────────────────────────── */
const VocabCard = memo(({ v, idx, isPlaying, onSpeak }: {
  v: VocabItem; idx: number; isPlaying: boolean;
  onSpeak: (text: string, id: string) => void;
}) => (
  <div className="bg-white rounded-2xl border border-slate-100 p-5 flex flex-col h-full shadow-sm hover:shadow-md transition-shadow print:shadow-none print:break-inside-avoid">
    <div className="flex justify-between items-start mb-2">
      <div
        className="font-bold text-lg text-orange-500 leading-tight outline-none print:outline-none break-words"
        contentEditable suppressContentEditableWarning
        dangerouslySetInnerHTML={{ __html: esc(v.word) }}
      />
      <button
        onClick={() => onSpeak(v.word, `vocab-${idx}`)}
        className={`ml-2 mt-0.5 shrink-0 p-1.5 rounded-lg transition-colors ${
          isPlaying
            ? "bg-orange-100 text-orange-500 animate-pulse"
            : "text-slate-300 hover:bg-slate-100 hover:text-slate-500"
        }`}
        title="Pronunciation"
      >
        <Volume2 className="w-4 h-4" />
      </button>
    </div>
    <div
      className="text-slate-600 text-sm leading-relaxed flex-grow outline-none"
      contentEditable suppressContentEditableWarning
      dangerouslySetInnerHTML={{ __html: esc(v.meaning) }}
    />
    {v.example && (
      <div className="mt-3 pt-3 border-t border-slate-100">
        <p className="text-xs text-slate-400 italic leading-relaxed">
          "<span className="outline-none" contentEditable suppressContentEditableWarning
            dangerouslySetInnerHTML={{ __html: esc(v.example) }} />"
        </p>
      </div>
    )}
  </div>
));
VocabCard.displayName = "VocabCard";

/* ── Idiom card ──────────────────────────────────────────────── */
const IdiomCard = memo(({ idiom, idx, isPlaying, onSpeak }: {
  idiom: IdiomItem; idx: number; isPlaying: boolean;
  onSpeak: (text: string, id: string) => void;
}) => (
  <div className="bg-amber-50/60 rounded-2xl border border-amber-100 p-5 flex flex-col h-full shadow-sm hover:shadow-md transition-shadow print:bg-white print:shadow-none print:break-inside-avoid">
    <div className="flex justify-between items-start mb-2">
      <div
        className="font-bold text-lg text-amber-600 leading-tight outline-none print:outline-none break-words"
        contentEditable suppressContentEditableWarning
        dangerouslySetInnerHTML={{ __html: esc(idiom.idiom) }}
      />
      <button
        onClick={() => onSpeak(idiom.idiom, `idiom-${idx}`)}
        className={`ml-2 mt-0.5 shrink-0 p-1.5 rounded-lg transition-colors ${
          isPlaying
            ? "bg-amber-100 text-amber-500 animate-pulse"
            : "text-slate-300 hover:bg-amber-100 hover:text-amber-500"
        }`}
        title="Pronunciation"
      >
        <Volume2 className="w-4 h-4" />
      </button>
    </div>
    <div
      className="text-slate-600 text-sm leading-relaxed flex-grow outline-none"
      contentEditable suppressContentEditableWarning
      dangerouslySetInnerHTML={{ __html: esc(idiom.meaning) }}
    />
    {idiom.example && (
      <div className="mt-3 pt-3 border-t border-amber-100">
        <p className="text-xs text-slate-400 italic leading-relaxed">
          "<span className="outline-none" contentEditable suppressContentEditableWarning
            dangerouslySetInnerHTML={{ __html: esc(idiom.example) }} />"
        </p>
      </div>
    )}
  </div>
));
IdiomCard.displayName = "IdiomCard";

/* ── Main component ──────────────────────────────────────────── */
export function MaterialPreview({ topic, level, duration, tone, language, content }: MaterialPreviewProps) {
  const t = useTranslations("preview");
  const displayTopic = content?.topic ?? topic;
  const displayLevel = getLearningProgressionLabel(level);
  const isVietnamese = language === "Vietnamese" || (!language && content?.tone_practice?.length > 0);
  const [playingId, setPlayingId]   = useState<string | null>(null);
  const playingIdRef                = useRef<string | null>(null);
  const cachedVoiceRef              = useRef<{ key: "en" | "vi"; voice: SpeechSynthesisVoice | null } | null>(null);

  const speakText = useCallback((text: string, id: string) => {
    if (playingIdRef.current === id) {
      window.speechSynthesis.cancel();
      playingIdRef.current = null; setPlayingId(null);
      return;
    }
    window.speechSynthesis.cancel();
    if (!("speechSynthesis" in window)) { alert("Browser doesn't support TTS"); return; }

    const resolveVoice = () => {
      const voiceKey = isVietnamese ? "vi" : "en";
      if (cachedVoiceRef.current?.key === voiceKey) return cachedVoiceRef.current.voice;
      const vs = window.speechSynthesis.getVoices();
      if (isVietnamese) {
        const voice = vs.find(v => /^vi([-_]|$)/i.test(v.lang) || /vietnamese|tiếng việt/i.test(v.name)) ?? null;
        cachedVoiceRef.current = { key: "vi", voice };
        return voice;
      }
      const eng = vs.filter(v => v.lang.includes("en"));
      const names = ["Samantha","Victoria","Karen","Moira","Zira","Google US English","Fiona","Tessa"];
      const voice = eng.find(v => names.some(n => v.name.includes(n))) ?? eng.find(v => v.lang === "en-US") ?? eng[0] ?? vs[0] ?? null;
      cachedVoiceRef.current = { key: "en", voice };
      return voice;
    };

    const speak = () => {
      const u = new SpeechSynthesisUtterance(text);
      u.lang = isVietnamese ? "vi-VN" : "en-US"; u.rate = 0.9;
      u.onstart = () => { playingIdRef.current = id; setPlayingId(id); };
      u.onend   = () => { playingIdRef.current = null; setPlayingId(null); };
      u.onerror = () => { playingIdRef.current = null; setPlayingId(null); };
      const voice = resolveVoice();
      if (voice) u.voice = voice;
      window.speechSynthesis.speak(u);
    };

    if (window.speechSynthesis.getVoices().length === 0) {
      window.speechSynthesis.onvoiceschanged = () => { window.speechSynthesis.onvoiceschanged = null; speak(); };
    } else { speak(); }
  }, [isVietnamese]);

  return (
    <div className="font-sans w-full text-left overflow-x-hidden">

      {/* ── Header ───────────────────────────────────────────── */}
      <header className="bg-zinc-900 rounded-2xl px-4 sm:px-6 py-4 sm:py-5 mb-8 print:bg-white print:border print:border-slate-200">
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0">
            <h1
              className="text-2xl font-extrabold text-white leading-tight mb-3 outline-none print:text-black"
              contentEditable suppressContentEditableWarning
              dangerouslySetInnerHTML={{ __html: esc(displayTopic) }}
            />
            <div className="flex flex-wrap gap-2">
              {isVietnamese && (
                <span className="text-[11px] font-bold uppercase tracking-wider text-violet-400 bg-violet-500/10 px-2.5 py-1 rounded-full print:text-black print:bg-slate-100">
                  🇻🇳 Vietnamese
                </span>
              )}
              <span className="text-[11px] font-bold uppercase tracking-wider text-zinc-400 bg-zinc-800 px-2.5 py-1 rounded-full print:text-black print:bg-slate-100">
                {displayLevel}
              </span>
              <span className="text-[11px] font-bold uppercase tracking-wider text-zinc-400 bg-zinc-800 px-2.5 py-1 rounded-full print:text-black print:bg-slate-100">
                {duration}
              </span>
              {tone && tone !== "Standard" && (
                <span className="text-[11px] font-bold uppercase tracking-wider text-orange-400 bg-orange-500/10 px-2.5 py-1 rounded-full print:text-black print:bg-slate-100">
                  {tone}
                </span>
              )}
            </div>
          </div>
          <div className="shrink-0 w-10 h-10 rounded-xl bg-orange-500 flex items-center justify-center shadow-lg shadow-orange-500/30 print:hidden">
            <Sparkles className="w-5 h-5 text-white" />
          </div>
        </div>
      </header>

      {/* edit tip */}
      <p className="text-xs text-slate-400 text-center mb-8 print:hidden">
        {t("editTip")}
      </p>

      <div className="space-y-10">

        {/* ── Intro ───────────────────────────────────────── */}
        {content.intro && (
          <section>
            <p
              className="text-slate-600 leading-relaxed text-base outline-none hover:bg-slate-50 rounded px-1 -ml-1 transition-colors"
              contentEditable suppressContentEditableWarning
              dangerouslySetInnerHTML={{ __html: esc(content.intro) }}
            />
          </section>
        )}

        {/* ── Ice Breakers ─────────────────────────────────── */}
        {content.ice_breakers?.length > 0 && (
          <section>
            <SectionHead
              icon={<Users className="w-4 h-4 text-blue-500" />}
              label={t("iceBreakers")}
              color="bg-blue-50"
            />
            <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-6 print:shadow-none print:break-inside-avoid">
              <ul className="space-y-4">
                {content.ice_breakers.map((item: string, idx: number) => (
                  <li key={idx} className="flex gap-4 items-start">
                    <span className="shrink-0 w-7 h-7 rounded-full bg-blue-50 border border-blue-100 text-blue-500 flex items-center justify-center font-bold text-xs mt-0.5">
                      {idx + 1}
                    </span>
                    <span
                      className="text-slate-700 leading-relaxed outline-none hover:bg-slate-50 rounded px-1 -ml-1 transition-colors pt-0.5"
                      contentEditable suppressContentEditableWarning
                      dangerouslySetInnerHTML={{ __html: esc(item) }}
                    />
                  </li>
                ))}
              </ul>
            </div>
          </section>
        )}

        {/* ── Vocabulary ───────────────────────────────────── */}
        {content.vocabulary?.length > 0 && (
          <section>
            <SectionHead
              icon={<BookOpen className="w-4 h-4 text-orange-500" />}
              label={t("keyVocabulary")}
              color="bg-orange-50"
            />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {content.vocabulary.map((v: VocabItem, idx: number) => (
                <VocabCard key={idx} v={v} idx={idx} isPlaying={playingId === `vocab-${idx}`} onSpeak={speakText} />
              ))}
            </div>
          </section>
        )}

        {/* ── Tone Practice (VSL only) ─────────────────────── */}
        {isVietnamese && content.tone_practice?.length > 0 && (
          <section>
            <SectionHead
              icon={<Music className="w-4 h-4 text-violet-500" />}
              label={t("tonePractice")}
              color="bg-violet-50"
            />
            <div className="space-y-4">
              {content.tone_practice.map((tp: TonePracticeItem, idx: number) => (
                <div key={idx} className="bg-white rounded-2xl border border-slate-100 p-5 shadow-sm print:break-inside-avoid">
                  <p className="text-sm font-semibold text-slate-500 mb-3">
                    {t("baseSyllable")}: <span className="text-violet-600 font-bold text-base">{tp.base}</span>
                  </p>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                    {tp.pairs.map((pair: TonePair, pIdx: number) => (
                      <div key={pIdx} className="bg-violet-50 rounded-xl p-3 border border-violet-100">
                        <p className="font-bold text-violet-700 text-xl outline-none" contentEditable suppressContentEditableWarning>{pair.word}</p>
                        <p className="text-[11px] text-violet-400 font-semibold uppercase tracking-wide mt-0.5">{pair.tone}</p>
                        <p className="text-sm text-slate-600 mt-1 outline-none" contentEditable suppressContentEditableWarning>{pair.meaning}</p>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* ── Idioms ───────────────────────────────────────── */}
        {content.idioms?.length > 0 && (
          <section>
            <SectionHead
              icon={<Flame className="w-4 h-4 text-amber-500" />}
              label={isVietnamese ? t("usefulPhrases") : t("relatedIdioms")}
              color="bg-amber-50"
            />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {content.idioms.map((idiom: IdiomItem, idx: number) => (
                <IdiomCard key={idx} idiom={idiom} idx={idx} isPlaying={playingId === `idiom-${idx}`} onSpeak={speakText} />
              ))}
            </div>
          </section>
        )}

        {/* ── Discussion Questions ─────────────────────────── */}
        {content.discussion_questions?.length > 0 && (
          <section>
            <SectionHead
              icon={<MessageCircle className="w-4 h-4 text-emerald-500" />}
              label={t("discussionQuestions")}
              color="bg-emerald-50"
            />
            <div className="space-y-3">
              {content.discussion_questions.map((item: string, idx: number) => (
                <div
                  key={idx}
                  className="flex gap-4 bg-white border border-slate-100 rounded-2xl p-5 shadow-sm hover:shadow-md transition-shadow group print:shadow-none print:break-inside-avoid"
                >
                  <span className="shrink-0 w-7 h-7 rounded-full bg-emerald-50 border border-emerald-100 text-emerald-600 flex items-center justify-center font-bold text-xs mt-0.5">
                    {idx + 1}
                  </span>
                  <span
                    className="text-slate-700 leading-relaxed outline-none pt-0.5"
                    contentEditable suppressContentEditableWarning
                    dangerouslySetInnerHTML={{ __html: esc(item) }}
                  />
                </div>
              ))}
            </div>
          </section>
        )}

        {/* ── Role Play ────────────────────────────────────── */}
        {content.role_play?.scenario && (
          <section>
            <SectionHead
              icon={<UserRound className="w-4 h-4 text-orange-500" />}
              label={t("rolePlay")}
              color="bg-orange-50"
            />
            <div className="bg-gradient-to-br from-orange-50 to-amber-50/60 rounded-2xl border border-orange-100 p-6 shadow-sm print:bg-white print:shadow-none print:break-inside-avoid">
              <p className="text-[11px] font-bold uppercase tracking-widest text-orange-400 mb-3">{t("theScenario")}</p>
              <p className="text-slate-700 leading-relaxed text-base italic mb-6 outline-none" contentEditable suppressContentEditableWarning
                dangerouslySetInnerHTML={{ __html: `"${esc(content.role_play.scenario)}"` }}
              />

              {content.role_play.roles?.length > 0 && (
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-widest text-orange-400 mb-3">{t("roles")}</p>
                  <div className="flex flex-wrap gap-2">
                    {content.role_play.roles.map((role: string, idx: number) => (
                      <div
                        key={idx}
                        className="bg-white border border-orange-200 text-orange-700 text-sm font-medium px-4 py-1.5 rounded-full shadow-sm outline-none"
                        contentEditable suppressContentEditableWarning
                        dangerouslySetInnerHTML={{ __html: esc(role) }}
                      />
                    ))}
                  </div>
                </div>
              )}
            </div>
          </section>
        )}

      </div>
    </div>
  );
}
