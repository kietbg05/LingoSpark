// Copyright (c) 2024-2026 Gia-Kiet Bui. All Rights Reserved. — lingospark.us
"use client";

import Image from "next/image";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  BookOpenText,
  Brain,
  CheckCircle2,
  Headphones,
  Languages,
  Mic,
  PenLine,
  Sparkles,
} from "lucide-react";
import { AuthModal } from "@/components/AuthModal";
import { supabaseClient } from "@/lib/supabase-client";

const skillAreas = [
  {
    title: "Nghe",
    description: "Bài nghe theo cấp độ giúp bạn nhận diện âm, ý chính và chi tiết trong tốc độ nói tự nhiên.",
    icon: Headphones,
  },
  {
    title: "Nói",
    description: "Gia sư AI tạo tình huống hội thoại để bạn luyện phản xạ, phát âm và diễn đạt tự nhiên hơn.",
    icon: Mic,
  },
  {
    title: "Đọc",
    description: "Văn bản được chọn theo năng lực hiện tại để tăng vốn từ, ngữ pháp và khả năng suy luận.",
    icon: BookOpenText,
  },
  {
    title: "Viết",
    description: "Bài viết ngắn và phản hồi có trọng tâm giúp bạn xây câu rõ ý, chính xác và đúng ngữ cảnh.",
    icon: PenLine,
  },
];

const learningProgressionSteps = [
  {
    number: "01",
    title: "Basic communication",
    description:
      "Can use basic everyday words and phrases, introduce themselves, ask simple questions, and communicate when others speak slowly and clearly.",
  },
  {
    number: "02",
    title: "Familiar everyday topics",
    description:
      "Can talk about familiar topics such as family, shopping, work, and daily routines using simple language.",
  },
  {
    number: "03",
    title: "Most everyday situations",
    description:
      "Can handle most everyday situations, understand clear main ideas, and talk or write about experiences, interests, and future plans.",
  },
  {
    number: "04",
    title: "More confident communication",
    description:
      "Can communicate more confidently, understand more complex texts and conversations, and explain opinions and ideas in detail.",
  },
  {
    number: "05",
    title: "Flexible language use",
    description:
      "Can use the language effectively in study, work, and social situations, understand difficult texts, speak fluently, and adjust language for different contexts.",
  },
];

function LearningProgressionSection() {
  return (
    <section id="learning-path" className="border-y border-[#d9e5f8] bg-white">
      <div className="mx-auto grid w-full max-w-6xl gap-8 px-5 py-14 sm:px-7 lg:grid-cols-[0.85fr_1.15fr]">
        <div>
          <div className="mb-4 flex items-center gap-3 text-xs font-bold uppercase text-[#ff6a21]">
            <span className="h-px w-7 bg-[#ff6a21]" />
            A clearer way to understand your level
          </div>
          <h2 className="text-3xl font-extrabold leading-tight text-[#10223f]">
            See what you can actually do with English
          </h2>
          <p className="mt-4 text-sm leading-7 text-[#53657f]">
            Instead of using level codes, LingoSpark describes your real communication ability and recommends the next step in your learning journey.
          </p>
        </div>

        <div className="progress-panel rounded-lg border border-[#d9e5f8] bg-[#f7faff] p-4 shadow-xl shadow-blue-900/[0.06] sm:p-6">
          <div className="progress-list overflow-hidden rounded-lg border border-[#e1e9f6] bg-white">
            {learningProgressionSteps.map((step) => (
              <article
                key={step.number}
                className="progress-step grid gap-3 border-b border-[#e1e9f6] p-5 last:border-b-0 sm:grid-cols-[72px_1fr] sm:gap-5"
              >
                <div className="flex h-10 w-12 items-center justify-center rounded-lg bg-[#eff5ff] text-sm font-extrabold text-[#0b5cff]">
                  {step.number}
                </div>
                <div>
                  <h3 className="text-lg font-extrabold text-[#10223f]">{step.title}</h3>
                  <p className="mt-2 text-sm leading-6 text-[#53657f]">{step.description}</p>
                </div>
              </article>
            ))}
          </div>

          <p className="mt-4 rounded-lg border border-[#bce8dc] bg-[#effcf8] px-4 py-3 text-sm font-semibold leading-6 text-[#0f6c55]">
            After the assessment, AI will identify where the learner is on this path and build lessons that match their real ability.
          </p>
        </div>
      </div>
    </section>
  );
}

