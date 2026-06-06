// Copyright (c) 2024-2026 Gia-Kiet Bui. All Rights Reserved. — lingospark.us
"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { Sparkles, ArrowRight, BookOpen, GraduationCap } from "lucide-react";
import { Logo } from "@/components/Logo";

export default function ProductChooser() {
  const router = useRouter();

  // Backward compat: old shareable lesson links used /?data=... — redirect them to /teach
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const data = params.get("data");
    if (data) {
      router.replace(`/teach?data=${data}`);
    }
  }, [router]);

  return (
    <div className="min-h-screen bg-zinc-950 flex flex-col">
      {/* Nav */}
      <nav className="flex items-center justify-center px-5 h-16 border-b border-white/5">
        <Logo theme="dark" />
      </nav>

      {/* Main */}
      <main className="flex-1 flex flex-col items-center justify-center px-4 py-16">
        <div className="text-center mb-12">
          <div className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-4 py-1.5 mb-6 text-xs font-semibold text-zinc-300">
            <Sparkles className="w-3.5 h-3.5 text-orange-400" />
            <span>Chào mừng đến với LingoSpark</span>
          </div>
          <h1 className="text-3xl sm:text-4xl font-bold text-white tracking-tight mb-3">
            Bạn muốn làm gì hôm nay?
          </h1>
          <p className="text-zinc-400 text-sm sm:text-base max-w-sm mx-auto leading-relaxed">
            Choose your experience below.
          </p>
        </div>

        <div className="w-full max-w-2xl grid sm:grid-cols-2 gap-4">
          {/* Teacher card */}
          <a
            href="/teach"
            className="group relative flex flex-col gap-5 rounded-[28px] border border-white/8 bg-white/5 p-7 hover:bg-white/8 hover:border-orange-500/30 transition-all duration-200 hover:-translate-y-1"
          >
            <div className="w-12 h-12 rounded-2xl bg-orange-500/15 border border-orange-500/20 flex items-center justify-center group-hover:bg-orange-500/20 transition-colors">
              <GraduationCap className="w-6 h-6 text-orange-400" />
            </div>
            <div className="flex-1">
              <p className="text-[11px] font-bold uppercase tracking-widest text-orange-400 mb-1.5">
                Dành cho giáo viên &amp; gia sư
              </p>
              <h2 className="text-xl font-bold text-white mb-2 leading-snug">
                Lesson Plan
              </h2>
              <p className="text-zinc-400 text-sm leading-relaxed">
                Tạo giáo án tiếng Anh bằng AI trong vài giây. Từ vựng, câu hỏi thảo luận, đóng vai — sẵn sàng chia sẻ.
              </p>
            </div>
            <div className="flex items-center gap-1.5 text-orange-400 text-sm font-semibold">
              Tạo giáo án <ArrowRight className="w-4 h-4 group-hover:translate-x-0.5 transition-transform" />
            </div>
          </a>

          {/* Student card */}
          <a
            href="/learn/landing"
            className="group relative flex flex-col gap-5 rounded-[28px] border border-white/8 bg-white/5 p-7 hover:bg-white/8 hover:border-blue-500/30 transition-all duration-200 hover:-translate-y-1"
          >
            <div className="w-12 h-12 rounded-2xl bg-blue-500/15 border border-blue-500/20 flex items-center justify-center group-hover:bg-blue-500/20 transition-colors">
              <BookOpen className="w-6 h-6 text-blue-400" />
            </div>
            <div className="flex-1">
              <p className="text-[11px] font-bold uppercase tracking-widest text-blue-400 mb-1.5">
                Dành cho học viên
              </p>
              <h2 className="text-xl font-bold text-white mb-2 leading-snug">
                Gia sư tự học
              </h2>
              <p className="text-zinc-400 text-sm leading-relaxed">
                Học tiếng Anh theo tốc độ của riêng bạn với gia sư AI cá nhân hóa.
              </p>
            </div>
            <div className="flex items-center gap-1.5 text-blue-400 text-sm font-semibold">
              Bắt đầu học <ArrowRight className="w-4 h-4 group-hover:translate-x-0.5 transition-transform" />
            </div>
          </a>
        </div>
      </main>

      <footer className="text-center py-6 border-t border-white/5">
        <p className="text-xs text-zinc-600">© 2026 LingoSpark</p>
      </footer>
    </div>
  );
}
