"use client";

import { useState } from "react";
import { X, Sparkles, Check, Loader2, Zap } from "lucide-react";

interface PricingModalProps {
  userId: string;
  email: string;
  onClose: () => void;
}

const MONTHLY_PRICE_ID = process.env.NEXT_PUBLIC_STRIPE_PRICE_MONTHLY!;
const ANNUAL_PRICE_ID  = process.env.NEXT_PUBLIC_STRIPE_PRICE_ANNUAL!;

const PRO_FEATURES = [
  "Unlimited lesson plans",
  "All CEFR levels (A1 → C1)",
  "All tones (Humorous, Academic, Business)",
  "Group & 1-on-1 session types",
  "QR code sharing",
  "Priority support",
];

export function PricingModal({ userId, email, onClose }: PricingModalProps) {
  const [billing, setBilling] = useState<"monthly" | "annual">("annual");
  const [loading, setLoading] = useState(false);

  const handleUpgrade = async () => {
    setLoading(true);
    const priceId = billing === "monthly" ? MONTHLY_PRICE_ID : ANNUAL_PRICE_ID;
    try {
      const res  = await fetch("/api/stripe/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ priceId, userId, email }),
      });
      const data = await res.json();
      if (data.url) window.location.href = data.url;
    } catch {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/70 backdrop-blur-sm" onClick={onClose} />

      <div className="relative w-full max-w-md bg-zinc-900 border border-zinc-800 rounded-3xl shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-200">
        <div className="h-1 bg-gradient-to-r from-orange-500 via-amber-400 to-orange-400" />

        <div className="p-7">
          {/* Header */}
          <div className="flex items-start justify-between mb-6">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-xl bg-orange-500 flex items-center justify-center shadow-lg shadow-orange-500/30">
                <Sparkles className="w-4 h-4 text-white" />
              </div>
              <span className="text-white font-bold tracking-tight">LingoSpark Pro</span>
            </div>
            <button onClick={onClose} className="text-zinc-600 hover:text-zinc-400 transition-colors">
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Billing toggle */}
          <div className="flex bg-zinc-800 rounded-2xl p-1 gap-1 mb-6">
            {(["monthly", "annual"] as const).map(b => (
              <button
                key={b}
                onClick={() => setBilling(b)}
                className={`flex-1 py-2 text-sm font-medium rounded-xl transition-all duration-150 flex items-center justify-center gap-2 ${
                  billing === b ? "bg-zinc-700 text-white shadow-sm" : "text-zinc-500 hover:text-zinc-300"
                }`}
              >
                {b === "monthly" ? "Monthly" : (
                  <>Annual <span className="text-[10px] bg-green-500/20 text-green-400 px-1.5 py-0.5 rounded-full font-bold">Save 20%</span></>
                )}
              </button>
            ))}
          </div>

          {/* Price */}
          <div className="text-center mb-6">
            <div className="flex items-end justify-center gap-1">
              <span className="text-5xl font-extrabold text-white">
                {billing === "monthly" ? "$4.99" : "$4"}
              </span>
              <span className="text-zinc-400 text-sm mb-2">/month</span>
            </div>
            {billing === "annual" && (
              <p className="text-xs text-zinc-500 mt-1">Billed $48/year · Save $11.88</p>
            )}
          </div>

          {/* Features */}
          <ul className="space-y-3 mb-6">
            {PRO_FEATURES.map(f => (
              <li key={f} className="flex items-center gap-3 text-sm text-zinc-300">
                <div className="w-5 h-5 rounded-full bg-orange-500/15 flex items-center justify-center shrink-0">
                  <Check className="w-3 h-3 text-orange-400" />
                </div>
                {f}
              </li>
            ))}
          </ul>

          {/* CTA */}
          <button
            onClick={handleUpgrade}
            disabled={loading}
            className="w-full py-4 bg-orange-500 hover:bg-orange-600 text-white font-bold text-sm rounded-2xl disabled:opacity-50 disabled:cursor-not-allowed transition-all flex items-center justify-center gap-2 shadow-lg shadow-orange-500/25"
          >
            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Zap className="w-4 h-4" />}
            {loading ? "Redirecting…" : "Upgrade to Pro"}
          </button>

          <p className="text-center text-xs text-zinc-600 mt-3">
            Cancel anytime · Secure payment via Stripe
          </p>
        </div>
      </div>
    </div>
  );
}
