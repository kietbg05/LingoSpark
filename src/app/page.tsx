// Copyright (c) 2024-2026 Gia-Kiet Bui. All Rights Reserved. — lingospark.us
"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, BookOpen, GraduationCap } from "lucide-react";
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
      {/* Main */}
      <main className="flex-1 flex flex-col items-center justify-center px-4 py-16 sm:py-20">
        <div className="mb-14 sm:mb-16">
          <Logo theme="dark" size="lg" />
        </div>

        <div className="w-full max-w-3xl grid sm:grid-cols-2 gap-4">
          {/* Teacher card */}
          <a
            href="/teach"
            className="group relative flex min-h-72 flex-col gap-5 rounded-lg border border-white/10 bg-white/[0.04] p-7 transition-all duration-200 hover:-translate-y-1 hover:border-orange-400/40 hover:bg-white/[0.07]"
          >
            <div className="w-11 h-11 rounded-lg bg-orange-500/15 border border-orange-500/20 flex items-center justify-center group-hover:bg-orange-500/20 transition-colors">
              <GraduationCap className="w-6 h-6 text-orange-400" />
            </div>
            <div className="flex-1">
              <p className="text-[11px] font-bold uppercase tracking-widest text-orange-400 mb-2">
                Dành cho giáo viên &amp; gia sư
              </p>
              <h2 className="text-2xl font-bold text-white mb-3 leading-snug">
                Soạn giáo án nhanh
              </h2>
              <p className="text-zinc-400 text-sm leading-relaxed">
                Tạo lesson plan tiếng Anh rõ ràng, có hoạt động, câu hỏi thảo luận và role-play để dùng ngay trên lớp.
              </p>
            </div>
            <div className="flex items-center gap-1.5 text-orange-400 text-sm font-semibold">
              Tạo giáo án <ArrowRight className="w-4 h-4 group-hover:translate-x-0.5 transition-transform" />
            </div>
          </a>

          {/* Student card */}
          <a
            href="/learn/landing"
            className="group relative flex min-h-72 flex-col gap-5 rounded-lg border border-white/10 bg-white/[0.04] p-7 transition-all duration-200 hover:-translate-y-1 hover:border-blue-400/40 hover:bg-white/[0.07]"
          >
            <div className="w-11 h-11 rounded-lg bg-blue-500/15 border border-blue-500/20 flex items-center justify-center group-hover:bg-blue-500/20 transition-colors">
              <BookOpen className="w-6 h-6 text-blue-400" />
            </div>
            <div className="flex-1">
              <p className="text-[11px] font-bold uppercase tracking-widest text-blue-400 mb-2">
                Dành cho học viên
              </p>
              <h2 className="text-2xl font-bold text-white mb-3 leading-snug">
                Học cùng gia sư AI
              </h2>
              <p className="text-zinc-400 text-sm leading-relaxed">
                Luyện tiếng Anh theo trình độ và mục tiêu cá nhân, bắt đầu bằng lộ trình phù hợp với bạn.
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
