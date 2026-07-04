// Copyright (c) 2024-2026 Gia-Kiet Bui. All Rights Reserved. — lingospark.us
"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Sparkles, ArrowRight, BookOpen, Clock, Users, UserRound,
  LayoutDashboard, LogOut, Plus, Trash2, AlertTriangle, X, Crown, Search,
} from "lucide-react";
import { Logo } from "@/components/Logo";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import { supabaseClient } from "@/lib/supabase-client";
import { getLearningProgressionDisplay, getLearningProgressionLabel } from "@/lib/learn/progression";
import { track } from "@vercel/analytics";
import { useTranslations } from "next-intl";
import type { User } from "@supabase/supabase-js";

type Subscription = {
  status: string;
  plan: string | null;
  current_period_end: string | null;
};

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

const STEP_COLOR: Record<string, string> = {
  "01": "bg-green-50 text-green-600 border-green-100",
  "02": "bg-green-50 text-green-600 border-green-100",
  "03": "bg-blue-50 text-blue-600 border-blue-100",
  "04": "bg-violet-50 text-violet-600 border-violet-100",
  "05": "bg-orange-50 text-orange-600 border-orange-100",
};

function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString("en-US", {
    month: "short", day: "numeric", year: "numeric",
  });
}

export default function Dashboard() {
  const t = useTranslations("dashboard");
  const router  = useRouter();
  const [user, setUser]       = useState<User | null>(null);
  const [lessons, setLessons] = useState<Lesson[]>([]);
  const [loading, setLoading] = useState(true);
  const [usage, setUsage]           = useState<{ count: number; reset_at: string } | null>(null);
  const [subscription, setSubscription] = useState<Subscription | null>(null);
  const [upgradingPlan, setUpgradingPlan] = useState<"monthly" | "yearly" | null>(null);
  const [search, setSearch]             = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [deletingLesson, setDeletingLesson] = useState<string | null>(null);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [showUpgradedBanner, setShowUpgradedBanner] = useState(false);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get("upgraded") === "1") {
      setShowUpgradedBanner(true);
      router.replace("/dashboard", { scroll: false });
    }
  }, [router]);

  useEffect(() => {
    supabaseClient.auth.getUser().then(async ({ data }) => {
      if (!data.user) { router.replace("/"); return; }
      setUser(data.user);

      const [{ data: lessonsData }, { data: usageData }, { data: subData }] = await Promise.all([
        supabaseClient
          .from("user_lessons")
          .select("*")
          .eq("user_id", data.user.id)
          .order("created_at", { ascending: false }),
        supabaseClient
          .from("usage")
          .select("count, reset_at")
          .eq("user_id", data.user.id)
          .single(),
        supabaseClient
          .from("subscriptions")
          .select("status, plan, current_period_end")
          .eq("user_id", data.user.id)
          .single(),
      ]);

      setLessons(lessonsData ?? []);
      setUsage(usageData);
      setSubscription(subData);
      setLoading(false);
    });
  }, [router]);

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(search), 300);
    return () => clearTimeout(timer);
  }, [search]);

  // past_due = payment failed but within grace period (Stripe retries for 3 days)
  // We still grant access during past_due to avoid frustrating users
  const isPro =
    (subscription?.status === "active" || subscription?.status === "past_due") &&
    !!subscription?.current_period_end &&
    new Date(subscription.current_period_end) > new Date();

  const handleUpgrade = async (plan: "monthly" | "yearly") => {
    track("upgrade_clicked", { plan, source: "dashboard" });
    setUpgradingPlan(plan);
    try {
      const { data: { session } } = await supabaseClient.auth.getSession();
      const res = await fetch("/api/stripe/checkout", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(session?.access_token ? { Authorization: `Bearer ${session.access_token}` } : {}),
        },
        body: JSON.stringify({ plan }),
      });
      const body = await res.json();
      if (body.url) window.location.href = body.url;
      else setUpgradingPlan(null);
    } catch {
      setUpgradingPlan(null);
    }
  };

  const [billingLoading, setBillingLoading] = useState(false);

  const handleManageBilling = async () => {
    setBillingLoading(true);
    try {
      const { data: { session } } = await supabaseClient.auth.getSession();
      const res = await fetch("/api/stripe/portal", {
        method: "POST",
        headers: session?.access_token ? { Authorization: `Bearer ${session.access_token}` } : {},
      });
      const body = await res.json();
      if (body.url) window.location.href = body.url;
      else setBillingLoading(false);
    } catch {
      setBillingLoading(false);
    }
  };

  const handleDeleteLesson = async (lessonId: string) => {
    setDeletingLesson(lessonId);
    const { error } = await supabaseClient.from("user_lessons").delete().eq("id", lessonId);
    if (!error) {
      setLessons(prev => prev.filter(l => l.id !== lessonId));
    }
    setDeletingLesson(null);
  };

  const handleLogout = async () => {
    await supabaseClient.auth.signOut();
    router.replace("/");
  };

  const [logoutAllLoading, setLogoutAllLoading] = useState(false);
  const handleLogoutAllDevices = async () => {
    setLogoutAllLoading(true);
    try {
      const { data: { session } } = await supabaseClient.auth.getSession();
      await fetch("/api/auth/logout-all", {
        method: "POST",
        headers: session?.access_token ? { Authorization: `Bearer ${session.access_token}` } : {},
      });
      await supabaseClient.auth.signOut();
      router.replace("/");
    } catch {
      setLogoutAllLoading(false);
    }
  };

  const handleDeleteAccount = async () => {
    setDeleting(true);
    setDeleteError(null);
    try {
      const res = await fetch("/api/delete-account", { method: "DELETE" });
      if (!res.ok) {
        const body = await res.json();
        setDeleteError(body.error ?? "Something went wrong. Please try again.");
        setDeleting(false);
        return;
      }
      await supabaseClient.auth.signOut();
      router.replace("/");
    } catch {
      setDeleteError("Network error. Please try again.");
      setDeleting(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <div className="w-10 h-10 rounded-2xl bg-orange-500/10 border border-orange-500/20 flex items-center justify-center">
            <Sparkles className="w-5 h-5 text-orange-400 animate-pulse" />
          </div>
          <p className="text-sm text-slate-400">{t("loadingLessons")}</p>
        </div>
      </div>
    );
  }

  const USER_LIMIT = 4;
  const remaining = usage ? Math.max(0, USER_LIMIT - usage.count) : USER_LIMIT;
  const resetDate  = usage ? formatDate(usage.reset_at) : "—";

  const filteredLessons = debouncedSearch.trim()
    ? lessons.filter(l => l.topic.toLowerCase().includes(debouncedSearch.toLowerCase()))
    : lessons;

  return (
    <div className="min-h-screen bg-slate-50">
      {/* ── Header ─────────────────────────────────────────────── */}
      <header className="bg-zinc-900 border-b border-zinc-800">
        <div className="max-w-5xl mx-auto px-5 h-14 flex items-center justify-between">
          <a href="/teach"><Logo theme="dark" /></a>
          <div className="flex items-center gap-3">
            <LanguageSwitcher className="text-zinc-400 hover:text-white hover:bg-zinc-800" />
            <span className="text-xs text-zinc-500 hidden sm:block truncate max-w-[180px]">{user?.email}</span>
            <button
              onClick={() => setShowDeleteConfirm(true)}
              className="flex items-center gap-1.5 text-xs text-zinc-600 hover:text-red-400 transition-colors"
              title={t("deleteAccountFull")}
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span className="hidden xs:inline sm:inline">{t("deleteAccount")}</span>
              <span className="hidden sm:inline"> {t("deleteAccountFull").split(" ").slice(1).join(" ")}</span>
            </button>
            <button
              onClick={handleLogoutAllDevices}
              disabled={logoutAllLoading}
              className="hidden sm:flex items-center gap-1.5 text-xs text-zinc-500 hover:text-orange-400 transition-colors"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>{t("allDevices")}</span>
            </button>
            <button
              onClick={handleLogout}
              className="flex items-center gap-1.5 text-xs text-zinc-400 hover:text-white transition-colors"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span className="inline">{t("logOut")}</span>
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
              <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight">{t("myLessons")}</h1>
            </div>
            <p className="text-sm text-slate-500">{t("lessonsGenerated", { count: lessons.length })}</p>
          </div>

          <div className="flex items-center gap-2 sm:gap-3 flex-wrap">
            {/* Usage / Plan pill */}
            {isPro ? (
              <div className="flex items-center gap-2 px-4 py-2.5 rounded-2xl border bg-orange-50 border-orange-200 text-orange-700 text-sm font-medium">
                <Crown className="w-4 h-4 text-orange-500" />
                <span>{t("proUnlimited", { plan: subscription?.plan === "yearly" ? "Yearly" : "Monthly" })}</span>
              </div>
            ) : (
              <div className={`flex items-center gap-2 px-4 py-2.5 rounded-2xl border text-sm font-medium ${
                remaining <= 2 ? "bg-orange-50 border-orange-200 text-orange-700" : "bg-white border-slate-200 text-slate-700"
              }`}>
                <span className={`w-2 h-2 rounded-full ${remaining <= 2 ? "bg-orange-400" : "bg-green-400"}`} />
                <span>{t("usageRemaining", { count: remaining, date: resetDate })}</span>
              </div>
            )}

            <a
              href="/teach"
              className="flex items-center gap-2 px-4 py-2.5 bg-orange-500 hover:bg-orange-600 text-white text-sm font-bold rounded-2xl transition-colors shadow-lg shadow-orange-500/20"
            >
              <Plus className="w-4 h-4" /> {t("newLesson")}
            </a>
          </div>
        </div>

        {/* ── Stripe success banner ──────────────────────────── */}
        {showUpgradedBanner && (
          <div className="mb-6 flex items-center gap-3 p-4 bg-green-50 border border-green-200 rounded-2xl text-green-700 text-sm font-medium">
            <Crown className="w-4 h-4 text-green-500 shrink-0" />
            {t("upgradedBanner")}
          </div>
        )}

        {/* ── Current plan card (Pro users) ──────────────────── */}
        {isPro && (
          <div className="mb-6 bg-zinc-900 rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center gap-4">
            {/* Left: plan info */}
            <div className="flex-1 flex items-start gap-4">
              <div className="w-11 h-11 rounded-xl bg-orange-500 flex items-center justify-center shrink-0 shadow-lg shadow-orange-500/30">
                <Crown className="w-5 h-5 text-white" />
              </div>
              <div>
                <div className="flex items-center gap-2 mb-1">
                  <span className="text-white font-extrabold text-base">
                    Pro {subscription?.plan === "yearly" ? "Yearly" : "Monthly"}
                  </span>
                  <span className="px-2 py-0.5 bg-green-500/20 border border-green-500/30 text-green-400 text-[10px] font-bold rounded-full tracking-wide">
                    {t("proActive")}
                  </span>
                </div>
                <p className="text-zinc-400 text-sm">
                  {subscription?.plan === "yearly"
                    ? t("proYearlyPrice")
                    : t("proMonthlyPrice")}
                </p>
                <p className="text-zinc-500 text-xs mt-1">
                  {t("proRenews")}{" "}
                  <span className="text-zinc-300 font-medium">
                    {subscription?.current_period_end ? formatDate(subscription.current_period_end) : "—"}
                  </span>
                </p>
              </div>
            </div>

            {/* Right: perks + button */}
            <div className="flex flex-col sm:items-end gap-3 shrink-0">
              <div className="flex flex-wrap gap-x-4 gap-y-1">
                {[t("perkUnlimited"), t("perkPriority"), t("perkCancel")].map((perk) => (
                  <span key={perk} className="flex items-center gap-1 text-xs text-zinc-400">
                    <span className="w-3.5 h-3.5 rounded-full bg-orange-500/20 text-orange-400 flex items-center justify-center text-[9px] font-bold">✓</span>
                    {perk}
                  </span>
                ))}
              </div>
              <button
                onClick={handleManageBilling}
                disabled={billingLoading}
                className="flex items-center gap-1.5 px-4 py-2 bg-zinc-800 hover:bg-zinc-700 text-zinc-300 hover:text-white text-xs font-semibold rounded-xl transition-colors disabled:opacity-50"
              >
                {billingLoading && <span className="w-3 h-3 border-2 border-zinc-500 border-t-zinc-200 rounded-full animate-spin" />}
                {billingLoading ? t("billingOpening") : t("manageBilling")}
              </button>
            </div>
          </div>
        )}

        {/* ── Upgrade prompt (free users only) ───────────────── */}
        {!isPro && remaining > 1 && (
          <div className="mb-6 flex items-center justify-between gap-4 p-4 bg-white border border-slate-200 rounded-2xl flex-wrap">
            <div className="flex items-center gap-2 text-sm text-slate-600">
              <Crown className="w-4 h-4 text-orange-400 shrink-0" />
              <span>{t("upgradeFromFree", { price: "$4.99" })}</span>
            </div>
            <div className="flex gap-2 shrink-0">
              <button
                onClick={() => handleUpgrade("monthly")}
                disabled={upgradingPlan !== null}
                className="px-4 py-2 text-xs font-semibold text-slate-600 bg-slate-100 hover:bg-slate-200 disabled:opacity-60 rounded-xl transition-colors"
              >
                {upgradingPlan === "monthly" ? t("redirecting") : t("monthly")}
              </button>
              <button
                onClick={() => handleUpgrade("yearly")}
                disabled={upgradingPlan !== null}
                className="px-4 py-2 text-xs font-bold text-white bg-orange-500 hover:bg-orange-600 disabled:opacity-60 rounded-xl transition-colors flex items-center gap-1.5"
              >
                {upgradingPlan === "yearly" ? <span className="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin" /> : <Crown className="w-3.5 h-3.5" />}
                {upgradingPlan === "yearly" ? t("redirecting") : t("yearly")}
              </button>
            </div>
          </div>
        )}

        {/* ── Upgrade cards — shown urgently when almost out ── */}
        {!isPro && remaining <= 1 && (
          <div className="mb-8 grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="bg-white border border-slate-200 rounded-2xl p-5 flex flex-col gap-3">
              <div className="flex items-center justify-between">
                <span className="text-sm font-bold text-slate-800">{t("monthly")}</span>
                <span className="text-lg font-extrabold text-orange-500">$4.99<span className="text-xs font-medium text-slate-400">/mo</span></span>
              </div>
              <p className="text-xs text-slate-500">Unlimited lessons, cancel anytime.</p>
              <button
                onClick={() => handleUpgrade("monthly")}
                disabled={upgradingPlan !== null}
                className="w-full py-2.5 bg-orange-500 hover:bg-orange-600 disabled:opacity-60 text-white text-sm font-bold rounded-xl transition-colors flex items-center justify-center gap-2"
              >
                {upgradingPlan === "monthly" ? <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" /> : <Crown className="w-4 h-4" />}
                {upgradingPlan === "monthly" ? t("redirecting") : t("upgrade")}
              </button>
            </div>
            <div className="bg-orange-500 rounded-2xl p-5 flex flex-col gap-3 relative overflow-hidden">
              <div className="absolute top-3 right-3 bg-white/20 text-white text-[10px] font-bold px-2 py-0.5 rounded-full">{t("bestValue")}</div>
              <div className="flex items-center justify-between">
                <span className="text-sm font-bold text-white">{t("yearly")}</span>
                <span className="text-lg font-extrabold text-white">$48<span className="text-xs font-medium text-orange-200">/yr</span></span>
              </div>
              <p className="text-xs text-orange-100">Save $11.88 vs monthly.</p>
              <button
                onClick={() => handleUpgrade("yearly")}
                disabled={upgradingPlan !== null}
                className="w-full py-2.5 bg-white hover:bg-orange-50 disabled:opacity-60 text-orange-500 text-sm font-bold rounded-xl transition-colors flex items-center justify-center gap-2"
              >
                {upgradingPlan === "yearly" ? <span className="w-4 h-4 border-2 border-orange-300 border-t-orange-500 rounded-full animate-spin" /> : <Crown className="w-4 h-4" />}
                {upgradingPlan === "yearly" ? "Redirecting…" : "Upgrade"}
              </button>
            </div>
          </div>
        )}

        {/* ── AI Learning entry card ─────────────────────────── */}
        <a
          href="/learn"
          className="mb-6 flex items-center justify-between gap-4 p-4 bg-white border border-slate-200 rounded-2xl hover:border-blue-200 hover:shadow-sm transition-all group"
        >
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-blue-50 border border-blue-100 flex items-center justify-center group-hover:bg-blue-100 transition-colors shrink-0">
              <BookOpen className="w-5 h-5 text-blue-500" />
            </div>
            <div>
              <p className="text-sm font-bold text-slate-800">{t("learnModuleHeading")}</p>
              <p className="text-xs text-slate-500">{t("learnModuleSubtext")}</p>
            </div>
          </div>
          <ArrowRight className="w-4 h-4 text-slate-300 group-hover:text-blue-400 transition-colors shrink-0" />
        </a>

        {/* ── Search bar ─────────────────────────────────────── */}
        {lessons.length > 0 && (
          <div className="relative mb-5">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" />
            <input
              type="text"
              placeholder={t("searchPlaceholder")}
              value={search}
              onChange={e => setSearch(e.target.value)}
              className="w-full pl-11 pr-4 py-3 bg-white border border-slate-200 rounded-2xl text-sm text-slate-700 placeholder:text-slate-400 focus:border-orange-400 focus:ring-4 focus:ring-orange-400/10 focus:outline-none transition-all"
            />
          </div>
        )}

        {/* ── Lesson list ────────────────────────────────────── */}
        {lessons.length === 0 ? (
          <div className="bg-white rounded-3xl border border-slate-100 shadow-sm p-16 text-center">
            <div className="w-14 h-14 rounded-2xl bg-orange-50 flex items-center justify-center mx-auto mb-4">
              <BookOpen className="w-7 h-7 text-orange-400" />
            </div>
            <h3 className="text-lg font-bold text-slate-800 mb-2">{t("noLessonsHeading")}</h3>
            <p className="text-sm text-slate-500 mb-6">{t("noLessonsDesc")}</p>
            <a
              href="/teach"
              className="inline-flex items-center gap-2 px-6 py-3 bg-orange-500 hover:bg-orange-600 text-white text-sm font-bold rounded-2xl transition-colors"
            >
              <Sparkles className="w-4 h-4" /> {t("generateLesson")}
            </a>
          </div>
        ) : filteredLessons.length === 0 ? (
          <div className="bg-white rounded-3xl border border-slate-100 shadow-sm p-12 text-center">
            <Search className="w-8 h-8 text-slate-300 mx-auto mb-3" />
            <p className="text-sm text-slate-500">{t("noSearchResults")} <span className="font-semibold text-slate-700">"{search}"</span></p>
          </div>
        ) : (
          <div className="space-y-3">
            {filteredLessons.map(lesson => {
              const levelDisplay = getLearningProgressionDisplay(lesson.level);
              const levelLabel = getLearningProgressionLabel(lesson.level);
              const levelColor = STEP_COLOR[levelDisplay.displayStep] ?? "bg-slate-50 text-slate-500 border-slate-100";
              return (
              <div key={lesson.id} className="relative group flex items-center gap-2">
                {/* Entire card is clickable */}
                {lesson.material_id ? (
                  <a
                    href={`/room/${lesson.material_id}`}
                    className="flex-1 min-w-0 block bg-white rounded-2xl border border-slate-100 shadow-sm hover:shadow-md hover:border-orange-200 transition-all duration-200 p-4 sm:p-5 flex items-center gap-3 sm:gap-4"
                  >
                    <div className="shrink-0 hidden xs:flex w-10 h-10 rounded-xl bg-slate-50 border border-slate-100 items-center justify-center group-hover:bg-orange-50 group-hover:border-orange-100 transition-colors">
                      {lesson.session_type === "1-on-1 Tutoring"
                        ? <UserRound className="w-4 h-4 text-slate-400 group-hover:text-orange-400 transition-colors" />
                        : <Users className="w-4 h-4 text-slate-400 group-hover:text-orange-400 transition-colors" />
                      }
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="font-semibold text-slate-800 truncate mb-1.5 text-sm sm:text-base">{lesson.topic}</p>
                      <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                        <span className={`text-[10px] sm:text-[11px] font-bold px-2 py-0.5 rounded-full border ${levelColor}`}>
                          {levelLabel}
                        </span>
                        <span className="flex items-center gap-1 text-[10px] sm:text-[11px] text-slate-400">
                          <Clock className="w-3 h-3" /> {lesson.duration}
                        </span>
                        <span className="text-[10px] sm:text-[11px] text-slate-400 hidden sm:inline">{formatDate(lesson.created_at)}</span>
                      </div>
                    </div>
                    <ArrowRight className="w-4 h-4 text-slate-300 group-hover:text-orange-400 transition-colors shrink-0" />
                  </a>
                ) : (
                  <div className="flex-1 min-w-0 bg-white rounded-2xl border border-slate-100 shadow-sm p-4 sm:p-5 flex items-center gap-3 sm:gap-4 opacity-60">
                    <div className="shrink-0 hidden xs:flex w-10 h-10 rounded-xl bg-slate-50 border border-slate-100 items-center justify-center">
                      {lesson.session_type === "1-on-1 Tutoring"
                        ? <UserRound className="w-4 h-4 text-slate-400" />
                        : <Users className="w-4 h-4 text-slate-400" />
                      }
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="font-semibold text-slate-800 truncate mb-1.5 text-sm sm:text-base">{lesson.topic}</p>
                      <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                        <span className={`text-[10px] sm:text-[11px] font-bold px-2 py-0.5 rounded-full border ${levelColor}`}>
                          {levelLabel}
                        </span>
                        <span className="text-[10px] sm:text-[11px] text-slate-300">{t("expired")}</span>
                      </div>
                    </div>
                  </div>
                )}
                {/* Delete button — outside card on desktop, inside on mobile */}
                <button
                  onClick={(e) => { e.preventDefault(); handleDeleteLesson(lesson.id); }}
                  disabled={deletingLesson === lesson.id}
                  className="shrink-0 p-2 text-slate-300 hover:text-red-400 hover:bg-red-50 rounded-xl transition-all duration-200 disabled:opacity-40"
                  title={t("deleteLesson")}
                >
                  {deletingLesson === lesson.id
                    ? <span className="w-3.5 h-3.5 border-2 border-slate-300 border-t-red-400 rounded-full animate-spin block" />
                    : <Trash2 className="w-3.5 h-3.5" />
                  }
                </button>
              </div>
              );
            })}
          </div>
        )}
      </div>

      {/* ── Delete account confirmation modal ──────────────────── */}
      {showDeleteConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/70 backdrop-blur-sm" onClick={() => setShowDeleteConfirm(false)} />
          <div className="relative w-full max-w-md bg-zinc-900 border border-zinc-800 rounded-3xl shadow-2xl p-7 animate-in fade-in zoom-in-95 duration-200">
            <button
              onClick={() => setShowDeleteConfirm(false)}
              className="absolute top-5 right-5 text-zinc-600 hover:text-zinc-400 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="w-14 h-14 rounded-2xl bg-red-500/10 border border-red-500/20 flex items-center justify-center mb-5">
              <AlertTriangle className="w-7 h-7 text-red-400" />
            </div>

            <h2 className="text-lg font-bold text-white mb-2">{t("deleteAccountModal.heading")}</h2>
            <p className="text-sm text-zinc-400 leading-relaxed mb-2">
              {t("deleteAccountModal.body")}
              <span className="text-white font-medium"> {t("deleteAccountModal.warning")}</span>
            </p>
            <p className="text-xs text-zinc-500 mb-6">
              {t("deleteAccountModal.signedInAs")} <span className="text-zinc-300">{user?.email}</span>
            </p>

            {deleteError && (
              <div className="mb-4 p-3 bg-red-500/10 border border-red-500/20 rounded-xl text-sm text-red-400">
                {deleteError}
              </div>
            )}

            <div className="flex gap-3">
              <button
                onClick={() => setShowDeleteConfirm(false)}
                disabled={deleting}
                className="flex-1 py-3 text-sm font-medium text-zinc-300 bg-zinc-800 hover:bg-zinc-700 rounded-xl transition-colors disabled:opacity-50"
              >
                {t("deleteAccountModal.cancel")}
              </button>
              <button
                onClick={handleDeleteAccount}
                disabled={deleting}
                className="flex-1 py-3 text-sm font-bold text-white bg-red-500 hover:bg-red-600 rounded-xl transition-colors disabled:opacity-50 flex items-center justify-center gap-2"
              >
                {deleting ? (
                  <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                ) : (
                  <Trash2 className="w-4 h-4" />
                )}
                {deleting ? t("deleteAccountModal.deleting") : t("deleteAccountModal.confirm")}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
