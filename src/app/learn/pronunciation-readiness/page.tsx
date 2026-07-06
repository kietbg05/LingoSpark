// Copyright (c) 2024-2026 Gia-Kiet Bui. All Rights Reserved. - lingospark.us
"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle,
  Mic,
  RefreshCw,
  Sparkles,
  Square,
  Star,
  Volume2,
  XCircle,
} from "lucide-react";
import { Logo } from "@/components/Logo";
import { supabaseClient } from "@/lib/supabase-client";
import {
  getLearningProgressionDisplay,
  type LearningProgressionDisplay,
} from "@/lib/learn/progression";

type Phase = "loading" | "practice" | "submitting" | "completed" | "error";
type RecordingState = "idle" | "recording" | "ready";

interface PronunciationItem {
  id: string;
  cefrBand: "A1" | "A2";
  levelDisplay?: LearningProgressionDisplay;
  phrase: string;
  vietnameseHint: string;
  focus: string;
}

interface PronunciationResult {
  readiness_score: number;
  total_items: number;
  total_rating: number;
}

const AUDIO_MIME_TYPE_CANDIDATES = [
  "audio/webm;codecs=opus",
  "audio/webm",
  "audio/ogg;codecs=opus",
  "audio/mp4",
];

function getSupportedAudioMimeType(): string | undefined {
  if (typeof MediaRecorder === "undefined") return undefined;
  return AUDIO_MIME_TYPE_CANDIDATES.find((mimeType) => MediaRecorder.isTypeSupported(mimeType));
}

