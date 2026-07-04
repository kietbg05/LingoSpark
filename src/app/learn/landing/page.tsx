// Copyright (c) 2024-2026 Gia-Kiet Bui. All Rights Reserved. — lingospark.us
"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Headphones,
  Mic,
  PenLine,
} from "lucide-react";
import { AuthModal } from "@/components/AuthModal";
import { supabaseClient } from "@/lib/supabase-client";

const skills = [
  {
    title: "Speaking",
    description: "Get feedback on pronunciation, grammar, and the exact sentence you just said.",
    icon: Mic,
  },
  {
    title: "Listening",
    description: "Build confidence with natural speaking speed through guided AI conversations.",
    icon: Headphones,
  },
  {
    title: "Reading",
    description: "Practice with texts that match your level, so the challenge feels useful.",
    icon: BookOpen,
  },
  {
    title: "Writing",
    description: "Improve sentence structure and learn more natural ways to express your ideas.",
    icon: PenLine,
  },
];

const steps = [
  {
    number: "01",
    title: "Assess your current ability",
    description: "A short assessment helps LingoSpark understand where you are starting from.",
  },
  {
    number: "02",
    title: "Get a plan built for you",
    description: "The system chooses topics, pacing, and difficulty around your real needs.",
  },
  {
    number: "03",
    title: "Keep improving as you practice",
    description: "Your path adapts as your strengths, mistakes, and confidence change.",
  },
];

const levels = [
  {
    title: "Basic communication",
    description: "Use everyday words, introduce yourself, and ask simple questions.",
  },
  {
    title: "Familiar everyday topics",
    description: "Talk about family, shopping, work, and daily routines with clearer sentences.",
  },
  {
    title: "Most everyday situations",
    description: "Handle daily situations and explain experiences, interests, and plans.",
  },
  {
    title: "More confident communication",
    description: "Explain opinions, understand richer input, and communicate more independently.",
  },
  {
    title: "Flexible language use",
    description: "Use English more naturally across study, work, and social situations.",
  },
];

const waveformBars = [28, 52, 74, 42, 88, 60, 78, 48, 92, 64];

