// Copyright (c) 2024-2026 Gia-Kiet Bui. All Rights Reserved. — lingospark.us
"use client";

import { useState, useEffect, useRef } from "react";
import {
  Sparkles, Copy, Check, Link as LinkIcon, ArrowRight,
  Eye, FileText, Printer, Loader2, Zap, RotateCcw, ChevronDown,
  BookOpen, MessageCircle, Users, UserRound, Volume2, QrCode, Pencil,
  LogOut, Crown, X, ShieldCheck,
} from "lucide-react";
import { Logo } from "@/components/Logo";
import { QRCodeSVG } from "qrcode.react";
import { MaterialPreview } from "@/components/MaterialPreview";
import { AuthModal } from "@/components/AuthModal";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import { supabaseClient } from "@/lib/supabase-client";
import { getLearningProgressionDisplay, getLearningProgressionLabel } from "@/lib/learn/progression";
import { track } from "@vercel/analytics";
import { useTranslations } from "next-intl";
import type { User } from "@supabase/supabase-js";

const FEATURES_META = [
  { icon: <Zap className="w-4 h-4" />,            color: "bg-orange-50 text-orange-500",   key: "under10s"  },
  { icon: <BookOpen className="w-4 h-4" />,        color: "bg-blue-50 text-blue-500",       key: "sixSections" },
  { icon: <QrCode className="w-4 h-4" />,          color: "bg-violet-50 text-violet-500",   key: "qrSharing"  },
  { icon: <Pencil className="w-4 h-4" />,          color: "bg-emerald-50 text-emerald-500", key: "editable"   },
  { icon: <Printer className="w-4 h-4" />,         color: "bg-slate-100 text-slate-500",    key: "printReady" },
  { icon: <Users className="w-4 h-4" />,           color: "bg-amber-50 text-amber-500",     key: "groupOrOne" },
];

const EXAMPLE = {
  vocab: [
    { word: "wave",       meaning: "A line of water that moves across the sea",          example: "The children jumped over the waves." },
    { word: "sunscreen",  meaning: "A cream you put on your skin to protect from the sun", example: "Always wear sunscreen at the beach." },
    { word: "sandy",      meaning: "Covered with sand",                                  example: "We sat on the sandy shore." },
  ],
  questions: [
    "Do you like going to the beach? Why or why not?",
    "What do you usually bring with you to the beach?",
    "What is your favourite thing to do at the beach?",
  ],
  topic: "A Day at the Beach",
  level: "STEP_02",
  duration: "60 mins",
};

const HISTORY_KEY = "lingospark_history";
const OLD_HISTORY_KEY = "text2talk_history";
const DEFAULT_LEVEL = "STEP_03";
const REGENERATE_SECTIONS = ["vocabulary", "discussion_questions", "idioms", "simplify", "natural_examples"] as const;
const TEACH_LEVEL_OPTIONS = ["STEP_01", "STEP_02", "STEP_03", "STEP_04", "STEP_05"].map(value => ({
  value,
  label: getLearningProgressionLabel(value),
}));

type RegenerateSection = typeof REGENERATE_SECTIONS[number];
type SelectOption = string | { value: string; label: string };

function toTeachingLevelValue(level: unknown): string {
  const display = getLearningProgressionDisplay(level);
  return `STEP_${display.displayStep}`;
}

function selectOptionLabel(option: SelectOption): string {
  return typeof option === "string" ? option : option.label;
}

function selectOptionValue(option: SelectOption): string {
  return typeof option === "string" ? option : option.value;
}

