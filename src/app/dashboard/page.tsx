"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Sparkles, ArrowRight, BookOpen, Clock, Users, UserRound,
  LayoutDashboard, LogOut, Plus, Zap, Crown,
} from "lucide-react";
import { supabaseClient } from "@/lib/supabase-client";
import { PricingModal } from "@/components/PricingModal";
import type { User } from "@supabase/supabase-js";

type Lesson = {
  id: string;
  topic: string;
  level: string;
  duration: string;
  session_type: string;
  tone: string;
  material_id: string | null;
  created_at: string;
};

const LEVEL_COLOR: Record<string, string> = {
  "CEFR A1 Beginner":           "bg-green-50 text-green-600 border-green-100",
  "CEFR A2 Beginner":           "bg-green-50 text-green-600 border-green-100",
  "CEFR B1 Intermediate":       "bg-blue-50 text-blue-600 border-blue-100",
  "CEFR B2 Upper Intermediate": "bg-violet-50 text-violet-600 border-violet-100",
  "CEFR C1 Advanced":           "bg-orange-50 text-orange-600 border-orange-100",
};

function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString("en-US", {
    month: "short", day: "numeric", year: "numeric",
  });
}

export default function Dashboard() {
  const router  = useRouter();
  const [user, setUser]       = useState<User | null>(null);
  const [lessons, setLessons] = useState<Lesson[]>([]);
  const [loading, setLoading] = useState(true);
  const [usage, setUsage]     = useState<{ count: number; reset_at: string; plan: string } | null>(null);
  const [showPricing, setShowPricing] = useState(false);

  useEffect(() => {
    supabaseClient.auth.getUser().then(async ({ data }) => {
      if (!data.user) { router.replace("/"); return; }
      setUser(data.user);

      const [{ data: lessonsData }, { data: usageData }] = await Promise.all([
        supabaseClient
          .from("user_lessons")
          .select("*")
          .eq("user_id", data.user.id)
          .order("created_at", { ascending: false }),
        supabaseClient
          .from("usage")
          .select("count, reset_at, plan")
          .eq("user_id", data.user.id)
          .single(),
      ]);

      setLessons(lessonsData ?? []);
      setUsage(usageData);
      setLoading(false);
    });
  }, [router]);

  const handleLogout = async () => {
    await supabaseClient.auth.signOut();
    router.replace("/");
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <div className="w-10 h-10 rounded-2xl bg-orange-500/10 border border-orange-500/20 flex items-center justify-center">
            <Sparkles className="w-5 h-5 text-orange-400 animate-pulse" />
          </div>
          <p className="text-sm text-slate-400">Loading your lessons…</p>
        </div>
      </div>
    );
  }

  const isPro     = usage?.plan === "pro";
  const remaining = isPro ? -1 : usage ? Math.max(0, 4 - usage.count) : 4;
  const resetDate = usage ? formatDate(usage.reset_at) : "—";

  return (
    <div className="min-h-screen bg-slate-50">
      {/* ── Header ─────────────────────────────────────────────── */}
      <header className="bg-zinc-900 border-b border-zinc-800">
        <div className="max-w-5xl mx-auto px-5 h-14 flex items-center justify-between">
          <a href="/" className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-lg bg-orange-500 flex items-center justify-center shadow-sm shadow-orange-500/30">
              <Sparkles className="w-3.5 h-3.5 text-white" />
            </div>
            <span className="font-bold text-sm text-white tracking-tight">LingoSpark</span>
          </a>
          <div className="flex items-center gap-4">
            <span className="text-xs text-zinc-500 hidden sm:block truncate max-w-[180px]">{user?.email}</span>
            <button
              onClick={handleLogout}
              className="flex items-center gap-1.5 text-xs text-zinc-400 hover:text-white transition-colors"
            >
              <LogOut className="w-3.5 h-3.5" /> Log out
            </button>
          </div>
        </div>
      </header>

      <div className="max-w-5xl mx-auto px-5 py-8">
        {/* ── Page title + stats ─────────────────────────────── */}
        <div className="flex items-start justify-between mb-8 gap-4 flex-wrap">
          <div>
            <div className="flex items-center gap-2.5 mb-1">
              <LayoutDashboard className="w-5 h-5 text-slate-400" />
              <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight">My Lessons</h1>
            </div>
            <p className="text-sm text-slate-500">{lessons.length} lesson{lessons.length !== 1 ? "s" : ""} generated</p>
          </div>

          <div className="flex items-center gap-3 flex-wrap">
            {/* Usage / Plan pill */}
            {isPro ? (
              <div className="flex items-center gap-2 px-4 py-2.5 rounded-2xl border bg-orange-500/10 border-orange-400/30 text-orange-400 text-sm font-medium">
                <Crown className="w-4 h-4" />
                <span>Pro · Unlimited lessons</span>
              </div>
            ) : (
              <div className={`flex items-center gap-2 px-4 py-2.5 rounded-2xl border text-sm font-medium ${
                remaining <= 1 ? "bg-orange-50 border-orange-200 text-orange-700" : "bg-white border-slate-200 text-slate-700"
              }`}>
                <span className={`w-2 h-2 rounded-full ${remaining <= 1 ? "bg-orange-400" : "bg-green-400"}`} />
                <span>{remaining}/4 lessons left · resets {resetDate}</span>
              </div>
            )}

            {!isPro && (
              <button
                onClick={() => setShowPricing(true)}
                className="flex items-center gap-2 px-4 py-2.5 bg-zinc-900 hover:bg-zinc-800 text-white text-sm font-bold rounded-2xl transition-colors border border-zinc-700"
              >
                <Zap className="w-4 h-4 text-orange-400" /> Upgrade to Pro
              </button>
            )}

            <a
              href="/"
              className="flex items-center gap-2 px-4 py-2.5 bg-orange-500 hover:bg-orange-600 text-white text-sm font-bold rounded-2xl transition-colors shadow-lg shadow-orange-500/20"
            >
              <Plus className="w-4 h-4" /> New lesson
            </a>
          </div>
        </div>

        {/* ── Lesson list ────────────────────────────────────── */}
        {lessons.length === 0 ? (
          <div className="bg-white rounded-3xl border border-slate-100 shadow-sm p-16 text-center">
            <div className="w-14 h-14 rounded-2xl bg-orange-50 flex items-center justify-center mx-auto mb-4">
              <BookOpen className="w-7 h-7 text-orange-400" />
            </div>
            <h3 className="text-lg font-bold text-slate-800 mb-2">No lessons yet</h3>
            <p className="text-sm text-slate-500 mb-6">Generate your first lesson plan and it will appear here.</p>
            <a
              href="/"
              className="inline-flex items-center gap-2 px-6 py-3 bg-orange-500 hover:bg-orange-600 text-white text-sm font-bold rounded-2xl transition-colors"
            >
              <Sparkles className="w-4 h-4" /> Generate a lesson
            </a>
          </div>
        ) : (
          <div className="space-y-3">
            {lessons.map(lesson => (
              <div
                key={lesson.id}
                className="bg-white rounded-2xl border border-slate-100 shadow-sm hover:shadow-md hover:border-orange-100 transition-all duration-200 p-5 flex items-center gap-4 group"
              >
                {/* Icon */}
                <div className="shrink-0 w-10 h-10 rounded-xl bg-slate-50 border border-slate-100 flex items-center justify-center group-hover:bg-orange-50 group-hover:border-orange-100 transition-colors">
                  {lesson.session_type === "1-on-1 Tutoring"
                    ? <UserRound className="w-4.5 h-4.5 text-slate-400 group-hover:text-orange-400 transition-colors" />
                    : <Users className="w-4.5 h-4.5 text-slate-400 group-hover:text-orange-400 transition-colors" />
                  }
                </div>

                {/* Info */}
                <div className="flex-1 min-w-0">
                  <p className="font-semibold text-slate-800 truncate mb-1.5">{lesson.topic}</p>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className={`text-[11px] font-bold px-2 py-0.5 rounded-full border ${LEVEL_COLOR[lesson.level] ?? "bg-slate-50 text-slate-500 border-slate-100"}`}>
                      {lesson.level}
                    </span>
                    <span className="flex items-center gap-1 text-[11px] text-slate-400">
                      <Clock className="w-3 h-3" /> {lesson.duration}
                    </span>
                    <span className="text-[11px] text-slate-400">{formatDate(lesson.created_at)}</span>
                  </div>
                </div>

                {/* Action */}
                {lesson.material_id ? (
                  <a
                    href={`/room/${lesson.material_id}`}
                    className="shrink-0 flex items-center gap-1.5 px-4 py-2 bg-slate-50 hover:bg-orange-500 text-slate-500 hover:text-white text-xs font-semibold rounded-xl border border-slate-200 hover:border-orange-500 transition-all duration-200"
                  >
                    View <ArrowRight className="w-3.5 h-3.5" />
                  </a>
                ) : (
                  <span className="shrink-0 text-xs text-slate-300 px-3">Expired</span>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {showPricing && user && (
        <PricingModal
          userId={user.id}
          email={user.email ?? ""}
          onClose={() => setShowPricing(false)}
        />
      )}
    </div>
  );
}