export default function LearnLandingPage() {
  const router = useRouter();
  const [showAuthModal, setShowAuthModal] = useState(false);
  const [checkingSession, setCheckingSession] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get("error") === "auth_callback_failed") {
      setAuthError("Sign-in failed. Please try again.");
      window.history.replaceState({}, "", window.location.pathname);
    }
  }, []);

  async function waitForSession() {
    for (let attempt = 0; attempt < 10; attempt++) {
      const { data: { session } } = await supabaseClient.auth.getSession();
      if (session) return session;
      await new Promise(resolve => setTimeout(resolve, 150));
    }
    return null;
  }

  async function handleStart() {
    setCheckingSession(true);
    setAuthError(null);
    try {
      const { data: { session } } = await supabaseClient.auth.getSession();

      if (session) {
        router.replace("/learn");
        return;
      }

      setShowAuthModal(true);
    } catch {
      setShowAuthModal(true);
    } finally {
      setCheckingSession(false);
    }
  }

  async function handleAuthSuccess() {
    setCheckingSession(true);
    setAuthError(null);
    const session = await waitForSession();
    setCheckingSession(false);

    if (!session) {
      setAuthError("Sign-in succeeded, but the session was not saved. Please try again.");
      return;
    }

    setShowAuthModal(false);
    router.replace("/learn");
  }

  return (
    <div className="min-h-screen bg-[#0e1830] text-[#ede9df]">
      <header className="sticky top-0 z-50 border-b border-[#2a3557] bg-[#0e1830]/85 backdrop-blur">
        <div className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between px-5 sm:px-7">
          <a href="/" className="flex items-center gap-2 text-lg font-extrabold text-[#ede9df]">
            <span className="h-2.5 w-2.5 rounded-full bg-[#ff6b4a] shadow-[0_0_0_4px_rgba(255,107,74,0.18)]" />
            <span>
              Lingo<span className="text-[#ff6b4a]">Spark</span>
            </span>
          </a>

          <nav className="hidden items-center gap-8 text-sm text-[#8d96b3] md:flex">
            <a href="#skills" className="transition-colors hover:text-[#ede9df]">Skills</a>
            <a href="#how" className="transition-colors hover:text-[#ede9df]">How it works</a>
            <a href="#level" className="transition-colors hover:text-[#ede9df]">Learning path</a>
          </nav>

          <button
            onClick={handleStart}
            disabled={checkingSession}
            className="inline-flex items-center gap-2 rounded-full bg-[#ff6b4a] px-5 py-2.5 text-sm font-bold text-[#1a0e0a] transition hover:-translate-y-0.5 hover:shadow-lg hover:shadow-[#ff6b4a]/25 disabled:cursor-not-allowed disabled:opacity-70"
          >
            {checkingSession ? (
              <span className="h-4 w-4 rounded-full border-2 border-[#1a0e0a]/30 border-t-[#1a0e0a] animate-spin" />
            ) : (
              <ArrowRight className="h-4 w-4" />
            )}
            Start free
          </button>
        </div>
      </header>

      <main>
        <section className="mx-auto grid w-full max-w-6xl grid-cols-1 items-center gap-12 px-5 py-16 sm:px-7 sm:py-20 lg:grid-cols-[1.05fr_0.95fr] lg:gap-14">
          <div>
            {authError && (
              <div className="mb-6 rounded-lg border border-[#ff6b4a]/30 bg-[#ff6b4a]/10 px-4 py-3 text-sm font-semibold text-[#ffb199]">
                {authError}
              </div>
            )}

            <div className="mb-5 flex items-center gap-3 text-xs font-semibold uppercase text-[#6ee7c9]">
              <span className="h-px w-6 bg-[#6ee7c9]" />
              AI Tutor · Real-time speaking practice
            </div>

            <h1 className="max-w-2xl text-4xl font-extrabold leading-[1.12] text-[#ede9df] sm:text-5xl">
              Speak English naturally,
              <br />
              <span className="text-[#ff6b4a]">no classroom required.</span>
            </h1>

            <p className="mt-6 max-w-xl text-base leading-8 text-[#8d96b3] sm:text-lg">
              LingoSpark listens, corrects, and talks back while you practice,
              like having a personal tutor right beside you.
            </p>

            <div className="mt-9 flex flex-wrap gap-3">
              <button
                onClick={handleStart}
                disabled={checkingSession}
                className="inline-flex items-center gap-2 rounded-full bg-[#ff6b4a] px-6 py-3 text-sm font-bold text-[#1a0e0a] transition hover:-translate-y-0.5 hover:shadow-lg hover:shadow-[#ff6b4a]/25 disabled:cursor-not-allowed disabled:opacity-70"
              >
                {checkingSession ? (
                  <span className="h-4 w-4 rounded-full border-2 border-[#1a0e0a]/30 border-t-[#1a0e0a] animate-spin" />
                ) : (
                  <CheckCircle2 className="h-4 w-4" />
                )}
                Take the 2-minute assessment
                <ArrowRight className="h-4 w-4" />
              </button>

              <a
                href="#how"
                className="inline-flex items-center gap-2 rounded-full border border-[#2a3557] px-6 py-3 text-sm font-semibold text-[#ede9df] transition hover:border-[#6ee7c9] hover:bg-[#6ee7c9]/5"
              >
                See how it works
              </a>
            </div>
          </div>

          <div className="rounded-lg border border-[#2a3557] bg-[#161f3c] p-6 shadow-2xl shadow-black/30">
            <div className="mb-6 flex items-center justify-between gap-4">
              <div className="flex items-center gap-3 text-sm font-semibold">
                <div className="flex h-9 w-9 items-center justify-center rounded-full bg-gradient-to-br from-[#ff6b4a] to-[#ffb199] text-xs font-extrabold text-[#1a0e0a]">
                  AI
                </div>
                <span>Speaking session · Topic: Travel</span>
              </div>

              <div className="flex shrink-0 items-center gap-2 rounded-full border border-[#6ee7c9]/35 bg-[#6ee7c9]/10 px-3 py-1.5 text-[11px] font-semibold text-[#6ee7c9]">
                <span className="h-1.5 w-1.5 rounded-full bg-[#6ee7c9] animate-pulse" />
                LISTENING
              </div>
            </div>

            <div className="my-6 flex h-20 items-end gap-1">
              {waveformBars.map((height, index) => (
                <span
                  key={`${height}-${index}`}
                  className="flex-1 rounded-sm bg-gradient-to-t from-[#ff6b4a]/25 to-[#ff6b4a] animate-pulse"
                  style={{ height: `${height}%`, animationDelay: `${index * 0.08}s` }}
                />
              ))}
            </div>

            <div className="flex gap-4 border-t border-[#2a3557] pt-5 text-sm leading-7 text-[#8d96b3]">
              <div className="flex-1">
                You: &quot;I have went to Da Lat last month.&quot;
                <br />
                <span className="font-semibold text-[#ede9df]">AI correction:</span>{" "}
                &quot;I <span className="text-[#6ee7c9]">went</span> to Da Lat last month.&quot;
              </div>
              <span className="h-fit rounded-md bg-[#ff6b4a]/10 px-2.5 py-1 text-[11px] font-semibold text-[#ff6b4a]">
                Step 03
              </span>
            </div>
          </div>
        </section>

        <div className="mx-auto max-w-6xl px-5 sm:px-7">
          <div className="h-px bg-[#2a3557]" />
        </div>

        <section id="skills" className="mx-auto w-full max-w-6xl px-5 py-16 sm:px-7 sm:py-20">
          <div className="mb-10 max-w-2xl">
            <div className="mb-4 flex items-center gap-3 text-xs font-semibold uppercase text-[#6ee7c9]">
              <span className="h-px w-6 bg-[#6ee7c9]" />
              Grounded in language science
            </div>
            <h2 className="text-3xl font-extrabold leading-tight text-[#ede9df]">
              Train all four skills in balance
            </h2>
            <p className="mt-4 text-base leading-7 text-[#8d96b3]">
              Every session helps your active and receptive skills grow together, so your English improves as one system.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {skills.map(({ title, description, icon: Icon }) => (
              <article
                key={title}
                className="rounded-lg border border-[#2a3557] bg-[#161f3c] p-5 transition hover:-translate-y-1 hover:border-[#6ee7c9]/40"
              >
                <Icon className="mb-4 h-9 w-9 text-[#6ee7c9]" />
                <h3 className="text-base font-bold text-[#ede9df]">{title}</h3>
                <p className="mt-2 text-sm leading-6 text-[#8d96b3]">{description}</p>
              </article>
            ))}
          </div>
        </section>

        <div className="mx-auto max-w-6xl px-5 sm:px-7">
          <div className="h-px bg-[#2a3557]" />
        </div>

        <section id="how" className="mx-auto w-full max-w-6xl px-5 py-16 sm:px-7 sm:py-20">
          <div className="mb-8 max-w-2xl">
            <div className="mb-4 flex items-center gap-3 text-xs font-semibold uppercase text-[#6ee7c9]">
              <span className="h-px w-6 bg-[#6ee7c9]" />
              Your personalized AI tutor
            </div>
            <h2 className="text-3xl font-extrabold leading-tight text-[#ede9df]">
              Three steps to your own learning path
            </h2>
          </div>

          <div>
            {steps.map((step) => (
              <div
                key={step.number}
                className="grid gap-3 border-b border-[#2a3557] py-6 last:border-b-0 sm:grid-cols-[64px_1fr] sm:gap-6"
              >
                <div className="pt-1 text-sm font-semibold text-[#ff6b4a]">{step.number}</div>
                <div>
                  <h3 className="text-lg font-bold text-[#ede9df]">{step.title}</h3>
                  <p className="mt-2 max-w-xl text-sm leading-7 text-[#8d96b3]">{step.description}</p>
                </div>
              </div>
            ))}
          </div>
        </section>

        <div className="mx-auto max-w-6xl px-5 sm:px-7">
          <div className="h-px bg-[#2a3557]" />
        </div>

        <section id="level" className="mx-auto w-full max-w-6xl px-5 py-16 sm:px-7 sm:py-20">
          <div className="mb-10 max-w-2xl">
            <div className="mb-4 flex items-center gap-3 text-xs font-semibold uppercase text-[#6ee7c9]">
              <span className="h-px w-6 bg-[#6ee7c9]" />
              A clearer way to understand your level
            </div>
            <h2 className="text-3xl font-extrabold leading-tight text-[#ede9df]">
              See what you can actually do with English
            </h2>
            <p className="mt-4 text-base leading-7 text-[#8d96b3]">
              Instead of only showing level codes, LingoSpark describes your real communication ability and recommends what to practice next.
            </p>
          </div>

          <div className="rounded-lg border border-[#2a3557] bg-[#161f3c] p-6 sm:p-8">
            {levels.map((level, index) => (
              <div
                key={level.title}
                className="grid gap-3 border-b border-[#2a3557] py-5 first:pt-0 last:border-b-0 last:pb-0 sm:grid-cols-[54px_1fr] sm:gap-5"
              >
                <div className="pt-1 text-sm font-semibold text-[#ff6b4a]">
                  {String(index + 1).padStart(2, "0")}
                </div>
                <div>
                  <h3 className="text-base font-bold text-[#ede9df]">{level.title}</h3>
                  <p className="mt-2 max-w-3xl text-sm leading-7 text-[#8d96b3]">{level.description}</p>
                </div>
              </div>
            ))}

            <p className="mt-7 max-w-2xl text-sm leading-7 text-[#8d96b3]">
              After the assessment, AI will identify where you are on this path and build lessons that match your real ability.
            </p>
          </div>
        </section>

        <section id="start" className="mx-auto w-full max-w-6xl px-5 pb-16 sm:px-7 sm:pb-20">
          <div className="flex flex-col gap-8 rounded-lg bg-[#ff6b4a] p-8 text-[#1a0e0a] sm:p-10 lg:flex-row lg:items-center lg:justify-between">
            <div>
              <h2 className="text-3xl font-extrabold leading-tight">Ready to get started?</h2>
              <p className="mt-3 max-w-md text-sm leading-7 text-[#1a0e0a]/80">
                Take the free assessment now and get a suggested learning path in just a few minutes.
              </p>
            </div>

            <button
              onClick={handleStart}
              disabled={checkingSession}
              className="inline-flex w-fit items-center gap-2 rounded-full bg-[#1a0e0a] px-6 py-3 text-sm font-bold text-[#ede9df] transition hover:-translate-y-0.5 hover:shadow-lg hover:shadow-black/20 disabled:cursor-not-allowed disabled:opacity-70"
            >
              {checkingSession ? (
                <span className="h-4 w-4 rounded-full border-2 border-[#ede9df]/30 border-t-[#ede9df] animate-spin" />
              ) : (
                <CheckCircle2 className="h-4 w-4" />
              )}
              Take the assessment
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </section>
      </main>

      <footer className="mx-auto flex w-full max-w-6xl flex-col gap-3 border-t border-[#2a3557] px-5 py-9 text-sm text-[#8d96b3] sm:flex-row sm:items-center sm:justify-between sm:px-7">
        <span>© 2026 LingoSpark</span>
        <div className="flex items-center gap-4">
          <span>Your AI tutor for English speaking practice</span>
          <span className="hidden sm:inline">·</span>
          <a href="/privacy" className="transition-colors hover:text-[#ede9df]">Privacy</a>
          <span>·</span>
          <a href="/terms" className="transition-colors hover:text-[#ede9df]">Terms</a>
        </div>
      </footer>

      {showAuthModal && (
        <AuthModal
          redirectPath="/learn"
          initialTab="signup"
          onClose={() => setShowAuthModal(false)}
          onSuccess={handleAuthSuccess}
        />
      )}
    </div>
  );
}
