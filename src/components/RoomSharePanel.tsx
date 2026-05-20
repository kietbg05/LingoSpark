"use client";

import { useState, useEffect } from "react";
import { QRCodeSVG } from "qrcode.react";
import { Copy, Check, Printer, FileText, ArrowLeft } from "lucide-react";
import { useTranslations } from "next-intl";

export default function RoomSharePanel({ roomId }: { roomId: string }) {
  const t = useTranslations("room");
  const [url, setUrl]         = useState("");
  const [copied, setCopied]   = useState(false);

  useEffect(() => {
    setUrl(window.location.href);
  }, []);

  const copyLink = async () => {
    try { await navigator.clipboard.writeText(url); }
    catch {
      const el = document.createElement("textarea");
      el.value = url; el.style.position = "fixed"; el.style.opacity = "0";
      document.body.appendChild(el); el.select();
      document.execCommand("copy");
      document.body.removeChild(el);
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <>
      {/* ── Desktop share sidebar (fixed LEFT, hidden on mobile) ── */}
      <div className="hidden sm:flex fixed left-6 top-1/2 -translate-y-1/2 z-40 flex-col gap-3 print:hidden">
        {/* QR code card */}
        <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-4 flex flex-col items-center gap-3 shadow-2xl w-[180px]">
          <p className="text-[10px] font-bold uppercase tracking-widest text-zinc-500">{t("share")}</p>
          {url && (
            <div className="bg-white rounded-xl p-2">
              <QRCodeSVG value={url} size={120} />
            </div>
          )}
          <div className="w-full">
            <button
              onClick={copyLink}
              className="w-full flex items-center justify-center gap-1.5 py-2 bg-orange-500 hover:bg-orange-600 text-white text-xs font-bold rounded-xl transition-colors"
            >
              {copied ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
              {copied ? t("copied") : t("copyLink")}
            </button>
          </div>
          <button
            onClick={() => window.print()}
            className="w-full flex items-center justify-center gap-1.5 py-2 bg-zinc-800 hover:bg-zinc-700 text-zinc-300 text-xs font-medium rounded-xl transition-colors"
          >
            <Printer className="w-3 h-3" /> {t("printPdf")}
          </button>
        </div>

        {/* Back to home */}
        <a
          href="/"
          className="flex items-center justify-center gap-1.5 py-2.5 bg-zinc-900 border border-zinc-800 hover:border-zinc-600 text-zinc-400 hover:text-white text-xs font-medium rounded-xl transition-colors shadow-lg"
        >
          <ArrowLeft className="w-3.5 h-3.5" /> {t("home")}
        </a>
      </div>
    </>
  );
}
