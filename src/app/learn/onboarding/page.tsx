// Copyright (c) 2024-2026 Gia-Kiet Bui. All Rights Reserved. — lingospark.us
"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { BookOpen, ArrowRight, Sparkles } from "lucide-react";
import { supabaseClient } from "@/lib/supabase-client";
import { Logo } from "@/components/Logo";

export default function OnboardingPage() {
  const t      = useTranslations("learn.onboarding");
  const router = useRouter();
  const [loading,  setLoading]  = useState(true);
  const [starting, setStarting] = useState(false);
  const [error,    setError]    = useState<string | null>(null);

  // Auth guard
  useEffect(() => {
    supabaseClient.auth.getSession().then(({ data: { session } }) => {
      if (!session) router.replace("/learn/landing");
      else setLoading(false);
    });
  }, [router]);

  async function handleStart() {
    setStarting(true);
    setError(null);
    try {
      const { data: { session } } = await supabaseClient.auth.getSession();
      if (!session) { router.replace("/learn/landing"); return; }

      const res = await fetch("/api/learn/profile", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({ onboarded: true }),
      });

      if (!res.ok) throw new Error("Failed to save onboarding");
      router.push("/learn/assessment");
    } catch {
      setError(t("error"));
      setStarting(false);
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center">
        <Sparkles className="w-5 h-5 text-blue-400 animate-pulse" />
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

      {/* Content */}
      <main className="max-w-xl mx-auto px-5 py-16 flex flex-col items-center text-center gap-8">
        <div className="w-16 h-16 rounded-2xl bg-blue-50 border border-blue-100 flex items-center justify-center">
          <BookOpen className="w-8 h-8 text-blue-500" />
        </div>

        <div className="space-y-3">
          <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight">
            {t("heading")}
          </h1>
          <p className="text-base text-slate-600 leading-relaxed">
            {t("subtext")}
          </p>
        </div>

        {/* Skill area pills */}
        <div className="flex flex-wrap justify-center gap-2">
          {(["vocabulary", "grammar", "listening"] as const).map(skill => (
            <span
              key={skill}
              className="px-3 py-1.5 bg-white border border-slate-200 rounded-full text-xs font-semibold text-slate-600 capitalize"
            >
              {t(`skills.${skill}`)}
            </span>
          ))}
        </div>

        <p className="text-xs text-slate-400 max-w-xs">
          {t("note")}
        </p>

        <p className="text-sm leading-relaxed text-slate-500 bg-blue-50 border border-blue-100 rounded-2xl px-4 py-3 max-w-md">
          {t("antiGuessNote")}
        </p>

        {error && (
          <p className="text-sm text-red-500">{error}</p>
        )}

        <button
          onClick={handleStart}
          disabled={starting}
          className="flex items-center gap-2 px-8 py-3.5 bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white text-sm font-bold rounded-2xl transition-colors shadow-lg shadow-blue-500/20"
        >
          {starting
            ? <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
            : <ArrowRight className="w-4 h-4" />
          }
          {t("startBtn")}
        </button>
      </main>
    </div>
  );
}
