// Copyright (c) 2024-2026 Gia-Kiet Bui. All Rights Reserved. — lingospark.us
"use client";

import { useEffect, useState, useCallback, useRef } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { Sparkles, CheckCircle, XCircle } from "lucide-react";
import { supabaseClient } from "@/lib/supabase-client";
import { Logo } from "@/components/Logo";
import {
  CEFR_BANDS, CEFRBand, BandState,
  freshBandState, recordAnswer, shouldAdvance, shouldStop,
  nextBand, deriveCEFRResult, QUESTION_CAP_PER_BAND,
} from "@/lib/learn/cefr";
import { Question, getQuestionsByBand } from "@/lib/learn/questions";

// ── Types ─────────────────────────────────────────────────────────────────────

interface AnswerRecord {
  question_id: string;
  skill_area:  string;
  cefr_band:   string;
  is_correct:  boolean;
}

type Phase = "loading" | "testing" | "saving" | "error";

const START_TIMEOUT_MS = 10_000;
const NOT_LEARNED_CHOICE_LABEL = "Tôi chưa học cái này";
const NOT_LEARNED_CHOICE_INDEX = 4;
const NOT_LEARNED_QUESTION_ID_SUFFIX = "__not_learned";
const ANTI_GUESS_INSTRUCTION =
  "Nếu bạn chưa biết câu trả lời, hãy chọn “Tôi chưa học cái này”. Đừng đoán bừa, vì app sẽ chọn bài học quá khó cho bạn.";

// ── Helpers ───────────────────────────────────────────────────────────────────

function shuffle<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function loadBandQuestions(band: CEFRBand): Question[] {
  return shuffle(getQuestionsByBand(band)).slice(0, QUESTION_CAP_PER_BAND);
}

async function startAssessmentSession(token: string): Promise<string> {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), START_TIMEOUT_MS);

  try {
    const res = await fetch("/api/learn/assessment/start", {
      method: "POST",
      headers: { Authorization: `Bearer ${token}` },
      signal: controller.signal,
    });

    if (!res.ok) throw new Error("Start API failed");

    const { session_id } = await res.json();
    if (typeof session_id !== "string") throw new Error("Missing session_id");

    return session_id;
  } finally {
    clearTimeout(timeoutId);
  }
}

const BAND_COLOR: Record<CEFRBand, string> = {
  A1: "bg-green-50  text-green-700  border-green-200",
  A2: "bg-teal-50   text-teal-700   border-teal-200",
  B1: "bg-blue-50   text-blue-700   border-blue-200",
  B2: "bg-violet-50 text-violet-700 border-violet-200",
  C1: "bg-orange-50 text-orange-700 border-orange-200",
};

// ── Component ─────────────────────────────────────────────────────────────────