const quizSteps = [
  {
    label: "Quiz 01",
    title: "Trình độ tổng quát",
    description: "Kiểm tra nhanh từ vựng, ngữ pháp và đọc hiểu để xác định nền tảng hiện tại.",
  },
  {
    label: "Quiz 02",
    title: "Nghe hiểu",
    description: "Một bài nghe ngắn giúp gia sư hiểu khả năng xử lý tiếng Anh qua âm thanh.",
  },
];

const pathItems = [
  {
    title: "Đo đúng điểm bắt đầu",
    description: "Hai quiz ngắn giúp LingoSpark tránh giao bài quá dễ hoặc quá khó.",
  },
  {
    title: "Thiết kế lộ trình cá nhân",
    description: "Gia sư AI ưu tiên kỹ năng yếu, chủ đề cần thiết và tốc độ học phù hợp với bạn.",
  },
  {
    title: "Tự học có người dẫn đường",
    description: "Bạn học theo gói thuê bao, chủ động thời gian nhưng vẫn có phản hồi và định hướng.",
  },
];

export default function LearnLandingPage() {
  const router = useRouter();
  const [showAuthModal, setShowAuthModal] = useState(false);
  const [checkingSession, setCheckingSession] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get("error") === "auth_callback_failed") {
      setAuthError("Đăng nhập chưa thành công. Vui lòng thử lại.");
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
      setAuthError("Đăng nhập thành công nhưng phiên học chưa được lưu. Vui lòng thử lại.");
      return;
    }

    setShowAuthModal(false);
    router.replace("/learn");
  }

  return (
    <div className="min-h-screen bg-[#f7faff] text-[#10223f]">
      <header className="sticky top-0 z-50 border-b border-[#d9e5f8] bg-white/90 backdrop-blur">
        <div className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between px-5 sm:px-7">
          <a href="/" className="relative h-11 w-36 overflow-hidden sm:w-44" aria-label="LingoSpark">
            <Image
              src="/logo.png"
              alt="LingoSpark"
              fill
              sizes="(min-width: 640px) 176px, 144px"
              priority
              className="object-cover"
            />
          </a>

          <nav className="hidden items-center gap-7 text-sm font-semibold text-[#53657f] md:flex">
            <a href="#learning-path" className="transition-colors hover:text-[#0b5cff]">Learning path</a>
            <a href="#skills" className="transition-colors hover:text-[#0b5cff]">4 kỹ năng</a>
            <a href="#quizzes" className="transition-colors hover:text-[#0b5cff]">Quiz đầu vào</a>
          </nav>

          <button
            onClick={handleStart}
            disabled={checkingSession}
            className="inline-flex h-10 items-center gap-2 rounded-lg bg-[#ff6a21] px-4 text-sm font-bold text-white shadow-sm transition hover:bg-[#e85a15] disabled:cursor-not-allowed disabled:opacity-70"
          >
            {checkingSession ? (
              <span className="h-4 w-4 rounded-full border-2 border-white/35 border-t-white animate-spin" />
            ) : (
              <ArrowRight className="h-4 w-4" />
            )}
            Tiếp theo
          </button>
        </div>
      </header>

      <main>
        <section className="mx-auto grid w-full max-w-6xl grid-cols-1 items-center gap-10 px-5 pb-14 pt-12 sm:px-7 sm:pb-20 sm:pt-16 lg:grid-cols-[1.05fr_0.95fr] lg:gap-14">
          <div>
            {authError && (
              <div className="mb-6 rounded-lg border border-[#ff6a21]/30 bg-[#fff2eb] px-4 py-3 text-sm font-semibold text-[#a33d0f]">
                {authError}
              </div>
            )}

            <div className="mb-5 inline-flex items-center gap-2 rounded-lg border border-[#c9ddff] bg-white px-3 py-2 text-xs font-bold uppercase text-[#0b5cff]">
              <Sparkles className="h-4 w-4 text-[#ff6a21]" />
              Gia sư AI tự học theo gói thuê bao
            </div>

            <h1 className="max-w-2xl text-4xl font-extrabold leading-[1.08] tracking-tight text-[#10223f] sm:text-5xl">
              Học tiếng Anh với lộ trình cá nhân dựa trên khoa học ngôn ngữ.
            </h1>

            <p className="mt-6 max-w-xl text-base leading-8 text-[#53657f] sm:text-lg">
              LingoSpark kết hợp kiểm tra trình độ, bài luyện thích ứng và gia sư AI để giúp bạn tự học đều đặn cả nghe, nói, đọc và viết.
            </p>

            <div className="mt-8 flex flex-wrap gap-3">
              <button
                onClick={handleStart}
                disabled={checkingSession}
                className="inline-flex h-12 items-center gap-2 rounded-lg bg-[#0b5cff] px-5 text-sm font-bold text-white shadow-lg shadow-blue-500/20 transition hover:bg-[#084bd1] disabled:cursor-not-allowed disabled:opacity-70"
              >
                {checkingSession ? (
                  <span className="h-4 w-4 rounded-full border-2 border-white/35 border-t-white animate-spin" />
                ) : (
                  <CheckCircle2 className="h-4 w-4" />
                )}
                Tiếp theo: bắt đầu 2 quiz ngắn
                <ArrowRight className="h-4 w-4" />
              </button>

              <a
                href="#quizzes"
                className="inline-flex h-12 items-center gap-2 rounded-lg border border-[#c9d6ea] bg-white px-5 text-sm font-bold text-[#10223f] transition hover:border-[#0b5cff] hover:text-[#0b5cff]"
              >
                Xem cách bắt đầu
              </a>
            </div>
          </div>

          <div className="border border-[#d9e5f8] bg-white p-6 shadow-xl shadow-blue-900/[0.08]">
            <div className="mb-6 flex items-start justify-between gap-5">
              <div>
                <p className="text-xs font-bold uppercase text-[#0b5cff]">Bản đồ năng lực</p>
                <h2 className="mt-2 text-2xl font-extrabold text-[#10223f]">Gia sư bắt đầu từ dữ liệu thật</h2>
              </div>
              <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-[#fff2eb] text-[#ff6a21]">
                <Brain className="h-6 w-6" />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              {["Từ vựng", "Ngữ pháp", "Đọc hiểu", "Nghe hiểu"].map((label, index) => (
                <div key={label} className="rounded-lg border border-[#e1e9f6] bg-[#f7faff] p-4">
                  <div className="mb-3 flex items-center justify-between">
                    <span className="text-sm font-bold text-[#10223f]">{label}</span>
                    <span className="text-xs font-bold text-[#ff6a21]">0{index + 1}</span>
                  </div>
                  <div className="h-2 overflow-hidden rounded-lg bg-[#dce7f7]">
                    <div
                      className="h-full rounded-lg bg-[#0b5cff]"
                      style={{ width: `${48 + index * 11}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>

            <div className="mt-5 rounded-lg border border-[#bce8dc] bg-[#effcf8] p-4">
              <p className="text-sm font-bold text-[#0f6c55]">Sau hai quiz</p>
              <p className="mt-2 text-sm leading-6 text-[#3f655c]">
                Gia sư AI đề xuất điểm bắt đầu, kỹ năng cần ưu tiên và nhịp học phù hợp cho chương trình cá nhân của bạn.
              </p>
            </div>
          </div>
        </section>

        <LearningProgressionSection />

        <section id="skills" className="mx-auto w-full max-w-6xl px-5 py-14 sm:px-7 sm:py-16">
          <div className="mb-9 max-w-2xl">
            <div className="mb-4 flex items-center gap-3 text-xs font-bold uppercase text-[#0b5cff]">
              <span className="h-px w-7 bg-[#0b5cff]" />
              Phát triển đủ 4 kỹ năng
            </div>
            <h2 className="text-3xl font-extrabold leading-tight text-[#10223f]">
              Mỗi buổi học đều hướng đến năng lực sử dụng ngôn ngữ thật.
            </h2>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {skillAreas.map(({ title, description, icon: Icon }) => (
              <article key={title} className="rounded-lg border border-[#d9e5f8] bg-white p-5 shadow-sm transition hover:-translate-y-1 hover:border-[#0b5cff]/45">
                <Icon className="mb-5 h-9 w-9 text-[#0b5cff]" />
                <h3 className="text-lg font-extrabold text-[#10223f]">{title}</h3>
                <p className="mt-3 text-sm leading-6 text-[#53657f]">{description}</p>
              </article>
            ))}
          </div>
        </section>

        <section id="quizzes" className="border-y border-[#d9e5f8] bg-[#10223f] text-white">
          <div className="mx-auto grid w-full max-w-6xl gap-10 px-5 py-14 sm:px-7 sm:py-16 lg:grid-cols-[0.9fr_1.1fr]">
            <div>
              <div className="mb-4 flex items-center gap-3 text-xs font-bold uppercase text-[#7ddcc4]">
                <span className="h-px w-7 bg-[#7ddcc4]" />
                Bắt đầu bằng 2 quiz ngắn
              </div>
              <h2 className="text-3xl font-extrabold leading-tight">
                Hoàn thành hai bài quiz để chúng tôi thiết kế chương trình phù hợp nhất.
              </h2>
              <p className="mt-4 text-sm leading-7 text-[#b7c5dc]">
                Kết quả quiz giúp gia sư AI biết bạn đang ở đâu trước khi đề xuất bài đầu tiên, mục tiêu luyện tập và độ khó phù hợp.
              </p>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              {quizSteps.map((quiz) => (
                <article key={quiz.label} className="rounded-lg border border-white/15 bg-white/[0.08] p-5">
                  <p className="text-xs font-bold uppercase text-[#ffb18a]">{quiz.label}</p>
                  <h3 className="mt-3 text-xl font-extrabold">{quiz.title}</h3>
                  <p className="mt-3 text-sm leading-6 text-[#c8d4e8]">{quiz.description}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section className="mx-auto w-full max-w-6xl px-5 py-14 sm:px-7 sm:py-16">
          <div className="mb-9 max-w-2xl">
            <div className="mb-4 flex items-center gap-3 text-xs font-bold uppercase text-[#ff6a21]">
              <span className="h-px w-7 bg-[#ff6a21]" />
              Lộ trình thuê bao cá nhân
            </div>
            <h2 className="text-3xl font-extrabold leading-tight text-[#10223f]">
              Tự học linh hoạt, nhưng không học một mình.
            </h2>
          </div>

          <div>
            {pathItems.map((item, index) => (
              <div key={item.title} className="grid gap-3 border-b border-[#d9e5f8] py-6 last:border-b-0 sm:grid-cols-[70px_1fr] sm:gap-6">
                <div className="text-sm font-extrabold text-[#0b5cff]">{String(index + 1).padStart(2, "0")}</div>
                <div>
                  <h3 className="text-lg font-extrabold text-[#10223f]">{item.title}</h3>
                  <p className="mt-2 max-w-2xl text-sm leading-7 text-[#53657f]">{item.description}</p>
                </div>
              </div>
            ))}
          </div>
        </section>

        <section id="start" className="mx-auto w-full max-w-6xl px-5 pb-16 sm:px-7 sm:pb-20">
          <div className="grid gap-8 rounded-lg bg-[#0b5cff] p-7 text-white sm:p-9 lg:grid-cols-[1fr_auto] lg:items-center">
            <div>
              <div className="mb-3 inline-flex items-center gap-2 text-sm font-bold text-[#cfe0ff]">
                <Languages className="h-4 w-4" />
                Sẵn sàng xác định trình độ của bạn?
              </div>
              <h2 className="text-3xl font-extrabold leading-tight">Nhấn Tiếp theo để bắt đầu hai quiz ngắn.</h2>
              <p className="mt-3 max-w-xl text-sm leading-7 text-[#d8e5ff]">
                Sau khi hoàn thành, LingoSpark sẽ dùng kết quả để chuẩn bị chương trình cá nhân cho gia sư AI của bạn.
              </p>
            </div>

            <button
              onClick={handleStart}
              disabled={checkingSession}
              className="inline-flex h-12 w-fit items-center gap-2 rounded-lg bg-white px-5 text-sm font-extrabold text-[#0b5cff] shadow-lg shadow-blue-950/20 transition hover:bg-[#eff5ff] disabled:cursor-not-allowed disabled:opacity-70"
            >
              {checkingSession ? (
                <span className="h-4 w-4 rounded-full border-2 border-[#0b5cff]/30 border-t-[#0b5cff] animate-spin" />
              ) : (
                <CheckCircle2 className="h-4 w-4" />
              )}
              Tiếp theo
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </section>
      </main>

      <footer className="mx-auto flex w-full max-w-6xl flex-col gap-3 border-t border-[#d9e5f8] px-5 py-8 text-sm text-[#53657f] sm:flex-row sm:items-center sm:justify-between sm:px-7">
        <span>© 2026 LingoSpark</span>
        <div className="flex flex-wrap items-center gap-3">
          <span>Gia sư AI tự học tiếng Anh</span>
          <a href="/privacy" className="transition-colors hover:text-[#0b5cff]">Bảo mật</a>
          <a href="/terms" className="transition-colors hover:text-[#0b5cff]">Điều khoản</a>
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