export default function PronunciationReadinessPage() {
  const t = useTranslations("learn.pronunciationPractice");
  const router = useRouter();

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<BlobPart[]>([]);
  const audioUrlRef = useRef<string | null>(null);

  const [accessToken, setAccessToken] = useState<string | null>(null);
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [items, setItems] = useState<PronunciationItem[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [rating, setRating] = useState<number | null>(null);
  const [phase, setPhase] = useState<Phase>("loading");
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<PronunciationResult | null>(null);
  const [recordingState, setRecordingState] = useState<RecordingState>("idle");
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [mediaSupported, setMediaSupported] = useState(true);
  const [micFallback, setMicFallback] = useState<string | null>(null);

  const cleanupRecording = useCallback(() => {
    if (mediaRecorderRef.current?.state === "recording") {
      mediaRecorderRef.current.stop();
    }
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    mediaRecorderRef.current = null;
    chunksRef.current = [];
    if (audioUrlRef.current) {
      URL.revokeObjectURL(audioUrlRef.current);
      audioUrlRef.current = null;
    }
  }, []);

  useEffect(() => {
    let cancelled = false;

    setMediaSupported(
      typeof window !== "undefined"
        && "MediaRecorder" in window
        && Boolean(navigator.mediaDevices?.getUserMedia),
    );

    (async () => {
      try {
        const { data: { session } } = await supabaseClient.auth.getSession();
        if (cancelled) return;
        if (!session) { router.replace("/learn/landing"); return; }

        const res = await fetch("/api/learn/pronunciation/start", {
          method: "POST",
          headers: { Authorization: `Bearer ${session.access_token}` },
        });

        if (cancelled) return;
        if (res.status === 401) { router.replace("/learn/landing"); return; }
        if (res.status === 412) { router.replace("/learn/onboarding"); return; }
        if (res.status === 403) {
          setError(t("notAvailable"));
          setPhase("error");
          return;
        }
        if (!res.ok) throw new Error("Could not start pronunciation practice");

        const data = await res.json();
        if (typeof data.session_id !== "string" || !Array.isArray(data.items)) {
          throw new Error("Invalid pronunciation practice payload");
        }

        setAccessToken(session.access_token);
        setSessionId(data.session_id);
        setItems(data.items as PronunciationItem[]);
        setPhase("practice");
      } catch {
        if (!cancelled) {
          setError(t("errorStart"));
          setPhase("error");
        }
      }
    })();

    return () => {
      cancelled = true;
      cleanupRecording();
    };
  }, [cleanupRecording, router, t]);

  function clearLocalAudio() {
    if (audioUrlRef.current) {
      URL.revokeObjectURL(audioUrlRef.current);
      audioUrlRef.current = null;
    }
    setAudioUrl(null);
    setRecordingState("idle");
  }

  async function startRecording() {
    if (!mediaSupported) {
      setMicFallback(t("recordingUnsupported"));
      return;
    }

    try {
      clearLocalAudio();
      setMicFallback(null);

      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mimeType = getSupportedAudioMimeType();
      const recorder = mimeType
        ? new MediaRecorder(stream, { mimeType })
        : new MediaRecorder(stream);
      chunksRef.current = [];
      streamRef.current = stream;
      mediaRecorderRef.current = recorder;

      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) chunksRef.current.push(event.data);
      };

      recorder.onstop = () => {
        const blob = new Blob(chunksRef.current, {
          type: recorder.mimeType || mimeType || "audio/webm",
        });

        if (chunksRef.current.length === 0 || blob.size === 0) {
          chunksRef.current = [];
          mediaRecorderRef.current = null;
          stream.getTracks().forEach((track) => track.stop());
          streamRef.current = null;
          setMicFallback(t("emptyRecording"));
          setRecordingState("idle");
          return;
        }

        const nextAudioUrl = URL.createObjectURL(blob);
        audioUrlRef.current = nextAudioUrl;
        setAudioUrl(nextAudioUrl);
        setRecordingState("ready");
        chunksRef.current = [];
        mediaRecorderRef.current = null;
        stream.getTracks().forEach((track) => track.stop());
        streamRef.current = null;
      };

      recorder.start();
      setRecordingState("recording");
    } catch {
      setMicFallback(t("micFallback"));
      setRecordingState("idle");
      mediaRecorderRef.current = null;
      chunksRef.current = [];
      streamRef.current?.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
  }

  function stopRecording() {
    const recorder = mediaRecorderRef.current;
    if (recorder?.state === "recording") {
      try {
        recorder.requestData();
      } catch {
        // Some browsers only emit final data on stop.
      }
      recorder.stop();
    }
  }

  async function submitRating() {
    if (phase !== "practice" || !accessToken || !sessionId || !rating) return;

    const item = items[currentIndex];
    if (!item) return;

    setPhase("submitting");
    setError(null);

    try {
      const res = await fetch("/api/learn/pronunciation/answer", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${accessToken}`,
        },
        body: JSON.stringify({
          session_id: sessionId,
          item_id: item.id,
          self_rating: rating,
        }),
      });

      if (!res.ok) throw new Error("Could not save pronunciation rating");

      if (currentIndex + 1 >= items.length) {
        await completeSession();
      } else {
        setCurrentIndex((index) => index + 1);
        setRating(null);
        clearLocalAudio();
        setMicFallback(null);
        setPhase("practice");
      }
    } catch {
      setError(t("errorAnswer"));
      setPhase("practice");
    }
  }

  async function completeSession() {
    if (!accessToken || !sessionId) return;

    const res = await fetch("/api/learn/pronunciation/complete", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${accessToken}`,
      },
      body: JSON.stringify({ session_id: sessionId }),
    });

    if (!res.ok) throw new Error("Could not complete pronunciation practice");

    const data = await res.json();
    setResult(data as PronunciationResult);
    clearLocalAudio();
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
          <a
            href="/learn/result"
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-2xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-bold transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            {t("backToResult")}
          </a>
        </div>
      </div>
    );
  }

  if (phase === "completed" && result) {
    return (
      <div className="min-h-screen bg-slate-50">
        <header className="bg-zinc-900 border-b border-zinc-800">
          <div className="max-w-3xl mx-auto px-5 h-14 flex items-center">
            <a href="/dashboard"><Logo theme="dark" /></a>
          </div>
        </header>

        <main className="max-w-sm mx-auto px-5 py-16 flex flex-col items-center text-center gap-7">
          <div className="w-28 h-28 rounded-3xl border-2 border-amber-200 bg-amber-50 text-amber-700 flex flex-col items-center justify-center gap-1">
            <span className="text-xs font-bold uppercase">{t("readinessOnly")}</span>
            <span className="text-4xl font-extrabold">{result.readiness_score}</span>
          </div>

          <div className="space-y-2">
            <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight">
              {t("resultHeading")}
            </h1>
            <p className="text-sm text-slate-500">
              {t("resultSubtext", {
                score: result.readiness_score,
                total: result.total_items,
              })}
            </p>
          </div>

          <div className="w-full rounded-2xl border border-slate-200 bg-white p-4 text-left">
            <p className="text-sm leading-relaxed text-slate-600">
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
  const canSubmit = rating !== null && !isBusy && recordingState !== "recording";
  const itemDisplay = item.levelDisplay ?? getLearningProgressionDisplay(item.cefrBand);

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="bg-zinc-900 border-b border-zinc-800">
        <div className="max-w-3xl mx-auto px-5 h-14 flex items-center justify-between">
          <a href="/dashboard"><Logo theme="dark" /></a>
          <span className="text-xs font-bold px-2.5 py-1 rounded-full border bg-amber-50 text-amber-700 border-amber-200">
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
            {t("item")} {currentIndex + 1} {t("of")} {items.length}
          </span>
        </div>

        <div className="rounded-2xl bg-amber-50 border border-amber-100 px-4 py-3">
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
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="text-xs font-bold uppercase text-amber-600">{t("readAloud")}</p>
              <h1 className="mt-2 text-2xl font-extrabold text-slate-900 leading-snug">
                {item.phrase}
              </h1>
            </div>
            <div className="w-11 h-11 rounded-xl bg-amber-50 border border-amber-100 flex items-center justify-center shrink-0">
              <Volume2 className="w-5 h-5 text-amber-500" />
            </div>
          </div>
          <div className="grid sm:grid-cols-2 gap-3">
            <div className="rounded-xl bg-slate-50 border border-slate-100 px-3 py-2">
              <p className="text-xs font-semibold text-slate-400">{t("meaning")}</p>
              <p className="mt-1 text-sm text-slate-700">{item.vietnameseHint}</p>
            </div>
            <div className="rounded-xl bg-slate-50 border border-slate-100 px-3 py-2">
              <p className="text-xs font-semibold text-slate-400">{t("focus")}</p>
              <p className="mt-1 text-sm text-slate-700">{item.focus}</p>
            </div>
          </div>
        </section>

        <section className="bg-white rounded-2xl border border-slate-100 shadow-sm p-5 flex flex-col gap-4">
          <div>
            <p className="text-sm font-bold text-slate-800">{t("recordingLabel")}</p>
            <p className="text-xs text-slate-400">{t("recordingHint")}</p>
          </div>

          {(!mediaSupported || micFallback) && (
            <div className="rounded-2xl bg-blue-50 border border-blue-100 px-4 py-3">
              <p className="text-sm leading-relaxed text-blue-700">
                {micFallback ?? t("recordingUnsupported")}
              </p>
            </div>
          )}

          <div className="flex flex-col sm:flex-row gap-3">
            {recordingState === "recording" ? (
              <button
                onClick={stopRecording}
                className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-2xl bg-red-600 hover:bg-red-700 text-white text-sm font-bold transition-colors"
              >
                <Square className="w-4 h-4" />
                {t("stopRecording")}
              </button>
            ) : (
              <button
                onClick={startRecording}
                disabled={isBusy}
                className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-2xl bg-slate-900 hover:bg-slate-800 disabled:opacity-50 text-white text-sm font-bold transition-colors"
              >
                <Mic className="w-4 h-4" />
                {audioUrl ? t("recordAgain") : t("startRecording")}
              </button>
            )}
            {audioUrl && (
              <audio
                key={audioUrl}
                src={audioUrl}
                controls
                preload="metadata"
                className="w-full sm:flex-1"
              />
            )}
          </div>
        </section>

        <section className="bg-white rounded-2xl border border-slate-100 shadow-sm p-5 flex flex-col gap-4">
          <div>
            <p className="text-sm font-bold text-slate-800">{t("ratingLabel")}</p>
            <p className="text-xs text-slate-400">{t("ratingHint")}</p>
          </div>

          <div className="grid grid-cols-5 gap-2">
            {[1, 2, 3, 4, 5].map((value) => {
              const selected = rating !== null && value <= rating;
              return (
                <button
                  key={value}
                  onClick={() => setRating(value)}
                  disabled={isBusy || recordingState === "recording"}
                  aria-label={t("starAria", { value })}
                  className={`h-12 rounded-2xl border flex items-center justify-center transition-colors disabled:cursor-default ${
                    selected
                      ? "bg-amber-50 border-amber-300 text-amber-500"
                      : "bg-white border-slate-200 text-slate-300 hover:border-amber-200 hover:text-amber-400"
                  }`}
                >
                  <Star className={`w-5 h-5 ${selected ? "fill-current" : ""}`} />
                </button>
              );
            })}
          </div>

          <button
            onClick={submitRating}
            disabled={!canSubmit}
            className="inline-flex items-center justify-center gap-2 px-6 py-3 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 disabled:hover:bg-blue-600 text-white text-sm font-bold rounded-2xl transition-colors shadow-lg shadow-blue-500/20"
          >
            {isBusy
              ? <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
              : <CheckCircle className="w-4 h-4" />
            }
            {currentIndex + 1 >= items.length ? t("finishBtn") : t("nextBtn")}
          </button>
        </section>
      </main>
    </div>
  );
}
