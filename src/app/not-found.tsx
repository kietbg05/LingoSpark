import { Sparkles, ArrowRight } from "lucide-react";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

export const metadata: Metadata = {
  title: "Page Not Found | LingoSpark",
};

export default async function NotFound() {
  const t = await getTranslations("notFound");

  return (
    <div className="min-h-screen bg-zinc-950 flex flex-col items-center justify-center px-4 text-center">
      <div className="w-14 h-14 rounded-2xl bg-orange-500/10 border border-orange-500/20 flex items-center justify-center mb-6">
        <Sparkles className="w-7 h-7 text-orange-400" />
      </div>

      <p className="text-7xl font-black text-zinc-800 mb-4 leading-none">404</p>
      <h1 className="text-xl font-bold text-white mb-2">{t("title")}</h1>
      <p className="text-sm text-zinc-500 mb-8 max-w-xs leading-relaxed">
        {t("desc")}
      </p>

      <a
        href="/"
        className="inline-flex items-center gap-2 px-6 py-3 bg-orange-500 hover:bg-orange-600 text-white text-sm font-bold rounded-2xl transition-colors shadow-lg shadow-orange-500/20"
      >
        {t("backBtn")} <ArrowRight className="w-4 h-4" />
      </a>
    </div>
  );
}
