"use client";

import { useState, useEffect } from "react";
import {
  Sparkles, Copy, Check, Link as LinkIcon, ArrowRight,
  Eye, FileText, Printer, Loader2, Zap, RotateCcw, ChevronDown,
} from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import { MaterialPreview } from "@/components/MaterialPreview";

const LOADING_STEPS = [
  { msg: "Analyzing topic...",            pct: 15 },
  { msg: "Crafting vocabulary...",        pct: 35 },
  { msg: "Building ice breakers...",      pct: 55 },
  { msg: "Writing discussion questions...", pct: 75 },
  { msg: "Finishing role play...",        pct: 90 },
];

const SOURCE_TABS = [
  { id: "topic", label: "Topic"      },
  { id: "url",   label: "News Link"  },
  { id: "text",  label: "Paste Text" },
] as const;

export default function Home() {
  const [topic, setTopic]             = useState("");
  const [sourceType, setSourceType]   = useState<"topic"|"url"|"text">("topic");
  const [level, setLevel]             = useState("CEFR B1 Intermediate");
  const [duration, setDuration]       = useState("60 mins");
  const [sessionType, setSessionType] = useState("Group Discussion");
  const [tone, setTone]               = useState("Standard");
  const [isGenerating, setIsGenerating] = useState(false);
  const [loadingStep, setLoadingStep] = useState(0);
  const [generatedMaterial, setGeneratedMaterial] = useState<any>(null);
  const [copied, setCopied]           = useState(false);
  const [isDocCopied, setIsDocCopied] = useState(false);
  const [history, setHistory]         = useState<any[]>([]);
  const [shareableLink, setShareableLink] = useState("");
  const [shortLink, setShortLink]     = useState("");
  const [isDecoding, setIsDecoding]   = useState(false);
  const [errorMsg, setErrorMsg]       = useState<string | null>(null);

  useEffect(() => {
    const saved = localStorage.getItem("text2talk_history");
    if (saved) try { setHistory(JSON.parse(saved)); } catch {}

    const dataParam = new URLSearchParams(window.location.search).get("data");
    if (dataParam) {
      setIsDecoding(true);
      decompressFromEncodedURIComponent(dataParam)
        .then(json => {
          const d = JSON.parse(json);
          setGeneratedMaterial(d);
          setTopic(d.topic ?? "");
          setLevel(d.level ?? "CEFR B1 Intermediate");
          setDuration(d.duration ?? "60 mins");
          setSessionType(d.sessionType ?? "Group Discussion");
          setTone(d.tone ?? "Standard");
        })
        .catch(() => setErrorMsg("Couldn't load the shared material — the link may be broken."))
        .finally(() => setIsDecoding(false));
    }
  }, []);

  useEffect(() => {
    if (!generatedMaterial) { setShareableLink(""); setShortLink(""); return; }
    const short = generatedMaterial.id ? `${window.location.origin}/room/${generatedMaterial.id}` : "";
    setShortLink(short);
    compressToEncodedURIComponent(JSON.stringify(generatedMaterial))
      .then(enc => setShareableLink(`${window.location.origin}/?data=${enc}`))
      .catch(() => { if (short) setShareableLink(short); });
  }, [generatedMaterial]);

  useEffect(() => {
    if (!isGenerating) { setLoadingStep(0); return; }
    const id = setInterval(() => setLoadingStep(s => Math.min(s + 1, LOADING_STEPS.length - 1)), 2200);
    return () => clearInterval(id);
  }, [isGenerating]);

  const saveToHistory = (m: any) => setHistory(prev => {
    const next = [m, ...prev.filter(i => i.id !== m.id)].slice(0, 10);
    localStorage.setItem("text2talk_history", JSON.stringify(next));
    return next;
  });

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!topic) return;
    setIsGenerating(true); setGeneratedMaterial(null); setErrorMsg(null);
    try {
      const res = await fetch("/api/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ topic, level, duration, sessionType, tone }),
      });
      if (!res.ok) { const err = await res.json().catch(() => ({})); throw new Error(err.error || "Generation failed"); }
      const data = await res.json();
      setGeneratedMaterial(data);
      saveToHistory(data);
    } catch (err: any) {
      setErrorMsg(err.message || "Something went wrong. Please try again.");
    } finally { setIsGenerating(false); }
  };

  const copyLink = () => {
    const link = shortLink || shareableLink;
    if (!link) return;
    navigator.clipboard.writeText(link);
    setCopied(true); setTimeout(() => setCopied(false), 2000);
  };

  const copyDocument = () => {
    if (!generatedMaterial) return;
    const { content, level, duration, topic } = generatedMaterial;
    let md = `# ${content.topic || topic}\nLevel: ${level} | Duration: ${duration}\n\n`;
    if (content.ice_breakers?.length) md += `## Ice Breakers\n${content.ice_breakers.map((q: string, i: number) => `${i+1}. ${q}`).join("\n")}\n\n`;
    if (content.vocabulary?.length)   md += `## Vocabulary\n${content.vocabulary.map((v: any) => `- **${v.word}**: ${v.meaning}`).join("\n")}\n\n`;
    if (content.discussion_questions?.length) md += `## Discussion Questions\n${content.discussion_questions.map((q: string, i: number) => `${i+1}. ${q}`).join("\n")}`;
    navigator.clipboard.writeText(md.trim());
    setIsDocCopied(true); setTimeout(() => setIsDocCopied(false), 2000);
  };

  const reset = () => { setGeneratedMaterial(null); setTopic(""); setErrorMsg(null); };

  /* ── Decoding ────────────────────────────────────────────── */
  if (isDecoding) return (
    <div className="min-h-screen bg-zinc-950 flex flex-col items-center justify-center gap-3">
      <div className="w-11 h-11 rounded-2xl bg-orange-500/15 border border-orange-500/20 flex items-center justify-center">
        <Sparkles className="w-5 h-5 text-orange-400 animate-pulse" />
      </div>
      <p className="text-sm text-zinc-500">Loading shared lesson…</p>
    </div>
  );

  /* ── Results ─────────────────────────────────────────────── */
  if (generatedMaterial) return (
    <div className="min-h-screen bg-slate-50 flex flex-col print:bg-white">

      {/* navbar */}
      <header className="bg-white border-b border-slate-200 print:hidden">
        <div className="max-w-6xl mx-auto px-5 h-14 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-lg bg-orange-500 flex items-center justify-center shadow-sm shadow-orange-500/30">
              <Sparkles className="w-3.5 h-3.5 text-white" />
            </div>
            <span className="font-bold text-sm text-slate-800 tracking-tight">LingoSpark</span>
          </div>
          <button onClick={reset} className="flex items-center gap-1.5 text-sm text-slate-500 hover:text-slate-800 font-medium transition-colors">
            <RotateCcw className="w-3.5 h-3.5" />
            New lesson
          </button>
        </div>
      </header>

      {/* split layout */}
      <div className="flex-1 max-w-6xl mx-auto w-full px-4 py-6 print:p-0 print:max-w-none">
        <div className="rounded-2xl overflow-hidden border border-slate-200 shadow-lg shadow-slate-900/5 animate-in fade-in slide-in-from-bottom-4 duration-500 md:grid md:grid-cols-[320px,1fr] print:block print:border-none print:shadow-none">

          {/* dark share panel */}
          <aside className="bg-zinc-950 p-7 flex flex-col gap-5 print:hidden">

            {/* success */}
            <div className="text-center">
              <div className="w-11 h-11 rounded-2xl bg-green-500/15 border border-green-500/25 flex items-center justify-center mx-auto mb-3">
                <Check className="w-5 h-5 text-green-400" />
              </div>
              <p className="text-base font-bold text-white">Ready to share!</p>
              <p className="text-xs text-zinc-500 mt-1 leading-relaxed">Share with students via QR or link.</p>
            </div>

            {/* topic chip */}
            <div className="bg-zinc-900 border border-zinc-800 rounded-xl px-3 py-2 text-center">
              <p className="text-[10px] text-zinc-600 uppercase tracking-widest font-bold mb-0.5">Topic</p>
              <p className="text-sm text-zinc-300 font-medium truncate">{generatedMaterial.topic || topic}</p>
            </div>

            {/* QR */}
            {shortLink ? (
              <div className="bg-white rounded-2xl p-4 mx-auto">
                <QRCodeSVG value={shortLink} size={152} />
              </div>
            ) : (
              <div className="bg-amber-500/10 border border-amber-500/20 text-amber-400 text-xs text-center p-3 rounded-xl leading-relaxed">
                QR unavailable — material not saved to database.
              </div>
            )}

            {/* copy link */}
            <div className="flex items-center bg-zinc-900 border border-zinc-800 rounded-xl overflow-hidden">
              <LinkIcon className="w-3.5 h-3.5 text-zinc-600 shrink-0 ml-3" />
              <input
                readOnly type="text"
                value={shortLink || shareableLink}
                className="w-full min-w-0 py-2.5 px-2 bg-transparent text-zinc-400 text-xs outline-none truncate"
              />
              <button
                onClick={copyLink}
                className="shrink-0 px-3 py-2.5 bg-orange-500 hover:bg-orange-600 text-white text-xs font-semibold transition-colors flex items-center gap-1"
              >
                {copied ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                {copied ? "Done" : "Copy"}
              </button>
            </div>

            {/* actions */}
            <div className="flex flex-col gap-2 mt-auto">
              <button onClick={copyDocument} className="w-full flex items-center justify-center gap-2 py-2.5 bg-zinc-800 hover:bg-zinc-700 text-zinc-300 text-xs font-medium rounded-xl transition-colors">
                {isDocCopied ? <Check className="w-3.5 h-3.5" /> : <FileText className="w-3.5 h-3.5" />}
                {isDocCopied ? "Copied!" : "Copy as text"}
              </button>
              <button onClick={() => window.print()} className="w-full flex items-center justify-center gap-2 py-2.5 bg-zinc-800 hover:bg-zinc-700 text-zinc-300 text-xs font-medium rounded-xl transition-colors">
                <Printer className="w-3.5 h-3.5" /> Print / PDF
              </button>
            </div>
          </aside>

          {/* lesson preview */}
          <div className="bg-white overflow-auto">
            <div className="p-5 border-b border-slate-100 flex items-center gap-2 print:hidden">
              <Eye className="w-3.5 h-3.5 text-slate-400" />
              <span className="text-[11px] font-bold uppercase tracking-widest text-slate-400">Student View</span>
            </div>
            <div className="p-5 sm:p-8 print:p-0">
              <MaterialPreview
                topic={generatedMaterial.topic || topic}
                level={generatedMaterial.level || level}
                duration={generatedMaterial.duration || duration}
                content={generatedMaterial.content}
              />
            </div>
          </div>

        </div>
      </div>

      <footer className="text-center py-5 border-t border-slate-200 mt-2 print:hidden">
        <p className="text-xs text-slate-400">
          Made with <span className="text-orange-500 font-semibold">LingoSpark</span> · AI ESL Lesson Planner
        </p>
      </footer>
    </div>
  );

  /* ── Hero + Form ─────────────────────────────────────────── */
  return (
    <div className="min-h-screen bg-slate-50">

      {/* ═══ DARK HERO ═══════════════════════════════════════ */}
      <div className="relative bg-zinc-950 overflow-hidden">
        <div className="bg-dot-grid absolute inset-0" />
        {/* glow orbs */}
        <div className="animate-float pointer-events-none absolute -top-20 left-1/2 -translate-x-1/2 w-[700px] h-[500px] rounded-full bg-orange-500/[0.15] blur-[120px]" />
        <div className="animate-float-delayed pointer-events-none absolute top-10 right-[5%] w-[350px] h-[350px] rounded-full bg-amber-400/[0.08] blur-[90px]" />

        {/* nav */}
        <nav className="relative z-10 max-w-5xl mx-auto px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-orange-500 flex items-center justify-center shadow-lg shadow-orange-500/40">
              <Sparkles className="w-4 h-4 text-white" />
            </div>
            <span className="text-white font-bold tracking-tight">LingoSpark</span>
          </div>
          <span className="hidden sm:flex items-center gap-1.5 text-[11px] font-semibold text-orange-400 bg-orange-500/10 border border-orange-500/20 rounded-full px-3 py-1.5">
            <Zap className="w-3 h-3" /> Powered by Gemini AI
          </span>
        </nav>

        {/* hero */}
        <div className="relative z-10 max-w-3xl mx-auto px-6 pt-12 pb-40 text-center">
          <div className="inline-flex items-center gap-2 bg-zinc-900/70 border border-zinc-700/50 backdrop-blur-sm rounded-full px-4 py-1.5 mb-8">
            <span className="w-1.5 h-1.5 rounded-full bg-green-400 animate-pulse" />
            <span className="text-xs text-zinc-400 font-medium">Free · No sign-up required</span>
          </div>

          <h1 className="text-5xl md:text-[62px] font-extrabold text-white leading-[1.06] tracking-tight mb-5">
            Your next ESL lesson,
            <br />
            <span className="bg-gradient-to-r from-orange-400 via-orange-300 to-amber-300 bg-clip-text text-transparent">
              ready in seconds.
            </span>
          </h1>

          <p className="text-base text-zinc-400 max-w-md mx-auto leading-relaxed mb-10">
            Enter a topic, choose your settings, and get a complete discussion plan — vocabulary, ice breakers, questions, and role play.
          </p>

          {/* stats */}
          <div className="flex items-center justify-center divide-x divide-zinc-800">
            {[
              { val: "< 10s",   lbl: "to generate"      },
              { val: "5",       lbl: "lesson sections"  },
              { val: "Free",    lbl: "no subscription"  },
            ].map(({ val, lbl }) => (
              <div key={lbl} className="px-6 md:px-10 first:pl-0 last:pr-0 flex flex-col items-center gap-1">
                <span className="text-2xl font-extrabold text-white tracking-tight">{val}</span>
                <span className="text-xs text-zinc-500">{lbl}</span>
              </div>
            ))}
          </div>

          <div className="mt-12 flex flex-col items-center gap-1 opacity-30">
            <span className="text-[10px] uppercase tracking-[0.2em] text-zinc-500 font-semibold">Get started</span>
            <ChevronDown className="w-4 h-4 text-zinc-500 animate-bounce" />
          </div>
        </div>
      </div>

      {/* ═══ FORM ════════════════════════════════════════════ */}
      <div className="max-w-2xl mx-auto px-4 -mt-24 pb-24 relative z-10">

        <div className="bg-white rounded-3xl shadow-2xl shadow-zinc-900/10 border border-slate-100 overflow-hidden animate-in fade-in slide-in-from-bottom-6 duration-700">
          <div className="h-1 bg-gradient-to-r from-orange-500 via-amber-400 to-orange-400" />

          <div className="p-7 sm:p-9">
            <h2 className="text-base font-bold text-slate-800 mb-0.5">Create your lesson plan</h2>
            <p className="text-sm text-slate-400 mb-7">Pick a source, configure your session, and generate.</p>

            {errorMsg && (
              <div className="mb-6 flex items-start gap-3 p-4 bg-red-50 border border-red-100 rounded-2xl text-sm text-red-600">
                <span className="shrink-0 mt-0.5">⚠️</span>
                <p>{errorMsg}</p>
              </div>
            )}

            <form onSubmit={handleGenerate} className="space-y-6">

              {/* source tabs */}
              <div className="flex bg-slate-100 rounded-2xl p-1 gap-1">
                {SOURCE_TABS.map(({ id, label }) => (
                  <button key={id} type="button" onClick={() => setSourceType(id)}
                    className={`flex-1 py-2 text-sm font-medium rounded-xl transition-all duration-150 ${sourceType === id ? "bg-white text-slate-800 shadow-sm" : "text-slate-500 hover:text-slate-700"}`}>
                    {label}
                  </button>
                ))}
              </div>

              {/* topic */}
              <div className="space-y-1.5">
                <label htmlFor="topic" className="block text-sm font-semibold text-slate-700">
                  {sourceType === "topic" && "What topic would you like to discuss?"}
                  {sourceType === "url"   && "Paste a news article URL"}
                  {sourceType === "text"  && "Paste your reading text"}
                </label>
                {sourceType === "text" ? (
                  <textarea id="topic" required rows={4} value={topic} onChange={e => setTopic(e.target.value)}
                    placeholder="Paste an article, transcript, or any reading text…"
                    className="w-full px-4 py-3.5 rounded-2xl border border-slate-200 bg-slate-50 text-slate-800 placeholder:text-slate-400 text-sm focus:bg-white focus:border-orange-400 focus:ring-4 focus:ring-orange-400/10 focus:outline-none transition-all resize-none" />
                ) : (
                  <input id="topic" required type={sourceType === "url" ? "url" : "text"} value={topic}
                    onChange={e => setTopic(e.target.value)}
                    placeholder={sourceType === "topic" ? "e.g., Social Media, Climate Change, AI in Education…" : "https://…"}
                    className="w-full px-4 py-3.5 rounded-2xl border border-slate-200 bg-slate-50 text-slate-800 placeholder:text-slate-400 text-sm focus:bg-white focus:border-orange-400 focus:ring-4 focus:ring-orange-400/10 focus:outline-none transition-all" />
                )}
              </div>

              {/* divider */}
              <div className="flex items-center gap-3">
                <div className="flex-1 h-px bg-slate-100" />
                <span className="text-xs text-slate-400 font-medium">Session settings</span>
                <div className="flex-1 h-px bg-slate-100" />
              </div>

              {/* settings */}
              <div className="grid grid-cols-2 gap-3">
                {([
                  { id: "sessionType", label: "Session",  value: sessionType, set: setSessionType,
                    opts: ["Group Discussion","1-on-1 Tutoring"] },
                  { id: "level",       label: "Level",    value: level,        set: setLevel,
                    opts: ["CEFR A1 Beginner","CEFR A2 Beginner","CEFR B1 Intermediate","CEFR B2 Upper Intermediate","CEFR C1 Advanced"] },
                  { id: "duration",    label: "Duration", value: duration,     set: setDuration,
                    opts: ["60 mins","90 mins"] },
                  { id: "tone",        label: "Tone",     value: tone,         set: setTone,
                    opts: ["Standard","Humorous","Business/Corporate","Academic"] },
                ] as const).map(({ id, label, value, set, opts }) => (
                  <div key={id} className="space-y-1.5">
                    <label htmlFor={id} className="block text-[11px] font-bold uppercase tracking-widest text-slate-400">{label}</label>
                    <div className="relative">
                      <select id={id} value={value}
                        onChange={e => (set as (v: string) => void)(e.target.value)}
                        className="w-full px-3.5 py-2.5 pr-8 rounded-xl border border-slate-200 bg-slate-50 text-slate-700 text-sm focus:bg-white focus:border-orange-400 focus:ring-4 focus:ring-orange-400/10 focus:outline-none transition-all appearance-none cursor-pointer">
                        {opts.map(o => <option key={o} value={o}>{o}</option>)}
                      </select>
                      <ChevronDown className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400" />
                    </div>
                  </div>
                ))}
              </div>

              {/* CTA */}
              <button type="submit" disabled={isGenerating || !topic}
                className={`w-full py-4 px-6 bg-orange-500 hover:bg-orange-600 active:scale-[0.99] text-white text-sm font-bold rounded-2xl disabled:opacity-40 disabled:cursor-not-allowed transition-all duration-200 flex items-center justify-center gap-2.5 group cursor-pointer ${!isGenerating && topic ? "cta-glow" : ""}`}>
                {isGenerating ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin shrink-0" />
                    <div className="flex flex-col items-center gap-0.5 w-full">
                      <span>{LOADING_STEPS[loadingStep].msg}</span>
                      <div className="w-full max-w-[180px] h-1 bg-orange-400/30 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-white/70 rounded-full transition-all duration-700"
                          style={{ width: `${LOADING_STEPS[loadingStep].pct}%` }}
                        />
                      </div>
                    </div>
                  </>
                ) : (
                  <>
                    <Sparkles className="w-4 h-4 shrink-0" />
                    Generate Lesson Plan
                    <ArrowRight className="w-4 h-4 shrink-0 group-hover:translate-x-0.5 transition-transform" />
                  </>
                )}
              </button>
            </form>
          </div>
        </div>

        {/* history */}
        {history.length > 0 && (
          <div className="mt-8">
            <p className="text-[11px] font-bold uppercase tracking-widest text-slate-400 mb-3 px-1">Recent lessons</p>
            <div className="space-y-2">
              {history.map((item, idx) => (
                <button key={item.id || idx}
                  onClick={() => { setTopic(item.topic); setLevel(item.level); setDuration(item.duration); setSessionType(item.sessionType || "Group Discussion"); setTone(item.tone || "Standard"); setGeneratedMaterial(item); }}
                  className="w-full text-left bg-white border border-slate-200 rounded-2xl hover:border-orange-300 hover:shadow-md hover:shadow-orange-500/5 p-4 transition-all duration-200 flex justify-between items-center group">
                  <div className="min-w-0">
                    <p className="font-semibold text-slate-700 text-sm truncate">{item.topic}</p>
                    <p className="text-xs text-slate-400 mt-0.5">{item.level} · {item.duration}</p>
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
  );
}

/* ── helpers ─────────────────────────────────────────────────── */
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
