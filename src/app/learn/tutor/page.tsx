// Copyright (c) 2024-2026 Gia-Kiet Bui. All Rights Reserved. - lingospark.us
"use client";

import { FormEvent, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, Bot, Send, Sparkles, UserRound } from "lucide-react";
import { Logo } from "@/components/Logo";
import { supabaseClient } from "@/lib/supabase-client";
import {
  getLearningProgressionDisplay,
  type LearningProgressionDisplay,
} from "@/lib/learn/progression";

type ChatRole = "user" | "assistant";

interface ChatMessage {
  id: string;
  role: ChatRole;
  content: string;
}

interface LearnerProfile {
  cefr_level: string;
  onboarded_at: string | null;
  levelDisplay?: LearningProgressionDisplay;
}

const STARTER_PROMPTS = [
  "Giúp mình luyện nói về chủ đề công việc bằng tiếng Anh.",
  "Sửa câu này giúp mình và giải thích ngắn gọn.",
  "Cho mình 5 cụm từ tiếng Anh hay dùng khi đi du lịch.",
  "Hỏi mình từng câu để luyện phỏng vấn tiếng Anh.",
];

export default function LearnTutorPage() {
  const router = useRouter();
  const messagesEndRef = useRef<HTMLDivElement | null>(null);

  const [accessToken, setAccessToken] = useState<string | null>(null);
  const [profile, setProfile] = useState<LearnerProfile | null>(null);
  const [threadId, setThreadId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    (async () => {
      const { data: { session } } = await supabaseClient.auth.getSession();
      if (cancelled) return;
      if (!session) { router.replace("/learn/landing"); return; }

      try {
        const res = await fetch("/api/learn/profile", {
          headers: { Authorization: `Bearer ${session.access_token}` },
        });

        if (cancelled) return;

        if (res.status === 401) { router.replace("/learn/landing"); return; }
        if (!res.ok) throw new Error("Profile request failed");

        const data = await res.json();
        const loadedProfile = data.profile as LearnerProfile | null;
        if (!loadedProfile?.onboarded_at) { router.replace("/learn/onboarding"); return; }

        setAccessToken(session.access_token);
        setProfile(loadedProfile);
        setLoading(false);
      } catch {
        if (!cancelled) {
          setError("Không tải được hồ sơ học tập. Vui lòng thử lại.");
          setLoading(false);
        }
      }
    })();

    return () => { cancelled = true; };
  }, [router]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, sending]);

  async function sendMessage(nextMessage?: string) {
    const message = (nextMessage ?? input).trim();
    if (!message || sending) return;

    if (!accessToken) {
      setError("Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.");
      router.replace("/learn/landing");
      return;
    }

    setSending(true);
    setError(null);
    setInput("");

    const userMessage: ChatMessage = {
      id: crypto.randomUUID(),
      role: "user",
      content: message,
    };
    setMessages((current) => [...current, userMessage]);

    try {
      const res = await fetch("/api/learn/tutor/chat", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${accessToken}`,
        },
        body: JSON.stringify({
          thread_id: threadId,
          message,
        }),
      });

      if (!res.ok) {
        const errorBody = await readTutorErrorBody(res);
        if (process.env.NODE_ENV === "development") {
          console.error("AI tutor chat request failed", {
            status: res.status,
            body: errorBody,
          });
        }
        throw new TutorRequestError(res.status, errorBody);
      }

      const data = await res.json();
      setThreadId(data.thread_id);
      setMessages((current) => [
        ...current,
        {
          id: data.created_at,
          role: "assistant",
          content: String(data.reply ?? ""),
        },
      ]);
    } catch (err) {
      const status = err instanceof TutorRequestError ? err.status : null;
      setError(messageForStatus(status));
    } finally {
      setSending(false);
    }
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    sendMessage();
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-zinc-950 flex items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <div className="w-10 h-10 rounded-2xl bg-blue-500/10 border border-blue-500/20 flex items-center justify-center">
            <Sparkles className="w-5 h-5 text-blue-300 animate-pulse" />
          </div>
          <p className="text-sm text-zinc-500">Đang chuẩn bị gia sư AI...</p>
        </div>
      </div>
    );
  }

  const profileDisplay = profile?.levelDisplay ?? getLearningProgressionDisplay(profile?.cefr_level);

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100 flex flex-col">
      <header className="border-b border-white/5 bg-zinc-950/95">
        <div className="max-w-4xl mx-auto px-5 h-16 flex items-center justify-between">
          <a href="/learn/result"><Logo theme="dark" /></a>
          <a
            href="/learn/result"
            className="flex items-center gap-1.5 text-xs text-zinc-500 hover:text-zinc-300 transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Kết quả
          </a>
        </div>
      </header>

      <main className="flex-1 w-full max-w-4xl mx-auto px-5 py-5 flex flex-col min-h-0">
        <div className="flex items-center justify-between gap-4 pb-5">
          <div>
            <p className="text-xs font-semibold text-blue-300 uppercase tracking-wide">
              Step {profileDisplay.displayStep} · {profileDisplay.displayTitle}
            </p>
            <h1 className="text-2xl font-extrabold tracking-tight text-white">
              Gia sư AI
            </h1>
          </div>
          <div className="hidden sm:flex items-center gap-2 rounded-full border border-blue-500/20 bg-blue-500/10 px-3 py-1.5 text-xs font-semibold text-blue-200">
            <Sparkles className="w-3.5 h-3.5" />
            Luyện tập theo trình độ
          </div>
        </div>

        <section className="flex-1 min-h-[420px] rounded-2xl border border-white/10 bg-zinc-900/70 overflow-hidden flex flex-col">
          <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-5 space-y-4">
            {messages.length === 0 ? (
              <div className="min-h-full flex flex-col justify-center gap-5">
                <div className="max-w-xl">
                  <div className="w-12 h-12 rounded-2xl bg-blue-500/10 border border-blue-500/20 flex items-center justify-center mb-4">
                    <Bot className="w-6 h-6 text-blue-300" />
                  </div>
                  <h2 className="text-lg font-bold text-white">
                    Hôm nay mình luyện gì?
                  </h2>
                  <p className="mt-2 text-sm leading-relaxed text-zinc-400">
                    Chọn một gợi ý hoặc nhập câu hỏi của bạn.
                  </p>
                </div>

                <div className="grid sm:grid-cols-2 gap-2.5">
                  {STARTER_PROMPTS.map((prompt) => (
                    <button
                      key={prompt}
                      onClick={() => setInput(prompt)}
                      className="text-left rounded-2xl border border-white/10 bg-zinc-950/70 hover:bg-zinc-800 px-4 py-3 text-sm text-zinc-200 transition-colors"
                    >
                      {prompt}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              messages.map((message) => (
                <MessageBubble key={message.id} message={message} />
              ))
            )}

            {sending && (
              <div className="flex items-start gap-3">
                <BubbleIcon role="assistant" />
                <div className="rounded-2xl rounded-tl-sm border border-white/10 bg-zinc-800 px-4 py-3">
                  <span className="block w-8 h-4 rounded-full bg-zinc-700 animate-pulse" />
                </div>
              </div>
            )}

            <div ref={messagesEndRef} />
          </div>

          <div className="border-t border-white/10 p-4 bg-zinc-950/80">
            {error && (
              <p className="mb-3 text-sm text-red-300">{error}</p>
            )}
            <form onSubmit={handleSubmit} className="flex items-end gap-3">
              <textarea
                value={input}
                onChange={(event) => setInput(event.target.value)}
                rows={2}
                maxLength={2000}
                placeholder="Nhập câu hỏi hoặc câu tiếng Anh muốn luyện..."
                className="min-h-12 max-h-36 flex-1 resize-none rounded-2xl border border-white/10 bg-zinc-900 px-4 py-3 text-sm text-white placeholder:text-zinc-600 outline-none focus:border-blue-400/70 focus:ring-2 focus:ring-blue-400/10"
              />
              <button
                type="submit"
                disabled={sending || input.trim().length === 0}
                className="h-12 w-12 shrink-0 rounded-2xl bg-blue-500 text-white flex items-center justify-center hover:bg-blue-400 disabled:opacity-50 disabled:hover:bg-blue-500 transition-colors"
                aria-label="Gửi tin nhắn"
              >
                {sending
                  ? <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  : <Send className="w-4 h-4" />
                }
              </button>
            </form>
          </div>
        </section>
      </main>
    </div>
  );
}

function MessageBubble({ message }: { message: ChatMessage }) {
  const isUser = message.role === "user";

  return (
    <div className={`flex items-start gap-3 ${isUser ? "justify-end" : ""}`}>
      {!isUser && <BubbleIcon role="assistant" />}
      <div
        className={`max-w-[82%] rounded-2xl px-4 py-3 text-sm leading-relaxed whitespace-pre-wrap ${
          isUser
            ? "rounded-tr-sm bg-blue-500 text-white"
            : "rounded-tl-sm border border-white/10 bg-zinc-800 text-zinc-100"
        }`}
      >
        {message.content}
      </div>
      {isUser && <BubbleIcon role="user" />}
    </div>
  );
}

function BubbleIcon({ role }: { role: ChatRole }) {
  const isUser = role === "user";

  return (
    <div className={`mt-1 w-8 h-8 rounded-full flex items-center justify-center shrink-0 ${
      isUser
        ? "bg-blue-500 text-white"
        : "bg-zinc-800 border border-white/10 text-blue-300"
    }`}>
      {isUser ? <UserRound className="w-4 h-4" /> : <Bot className="w-4 h-4" />}
    </div>
  );
}

class TutorRequestError extends Error {
  constructor(public status: number, public body: unknown) {
    super(`Tutor request failed with status ${status}`);
    this.name = "TutorRequestError";
  }
}

async function readTutorErrorBody(res: Response): Promise<unknown> {
  try {
    return await res.json();
  } catch {
    return null;
  }
}

function messageForStatus(status: number | null): string {
  switch (status) {
    case 400:
      return "Tin nhắn không hợp lệ.";
    case 401:
      return "Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.";
    case 412:
      return "Bạn cần hoàn tất hồ sơ học viên trước.";
    case 429:
      return "Bạn gửi quá nhanh. Vui lòng thử lại sau.";
    case 500:
      return "Lỗi lưu dữ liệu học tập. Vui lòng thử lại.";
    case 502:
      return "Gia sư AI đang gặp lỗi từ model. Vui lòng thử lại.";
    case 503:
      return "Gia sư AI chưa được cấu hình.";
    case 504:
      return "Gia sư AI phản hồi quá lâu. Vui lòng thử lại.";
    default:
      return "Chưa gửi được tin nhắn. Vui lòng thử lại.";
  }
}
