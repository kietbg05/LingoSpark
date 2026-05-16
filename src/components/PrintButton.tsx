"use client";

import { Printer } from "lucide-react";

export default function PrintButton() {
  return (
    <button
      onClick={() => window.print()}
      className="print:hidden inline-flex items-center gap-1.5 px-2.5 py-1.5 bg-zinc-800 hover:bg-zinc-700 text-zinc-300 hover:text-white text-xs font-semibold rounded-xl transition-colors"
    >
      <Printer className="w-3.5 h-3.5 shrink-0" />
      <span className="hidden sm:inline">Save PDF</span>
    </button>
  );
}
