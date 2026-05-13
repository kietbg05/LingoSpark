"use client";

import { useState } from "react";
import { X, Sparkles, Loader2, Mail, Lock } from "lucide-react";
import { supabaseClient } from "@/lib/supabase-client";

interface AuthModalProps {
  reason?: "trial_limit" | "usage_limit";
  onClose: () => void;
  onSuccess: () => void;
}

export function AuthModal({ reason, onClose, onSuccess }: AuthModalProps) {
  const [tab, setTab]         = useState<"signup" | "signin">(reason ? "signup" : "signin");
  const [email, setEmail]     = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError]     = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const switchTab = (t: "signup" | "signin") => {
    setTab(t); setError(null); setSuccess(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true); setError(null); setSuccess(null);

    if (tab === "signup") {
      const { error } = await supabaseClient.auth.signUp({ email, password });
      if (error) {
        setError(error.message);
      } else {
        setSuccess("Check your email to confirm your account, then sign in.");
        switchTab("signin");
      }
    } else {
      const { error } = await supabaseClient.auth.signInWithPassword({ email, password });
      if (error) setError(error.message);
      else onSuccess();
    }

    setLoading(false);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/70 backdrop-blur-sm" onClick={onClose} />

      <div className="relative w-full max-w-md bg-zinc-900 border border-zinc-800 rounded-3xl shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-200">
        <div className="h-1 bg-gradient-to-r from-orange-500 via-amber-400 to-orange-400" />

        <div className="p-7">
          {/* Header */}
          <div className="flex items-start justify-between mb-6">
            <div>
              <div className="flex items-center gap-2.5 mb-2">
                <div className="w-8 h-8 rounded-xl bg-orange-500 flex items-center justify-center shadow-lg shadow-orange-500/30">
                  <Sparkles className="w-4 h-4 text-white" />
                </div>
                <span className="text-white font-bold tracking-tight">LingoSpark</span>
              </div>
              {reason === "trial_limit" && (
                <p className="text-sm text-zinc-400 leading-relaxed">
                  You've used your 2 free lessons. Sign up for{" "}
                  <span className="text-orange-400 font-semibold">10 lessons/month free</span>.
                </p>
              )}
              {reason === "usage_limit" && (
                <p className="text-sm text-zinc-400 leading-relaxed">
                  You've reached your monthly limit of 10 lessons.
                </p>
              )}
              {!reason && (
                <p className="text-sm text-zinc-500">
                  {tab === "signup" ? "Create your free account" : "Welcome back"}
                </p>
              )}
            </div>
            <button onClick={onClose} className="text-zinc-600 hover:text-zinc-400 transition-colors mt-1">
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Tabs */}
          <div className="flex bg-zinc-800 rounded-2xl p-1 gap-1 mb-5">
            {(["signup", "signin"] as const).map(t => (
              <button
                key={t}
                type="button"
                onClick={() => switchTab(t)}
                className={`flex-1 py-2 text-sm font-medium rounded-xl transition-all duration-150 ${
                  tab === t ? "bg-zinc-700 text-white shadow-sm" : "text-zinc-500 hover:text-zinc-300"
                }`}
              >
                {t === "signup" ? "Sign up" : "Sign in"}
              </button>
            ))}
          </div>

          {/* Feedback */}
          {error && (
            <div className="mb-4 p-3.5 bg-red-500/10 border border-red-500/20 rounded-xl text-sm text-red-400">
              {error}
            </div>
          )}
          {success && (
            <div className="mb-4 p-3.5 bg-green-500/10 border border-green-500/20 rounded-xl text-sm text-green-400">
              {success}
            </div>
          )}

          {/* Form */}
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <label className="block text-[11px] font-bold uppercase tracking-widest text-zinc-500">Email</label>
              <div className="relative">
                <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-600" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={e => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full pl-10 pr-4 py-3 bg-zinc-800 border border-zinc-700 rounded-xl text-white text-sm placeholder:text-zinc-600 focus:border-orange-500 focus:ring-2 focus:ring-orange-500/20 focus:outline-none transition-all"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="block text-[11px] font-bold uppercase tracking-widest text-zinc-500">Password</label>
              <div className="relative">
                <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-600" />
                <input
                  type="password"
                  required
                  minLength={6}
                  value={password}
                  onChange={e => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full pl-10 pr-4 py-3 bg-zinc-800 border border-zinc-700 rounded-xl text-white text-sm placeholder:text-zinc-600 focus:border-orange-500 focus:ring-2 focus:ring-orange-500/20 focus:outline-none transition-all"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3.5 bg-orange-500 hover:bg-orange-600 text-white font-bold text-sm rounded-xl disabled:opacity-50 disabled:cursor-not-allowed transition-all flex items-center justify-center gap-2 mt-2"
            >
              {loading && <Loader2 className="w-4 h-4 animate-spin" />}
              {tab === "signup" ? "Create free account" : "Sign in"}
            </button>
          </form>

          {tab === "signup" && (
            <p className="text-center text-xs text-zinc-600 mt-4">
              10 lessons/month free · No credit card required
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
