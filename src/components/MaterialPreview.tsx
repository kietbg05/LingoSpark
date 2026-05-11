"use client";

import { useState, useRef, useCallback, memo } from "react";
import { Sparkles, MessageCircle, BookOpen, Users, UserRound, Flame, Volume2 } from "lucide-react";

interface MaterialPreviewProps {
  topic: string;
  level: string;
  duration: string;
  content: any;
}

type VocabItem = { word: string; meaning: string; example?: string };
type IdiomItem = { idiom: string; meaning: string; example?: string };

const VocabCard = memo(({ v, idx, isPlaying, onSpeak }: {
  v: VocabItem;
  idx: number;
  isPlaying: boolean;
  onSpeak: (text: string, id: string) => void;
}) => (
  <div className="bg-white dark:bg-slate-900 p-5 rounded-3xl shadow-sm border border-slate-200 dark:border-slate-800 flex flex-col h-full print:bg-white print:shadow-none print:break-inside-avoid">
    <div className="flex justify-between items-center mb-2">
      <div className="font-extrabold text-xl text-indigo-600 dark:text-indigo-400 outline-none print:outline-none" contentEditable suppressContentEditableWarning>{v.word}</div>
      <button
        onClick={() => onSpeak(v.word, `vocab-${idx}`)}
        className={`transition-colors ${isPlaying ? "text-blue-500 animate-pulse" : "text-slate-400 hover:text-blue-500"}`}
        title="Listen to pronunciation"
      >
        <Volume2 className="w-5 h-5" />
      </button>
    </div>
    <div className="text-slate-700 dark:text-slate-300 mb-3 flex-grow outline-none" contentEditable suppressContentEditableWarning>{v.meaning}</div>
    {v.example && (
      <div className="mt-auto pt-3 border-t border-slate-100 dark:border-slate-800">
        <p className="text-sm text-slate-500 dark:text-slate-400 italic">"<span className="outline-none" contentEditable suppressContentEditableWarning>{v.example}</span>"</p>
      </div>
    )}
  </div>
));
VocabCard.displayName = "VocabCard";

const IdiomCard = memo(({ idiom, idx, isPlaying, onSpeak }: {
  idiom: IdiomItem;
  idx: number;
  isPlaying: boolean;
  onSpeak: (text: string, id: string) => void;
}) => (
  <div className="bg-orange-50/50 dark:bg-orange-950/20 p-5 rounded-3xl shadow-sm border border-orange-200 dark:border-orange-900/30 flex flex-col h-full print:bg-white print:shadow-none print:break-inside-avoid">
    <div className="flex justify-between items-center mb-2">
      <div className="font-extrabold text-xl text-orange-600 dark:text-orange-500 outline-none print:outline-none" contentEditable suppressContentEditableWarning>{idiom.idiom}</div>
      <button
        onClick={() => onSpeak(idiom.idiom, `idiom-${idx}`)}
        className={`transition-colors ${isPlaying ? "text-blue-500 animate-pulse" : "text-slate-400 hover:text-blue-500"}`}
        title="Listen to pronunciation"
      >
        <Volume2 className="w-5 h-5" />
      </button>
    </div>
    <div className="text-slate-700 dark:text-slate-300 mb-3 flex-grow outline-none" contentEditable suppressContentEditableWarning>{idiom.meaning}</div>
    {idiom.example && (
      <div className="mt-auto pt-3 border-t border-orange-200/50 dark:border-orange-900/50">
        <p className="text-sm text-slate-500 dark:text-slate-400 italic">"<span className="outline-none" contentEditable suppressContentEditableWarning>{idiom.example}</span>"</p>
      </div>
    )}
  </div>
));
IdiomCard.displayName = "IdiomCard";