export default function AssessmentPage() {
  const t      = useTranslations("learn.assessment");
  const router = useRouter();
  const startSessionPromiseRef = useRef<Promise<string> | null>(null);

  // Auth
  const [accessToken, setAccessToken] = useState<string | null>(null);

  // Assessment state
  const [phase,          setPhase]         = useState<Phase>("loading");
  const [sessionId,      setSessionId]     = useState<string | null>(null);
  const [bandState,      setBandState]     = useState<BandState>(freshBandState("A1"));
  const [bandQuestions,  setBandQuestions] = useState<Question[]>([]);
  const [currentQIndex,  setCurrentQIndex] = useState(0);
  const [passedBands,    setPassedBands]   = useState<CEFRBand[]>([]);
  const [allAnswers,     setAllAnswers]    = useState<AnswerRecord[]>([]);

  // UI feedback
  const [selectedChoice, setSelectedChoice] = useState<number | null>(null);
  const [showFeedback,   setShowFeedback]   = useState(false);
  const [errorMsg,       setErrorMsg]       = useState<string | null>(null);

  // ── Finish assessment ──────────────────────────────────────────────────────

  const ensureSessionId = useCallback(async (token: string): Promise<string> => {
    if (sessionId) return sessionId;

    if (!startSessionPromiseRef.current) {
      startSessionPromiseRef.current = startAssessmentSession(token);
    }

    const sid = await startSessionPromiseRef.current;
    setSessionId(sid);
    return sid;
  }, [sessionId]);

  const finishAssessment = useCallback(async (
    finalAnswers: AnswerRecord[],
    finalPassedBands: CEFRBand[],
    token: string,
  ) => {
    setPhase("saving");
    const cefrResult = deriveCEFRResult(finalPassedBands);

    try {
      const sid = await ensureSessionId(token);
      const headers = {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      };

      // Save all answers
      await fetch("/api/learn/assessment/answer", {
        method: "POST",
        headers,
        body: JSON.stringify({ session_id: sid, answers: finalAnswers }),
      });

      // Complete session and update profile
      const res = await fetch("/api/learn/assessment/complete", {
        method: "POST",
        headers,
        body: JSON.stringify({ session_id: sid, cefr_result: cefrResult }),
      });

      if (!res.ok) throw new Error("Complete API failed");

      router.push("/learn/result");
    } catch {
      setErrorMsg(t("errorSave"));
      setPhase("error");
    }
  }, [ensureSessionId, router, t]);

  // ── Init: auth + start session ─────────────────────────────────────────────

  useEffect(() => {
    let cancelled = false;

    (async () => {
      try {
        const { data: { session } } = await supabaseClient.auth.getSession();
        if (cancelled) return;
        if (!session) { router.replace("/learn/landing"); return; }

        setAccessToken(session.access_token);
        setBandQuestions(loadBandQuestions("A1"));
        setPhase("testing");

        const startPromise = startAssessmentSession(session.access_token);
        startSessionPromiseRef.current = startPromise;
        startPromise
          .then((sid) => {
            if (!cancelled) setSessionId(sid);
          })
          .catch(() => {
            if (!cancelled && startSessionPromiseRef.current === startPromise) {
              startSessionPromiseRef.current = null;
              setErrorMsg(t("errorStart"));
            }
          });
      } catch {
        if (!cancelled) { setErrorMsg(t("errorStart")); setPhase("error"); }
      }
    })();

    return () => { cancelled = true; };
  }, [router, t]);

  // ── Answer handler ─────────────────────────────────────────────────────────

  async function retryStartSession() {
    if (!accessToken) return;

    setErrorMsg(null);
    const startPromise = startAssessmentSession(accessToken);
    startSessionPromiseRef.current = startPromise;

    try {
      const sid = await startPromise;
      setSessionId(sid);
    } catch {
      if (startSessionPromiseRef.current === startPromise) {
        startSessionPromiseRef.current = null;
      }
      setErrorMsg(t("errorStart"));
    }
  }

  async function handleAnswer(choiceIndex: number) {
    if (showFeedback || phase !== "testing" || !accessToken) return;

    const question    = bandQuestions[currentQIndex];
    const isNotLearned = choiceIndex === NOT_LEARNED_CHOICE_INDEX;
    const isCorrect   = !isNotLearned && choiceIndex === question.correct_index;
    const newBandState = recordAnswer(bandState, isCorrect);

    const newAnswer: AnswerRecord = {
      question_id: isNotLearned
        ? `${question.id}${NOT_LEARNED_QUESTION_ID_SUFFIX}`
        : question.id,
      skill_area:  question.skill_area,
      cefr_band:   question.cefr_band,
      is_correct:  isCorrect,
    };
    const newAllAnswers = [...allAnswers, newAnswer];
    setAllAnswers(newAllAnswers);

    // Show brief feedback
    setSelectedChoice(choiceIndex);
    setShowFeedback(true);
    await new Promise(r => setTimeout(r, 700));
    setShowFeedback(false);
    setSelectedChoice(null);

    // Affective filter decision
    if (shouldAdvance(newBandState)) {
      const newPassed = [...passedBands, newBandState.band];
      setPassedBands(newPassed);
      const next = nextBand(newBandState.band);

      if (!next) {
        // Passed C1 — top of scale
        await finishAssessment(newAllAnswers, newPassed, accessToken);
      } else {
        setBandState(freshBandState(next));
        setBandQuestions(loadBandQuestions(next));
        setCurrentQIndex(0);
      }
    } else if (shouldStop(newBandState) || currentQIndex + 1 >= bandQuestions.length) {
      await finishAssessment(newAllAnswers, passedBands, accessToken);
    } else {
      setBandState(newBandState);
      setCurrentQIndex(i => i + 1);
    }
  }

  // ── Render ─────────────────────────────────────────────────────────────────

  if (phase === "loading") {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <div className="w-10 h-10 rounded-2xl bg-blue-500/10 border border-blue-500/20 flex items-center justify-center">
            <Sparkles className="w-5 h-5 text-blue-400 animate-pulse" />
          </div>
          <p className="text-sm text-slate-400">{t("loading")}</p>
        </div>
      </div>
    );
  }

  if (phase === "saving") {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <div className="w-10 h-10 rounded-2xl bg-blue-500/10 border border-blue-500/20 flex items-center justify-center">
            <Sparkles className="w-5 h-5 text-blue-400 animate-pulse" />
          </div>
          <p className="text-sm text-slate-400">{t("saving")}</p>
        </div>
      </div>
    );
  }

  if (phase === "error") {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center">
        <div className="flex flex-col items-center gap-4 max-w-sm text-center px-5">
          <p className="text-sm text-red-500">{errorMsg}</p>
          <button
            onClick={() => window.location.reload()}
            className="px-6 py-2.5 bg-blue-600 text-white text-sm font-bold rounded-2xl hover:bg-blue-700 transition-colors"
          >
            {t("retryBtn")}
          </button>
        </div>
      </div>
    );
  }

  const question      = bandQuestions[currentQIndex];
  const bandIndex     = CEFR_BANDS.indexOf(bandState.band);
  const totalBands    = CEFR_BANDS.length;

  if (!question) return null;

  return (
    <div className="min-h-screen bg-slate-50">
      {/* Header */}
      <header className="bg-zinc-900 border-b border-zinc-800">
        <div className="max-w-3xl mx-auto px-5 h-14 flex items-center justify-between">
          <a href="/dashboard"><Logo theme="dark" /></a>
          {/* Band progress stepper */}
          <div className="flex items-center gap-1.5">
            {CEFR_BANDS.map((b, i) => (
              <div
                key={b}
                className={`h-1.5 rounded-full transition-all ${
                  i < bandIndex        ? "w-5 bg-blue-400" :
                  i === bandIndex      ? "w-7 bg-blue-500" :
                                         "w-3 bg-zinc-700"
                }`}
              />
            ))}
          </div>
          <span className={`text-xs font-bold px-2.5 py-1 rounded-full border ${BAND_COLOR[bandState.band]}`}>
            {t("band")} {bandState.band}
          </span>
        </div>
      </header>

      {/* Question card */}
      <main className="max-w-xl mx-auto px-5 py-10 flex flex-col gap-6">
        {errorMsg && (
          <div className="bg-red-50 border border-red-100 rounded-2xl px-4 py-3 flex flex-col sm:flex-row sm:items-center gap-3 sm:justify-between">
            <p className="text-sm text-red-600">{errorMsg}</p>
            <button
              onClick={retryStartSession}
              className="shrink-0 px-3 py-1.5 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-bold transition-colors"
            >
              {t("retryBtn")}
            </button>
          </div>
        )}

        {/* Skill area + question counter */}
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold text-slate-400 uppercase tracking-wide">
            {t(`skills.${question.skill_area}`)}
          </span>
          <span className="text-xs text-slate-400">
            {t("question")} {currentQIndex + 1} {t("of")} {bandQuestions.length}
          </span>
        </div>

        <p className="text-sm leading-relaxed text-slate-500 bg-blue-50 border border-blue-100 rounded-2xl px-4 py-3">
          {ANTI_GUESS_INSTRUCTION}
        </p>

        {/* Prompt */}
        <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-6">
          <p className="text-base font-semibold text-slate-800 whitespace-pre-line leading-relaxed">
            {question.prompt}
          </p>
        </div>

        {/* Choices */}
        <div className="flex flex-col gap-3">
          {[...question.choices, NOT_LEARNED_CHOICE_LABEL].map((choice, i) => {
            const isSelected = selectedChoice === i;
            const isCorrect  = i === question.correct_index;

            let choiceStyle = "bg-white border-slate-200 text-slate-700 hover:border-blue-300 hover:bg-blue-50";
            if (showFeedback && isSelected && isCorrect)  choiceStyle = "bg-green-50 border-green-400 text-green-700";
            if (showFeedback && isSelected && !isCorrect) choiceStyle = "bg-red-50   border-red-400   text-red-700";
            if (showFeedback && !isSelected && isCorrect) choiceStyle = "bg-green-50 border-green-300 text-green-600";

            return (
              <button
                key={i}
                onClick={() => handleAnswer(i)}
                disabled={showFeedback}
                className={`flex items-center gap-3 w-full text-left px-5 py-4 rounded-2xl border text-sm font-medium transition-all duration-150 disabled:cursor-default ${choiceStyle}`}
              >
                <span className="shrink-0 w-6 h-6 rounded-full border border-current/30 flex items-center justify-center text-xs font-bold">
                  {String.fromCharCode(65 + i)}
                </span>
                <span className="flex-1">{choice}</span>
                {showFeedback && isSelected && (
                  isCorrect
                    ? <CheckCircle className="w-4 h-4 shrink-0 text-green-500" />
                    : <XCircle     className="w-4 h-4 shrink-0 text-red-500"   />
                )}
                {showFeedback && !isSelected && isCorrect && (
                  <CheckCircle className="w-4 h-4 shrink-0 text-green-400" />
                )}
              </button>
            );
          })}
        </div>

        {/* Inline feedback text */}
        {showFeedback && (
          <p className={`text-sm font-semibold text-center ${
            selectedChoice === question.correct_index ? "text-green-600" : "text-red-500"
          }`}>
            {selectedChoice === question.correct_index ? t("correct") : t("incorrect")}
          </p>
        )}

        {/* Band progress bar */}
        <div className="flex items-center gap-2 pt-2">
          <div className="flex-1 bg-slate-100 rounded-full h-1.5">
            <div
              className="bg-blue-500 h-1.5 rounded-full transition-all duration-500"
              style={{ width: `${((bandIndex * QUESTION_CAP_PER_BAND + currentQIndex) / (totalBands * QUESTION_CAP_PER_BAND)) * 100}%` }}
            />
          </div>
        </div>
      </main>
    </div>
  );
}