export default function Home() {
  const t = useTranslations("home");

  const LOADING_STEPS = [
    { msg: t("loadingSteps.analyzing"),  pct: 15 },
    { msg: t("loadingSteps.crafting"),   pct: 35 },
    { msg: t("loadingSteps.building"),   pct: 55 },
    { msg: t("loadingSteps.writing"),    pct: 75 },
    { msg: t("loadingSteps.finishing"),  pct: 92 },
  ];

  const SOURCE_TABS = [
    { id: "topic" as const, label: t("form.tabs.topic") },
    { id: "url"   as const, label: t("form.tabs.url")   },
    { id: "text"  as const, label: t("form.tabs.text")  },
  ];

  const [topic, setTopic]             = useState("");
  const [sourceType, setSourceType]   = useState<"topic"|"url"|"text">("topic");
  const [level, setLevel]             = useState(DEFAULT_LEVEL);
  const [duration, setDuration]       = useState("60 mins");
  const [sessionType, setSessionType] = useState("Group Discussion");
  const [tone, setTone]               = useState("Standard");
  const [language, setLanguage]       = useState("English");
  const [isGenerating, setIsGenerating] = useState(false);
  const [generatingFrom, setGeneratingFrom] = useState<"hero" | "main" | null>(null);
  const [loadingStep, setLoadingStep] = useState(0);
  const [generatedMaterial, setGeneratedMaterial] = useState<any>(null);
  const [copied, setCopied]           = useState(false);
  const [isDocCopied, setIsDocCopied] = useState(false);
  const [history, setHistory]         = useState<any[]>([]);
  const [shareableLink, setShareableLink] = useState("");
  const [shortLink, setShortLink]     = useState("");
  const [isDecoding, setIsDecoding]   = useState(false);
  const [errorMsg, setErrorMsg]       = useState<string | null>(null);
  const [user, setUser]               = useState<User | null>(null);
  const [showAuthModal, setShowAuthModal]     = useState(false);
  const [authModalReason, setAuthModalReason] = useState<"trial_limit" | "usage_limit" | undefined>();
  const [usageRemaining, setUsageRemaining]   = useState<number | null>(null);
  const [loginToast, setLoginToast]           = useState<string | null>(null);
  const [upgradingPlan, setUpgradingPlan]     = useState<"monthly" | "yearly" | null>(null);
  const [regeneratingSection, setRegeneratingSection] = useState<RegenerateSection | null>(null);
  const [saveStatus, setSaveStatus] = useState<"idle" | "saving" | "saved" | "local">("idle");
  const [undoMaterial, setUndoMaterial] = useState<any | null>(null);
  const [isUndoing, setIsUndoing] = useState(false);
  const formRef    = useRef<HTMLDivElement>(null);
  const exampleRef = useRef<HTMLDivElement>(null);

  const TOPIC_SUGGESTIONS = language === "Vietnamese"
    ? [
        { label: t("form.examples.market"), value: "Đi chợ cuối tuần" },
        { label: t("form.examples.coffee"), value: "Gọi cà phê ở quán" },
        { label: t("form.examples.travel"), value: "Hỏi đường khi đi du lịch" },
        { label: t("form.examples.daily"), value: "Thói quen hằng ngày" },
      ]
    : [
        { label: t("form.examples.coffee"), value: "Ordering coffee at a cafe" },
        { label: t("form.examples.interview"), value: "Job interview practice" },
        { label: t("form.examples.travel"), value: "Travel problems" },
        { label: t("form.examples.daily"), value: "Daily routines" },
      ];

  const OUTCOME_ITEMS = [
    t("form.outcomes.warmup"),
    t("form.outcomes.vocabulary"),
    t("form.outcomes.discussion"),
    t("form.outcomes.rolePlay"),
  ];

  const sourceHint =
    sourceType === "topic" ? t("form.hints.topic")
    : sourceType === "url" ? t("form.hints.url")
    : t("form.hints.text");

  const levelStep = Number(getLearningProgressionDisplay(level).displayStep);
  const levelHint =
    levelStep <= 2 ? t("form.levelHints.beginner")
    : levelStep >= 5 ? t("form.levelHints.advanced")
    : t("form.levelHints.intermediate");

  const sessionHint =
    sessionType === "1-on-1 Tutoring" ? t("form.sessionHints.oneOnOne") : t("form.sessionHints.group");

  const scrollToForm    = () => formRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  const scrollToExample = () => exampleRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  const analyticsMeta = (extra: Record<string, string | boolean | number | undefined> = {}) => ({
    level,
    duration,
    sessionType,
    tone,
    language,
    sourceType,
    is_user: !!user,
    is_pro: usageRemaining === -1,
    ...extra,
  });

  const openAuthModal = (reason?: "trial_limit" | "usage_limit", source = "unknown") => {
    track("signup_prompt_opened", analyticsMeta({ reason: reason ?? "manual", source }));
    setAuthModalReason(reason);
    setShowAuthModal(true);
  };

  useEffect(() => {
    const saved = localStorage.getItem(HISTORY_KEY) ?? localStorage.getItem(OLD_HISTORY_KEY);
    const oldSaved = localStorage.getItem(OLD_HISTORY_KEY);
    if (oldSaved && !localStorage.getItem(HISTORY_KEY)) {
      localStorage.setItem(HISTORY_KEY, oldSaved);
      localStorage.removeItem(OLD_HISTORY_KEY);
    }
    if (saved) try { setHistory(JSON.parse(saved)); } catch {}
    const params = new URLSearchParams(window.location.search);
    if (params.get("error") === "auth_callback_failed") {
      setErrorMsg("Sign-in failed. Please try again.");
      window.history.replaceState({}, "", window.location.pathname);
    }
    const dataParam = params.get("data");
    if (dataParam && dataParam.length < 50_000) {
      setIsDecoding(true);
      decompressFromEncodedURIComponent(dataParam)
        .then(json => {
          const d = JSON.parse(json);
          setGeneratedMaterial(d);
          setSaveStatus(d._localOnly === true ? "local" : "idle");
          setUndoMaterial(null);
          setTopic(d.topic ?? ""); setLevel(toTeachingLevelValue(d.level ?? DEFAULT_LEVEL));
          setDuration(d.duration ?? "60 mins"); setSessionType(d.sessionType ?? "Group Discussion");
          setTone(d.tone ?? "Standard"); setLanguage(d.language ?? "English");
        })
        .catch(() => setErrorMsg("Couldn't load the shared material — the link may be broken."))
        .finally(() => setIsDecoding(false));
    }
  }, []);

  useEffect(() => {
    if (!generatedMaterial) { setShareableLink(""); setShortLink(""); return; }
    const isLocalOnly = generatedMaterial._localOnly === true;
    const short = generatedMaterial.id && !isLocalOnly ? `${window.location.origin}/room/${generatedMaterial.id}` : "";
    setShortLink(short);
    compressToEncodedURIComponent(JSON.stringify(generatedMaterial))
      .then(enc => setShareableLink(`${window.location.origin}/teach?data=${enc}`))
      .catch(() => { if (short) setShareableLink(short); });
  }, [generatedMaterial]);

  useEffect(() => {
    supabaseClient.auth.getUser().then(async ({ data }) => {
      setUser(data.user);
      // Fetch usage + subscription on load so logged-in users see remaining count immediately
      if (data.user) {
        const [{ data: usageData }, { data: subData }] = await Promise.all([
          supabaseClient.from("usage").select("count").eq("user_id", data.user.id).single(),
          supabaseClient.from("subscriptions").select("status, current_period_end").eq("user_id", data.user.id).single(),
        ]);
        const isPro = subData?.status === "active" && subData?.current_period_end && new Date(subData.current_period_end) > new Date();
        if (isPro) {
          setUsageRemaining(-1);
        } else if (usageData) {
          setUsageRemaining(Math.max(0, 4 - usageData.count));
        }
      }
    });
    const { data: { subscription } } = supabaseClient.auth.onAuthStateChange((event, session) => {
      const newUser = session?.user ?? null;
      setUser(prev => {
        if (event === "SIGNED_IN" && !prev && newUser) {
          const name = newUser.user_metadata?.full_name
            || newUser.user_metadata?.name
            || newUser.email?.split("@")[0]
            || "there";
          setLoginToast(name);
          setTimeout(() => setLoginToast(null), 4000);
        }
        return newUser;
      });
    });
    return () => subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (!isGenerating) { setLoadingStep(0); return; }
    const id = setInterval(() => setLoadingStep(s => Math.min(s + 1, LOADING_STEPS.length - 1)), 2200);
    return () => clearInterval(id);
  }, [isGenerating]);

  const saveToHistory = (m: any) => setHistory(prev => {
    const next = [m, ...prev.filter(i => i.id !== m.id)].slice(0, 10);
    localStorage.setItem(HISTORY_KEY, JSON.stringify(next));
    return next;
  });

  const updateGeneratedMaterial = (m: any) => {
    setGeneratedMaterial(m);
    saveToHistory(m);
  };

  const handleGenerate = async (e: React.FormEvent, source: "hero" | "main" = "main") => {
    e.preventDefault();
    if (!topic) return;
    setIsGenerating(true); setGeneratingFrom(source); setGeneratedMaterial(null); setErrorMsg(null);
    setSaveStatus("idle"); setUndoMaterial(null);
    track("form_submit", analyticsMeta({ source }));
    try {
      const { data: { session } } = await supabaseClient.auth.getSession();
      const token = session?.access_token;

      const res = await fetch("/api/generate", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({ topic, level, duration, sessionType, tone, sourceType, language }),
      });

      const data = await res.json().catch(() => ({}));

      if (res.status === 429) {
        if (data.error === "rate_limit") {
          const resetMs     = data.reset as number | undefined;
          const minutesLeft = resetMs ? Math.max(1, Math.ceil((resetMs - Date.now()) / 60_000)) : 60;
          const limit       = data.limit ?? 15;
          throw new Error(
            `You've reached the limit of ${limit} lesson plans per hour. Please try again in ${minutesLeft} minute${minutesLeft !== 1 ? "s" : ""}.`
          );
        }
        throw new Error(data.error || "Too many requests. Please try again later.");
      }

      if (res.status === 403) {
        if (data.error === "trial_limit" || data.error === "usage_limit") {
          track("limit_hit", analyticsMeta({ type: data.error }));
          openAuthModal(data.error, "generation_limit");
        }
        return;
      }

      if (!res.ok) throw new Error(data.error || "Generation failed. Please try again.");

      track("lesson_generated", analyticsMeta());
      setGeneratedMaterial(data);
      setSaveStatus("idle"); setUndoMaterial(null);
      saveToHistory(data);
      if (typeof data.remaining === "number") setUsageRemaining(data.remaining);
    } catch (err: any) {
      track("generation_failed", analyticsMeta({ error: String(err?.message || "unknown").slice(0, 80) }));
      setErrorMsg(err.message || "Something went wrong. Please try again.");
    } finally { setIsGenerating(false); setGeneratingFrom(null); }
  };

  const handleLogout = async () => {
    await supabaseClient.auth.signOut();
    setUser(null);
    setUsageRemaining(null);
  };

  const handleUpgrade = async (plan: "monthly" | "yearly") => {
    track("upgrade_clicked", { plan, source: "landing" });
    track("checkout_started", analyticsMeta({ plan, source: "landing" }));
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

  const copyLink = async () => {
    const link = shortLink || shareableLink;
    if (!link) return;
    track("copy_link_clicked", analyticsMeta({ has_short_link: !!shortLink }));
    try {
      await navigator.clipboard.writeText(link);
    } catch {
      // Fallback for browsers that block clipboard API
      const el = document.createElement("textarea");
      el.value = link; el.style.position = "fixed"; el.style.opacity = "0";
      document.body.appendChild(el); el.select();
      document.execCommand("copy");
      document.body.removeChild(el);
    }
    setCopied(true); setTimeout(() => setCopied(false), 2000);
  };

  const copyDocument = () => {
    if (!generatedMaterial) return;
    const { content, duration, topic } = generatedMaterial;
    const materialLevel = generatedMaterial.level || level;
    let md = `# ${content.topic || topic}\nLearning step: ${getLearningProgressionLabel(materialLevel)} | Duration: ${duration}\n\n`;
    if (content.intro) md += `${content.intro}\n\n`;
    if (content.ice_breakers?.length) md += `## Ice Breakers\n${content.ice_breakers.map((q: string, i: number) => `${i+1}. ${q}`).join("\n")}\n\n`;
    if (content.vocabulary?.length) {
      md += `## Vocabulary\n${content.vocabulary.map((v: any) => `- **${v.word}**: ${v.meaning}${v.example ? `\n  Example: ${v.example}` : ""}`).join("\n")}\n\n`;
    }
    if (content.tone_practice?.length) {
      md += `## Tone Practice\n${content.tone_practice.map((item: any) => `- ${item.base}: ${(item.pairs || []).map((p: any) => `${p.word} (${p.tone})`).join(", ")}`).join("\n")}\n\n`;
    }
    if (content.idioms?.length) {
      md += `## ${generatedMaterial.language === "Vietnamese" ? "Useful Phrases" : "Idioms"}\n${content.idioms.map((i: any) => `- **${i.idiom}**: ${i.meaning}${i.example ? `\n  Example: ${i.example}` : ""}`).join("\n")}\n\n`;
    }
    if (content.discussion_questions?.length) md += `## Discussion Questions\n${content.discussion_questions.map((q: string, i: number) => `${i+1}. ${q}`).join("\n")}\n\n`;
    if (content.role_play?.scenario) {
      md += `## Role Play\nScenario: ${content.role_play.scenario}\n`;
      if (content.role_play.roles?.length) md += `Roles:\n${content.role_play.roles.map((role: string) => `- ${role}`).join("\n")}\n`;
    }
    navigator.clipboard.writeText(md.trim());
    track("copy_text_clicked", analyticsMeta());
    setIsDocCopied(true); setTimeout(() => setIsDocCopied(false), 2000);
  };

  const handlePrint = () => {
    track("print_clicked", analyticsMeta());
    window.print();
  };

  const saveMaterialChanges = async (material: any): Promise<any | null> => {
    if (!material?.id) return null;
    const { data: { session } } = await supabaseClient.auth.getSession();
    const token = session?.access_token;
    if (!token) return null;

    try {
      const res = await fetch(`/api/materials/${material.id}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          content: material.content,
          topic: material.topic,
          level: material.level || level,
          duration: material.duration || duration,
          sessionType: material.sessionType || sessionType,
          tone: material.tone || tone,
          language: material.language || language,
        }),
      });
      if (!res.ok) return null;
      return res.json();
    } catch {
      return null;
    }
  };

  const regenerateSection = async (section: RegenerateSection) => {
    if (!generatedMaterial || regeneratingSection) return;
    setRegeneratingSection(section);
    setErrorMsg(null);
    track("regenerate_section_clicked", analyticsMeta({ section }));
    try {
      const res = await fetch("/api/regenerate-section", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          content: generatedMaterial.content,
          section,
          topic: generatedMaterial.topic || topic,
          level: generatedMaterial.level || level,
          duration: generatedMaterial.duration || duration,
          sessionType: generatedMaterial.sessionType || sessionType,
          tone: generatedMaterial.tone || tone,
          language: generatedMaterial.language || language,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || t("results.regenerateError"));
      const nextMaterial = {
        ...generatedMaterial,
        _localOnly: true,
        _updatedAt: new Date().toISOString(),
        content: data.content,
        topic: data.content?.topic || generatedMaterial.topic,
      };
      setUndoMaterial(generatedMaterial);
      setSaveStatus("saving");
      const savedMaterial = await saveMaterialChanges(nextMaterial);
      if (savedMaterial?.saved) {
        updateGeneratedMaterial({
          ...nextMaterial,
          ...savedMaterial,
          _localOnly: false,
          _savedAt: new Date().toISOString(),
        });
        setSaveStatus("saved");
        track("regenerate_section_saved", analyticsMeta({ section }));
      } else {
        updateGeneratedMaterial(nextMaterial);
        setSaveStatus("local");
      }
      track("regenerate_section_success", analyticsMeta({ section }));
    } catch (err: any) {
      track("regenerate_section_failed", analyticsMeta({ section, error: String(err?.message || "unknown").slice(0, 80) }));
      setErrorMsg(err?.message || t("results.regenerateError"));
    } finally {
      setRegeneratingSection(null);
    }
  };

  const undoLastChange = async () => {
    if (!undoMaterial || isUndoing) return;
    setIsUndoing(true);
    setErrorMsg(null);
    setSaveStatus("saving");
    track("regenerate_undo_clicked", analyticsMeta());
    try {
      const restoredMaterial = {
        ...undoMaterial,
        _updatedAt: new Date().toISOString(),
      };
      const savedMaterial = await saveMaterialChanges(restoredMaterial);
      if (savedMaterial?.saved) {
        updateGeneratedMaterial({
          ...restoredMaterial,
          ...savedMaterial,
          _localOnly: false,
          _savedAt: new Date().toISOString(),
        });
        setSaveStatus("saved");
        track("regenerate_undo_saved", analyticsMeta());
      } else {
        updateGeneratedMaterial({
          ...restoredMaterial,
          _localOnly: true,
          _updatedAt: new Date().toISOString(),
        });
        setSaveStatus("local");
      }
      setUndoMaterial(null);
      track("regenerate_undo_success", analyticsMeta());
    } catch (err: any) {
      track("regenerate_undo_failed", analyticsMeta({ error: String(err?.message || "unknown").slice(0, 80) }));
      setSaveStatus(undoMaterial ? "local" : "idle");
      setErrorMsg(err?.message || t("results.undoError"));
    } finally {
      setIsUndoing(false);
    }
  };

  const reset = () => { setGeneratedMaterial(null); setTopic(""); setErrorMsg(null); setSaveStatus("idle"); setUndoMaterial(null); };

  /* ── Decoding ───────────────────────────────────────────────── */
  if (isDecoding) return (
    <div className="min-h-screen bg-zinc-950 flex flex-col items-center justify-center gap-3">
      <div className="w-11 h-11 rounded-2xl bg-orange-500/15 border border-orange-500/20 flex items-center justify-center">
        <Sparkles className="w-5 h-5 text-orange-400 animate-pulse" />
      </div>
      <p className="text-sm text-zinc-500">{t("decoding")}</p>
    </div>
  );

  /* ── Results ────────────────────────────────────────────────── */
  if (generatedMaterial) return (
    <div className="min-h-screen bg-slate-50 flex flex-col print:bg-white">
      <header className="bg-white border-b border-slate-200 print:hidden">
        <div className="max-w-6xl mx-auto px-5 h-14 flex items-center justify-between">
          <Logo theme="light" />
          <button onClick={reset} className="flex items-center gap-1.5 text-sm text-slate-500 hover:text-slate-800 font-medium transition-colors">
            <RotateCcw className="w-3.5 h-3.5" /> {t("results.newLesson")}
          </button>
        </div>
      </header>

      <div className="flex-1 max-w-6xl mx-auto w-full px-4 py-6 print:p-0 print:max-w-none">
        <div className="rounded-2xl overflow-hidden border border-slate-200 shadow-lg shadow-slate-900/5 animate-in fade-in slide-in-from-bottom-4 duration-500 flex flex-col-reverse md:grid md:grid-cols-[320px,1fr] print:block print:border-none print:shadow-none">
          <aside className="bg-zinc-950 p-5 md:p-7 flex flex-col gap-4 md:gap-5 print:hidden">
            <div className="text-center">
              <div className="w-11 h-11 rounded-2xl bg-green-500/15 border border-green-500/25 flex items-center justify-center mx-auto mb-3">
                <Check className="w-5 h-5 text-green-400" />
              </div>
              <p className="text-base font-bold text-white">{t("results.readyToShare")}</p>
              <p className="text-xs text-zinc-500 mt-1 leading-relaxed">{t("results.shareSubtext")}</p>
              <p className="text-[11px] text-zinc-600 mt-2 leading-relaxed">{t("results.editHint")}</p>
            </div>
            <div className="bg-zinc-900 border border-zinc-800 rounded-xl px-3 py-2.5 text-center">
              <p className="text-[10px] text-zinc-600 uppercase tracking-widest font-bold mb-0.5">{t("results.topicLabel")}</p>
              <p className="text-sm text-zinc-300 font-medium truncate">{generatedMaterial.topic || topic}</p>
              {saveStatus !== "idle" && (
                <div className={`mt-2 inline-flex max-w-full items-center justify-center gap-1.5 rounded-full border px-2.5 py-1 text-[10px] font-semibold leading-none ${
                  saveStatus === "saved"
                    ? "border-green-500/20 bg-green-500/10 text-green-300"
                    : saveStatus === "saving"
                      ? "border-blue-500/20 bg-blue-500/10 text-blue-300"
                      : "border-orange-500/20 bg-orange-500/10 text-orange-300"
                }`}>
                  {saveStatus === "saving" && <Loader2 className="w-3 h-3 animate-spin shrink-0" />}
                  {saveStatus === "saved" && <Check className="w-3 h-3 shrink-0" />}
                  {saveStatus === "local" && <LinkIcon className="w-3 h-3 shrink-0" />}
                  <span className="truncate">
                    {saveStatus === "saving" && t("results.saveSaving")}
                    {saveStatus === "saved" && t("results.saveSaved")}
                    {saveStatus === "local" && t("results.saveLocalOnly")}
                  </span>
                </div>
              )}
            </div>
            {errorMsg && (
              <div className="bg-red-500/10 border border-red-500/20 text-red-300 text-xs p-3 rounded-xl leading-relaxed">
                {errorMsg}
              </div>
            )}
            {shortLink ? (
              <div className="bg-white rounded-2xl p-4 mx-auto shadow-sm"><QRCodeSVG value={shortLink} size={152} /></div>
            ) : (
              <div className="bg-amber-500/10 border border-amber-500/20 text-amber-400 text-xs text-center p-3 rounded-xl leading-relaxed">
                {generatedMaterial._localOnly === true ? t("results.qrLocalChanges") : t("results.qrUnavailable")}
              </div>
            )}
            <div className="flex items-center bg-zinc-900 border border-zinc-800 rounded-xl overflow-hidden">
              <LinkIcon className="w-3.5 h-3.5 text-zinc-600 shrink-0 ml-3" />
              <input readOnly type="text" value={shortLink || shareableLink}
                className="w-full min-w-0 py-2.5 px-2 bg-transparent text-zinc-400 text-xs outline-none truncate" />
              <button onClick={copyLink} className="shrink-0 px-3 py-2.5 bg-orange-500 hover:bg-orange-600 text-white text-xs font-semibold transition-colors flex items-center gap-1">
                {copied ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                {copied ? t("results.done") : t("results.copy")}
              </button>
            </div>
            <div className="bg-zinc-900/70 border border-zinc-800 rounded-xl p-3 space-y-2">
              <p className="text-[10px] text-zinc-600 uppercase tracking-widest font-bold mb-1">{t("results.regenerateTitle")}</p>
              {([
                { section: "vocabulary" as const, label: t("results.regenerateVocabulary") },
                { section: "discussion_questions" as const, label: t("results.regenerateQuestions") },
                { section: "idioms" as const, label: t("results.regeneratePhrases") },
                { section: "simplify" as const, label: t("results.makeSimpler") },
                { section: "natural_examples" as const, label: t("results.makeExamplesNatural") },
              ]).map(({ section, label }) => (
                <button
                  key={section}
                  type="button"
                  onClick={() => regenerateSection(section)}
                  disabled={regeneratingSection !== null}
                  className="w-full flex items-center justify-center gap-2 py-2.5 px-3 bg-zinc-800 hover:bg-zinc-700 disabled:opacity-50 disabled:cursor-not-allowed text-zinc-300 text-xs font-medium rounded-xl transition-colors"
                >
                  {regeneratingSection === section ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <RotateCcw className="w-3.5 h-3.5" />}
                  <span className="truncate">{regeneratingSection === section ? t("results.regenerating") : label}</span>
                </button>
              ))}
              {undoMaterial && (
                <button
                  type="button"
                  onClick={undoLastChange}
                  disabled={regeneratingSection !== null || isUndoing}
                  className="w-full flex items-center justify-center gap-2 py-2.5 px-3 bg-zinc-950 hover:bg-zinc-800 border border-zinc-700 disabled:opacity-50 disabled:cursor-not-allowed text-zinc-200 text-xs font-semibold rounded-xl transition-colors"
                >
                  {isUndoing ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <RotateCcw className="w-3.5 h-3.5" />}
                  <span className="truncate">{isUndoing ? t("results.undoing") : t("results.undoLastChange")}</span>
                </button>
              )}
            </div>
            <div className="flex flex-col gap-2">
              <button onClick={copyDocument} className="w-full flex items-center justify-center gap-2 py-2.5 bg-zinc-800 hover:bg-zinc-700 text-zinc-300 text-xs font-medium rounded-xl transition-colors">
                {isDocCopied ? <Check className="w-3.5 h-3.5" /> : <FileText className="w-3.5 h-3.5" />}
                {isDocCopied ? t("results.copied") : t("results.copyAsText")}
              </button>
              <button onClick={handlePrint} className="w-full flex items-center justify-center gap-2 py-2.5 bg-zinc-800 hover:bg-zinc-700 text-zinc-300 text-xs font-medium rounded-xl transition-colors">
                <Printer className="w-3.5 h-3.5" /> {t("results.printPdf")}
              </button>
              <button onClick={reset} className="w-full flex items-center justify-center gap-2 py-2.5 bg-orange-500 hover:bg-orange-600 text-white text-xs font-bold rounded-xl transition-colors">
                <Sparkles className="w-3.5 h-3.5" /> {t("results.createAnother")}
              </button>
            </div>
          </aside>
          <div className="bg-white overflow-auto">
            <div className="px-6 py-4 border-b border-slate-100 flex items-center gap-2 print:hidden">
              <Eye className="w-3.5 h-3.5 text-slate-400" />
              <span className="text-[11px] font-bold uppercase tracking-widest text-slate-400">{t("results.studentView")}</span>
            </div>
            <div className="p-5 sm:p-8 print:p-0">
              <MaterialPreview topic={generatedMaterial.topic || topic} level={generatedMaterial.level || level} duration={generatedMaterial.duration || duration} tone={generatedMaterial.tone || tone} language={generatedMaterial.language || language} content={generatedMaterial.content} />
            </div>
          </div>
        </div>
      </div>

      <footer className="text-center py-5 border-t border-slate-100 print:hidden">
        <p className="text-xs text-slate-400">Made with <span className="text-orange-500 font-semibold">LingoSpark</span> · AI ESL Lesson Planner</p>
      </footer>
    </div>
  );

  /* ── Landing + Form ─────────────────────────────────────────── */
  return (
    <div className="min-h-screen overflow-x-hidden bg-[#f5f5f7]">

      {/* ══════════════ HERO (dark) ════════════════════════════════ */}
      <div className="relative w-screen max-w-[100vw] bg-zinc-950 overflow-hidden">
        <div className="bg-dot-grid absolute inset-0" />
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_0%,rgba(249,115,22,0.18),transparent_38%),linear-gradient(180deg,rgba(9,9,11,0)_0%,#09090b_80%)]" />

        {/* Nav */}
        <nav className="fixed top-3 left-1/2 z-50 h-14 w-[calc(100%-1rem)] max-w-5xl -translate-x-1/2 rounded-full border border-white/10 bg-zinc-950/75 px-3 shadow-2xl shadow-black/30 backdrop-blur-xl sm:px-4 flex items-center justify-between gap-2">
          <Logo theme="dark" />
          {user ? (
            <div className="flex items-center gap-2 sm:gap-3 min-w-0">
              <LanguageSwitcher className="text-zinc-400 hover:text-white hover:bg-zinc-800" />
              <a
                href="/dashboard"
                className="flex items-center gap-1.5 px-3 sm:px-4 py-2 bg-white/10 hover:bg-white/15 border border-white/10 hover:border-white/20 text-white text-xs sm:text-sm font-semibold rounded-full transition-all whitespace-nowrap"
              >
                <BookOpen className="w-3.5 h-3.5 shrink-0" />
                <span>{t("nav.myLessons")}</span>
              </a>
              <button
                onClick={handleLogout}
                className="flex items-center gap-1 px-2 sm:px-3 py-2 text-zinc-500 hover:text-white text-xs sm:text-sm transition-colors"
              >
                <LogOut className="w-3.5 h-3.5 shrink-0" />
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-1 sm:gap-2 shrink-0">
              <LanguageSwitcher className="text-zinc-400 hover:text-white hover:bg-zinc-800" />
              <button
                onClick={() => openAuthModal(undefined, "nav_sign_in")}
                className="hidden sm:block px-2.5 sm:px-4 py-2 text-zinc-300 hover:text-white text-xs sm:text-sm font-medium transition-colors whitespace-nowrap"
              >
                {t("nav.signIn")}
              </button>
              <button
                onClick={scrollToForm}
                className="hidden sm:flex items-center gap-1 sm:gap-2 px-3 sm:px-4 py-2 bg-orange-500 hover:bg-orange-400 text-white text-xs sm:text-sm font-semibold rounded-full transition-all shadow-lg shadow-orange-500/25 hover:-translate-y-0.5 whitespace-nowrap"
              >
                {t("nav.tryFree")} <ArrowRight className="w-3 h-3 sm:w-3.5 sm:h-3.5 shrink-0" />
              </button>
            </div>
          )}
        </nav>

        {/* Hero content */}
        <div className="relative z-10 max-w-5xl mx-auto px-5 sm:px-6 pt-32 pb-20 text-center">
          {/* Badge */}
          <div className="inline-flex max-w-full items-center gap-2 rounded-full border border-white/10 bg-white/5 px-4 py-1.5 mb-8 text-xs font-semibold text-zinc-300 shadow-2xl shadow-black/20 backdrop-blur">
            <span>✦</span>
            <span className="truncate">{t("hero.badge")}</span>
          </div>

          {/* H1 */}
          <h1 className="mx-auto max-w-4xl text-3xl min-[390px]:text-4xl sm:text-6xl md:text-7xl font-bold text-white leading-[1.06] sm:leading-[0.95] tracking-tight mb-5">
            <span className="hidden sm:inline">
              {t("hero.h1")}
              <br />
              <span className="text-orange-400">{t("hero.h1Orange")}</span>
            </span>
            <span className="sm:hidden">
              <span className="block">{t("hero.mobileLine1")}</span>
              <span className="block">{t("hero.mobileLine2")}</span>
              <span className="block text-orange-400">{t("hero.mobileLine3")}</span>
              <span className="block text-orange-400">{t("hero.mobileLine4")}</span>
            </span>
          </h1>

          {/* Subtext */}
          <p className="text-zinc-300 text-lg sm:text-xl leading-8 max-w-2xl mx-auto mt-5">
            {t("hero.subtext")}
          </p>

          {/* CTA buttons */}
          <div className="mt-8 flex flex-col sm:flex-row items-center justify-center gap-3">
            <button
              onClick={scrollToForm}
              className="w-full max-w-xs sm:w-auto px-6 py-3 bg-orange-500 hover:bg-orange-400 text-white text-sm font-semibold rounded-full transition-all shadow-xl shadow-orange-500/25 hover:-translate-y-0.5"
            >
              {t("hero.ctaGenerate")}
            </button>
            <button
              onClick={scrollToExample}
              className="w-full max-w-xs sm:w-auto px-6 py-3 bg-white/10 hover:bg-white/15 border border-white/10 text-zinc-200 text-sm font-semibold rounded-full transition-all hover:-translate-y-0.5"
            >
              {t("hero.ctaExample")}
            </button>
          </div>

          {/* Social proof */}
          <div className="mt-10 flex flex-col sm:flex-row items-center justify-center gap-3">
            <div className="flex -space-x-2">
              {[
                { initials: "SK", bg: "bg-blue-500" },
                { initials: "JT", bg: "bg-green-500" },
                { initials: "ML", bg: "bg-purple-500" },
                { initials: "AR", bg: "bg-red-500" },
                { initials: "BK", bg: "bg-orange-500" },
              ].map(({ initials, bg }) => (
                <div key={initials} className={`w-8 h-8 rounded-full ${bg} border-2 border-zinc-950 flex items-center justify-center text-white text-[10px] font-bold`}>
                  {initials}
                </div>
              ))}
            </div>
            <span className="max-w-full text-center text-zinc-300 text-sm leading-relaxed">{t("hero.socialProof")}</span>
          </div>
        </div>
      </div>

      {/* ══════════════ FORM ══════════════════════════════════════ */}
      <div ref={formRef} className="bg-[#f5f5f7] py-24 px-4">
        <div className="max-w-2xl mx-auto">
          <div className="text-center mb-10">
            <p className="text-xs font-bold uppercase tracking-widest text-orange-500 mb-3">{t("form.sectionLabel")}</p>
            <h2 className="text-3xl sm:text-4xl font-bold text-slate-950 tracking-tight">{t("form.heading")}</h2>
            <p className="text-slate-600 text-sm mt-3">{t("form.subtext")}</p>
            <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
              {!user && usageRemaining === null && (
                <span className="inline-flex items-center gap-1.5 rounded-full border border-orange-200 bg-orange-50 px-3 py-1 text-xs font-bold text-orange-700">
                  <Sparkles className="w-3 h-3" /> {t("form.guestStartBadge")}
                </span>
              )}
              {usageRemaining !== null && usageRemaining >= 0 && (
                <span className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-bold ${
                  usageRemaining <= 1
                    ? "border-orange-200 bg-orange-50 text-orange-700"
                    : "border-slate-200 bg-slate-50 text-slate-500"
                }`}>
                  <Sparkles className="w-3 h-3" />
                {user
                  ? t("form.usageRemaining", { count: usageRemaining })
                  : t("form.usageRemainingGuest", { count: usageRemaining })}
                </span>
              )}
              {usageRemaining === -1 && (
                <span className="inline-flex items-center gap-1.5 rounded-full border border-orange-200 bg-orange-50 px-3 py-1 text-xs font-bold text-orange-700">
                  <Crown className="w-3 h-3" /> {t("form.usagePro")}
                </span>
              )}
            </div>
          </div>

          <div className="max-w-2xl mx-auto bg-white rounded-[28px] border border-white shadow-2xl shadow-slate-900/10 overflow-hidden ring-1 ring-slate-900/5">
            <div className="h-0.5 bg-orange-500" />
            <div className="p-6 sm:p-8">
              <div className="mb-6 rounded-[22px] border border-slate-200 bg-[#f8fafc] p-4 shadow-inner shadow-white">
                <p className="text-sm font-bold text-slate-900">{t("form.previewHeading")}</p>
                <div className="mt-3 grid grid-cols-2 gap-2">
                  {OUTCOME_ITEMS.map(item => (
                    <div key={item} className="flex items-center gap-2 text-xs font-semibold text-slate-700">
                      <Check className="w-3.5 h-3.5 shrink-0 text-green-500" />
                      <span>{item}</span>
                    </div>
                  ))}
                </div>
              </div>
              {errorMsg && (
                <div className="mb-6 flex items-start justify-between gap-3 p-4 bg-red-50 border border-red-100 rounded-2xl text-sm text-red-600">
                  <div className="flex items-start gap-3">
                    <span className="shrink-0 mt-0.5">⚠️</span>
                    <p>{errorMsg}</p>
                  </div>
                  {(errorMsg.includes("overloaded") || errorMsg.includes("unavailable") || errorMsg.includes("try again")) && topic && (
                    <button
                      type="button"
                      onClick={() => handleGenerate({ preventDefault: () => {} } as React.FormEvent)}
                      className="shrink-0 px-3 py-1.5 bg-red-100 hover:bg-red-200 text-red-700 text-xs font-bold rounded-xl transition-colors whitespace-nowrap"
                    >
                      {t("form.retry")}
                    </button>
                  )}
                </div>
              )}
              <form onSubmit={e => handleGenerate(e, "main")} className="space-y-6">
                <div className="flex bg-slate-100 rounded-full p-1 gap-1">
                  {SOURCE_TABS.map(({ id, label }) => (
                    <button key={id} type="button" onClick={() => setSourceType(id)}
                      className={`flex-1 py-2 text-sm font-semibold rounded-full transition-all duration-150 ${sourceType === id ? "bg-white text-slate-900 shadow-sm" : "text-slate-600 hover:text-slate-800"}`}>
                      {label}
                    </button>
                  ))}
                </div>
                <p className="text-xs text-slate-600 -mt-4 leading-relaxed">{sourceHint}</p>

                <div className="space-y-1.5">
                  <label htmlFor="topic" className="block text-sm font-semibold text-slate-700">
                    {sourceType === "topic" && t("form.labels.topic")}
                    {sourceType === "url"   && t("form.labels.url")}
                    {sourceType === "text"  && t("form.labels.text")}
                  </label>
                  {sourceType === "text" ? (
                    <textarea id="topic" required rows={4} value={topic} onChange={e => setTopic(e.target.value)}
                      placeholder={t("form.placeholders.text")}
                      className="w-full px-4 py-3.5 rounded-2xl border border-slate-200 bg-white text-slate-900 placeholder:text-slate-400 text-sm shadow-sm focus:border-orange-400 focus:ring-4 focus:ring-orange-400/15 focus:outline-none transition-all resize-none" />
                  ) : (
                    <input id="topic" required type={sourceType === "url" ? "url" : "text"} value={topic}
                      onChange={e => setTopic(e.target.value)} disabled={isGenerating}
                      placeholder={sourceType === "topic" ? t("form.placeholders.topic") : t("form.placeholders.url")}
                      className="w-full px-4 py-3.5 rounded-2xl border border-slate-200 bg-white text-slate-900 placeholder:text-slate-400 text-sm shadow-sm focus:border-orange-400 focus:ring-4 focus:ring-orange-400/15 focus:outline-none transition-all disabled:opacity-50 disabled:cursor-not-allowed" />
                  )}
                  {sourceType === "topic" && (
                    <div className="pt-2">
                      <p className="text-[11px] font-bold uppercase tracking-widest text-slate-400 mb-2">{t("form.tryExamples")}</p>
                      <div className="flex flex-wrap gap-2">
                        {TOPIC_SUGGESTIONS.map(({ label, value }) => (
                          <button
                            key={value}
                            type="button"
                            disabled={isGenerating}
                            onClick={() => setTopic(value)}
                            className="rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition-all hover:-translate-y-0.5 hover:border-orange-300 hover:bg-orange-50 hover:text-orange-700 hover:shadow-md hover:shadow-orange-500/10 disabled:cursor-not-allowed disabled:opacity-50"
                          >
                            {label}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                  <div className="flex items-start gap-2 pt-1 text-xs text-slate-500 leading-relaxed">
                    <ShieldCheck className="w-3.5 h-3.5 shrink-0 mt-0.5 text-emerald-500" />
                    <span>{t("form.privacyNote")}</span>
                  </div>
                </div>

                {/* ── Language toggle ─────────────────────────── */}
                <div className="grid grid-cols-2 gap-2">
                  {[
                    { lang: "English",    flag: "🇺🇸", label: "English ESL"    },
                    { lang: "Vietnamese", flag: "🇻🇳", label: "Vietnamese VSL" },
                  ].map(({ lang, flag, label }) => (
                    <button
                      key={lang}
                      type="button"
                      disabled={isGenerating}
                      onClick={() => setLanguage(lang)}
                      className={`flex items-center justify-center gap-2 py-3 px-4 rounded-2xl border-2 text-sm font-bold transition-all duration-150 disabled:opacity-50 disabled:cursor-not-allowed ${
                        language === lang
                          ? lang === "Vietnamese"
                            ? "border-violet-400 bg-violet-50 text-violet-700 shadow-sm"
                            : "border-orange-400 bg-orange-50 text-orange-700 shadow-sm"
                          : "border-slate-200 bg-white text-slate-500 hover:border-slate-300 hover:text-slate-700"
                      }`}
                    >
                      <span className="text-base">{flag}</span>
                      <span>{label}</span>
                    </button>
                  ))}
                </div>

                <div className="flex items-center gap-3">
                  <div className="flex-1 h-px bg-slate-100" />
                  <span className="text-xs text-slate-500 font-medium">{t("form.sessionSettings")}</span>
                  <div className="flex-1 h-px bg-slate-100" />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  {([
                    { id: "sessionType", label: "Session",  value: sessionType, set: setSessionType, opts: ["Group Discussion","1-on-1 Tutoring"] },
                    { id: "level",       label: "Learning step", value: level,   set: setLevel,       opts: TEACH_LEVEL_OPTIONS },
                    { id: "duration",    label: "Duration", value: duration,     set: setDuration,    opts: ["60 mins","90 mins"] },
                    { id: "tone",        label: "Tone",     value: tone,         set: setTone,        opts: ["Standard","Humorous","Business/Corporate","Academic"] },
                  ] as const).map(({ id, label, value, set, opts }) => (
                    <div key={id} className="space-y-1.5">
                      <label htmlFor={id} className="block text-[11px] font-bold uppercase tracking-widest text-slate-400">{label}</label>
                      <div className="relative">
                        <select id={id} value={value} onChange={e => (set as (v: string) => void)(e.target.value)} disabled={isGenerating}
                          className="w-full px-3.5 py-2.5 pr-8 rounded-xl border border-slate-200 bg-white text-slate-800 text-sm shadow-sm focus:border-orange-400 focus:ring-4 focus:ring-orange-400/15 focus:outline-none transition-all appearance-none cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed">
                          {opts.map(o => (
                            <option key={selectOptionValue(o)} value={selectOptionValue(o)}>
                              {selectOptionLabel(o)}
                            </option>
                          ))}
                        </select>
                        <ChevronDown className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400" />
                      </div>
                    </div>
                  ))}
                </div>
                <div className="rounded-2xl bg-orange-50 border border-orange-100 px-4 py-3 text-xs text-orange-800 leading-relaxed">
                  <p className="font-bold text-orange-900">{t("form.teacherTip")}</p>
                  <p className="mt-1">{levelHint} {sessionHint}</p>
                </div>

                <button type="submit" disabled={isGenerating || !topic}
                  className={`w-full py-4 px-6 bg-orange-500 hover:bg-orange-400 active:scale-[0.99] text-white text-sm font-bold rounded-2xl disabled:opacity-40 disabled:cursor-not-allowed transition-all duration-200 flex items-center justify-center gap-2.5 group cursor-pointer shadow-xl shadow-orange-500/20 hover:-translate-y-0.5 ${!isGenerating && topic ? "cta-glow" : ""}`}>
                  {isGenerating && generatingFrom === "main" ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin shrink-0" />
                      <div className="flex flex-col items-center gap-1 w-full">
                        <span className="text-sm">{LOADING_STEPS[loadingStep].msg}</span>
                        <div className="w-full max-w-[200px] h-1 bg-orange-400/30 rounded-full overflow-hidden">
                          <div className="h-full bg-white/70 rounded-full transition-all duration-700" style={{ width: `${LOADING_STEPS[loadingStep].pct}%` }} />
                        </div>
                      </div>
                    </>
                  ) : isGenerating && generatingFrom === "hero" ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin shrink-0" />
                      <span className="text-sm">Generating…</span>
                    </>
                  ) : (
                    <>
                      <Sparkles className="w-4 h-4 shrink-0" />
                      {t("form.generateBtn")}
                      <ArrowRight className="w-4 h-4 shrink-0 group-hover:translate-x-0.5 transition-transform" />
                    </>
                  )}
                </button>
                {isGenerating && (
                  <p className="text-center text-xs text-slate-400 -mt-3">{t("form.loadingNote")}</p>
                )}
              </form>
            </div>
          </div>

          {history.length > 0 && (
            <div className="mt-8">
              <p className="text-[11px] font-bold uppercase tracking-widest text-slate-400 mb-3 px-1">Recent lessons</p>
              <div className="space-y-2">
                {history.map((item, idx) => (
                  <button key={item.id || idx}
                    onClick={() => { setTopic(item.topic); setLevel(toTeachingLevelValue(item.level)); setDuration(item.duration); setSessionType(item.sessionType || "Group Discussion"); setTone(item.tone || "Standard"); setLanguage(item.language || "English"); setSaveStatus(item._localOnly === true ? "local" : "idle"); setUndoMaterial(null); setGeneratedMaterial(item); }}
                    className="w-full text-left bg-white border border-slate-200 rounded-2xl hover:border-orange-300 hover:shadow-md hover:shadow-orange-500/5 p-4 transition-all duration-200 flex justify-between items-center group">
                    <div className="min-w-0">
                      <p className="font-semibold text-slate-700 text-sm truncate">{item.topic}</p>
                      <p className="text-xs text-slate-400 mt-0.5">{getLearningProgressionLabel(item.level)} · {item.duration}</p>
                    </div>
                    <div className="shrink-0 w-7 h-7 ml-3 rounded-xl bg-slate-50 group-hover:bg-orange-50 flex items-center justify-center transition-colors">
                      <ArrowRight className="w-3.5 h-3.5 text-slate-400 group-hover:text-orange-500 transition-colors" />
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* ══════════════ HOW IT WORKS ══════════════════════════════ */}
      <div id="how-it-works" className="bg-[#f5f5f7] py-24 px-4 border-y border-slate-200/70">
        <div className="max-w-4xl mx-auto">
          <div className="text-center mb-16">
            <p className="text-xs font-bold uppercase tracking-widest text-orange-500 mb-3">{t("howItWorks.sectionLabel")}</p>
            <h2 className="text-3xl sm:text-4xl font-bold text-slate-950 tracking-tight">
              {t("howItWorks.heading")}
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            {[
              {
                n: "01", title: t("howItWorks.step1Title"),
                desc: t("howItWorks.step1Desc"),
                icon: <MessageCircle className="w-5 h-5 text-orange-500" />,
              },
              {
                n: "02", title: t("howItWorks.step2Title"),
                desc: t("howItWorks.step2Desc"),
                icon: <Sparkles className="w-5 h-5 text-orange-500" />,
              },
              {
                n: "03", title: t("howItWorks.step3Title"),
                desc: t("howItWorks.step3Desc"),
                icon: <Users className="w-5 h-5 text-orange-500" />,
              },
            ].map(({ n, title, desc, icon }) => (
              <div key={n} className="relative rounded-[26px] bg-white p-6 shadow-xl shadow-slate-900/5 ring-1 ring-slate-900/5 transition-all duration-200 hover:-translate-y-1 hover:shadow-2xl hover:shadow-slate-900/10">
                <div className="flex items-center gap-3 mb-4">
                  <span className="text-5xl font-bold text-slate-100 leading-none select-none">{n}</span>
                  <div className="w-9 h-9 rounded-xl bg-orange-50 flex items-center justify-center">{icon}</div>
                </div>
                <h3 className="font-bold text-slate-900 text-lg mb-2">{title}</h3>
                <p className="text-slate-600 text-sm leading-relaxed">{desc}</p>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* ══════════════ FEATURES ══════════════════════════════════ */}
      <div className="bg-white py-24 px-4">
        <div className="max-w-4xl mx-auto">
          <div className="text-center mb-14">
            <p className="text-xs font-bold uppercase tracking-widest text-orange-500 mb-3">{t("features.sectionLabel")}</p>
            <h2 className="text-3xl sm:text-4xl font-bold text-slate-950 tracking-tight">
              {t("features.heading")}
            </h2>
          </div>
          <div className="grid sm:grid-cols-2 md:grid-cols-3 gap-5">
            {FEATURES_META.map(({ icon, color, key }) => (
              <div key={key} className="bg-white rounded-[26px] border border-slate-100 p-6 shadow-lg shadow-slate-900/[0.04] hover:-translate-y-1 hover:shadow-2xl hover:shadow-slate-900/10 hover:border-orange-100 transition-all duration-200">
                <div className={`w-9 h-9 rounded-xl flex items-center justify-center mb-4 ${color}`}>{icon}</div>
                <h3 className="font-bold text-slate-900 text-sm mb-1.5">{t(`features.${key}` as any)}</h3>
                <p className="text-slate-600 text-sm leading-relaxed">{t(`features.${key}Desc` as any)}</p>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* ══════════════ EXAMPLE OUTPUT ════════════════════════════ */}
      <div ref={exampleRef} className="bg-[#f5f5f7] py-24 px-4 border-y border-slate-200/70">
        <div className="max-w-4xl mx-auto">
          <div className="text-center mb-14">
            <p className="text-xs font-bold uppercase tracking-widest text-orange-500 mb-3">Example output</p>
            <h2 className="text-3xl sm:text-4xl font-bold text-slate-950 tracking-tight mb-4">
              See what gets generated
            </h2>
            <p className="text-slate-600 text-sm max-w-md mx-auto">
              {t("example.desc")} <span className="font-semibold text-slate-700">"A Day at the Beach"</span> {t("example.atLevel")}
            </p>
          </div>

          {/* example preview card */}
          <div className="rounded-[30px] border border-white overflow-hidden shadow-2xl shadow-slate-900/10 ring-1 ring-slate-900/5">
            {/* header */}
            <div className="bg-zinc-950 px-6 py-5 flex items-center justify-between">
              <div>
                <h3 className="text-white font-bold text-xl">{EXAMPLE.topic}</h3>
                <div className="flex gap-2 mt-2">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-zinc-400 bg-zinc-800 px-2.5 py-1 rounded-full">{getLearningProgressionLabel(EXAMPLE.level)}</span>
                  <span className="text-[11px] font-bold uppercase tracking-wider text-zinc-400 bg-zinc-800 px-2.5 py-1 rounded-full">{EXAMPLE.duration}</span>
                </div>
              </div>
              <div className="w-9 h-9 rounded-xl bg-orange-500 flex items-center justify-center shadow-lg shadow-orange-500/30">
                <Sparkles className="w-4 h-4 text-white" />
              </div>
            </div>

            <div className="p-6 bg-white space-y-8">
              {/* vocab */}
              <div>
                <div className="flex items-center gap-3 mb-4">
                  <div className="w-8 h-8 rounded-xl bg-orange-50 flex items-center justify-center">
                    <BookOpen className="w-4 h-4 text-orange-500" />
                  </div>
                  <span className="font-bold text-slate-800">Key Vocabulary</span>
                </div>
                <div className="grid sm:grid-cols-3 gap-3">
                  {EXAMPLE.vocab.map(v => (
                    <div key={v.word} className="bg-white border border-slate-100 rounded-2xl p-4 shadow-lg shadow-slate-900/[0.04]">
                      <div className="flex items-center justify-between mb-1.5">
                        <span className="font-bold text-orange-500 text-sm">{v.word}</span>
                        <Volume2 className="w-3.5 h-3.5 text-slate-300" />
                      </div>
                      <p className="text-slate-600 text-xs leading-relaxed mb-2">{v.meaning}</p>
                      <p className="text-slate-500 text-xs italic border-t border-slate-100 pt-2">"{v.example}"</p>
                    </div>
                  ))}
                </div>
              </div>

              {/* questions */}
              <div>
                <div className="flex items-center gap-3 mb-4">
                  <div className="w-8 h-8 rounded-xl bg-emerald-50 flex items-center justify-center">
                    <MessageCircle className="w-4 h-4 text-emerald-500" />
                  </div>
                  <span className="font-bold text-slate-800">Discussion Questions</span>
                </div>
                <div className="space-y-2.5">
                  {EXAMPLE.questions.map((q, i) => (
                    <div key={i} className="flex gap-3 bg-white border border-slate-100 rounded-2xl p-4 shadow-lg shadow-slate-900/[0.04]">
                      <span className="shrink-0 w-6 h-6 rounded-full bg-emerald-50 border border-emerald-100 text-emerald-600 text-xs font-bold flex items-center justify-center">{i + 1}</span>
                      <p className="text-slate-700 text-sm leading-relaxed">{q}</p>
                    </div>
                  ))}
                </div>
              </div>

              {/* role play teaser */}
              <div className="bg-orange-50/60 border border-orange-100 rounded-2xl p-5 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-xl bg-orange-100 flex items-center justify-center">
                    <UserRound className="w-4 h-4 text-orange-500" />
                  </div>
                  <div>
                    <p className="font-bold text-slate-700 text-sm">Role Play scenario included</p>
                    <p className="text-slate-500 text-xs mt-0.5">+ Ice breakers · Idioms · Shareable QR link</p>
                  </div>
                </div>
                <button onClick={scrollToForm} className="shrink-0 flex items-center gap-1.5 px-4 py-2 bg-orange-500 hover:bg-orange-600 text-white text-xs font-bold rounded-xl transition-colors">
                  Generate yours <ArrowRight className="w-3 h-3" />
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* ══════════════ TESTIMONIALS ══════════════════════════════ */}
      <div className="bg-white py-24 px-4">
        <div className="max-w-4xl mx-auto">
          <div className="text-center mb-14">
            <p className="text-xs font-bold uppercase tracking-widest text-orange-500 mb-3">{t("testimonials.sectionLabel")}</p>
            <h2 className="text-3xl sm:text-4xl font-bold text-slate-950 tracking-tight">
              {t("testimonials.heading")}
            </h2>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {[
              {
                stars: "★★★★★",
                quote: "I used to spend 2-3 hours on lesson prep. Now I generate a complete plan in seconds and spend that time actually teaching.",
                name: "Sarah K.",
                role: "ESL Teacher, Vietnam",
                initials: "SK",
                avatarBg: "bg-orange-500",
              },
              {
                stars: "★★★★★",
                quote: "The QR code feature is genius. My students scan and follow along on their phones — no more printing handouts.",
                name: "James T.",
                role: "English Club Instructor, Japan",
                initials: "JT",
                avatarBg: "bg-blue-500",
              },
              {
                stars: "★★★★★",
                quote: "I teach 1-on-1 and group classes. LingoSpark handles both perfectly. The role play scenarios are especially good.",
                name: "Maria L.",
                role: "Private Tutor, Brazil",
                initials: "ML",
                avatarBg: "bg-purple-500",
              },
            ].map(({ stars, quote, name, role, initials, avatarBg }) => (
              <div key={name} className="bg-white border border-slate-100 rounded-[26px] p-6 flex flex-col gap-4 shadow-xl shadow-slate-900/[0.05] transition-all duration-200 hover:-translate-y-1 hover:shadow-2xl hover:shadow-slate-900/10">
                <p className="text-orange-400 text-sm tracking-wide">{stars}</p>
                <p className="text-slate-700 text-sm leading-relaxed italic flex-1">"{quote}"</p>
                <div className="flex items-center gap-3 pt-2 border-t border-slate-100">
                  <div className={`w-8 h-8 rounded-full ${avatarBg} flex items-center justify-center text-white text-[10px] font-bold shrink-0`}>
                    {initials}
                  </div>
                  <div>
                    <p className="font-semibold text-slate-800 text-sm">{name}</p>
                    <p className="text-slate-500 text-xs">{role}</p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* ══════════════ PRICING ═══════════════════════════════════ */}
      <div className="bg-[#f5f5f7] py-24 px-4 border-t border-slate-200/70">
        <div className="max-w-4xl mx-auto">
          <div className="text-center mb-14">
            <p className="text-xs font-bold uppercase tracking-widest text-orange-500 mb-3">{t("pricing.sectionLabel")}</p>
            <h2 className="text-3xl sm:text-4xl font-bold text-slate-950 tracking-tight mb-4">
              {t("pricing.heading")}
            </h2>
            <p className="text-slate-600 text-sm max-w-md mx-auto">
              {t("pricing.subtext")}
            </p>
          </div>

          <div className="grid md:grid-cols-3 gap-6">
            {/* Guest */}
            <div className="bg-white border border-white rounded-[28px] p-7 flex flex-col gap-4 shadow-xl shadow-slate-900/[0.06] ring-1 ring-slate-900/5 transition-all duration-200 hover:-translate-y-1 hover:shadow-2xl hover:shadow-slate-900/10">
              <div>
                <p className="text-xs font-bold uppercase tracking-widest text-slate-500 mb-2">{t("pricing.guestTier")}</p>
                <p className="text-3xl font-bold text-slate-900">{t("pricing.guestPrice")}</p>
                <p className="text-sm text-slate-600 mt-1">{t("pricing.guestSub")}</p>
              </div>
              <ul className="space-y-2.5 text-sm text-slate-600 flex-1">
                <li className="flex items-center gap-2"><Check className="w-4 h-4 text-green-500 shrink-0" /> {t("pricing.feature2lessons")}</li>
                <li className="flex items-center gap-2"><Check className="w-4 h-4 text-green-500 shrink-0" /> {t("pricing.featureAllSections")}</li>
                <li className="flex items-center gap-2"><Check className="w-4 h-4 text-green-500 shrink-0" /> {t("pricing.featureQr")}</li>
              </ul>
              <button onClick={scrollToForm} className="w-full py-3 border border-slate-200 bg-white hover:bg-slate-50 text-slate-800 text-sm font-bold rounded-full transition-all hover:-translate-y-0.5 hover:shadow-lg">
                {t("pricing.tryNow")}
              </button>
            </div>

            {/* Free account */}
            <div className="bg-white border border-white rounded-[28px] p-7 flex flex-col gap-4 shadow-xl shadow-slate-900/[0.06] ring-1 ring-slate-900/5 transition-all duration-200 hover:-translate-y-1 hover:shadow-2xl hover:shadow-slate-900/10">
              <div>
                <p className="text-xs font-bold uppercase tracking-widest text-slate-500 mb-2">{t("pricing.freeTier")}</p>
                <p className="text-3xl font-bold text-slate-900">{t("pricing.guestPrice")}</p>
                <p className="text-sm text-slate-600 mt-1">{t("pricing.freeSub")}</p>
              </div>
              <ul className="space-y-2.5 text-sm text-slate-600 flex-1">
                <li className="flex items-center gap-2"><Check className="w-4 h-4 text-green-500 shrink-0" /> {t("pricing.feature4lessons")}</li>
                <li className="flex items-center gap-2"><Check className="w-4 h-4 text-green-500 shrink-0" /> {t("pricing.featureHistory")}</li>
                <li className="flex items-center gap-2"><Check className="w-4 h-4 text-green-500 shrink-0" /> {t("pricing.featureAllSections")}</li>
              </ul>
              <button
                onClick={() => openAuthModal(undefined, "pricing_free")}
                className="w-full py-3 border border-slate-200 bg-white hover:bg-slate-50 text-slate-800 text-sm font-bold rounded-full transition-all hover:-translate-y-0.5 hover:shadow-lg"
              >
                {t("pricing.signUpFree")}
              </button>
            </div>

            {/* Pro */}
            <div className="bg-zinc-950 rounded-[28px] p-7 flex flex-col gap-4 relative overflow-hidden shadow-2xl shadow-zinc-900/20 ring-1 ring-zinc-800 transition-all duration-200 hover:-translate-y-1">
              <div className="absolute top-4 right-4 bg-orange-500 text-white text-[10px] font-bold px-2.5 py-1 rounded-full shadow-lg shadow-orange-500/25">{t("pricing.bestValue")}</div>
              <div>
                <p className="text-xs font-bold uppercase tracking-widest text-orange-300 mb-2">{t("pricing.proTier")}</p>
                <div className="flex items-end gap-1">
                  <p className="text-3xl font-bold text-white">$4.99</p>
                  <p className="text-orange-200 text-sm mb-1">/month</p>
                </div>
                <p className="text-zinc-300 text-sm mt-1">{t("pricing.proSub")}</p>
              </div>
              <ul className="space-y-2.5 text-sm text-zinc-100 flex-1">
                <li className="flex items-center gap-2"><Check className="w-4 h-4 text-orange-300 shrink-0" /> {t("pricing.featureUnlimited")}</li>
                <li className="flex items-center gap-2"><Check className="w-4 h-4 text-orange-300 shrink-0" /> {t("pricing.featureHistory")}</li>
                <li className="flex items-center gap-2"><Check className="w-4 h-4 text-orange-300 shrink-0" /> {t("pricing.featureAllSections")}</li>
                <li className="flex items-center gap-2"><Check className="w-4 h-4 text-orange-300 shrink-0" /> {t("pricing.featureCancel")}</li>
              </ul>
              <div className="flex flex-col gap-2">
                <button
                  onClick={() => user ? handleUpgrade("yearly") : openAuthModal(undefined, "pricing_pro_yearly")}
                  disabled={upgradingPlan !== null}
                  className="w-full py-3 bg-white hover:bg-orange-50 disabled:opacity-60 text-orange-600 text-sm font-bold rounded-full transition-all hover:-translate-y-0.5 flex items-center justify-center gap-2"
                >
                  {upgradingPlan === "yearly" ? <span className="w-4 h-4 border-2 border-orange-300 border-t-orange-500 rounded-full animate-spin" /> : <Crown className="w-4 h-4" />}
                  {upgradingPlan === "yearly" ? t("pricing.redirecting") : t("pricing.getProYearly")}
                </button>
                <button
                  onClick={() => user ? handleUpgrade("monthly") : openAuthModal(undefined, "pricing_pro_monthly")}
                  disabled={upgradingPlan !== null}
                  className="w-full py-3 bg-white/10 hover:bg-white/15 disabled:opacity-60 text-white text-sm font-semibold rounded-full transition-all"
                >
                  {upgradingPlan === "monthly" ? t("pricing.redirecting") : t("pricing.monthlyInstead")}
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* ══════════════ LOGIN TOAST ═══════════════════════════════ */}
      {loginToast && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 animate-in fade-in slide-in-from-bottom-4 duration-300">
          <div className="flex items-center gap-3 bg-zinc-900 border border-zinc-700 rounded-2xl px-5 py-3.5 shadow-2xl">
            <div className="w-8 h-8 rounded-xl bg-green-500/15 border border-green-500/25 flex items-center justify-center shrink-0">
              <Check className="w-4 h-4 text-green-400" />
            </div>
            <div>
              <p className="text-white text-sm font-semibold">{t("loginToast.welcome", { name: loginToast })}</p>
              <p className="text-zinc-400 text-xs mt-0.5">{t("loginToast.signedIn")}</p>
            </div>
          </div>
        </div>
      )}

      {/* ══════════════ UPGRADE MODAL (usage_limit) ══════════════ */}
      {showAuthModal && authModalReason === "usage_limit" && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/70 backdrop-blur-sm" onClick={() => { setShowAuthModal(false); setAuthModalReason(undefined); }} />
          <div className="relative w-full max-w-md bg-zinc-900 border border-zinc-800 rounded-3xl shadow-2xl p-7 animate-in fade-in zoom-in-95 duration-200">
            <button onClick={() => { setShowAuthModal(false); setAuthModalReason(undefined); }} className="absolute top-5 right-5 text-zinc-600 hover:text-zinc-400 transition-colors">
              <X className="w-5 h-5" />
            </button>

            <div className="w-14 h-14 rounded-2xl bg-orange-500/10 border border-orange-500/20 flex items-center justify-center mb-5">
              <Crown className="w-7 h-7 text-orange-400" />
            </div>

            <h2 className="text-lg font-bold text-white mb-1">{t("upgradeModal.heading")}</h2>
            <p className="text-sm text-zinc-400 leading-relaxed mb-6">
              {t("upgradeModal.subtext")}
            </p>

            <div className="flex flex-col gap-3">
              <button
                onClick={() => handleUpgrade("yearly")}
                disabled={upgradingPlan !== null}
                className="w-full py-3.5 bg-orange-500 hover:bg-orange-600 disabled:opacity-60 text-white text-sm font-bold rounded-2xl transition-colors flex items-center justify-center gap-2"
              >
                {upgradingPlan === "yearly" ? <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" /> : <Crown className="w-4 h-4" />}
                {upgradingPlan === "yearly" ? t("pricing.redirecting") : t("upgradeModal.getProYearly")}
              </button>
              <button
                onClick={() => handleUpgrade("monthly")}
                disabled={upgradingPlan !== null}
                className="w-full py-3.5 bg-zinc-800 hover:bg-zinc-700 disabled:opacity-60 text-zinc-200 text-sm font-semibold rounded-2xl transition-colors flex items-center justify-center gap-2"
              >
                {upgradingPlan === "monthly" ? <span className="w-4 h-4 border-2 border-zinc-600 border-t-zinc-200 rounded-full animate-spin" /> : null}
                {upgradingPlan === "monthly" ? t("pricing.redirecting") : t("upgradeModal.monthly")}
              </button>
            </div>

            <p className="text-center text-xs text-zinc-600 mt-4">{t("upgradeModal.securePayment")}</p>
          </div>
        </div>
      )}

      {/* ══════════════ AUTH MODAL ════════════════════════════════ */}
      {showAuthModal && authModalReason !== "usage_limit" && (
        <AuthModal
          reason={authModalReason}
          onClose={() => { setShowAuthModal(false); setAuthModalReason(undefined); }}
          onSuccess={() => {
            setShowAuthModal(false);
            // user state is updated automatically by the onAuthStateChange listener
          }}
        />
      )}

      {/* ══════════════ FOOTER ════════════════════════════════════ */}
      <footer className="bg-zinc-950 border-t border-zinc-900 py-10 px-4">
        <div className="max-w-5xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4">
          <Logo theme="dark" />
          <div className="flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-xs text-zinc-500">
            <a href="mailto:support@lingospark.us" className="text-zinc-400 hover:text-orange-400 transition-colors">support@lingospark.us</a>
            <span>·</span>
            <a href="/privacy" className="hover:text-zinc-400 transition-colors">{t("footer.privacy")}</a>
            <span>·</span>
            <a href="/terms" className="hover:text-zinc-400 transition-colors">{t("footer.terms")}</a>
            <span>·</span>
            <span>© 2026 LingoSpark</span>
          </div>
        </div>
      </footer>

    </div>
  );
}

async function compressToEncodedURIComponent(str: string): Promise<string> {
  try {
    const stream = new Blob([str]).stream().pipeThrough(new CompressionStream("deflate-raw"));
    const buf = await new Response(stream).arrayBuffer();
    let bin = ""; new Uint8Array(buf).forEach(b => (bin += String.fromCharCode(b)));
    return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  } catch { return btoa(encodeURIComponent(str)); }
}

async function decompressFromEncodedURIComponent(enc: string): Promise<string> {
  try {
    if (!enc.includes("-") && !enc.includes("_") && enc.includes("%")) return decodeURIComponent(atob(enc));
    let b64 = enc.replace(/-/g, "+").replace(/_/g, "/");
    while (b64.length % 4) b64 += "=";
    const bin = atob(b64);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream("deflate-raw"));
    return await new Response(stream).text();
  } catch { return decodeURIComponent(atob(enc)); }
}