export function MaterialPreview({ topic, level, duration, content }: MaterialPreviewProps) {
  const displayTopic = content?.topic ?? topic;
  const [playingId, setPlayingId] = useState<string | null>(null);
  // Ref mirrors state so speakText can read it without being a dependency of useCallback
  const playingIdRef = useRef<string | null>(null);
  // undefined = not yet resolved; null = resolved but no preferred voice found
  const cachedVoiceRef = useRef<SpeechSynthesisVoice | null | undefined>(undefined);

  const speakText = useCallback((text: string, id: string) => {
    if (playingIdRef.current === id) {
      window.speechSynthesis.cancel();
      playingIdRef.current = null;
      setPlayingId(null);
      return;
    }

    window.speechSynthesis.cancel();

    if (!("speechSynthesis" in window)) {
      alert("Sorry, your browser doesn't support text to speech!");
      return;
    }

    const resolveVoice = (): SpeechSynthesisVoice | null => {
      if (cachedVoiceRef.current !== undefined) return cachedVoiceRef.current;
      const voices = window.speechSynthesis.getVoices();
      const englishVoices = voices.filter(v => v.lang.includes("en"));
      // Known female voice names across macOS, iOS, and Windows
      const femaleNames = ["Samantha", "Victoria", "Karen", "Moira", "Zira", "Google US English", "Fiona", "Tessa"];
      const voice =
        englishVoices.find(v => femaleNames.some(n => v.name.includes(n))) ??
        englishVoices.find(v => v.lang === "en-US") ??
        englishVoices[0] ??
        voices[0] ??
        null;
      cachedVoiceRef.current = voice;
      return voice;
    };

    const setVoiceAndSpeak = () => {
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = "en-US";
      utterance.rate = 0.9;
      utterance.onstart = () => { playingIdRef.current = id; setPlayingId(id); };
      utterance.onend = () => { playingIdRef.current = null; setPlayingId(null); };
      utterance.onerror = () => { playingIdRef.current = null; setPlayingId(null); };
      const voice = resolveVoice();
      if (voice) utterance.voice = voice;
      window.speechSynthesis.speak(utterance);
    };

    if (window.speechSynthesis.getVoices().length === 0) {
      window.speechSynthesis.onvoiceschanged = () => {
        window.speechSynthesis.onvoiceschanged = null;
        setVoiceAndSpeak();
      };
    } else {
      setVoiceAndSpeak();
    }
  }, []); // stable: reads refs, writes state via setter

  return (
    <div className="font-sans w-full text-left">
      <header className="bg-white/80 dark:bg-slate-900/80 backdrop-blur-lg border border-slate-200 dark:border-slate-800 rounded-2xl px-6 py-5 mb-8 shadow-sm print:bg-white print:shadow-none">
        <div className="flex justify-between items-center">
          <div>
            <h1 className="text-2xl font-extrabold bg-gradient-to-r from-blue-600 to-indigo-600 dark:from-blue-400 dark:to-indigo-400 bg-clip-text text-transparent print:text-black print:block print:opacity-100">
              {displayTopic}
            </h1>
            <div className="flex gap-2 text-xs font-semibold text-slate-500 dark:text-slate-400 mt-2">
              <span className="bg-slate-100 dark:bg-slate-800 px-2.5 py-1 rounded-full uppercase tracking-wider">{level}</span>
              <span className="bg-slate-100 dark:bg-slate-800 px-2.5 py-1 rounded-full uppercase tracking-wider">{duration}</span>
            </div>
          </div>
          <div className="bg-blue-100 dark:bg-blue-900/50 p-2.5 rounded-full text-blue-600 dark:text-blue-400 hidden sm:block">
            <Sparkles className="w-5 h-5" />
          </div>
        </div>
      </header>

      <div className="text-sm text-slate-500 italic mb-6 text-center print:hidden">
        ✏️ Tip: Click any text below to edit directly before saving
      </div>

      <div className="space-y-10">
        {/* Ice Breakers */}
        {content.ice_breakers && content.ice_breakers.length > 0 && (
          <section>
            <div className="flex items-center mb-4">
              <Users className="w-6 h-6 mr-3 text-blue-500" />
              <h2 className="text-xl font-bold text-slate-900 dark:text-white">Ice Breakers</h2>
            </div>
            <div className="bg-white dark:bg-slate-900 rounded-3xl p-6 shadow-sm border border-slate-200 dark:border-slate-800 print:bg-white print:shadow-none print:break-inside-avoid">
              <ul className="space-y-4">
                {content.ice_breakers.map((item: string, idx: number) => (
                  <li key={idx} className="flex gap-4 text-slate-700 dark:text-slate-300 text-lg leading-relaxed">
                    <span className="flex-shrink-0 w-8 h-8 rounded-full bg-blue-100 dark:bg-blue-900/50 text-blue-600 dark:text-blue-400 flex items-center justify-center font-bold text-sm">
                      {idx + 1}
                    </span>
                    <span className="pt-1 outline-none hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors rounded px-1 -ml-1" contentEditable suppressContentEditableWarning>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          </section>
        )}

        {/* Vocabulary */}
        {content.vocabulary && content.vocabulary.length > 0 && (
          <section>
            <div className="flex items-center mb-4">
              <BookOpen className="w-6 h-6 mr-3 text-indigo-500" />
              <h2 className="text-xl font-bold text-slate-900 dark:text-white">Key Vocabulary</h2>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {content.vocabulary.map((v: VocabItem, idx: number) => (
                <VocabCard
                  key={idx}
                  v={v}
                  idx={idx}
                  isPlaying={playingId === `vocab-${idx}`}
                  onSpeak={speakText}
                />
              ))}
            </div>
          </section>
        )}

        {/* Idioms */}
        {content.idioms && content.idioms.length > 0 && (
          <section>
            <div className="flex items-center mb-4">
              <Flame className="w-6 h-6 mr-3 text-orange-500" />
              <h2 className="text-xl font-bold text-slate-900 dark:text-white">Related Idioms</h2>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {content.idioms.map((idiom: IdiomItem, idx: number) => (
                <IdiomCard
                  key={idx}
                  idiom={idiom}
                  idx={idx}
                  isPlaying={playingId === `idiom-${idx}`}
                  onSpeak={speakText}
                />
              ))}
            </div>
          </section>
        )}

        {/* Discussion Questions */}
        {content.discussion_questions && content.discussion_questions.length > 0 && (
          <section>
            <div className="flex items-center mb-4">
              <MessageCircle className="w-6 h-6 mr-3 text-emerald-500" />
              <h2 className="text-xl font-bold text-slate-900 dark:text-white">Discussion Questions</h2>
            </div>
            <div className="space-y-4">
              {content.discussion_questions.map((item: string, idx: number) => (
                <div key={idx} className="bg-emerald-50 dark:bg-emerald-950/20 p-5 rounded-2xl border border-emerald-100 dark:border-emerald-900/30 text-emerald-900 dark:text-emerald-100 text-lg leading-relaxed shadow-sm outline-none print:bg-white print:shadow-none print:break-inside-avoid" contentEditable suppressContentEditableWarning>
                  {item}
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Role Play Scenario */}
        {content.role_play && content.role_play.scenario && (
          <section>
            <div className="flex items-center mb-4">
              <UserRound className="w-6 h-6 mr-3 text-amber-500" />
              <h2 className="text-xl font-bold text-slate-900 dark:text-white">Role Play</h2>
            </div>
            <div className="bg-gradient-to-br from-amber-50 to-orange-50 dark:from-amber-950/30 dark:to-orange-950/30 rounded-3xl p-6 shadow-sm border border-amber-200 dark:border-amber-900/50 print:bg-none print:bg-white print:shadow-none print:break-inside-avoid">
              <div className="bg-white/60 dark:bg-slate-900/60 rounded-2xl p-5 mb-5 backdrop-blur-sm">
                <h3 className="font-bold text-amber-800 dark:text-amber-400 mb-2 uppercase text-sm tracking-wider">The Scenario</h3>
                <p className="text-slate-800 dark:text-slate-200 leading-relaxed text-lg italic">
                  "<span className="outline-none" contentEditable suppressContentEditableWarning>{content.role_play.scenario}</span>"
                </p>
              </div>

              {content.role_play.roles && content.role_play.roles.length > 0 && (
                <div>
                  <h3 className="font-bold text-amber-800 dark:text-amber-400 mb-3 uppercase text-sm tracking-wider pl-1">Roles</h3>
                  <div className="flex flex-wrap gap-3">
                    {content.role_play.roles.map((role: string, idx: number) => (
                      <div key={idx} className="bg-amber-100 dark:bg-amber-900/50 text-amber-900 dark:text-amber-200 px-4 py-2 rounded-full font-medium shadow-sm outline-none" contentEditable suppressContentEditableWarning>
                        {role}
                      </div>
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
