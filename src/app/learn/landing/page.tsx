// Copyright (c) 2024-2026 Gia-Kiet Bui. All Rights Reserved. — lingospark.us
"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, ArrowLeft, BookOpen, CheckCircle2, Sparkles } from "lucide-react";
import { AuthModal } from "@/components/AuthModal";
import { Logo } from "@/components/Logo";
import { supabaseClient } from "@/lib/supabase-client";

export default function LearnLandingPage() {
  const router = useRouter();
  const [showAuthModal, setShowAuthModal] = useState(false);
  const [checkingSession, setCheckingSession] = useState(false);

  async function handleStart() {
    setCheckingSession(true);
    try {
      const { data: { session } } = await supabaseClient.auth.getSession();

      if (session) {
        router.push("/learn");
        return;
      }

      setShowAuthModal(true);
    } catch {
      setShowAuthModal(true);
    } finally {
      setCheckingSession(false);
    }
  }

  function handleAuthSuccess() {
    setShowAuthModal(false);
    router.push("/learn");
  }

  return (
    <div className="min-h-screen bg-zinc-950 flex flex-col">
      {/* Nav */}
      <nav className="flex items-center justify-between px-5 sm:px-8 h-16 border-b border-white/5 max-w-4xl mx-auto w-full">
        <Logo theme="dark" />
        <a
          href="/"
          className="flex items-center gap-1.5 text-xs text-zinc-500 hover:text-zinc-300 transition-colors"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          Quay lại
        </a>
      </nav>

      {/* Hero */}
      <main className="flex-1 flex flex-col items-center justify-center px-4 py-16 sm:py-24">
        <div className="w-full max-w-xl text-center">
          {/* Badge */}
          <div className="inline-flex items-center gap-2 rounded-full border border-blue-500/20 bg-blue-500/10 px-4 py-1.5 mb-8 text-xs font-semibold text-blue-300">
            <Sparkles className="w-3.5 h-3.5" />
            <span>Dành cho học viên tiếng Anh</span>
          </div>

          {/* Title */}
          <h1 className="text-4xl sm:text-5xl font-bold text-white tracking-tight mb-4 leading-tight">
            Gia sư tự học
          </h1>

          {/* Subtitle */}
          <p className="text-zinc-300 text-lg sm:text-xl leading-relaxed mb-10 max-w-md mx-auto">
            Nâng cao tiếng Anh theo tốc độ của riêng bạn —
            được dẫn dắt bởi AI.
          </p>

          {/* Feature list */}
          <div className="flex flex-col gap-3 mb-10 text-left max-w-sm mx-auto">
            {[
              "Đánh giá trình độ cá nhân",
              "Bài học phù hợp với trình độ của bạn",
              "Luyện tập mọi lúc, mọi nơi",
            ].map((item) => (
              <div key={item} className="flex items-center gap-3">
                <CheckCircle2 className="w-4 h-4 text-blue-400 shrink-0" />
                <span className="text-zinc-300 text-sm">{item}</span>
              </div>
            ))}
          </div>

          {/* CTA */}
          <button
            onClick={handleStart}
            disabled={checkingSession}
            className="inline-flex items-center gap-2 px-7 py-3.5 bg-blue-500 hover:bg-blue-400 text-white text-sm font-bold rounded-full transition-all shadow-xl shadow-blue-500/20 hover:-translate-y-0.5"
          >
            {checkingSession
              ? <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
              : <BookOpen className="w-4 h-4" />
            }
            Bắt đầu miễn phí
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </main>

      <footer className="text-center py-6 border-t border-white/5">
        <div className="flex items-center justify-center gap-4 text-xs text-zinc-600">
          <a href="/privacy" className="hover:text-zinc-400 transition-colors">Chính sách bảo mật</a>
          <span>·</span>
          <a href="/terms" className="hover:text-zinc-400 transition-colors">Điều khoản</a>
          <span>·</span>
          <span>© 2026 LingoSpark</span>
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
