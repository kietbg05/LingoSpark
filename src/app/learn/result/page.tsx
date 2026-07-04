// Copyright (c) 2024-2026 Gia-Kiet Bui. All Rights Reserved. — lingospark.us
"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { ArrowLeft, Bot, Headphones, Mic, RefreshCw, Sparkles } from "lucide-react";
import { supabaseClient } from "@/lib/supabase-client";
import { Logo } from "@/components/Logo";
import {
  getLearningProgressionDisplay,
  type LearningProgressionDisplay,
} from "@/lib/learn/progression";

interface LearnerProfile {
  cefr_level: string;
  levelDisplay?: LearningProgressionDisplay;
}

export default function ResultPage() {
  const t      = useTranslations("learn.result");
  const pt     = useTranslations("learn.pronunciationPractice");
  const router = useRouter();

  const [internalLevel, setInternalLevel] = useState<string | null>(null);
  const [levelDisplay,  setLevelDisplay]  = useState<LearningProgressionDisplay | null>(null);
  const [loading,       setLoading]       = useState(true);
  const [error,         setError]         = useState<string | null>(null);

  useEffect(() => {
    supabaseClient.auth.getSession().then(async ({ data: { session } }) => {
      if (!session) { router.replace("/learn/landing"); return; }

      try {
        const res = await fetch("/api/learn/profile", {
          headers: { Authorization: `Bearer ${session.access_token}` },
        });

        if (!res.ok) throw new Error("Failed to load profile");

        const { profile } = await res.json() as { profile: LearnerProfile | null };
        if (!profile) { router.replace("/learn/onboarding"); return; }

        setInternalLevel(profile.cefr_level);
        setLevelDisplay(profile.levelDisplay ?? getLearningProgressionDisplay(profile.cefr_level));
        setLoading(false);
      } catch {
        setError(t("error"));
        setLoading(false);
      }
    });
  }, [router]);

  if (loading) {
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

  return (
    <div className="min-h-screen bg-slate-50">
      {/* Header */}
      <header className="bg-zinc-900 border-b border-zinc-800">
        <div className="max-w-3xl mx-auto px-5 h-14 flex items-center">
          <a href="/dashboard"><Logo theme="dark" /></a>
        </div>
      </header>

      <main className="max-w-sm mx-auto px-5 py-16 flex flex-col items-center text-center gap-8">
        {error ? (
          <div className="flex flex-col items-center gap-4">
            <p className="text-sm text-red-500">{error}</p>
            <button
              onClick={() => window.location.reload()}
              className="px-6 py-2.5 bg-blue-600 text-white text-sm font-bold rounded-2xl hover:bg-blue-700 transition-colors"
            >
              {t("retryBtn")}
            </button>
          </div>
        ) : levelDisplay ? (
          <>
            <div className="w-32 h-32 rounded-3xl border-2 border-blue-200 bg-blue-50 text-blue-700 ring-4 ring-blue-200 ring-offset-2 flex flex-col items-center justify-center gap-1">
              <span className="text-xs font-bold uppercase tracking-wide opacity-75">Step</span>
              <span className="text-4xl font-extrabold tracking-tight">{levelDisplay.displayStep}</span>
            </div>

            <div className="space-y-2">
              <p className="text-xs font-bold uppercase tracking-wide text-blue-600">
                {t("heading")}
              </p>
              <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight leading-tight">
                {levelDisplay.displayTitle}
              </h1>
              <p className="text-sm leading-relaxed text-slate-500">{levelDisplay.displayDescription}</p>
              <p className="text-xs text-slate-400">{t("subtext")}</p>
            </div>

            <div className="flex flex-col gap-3 w-full">
              {(internalLevel === "A1" || internalLevel === "A2") && (
                <a
                  href="/learn/pronunciation-readiness"
                  className="flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50 hover:bg-amber-100 px-4 py-3 text-left transition-colors"
                >
                  <span className="mt-0.5 w-9 h-9 rounded-xl bg-white/80 border border-amber-200 flex items-center justify-center shrink-0 text-amber-600">
                    <Mic className="w-4 h-4" />
                  </span>
                  <span className="flex-1">
                    <span className="block text-sm font-bold text-amber-900">
                      {pt("ctaTitle")}
                    </span>
                    <span className="mt-1 block text-xs leading-relaxed text-amber-800/80">
                      {pt("ctaBody")}
                    </span>
                    <span className="mt-2 inline-flex text-xs font-bold text-amber-700">
                      {pt("ctaButton")}
                    </span>
                  </span>
                </a>
              )}
              <a
                href="/learn/listening-assessment"
                className="flex items-center justify-center gap-2 px-6 py-3 bg-blue-600 hover:bg-blue-700 text-white text-sm font-bold rounded-2xl transition-colors shadow-lg shadow-blue-500/20"
              >
                <Headphones className="w-4 h-4" />
                Tiếp tục quiz nghe hiểu
              </a>
              <a
                href="/learn/tutor"
                className="flex items-center justify-center gap-2 px-6 py-3 bg-white hover:bg-slate-50 border border-blue-200 text-blue-700 text-sm font-bold rounded-2xl transition-colors"
              >
                <Bot className="w-4 h-4" />
                Bắt đầu học với gia sư AI
              </a>
              <a
                href="/dashboard"
                className="flex items-center justify-center gap-2 px-6 py-3 bg-slate-900 hover:bg-slate-800 text-white text-sm font-bold rounded-2xl transition-colors"
              >
                <ArrowLeft className="w-4 h-4" />
                {t("backToDashboard")}
              </a>
              <button
                onClick={() => router.push("/learn/assessment")}
                className="flex items-center justify-center gap-2 px-6 py-3 bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 text-sm font-semibold rounded-2xl transition-colors"
              >
                <RefreshCw className="w-4 h-4" />
                {t("retakeBtn")}
              </button>
            </div>
          </>
        ) : null}
      </main>
    </div>
  );
}
