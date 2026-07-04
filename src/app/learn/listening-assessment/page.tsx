// Copyright (c) 2024-2026 Gia-Kiet Bui. All Rights Reserved. - lingospark.us
"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import {
  ArrowRight,
  CheckCircle,
  Headphones,
  RefreshCw,
  Sparkles,
  XCircle,
} from "lucide-react";
import { Logo } from "@/components/Logo";
import { supabaseClient } from "@/lib/supabase-client";
import {
  getLearningProgressionDisplay,
  type LearningProgressionDisplay,
} from "@/lib/learn/progression";

type Phase = "loading" | "testing" | "submitting" | "completed" | "error";

interface ListeningItem {
  id: string;
  cefrBand: string;
  levelDisplay?: LearningProgressionDisplay;
  audioSrc: string;
  question: string;
  choices: [string, string, string, string];
}

interface ListeningResult {
  listening_cefr: string;
  levelDisplay?: LearningProgressionDisplay;
  listening_score: number;
  total_asked: number;
  total_correct: number;
}

export default function ListeningAssessmentPage() {
  const t = useTranslations("learn.listeningAssessment");
  const router = useRouter();

  const [accessToken, setAccessToken] = useState<string | null>(null);
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [items, setItems] = useState<ListeningItem[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null);
  const [lastCorrect, setLastCorrect] = useState<boolean | null>(null);
  const [phase, setPhase] = useState<Phase>("loading");
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<ListeningResult | null>(null);

  useEffect(() => {
    let cancelled = false;

    (async () => {
      try {
        const { data: { session } } = await supabaseClient.auth.getSession();
        if (cancelled) return;
        if (!session) { router.replace("/learn/landing"); return; }

        const res = await fetch("/api/learn/listening/start", {
          method: "POST",
          headers: { Authorization: `Bearer ${session.access_token}` },
        });

        if (!res.ok) throw new Error("Could not start listening session");

        const data = await res.json();
        if (typeof data.session_id !== "string" || !Array.isArray(data.items)) {
          throw new Error("Invalid listening session payload");
        }

        setAccessToken(session.access_token);
        setSessionId(data.session_id);
        setItems(data.items as ListeningItem[]);
        setPhase("testing");
      } catch {
        if (!cancelled) {
          setError(t("errorStart"));
          setPhase("error");
        }
      }
    })();

    return () => { cancelled = true; };
  }, [router, t]);

  async function submitAnswer(choiceIndex: number) {
    if (phase !== "testing" || !accessToken || !sessionId) return;

    const item = items[currentIndex];
    if (!item) return;

    setPhase("submitting");
    setSelectedIndex(choiceIndex);
    setError(null);

    try {
      const res = await fetch("/api/learn/listening/answer", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${accessToken}`,
        },
        body: JSON.stringify({
          session_id: sessionId,
          item_id: item.id,
          selected_index: choiceIndex,
        }),
      });

      if (!res.ok) throw new Error("Could not save listening answer");

      const data = await res.json();
      setLastCorrect(Boolean(data.is_correct));

      await new Promise((resolve) => setTimeout(resolve, 650));

      if (currentIndex + 1 >= items.length) {
        await completeSession();
      } else {
        setCurrentIndex((index) => index + 1);
        setSelectedIndex(null);
        setLastCorrect(null);
        setPhase("testing");
      }
    } catch {
      setError(t("errorAnswer"));
      setPhase("testing");
    }
  }

  async function completeSession() {
    if (!accessToken || !sessionId) return;

    const res = await fetch("/api/learn/listening/complete", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${accessToken}`,
      },
      body: JSON.stringify({ session_id: sessionId }),
    });

    if (!res.ok) throw new Error("Could not complete listening session");

    const data = await res.json();
    setResult(data as ListeningResult);
    setPhase("completed");
  }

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

  if (phase === "error") {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center px-5">
        <div className="max-w-sm text-center flex flex-col items-center gap-4">
          <XCircle className="w-8 h-8 text-red-500" />
          <p className="text-sm text-red-500">{error}</p>
          <button
            onClick={() => window.location.reload()}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-2xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-bold transition-colors"
          >
            <RefreshCw className="w-4 h-4" />
            {t("retryBtn")}
          </button>
        </div>
      </div>
    );
  }

  if (phase === "completed" && result) {
    const resultDisplay = result.levelDisplay ?? getLearningProgressionDisplay(result.listening_cefr);

    return (
      <div className="min-h-screen bg-slate-50">
        <header className="bg-zinc-900 border-b border-zinc-800">
          <div className="max-w-3xl mx-auto px-5 h-14 flex items-center">
            <a href="/dashboard"><Logo theme="dark" /></a>
          </div>
        </header>

        <main className="max-w-sm mx-auto px-5 py-16 flex flex-col items-center text-center gap-7">
          <div className="w-28 h-28 rounded-3xl border-2 border-blue-200 bg-blue-50 text-blue-700 flex flex-col items-center justify-center gap-1">
            <span className="text-xs font-bold uppercase">{t("listeningOnly")}</span>
            <span className="text-4xl font-extrabold">{resultDisplay.displayStep}</span>
          </div>

          <div className="space-y-2">
            <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight">
              {t("resultHeading")}
            </h1>
            <p className="text-sm text-slate-500">
              {t("resultSubtext", {
                score: result.listening_score,
                correct: result.total_correct,
                total: result.total_asked,
              })}
            </p>
          </div>

          <div className="w-full rounded-2xl border border-slate-200 bg-white p-4 text-left">
            <h2 className="text-sm font-extrabold text-slate-900">{resultDisplay.displayTitle}</h2>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">
              {resultDisplay.displayDescription}
            </p>
            <p className="mt-3 text-sm leading-relaxed text-slate-600">
              {t("safeResultNote")}
            </p>
          </div>

          <div className="flex flex-col gap-3 w-full">
            <button
              onClick={() => window.location.reload()}
              className="inline-flex items-center justify-center gap-2 px-6 py-3 bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 text-sm font-semibold rounded-2xl transition-colors"
            >
              <RefreshCw className="w-4 h-4" />
              {t("retakeBtn")}
            </button>
            <a
              href="/learn/result"
              className="inline-flex items-center justify-center gap-2 px-6 py-3 bg-blue-600 hover:bg-blue-700 text-white text-sm font-bold rounded-2xl transition-colors shadow-lg shadow-blue-500/20"
            >
              {t("backToResult")}
              <ArrowRight className="w-4 h-4" />
            </a>
          </div>
        </main>
      </div>
    );
  }

  const item = items[currentIndex];
  if (!item) return null;

  const isBusy = phase === "submitting";
  const itemDisplay = item.levelDisplay ?? getLearningProgressionDisplay(item.cefrBand);

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="bg-zinc-900 border-b border-zinc-800">
        <div className="max-w-3xl mx-auto px-5 h-14 flex items-center justify-between">
          <a href="/dashboard"><Logo theme="dark" /></a>
          <span className="text-xs font-bold px-2.5 py-1 rounded-full border bg-blue-50 text-blue-700 border-blue-200">
            {t("band")} {itemDisplay.displayStep}
          </span>
        </div>
      </header>

      <main className="max-w-xl mx-auto px-5 py-10 flex flex-col gap-6">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold text-slate-400 uppercase tracking-wide">
            {t("eyebrow")}
          </span>
          <span className="text-xs text-slate-400">
            {t("question")} {currentIndex + 1} {t("of")} {items.length}
          </span>
        </div>

        <div className="rounded-2xl bg-blue-50 border border-blue-100 px-4 py-3">
          <p className="text-sm leading-relaxed text-slate-600">
            {t("intro")}
          </p>
        </div>

        {error && (
          <div className="rounded-2xl bg-red-50 border border-red-100 px-4 py-3">
            <p className="text-sm text-red-600">{error}</p>
          </div>
        )}

        <section className="bg-white rounded-2xl border border-slate-100 shadow-sm p-5 flex flex-col gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-blue-50 border border-blue-100 flex items-center justify-center">
              <Headphones className="w-5 h-5 text-blue-500" />
            </div>
            <div>
              <p className="text-sm font-bold text-slate-800">{t("audioLabel")}</p>
              <p className="text-xs text-slate-400">{t("audioHint")}</p>
            </div>
          </div>

          <audio
            key={item.id}
            src={item.audioSrc}
            controls
            preload="none"
            className="w-full"
          />
        </section>

        <section className="bg-white rounded-2xl border border-slate-100 shadow-sm p-5">
          <h1 className="text-base font-semibold text-slate-800 leading-relaxed">
            {item.question}
          </h1>
        </section>

        <div className="flex flex-col gap-3">
          {item.choices.map((choice, index) => {
            const isSelected = selectedIndex === index;
            let choiceStyle = "bg-white border-slate-200 text-slate-700 hover:border-blue-300 hover:bg-blue-50";
            if (isBusy && isSelected && lastCorrect === true) choiceStyle = "bg-green-50 border-green-400 text-green-700";
            if (isBusy && isSelected && lastCorrect === false) choiceStyle = "bg-red-50 border-red-400 text-red-700";

            return (
              <button
                key={choice}
                onClick={() => submitAnswer(index)}
                disabled={isBusy}
                className={`flex items-center gap-3 w-full text-left px-5 py-4 rounded-2xl border text-sm font-medium transition-all disabled:cursor-default ${choiceStyle}`}
              >
                <span className="shrink-0 w-6 h-6 rounded-full border border-current/30 flex items-center justify-center text-xs font-bold">
                  {String.fromCharCode(65 + index)}
                </span>
                <span className="flex-1">{choice}</span>
                {isBusy && isSelected && (
                  lastCorrect
                    ? <CheckCircle className="w-4 h-4 shrink-0 text-green-500" />
                    : <XCircle className="w-4 h-4 shrink-0 text-red-500" />
                )}
              </button>
            );
          })}
        </div>
      </main>
    </div>
  );
}
