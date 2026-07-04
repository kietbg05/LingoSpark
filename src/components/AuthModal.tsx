// Copyright (c) 2024-2026 Gia-Kiet Bui. All Rights Reserved. — lingospark.us
"use client";

import { useState } from "react";
import { X, Loader2, Mail, Lock, ArrowLeft, Check } from "lucide-react";
import { Logo } from "@/components/Logo";
import { supabaseClient } from "@/lib/supabase-client";
import { useTranslations } from "next-intl";

interface AuthModalProps {
  reason?: "trial_limit" | "usage_limit";
  redirectPath?: string;
  initialTab?: "signup" | "signin";
  onClose: () => void;
  onSuccess: () => void;
}

/* ── Google icon SVG ─────────────────────────────────────────── */
function GoogleIcon() {
  return (
    <svg viewBox="0 0 24 24" className="w-4 h-4" aria-hidden="true">
      <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4"/>
      <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853"/>
      <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l3.66-2.84z" fill="#FBBC05"/>
      <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335"/>
    </svg>
  );
}

export function AuthModal({ reason, redirectPath = "/", initialTab, onClose, onSuccess }: AuthModalProps) {
  const t = useTranslations("auth");
  const [tab, setTab]             = useState<"signup" | "signin">(initialTab ?? (reason ? "signup" : "signin"));
  const [email, setEmail]         = useState("");
  const [password, setPassword]   = useState("");
  const [loading, setLoading]     = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [error, setError]         = useState<string | null>(null);
  const [signupSuccess, setSignupSuccess] = useState(false);
  const [agreedToTerms, setAgreedToTerms] = useState(false);
  const [forgotPassword, setForgotPassword] = useState(false);
  const [resetSent, setResetSent] = useState(false);

  const switchTab = (t: "signup" | "signin") => {
    setTab(t); setError(null); setSignupSuccess(false); setAgreedToTerms(false); setForgotPassword(false); setResetSent(false);
  };

  const waitForSession = async () => {
    for (let attempt = 0; attempt < 10; attempt++) {
      const { data: { session } } = await supabaseClient.auth.getSession();
      if (session) return session;
      await new Promise(resolve => setTimeout(resolve, 150));
    }
    return null;
  };

  const handleForgotPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true); setError(null);
    const { error } = await supabaseClient.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/auth/reset-password`,
    });
    if (error) setError(error.message);
    else setResetSent(true);
    setLoading(false);
  };

  /* ── Google OAuth ────────────────────────────────────────────── */
  const handleGoogleSignIn = async () => {
    setGoogleLoading(true);
    try {
      const { error } = await supabaseClient.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(redirectPath)}`,
        },
      });
      if (error) {
        setError(error.message);
        setGoogleLoading(false);
      }
      // on success, page redirects — no need to reset loading
    } catch {
      setError(t("failedGoogle"));
      setGoogleLoading(false);
    }
  };

  /* ── Email / password ────────────────────────────────────────── */
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true); setError(null);

    if (tab === "signup") {
      // Check password against HaveIBeenPwned breach database
      try {
        const hibpRes = await fetch("/api/auth/check-breach", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ password }),
        });
        const hibpData = await hibpRes.json();
        if (hibpData.breached) {
          setError(t("breachedPassword", { count: hibpData.count?.toLocaleString() ?? "many" }));
          setLoading(false);
          return;
        }
      } catch {
        // HIBP check failed — continue signup (fail open)
      }

      const { error: signUpError } = await supabaseClient.auth.signUp({ email, password });
      if (signUpError) {
        setError(signUpError.message);
        setLoading(false);
        return;
      }
      const { error: signInError } = await supabaseClient.auth.signInWithPassword({ email, password });
      if (signInError) {
        setError(signInError.message);
        setLoading(false);
        return;
      }
      const session = await waitForSession();
      if (!session) {
        setError("Sign-in succeeded, but the browser did not save the session. Please try again.");
        setLoading(false);
        return;
      }
      setSignupSuccess(true);
      // Fire welcome email (fire-and-forget)
      fetch("/api/auth/send-welcome", { method: "POST" }).catch(() => {});
      setTimeout(() => onSuccess(), 2000);
    } else {
      const { error } = await supabaseClient.auth.signInWithPassword({ email, password });
      if (error) {
        setError(
          error.message === "Invalid login credentials"
            ? t("incorrectCredentials")
            : error.message
        );
      } else {
        const session = await waitForSession();
        if (session) {
          onSuccess();
        } else {
          setError("Sign-in succeeded, but the browser did not save the session. Please try again.");
        }
      }
    }

    setLoading(false);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/70 backdrop-blur-sm" onClick={onClose} />

      <div className="relative w-full max-w-md bg-zinc-900 border border-zinc-800 rounded-3xl shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-200">
        <div className="h-1 bg-gradient-to-r from-orange-500 via-amber-400 to-orange-400" />

        {/* ── Signup success screen ──────────────────────────── */}
        {signupSuccess ? (
          <div className="p-7 text-center">
            <div className="w-16 h-16 rounded-2xl bg-green-500/10 border border-green-500/20 flex items-center justify-center mx-auto mb-5">
              <Check className="w-8 h-8 text-green-400" />
            </div>
            <h2 className="text-xl font-bold text-white mb-2">{t("accountCreated")}</h2>
            <p className="text-sm text-zinc-400 leading-relaxed">
              {t("welcomeToLingo")}
            </p>
            <div className="mt-6 flex justify-center">
              <Loader2 className="w-5 h-5 text-zinc-500 animate-spin" />
            </div>
          </div>
        ) : forgotPassword ? (
          /* ── Forgot password screen ──────────────────────────── */
          <div className="p-7">
            <button onClick={onClose} className="absolute top-5 right-5 text-zinc-600 hover:text-zinc-400 transition-colors">
              <X className="w-5 h-5" />
            </button>
            {resetSent ? (
              <div className="text-center">
                <div className="w-16 h-16 rounded-2xl bg-orange-500/10 border border-orange-500/20 flex items-center justify-center mx-auto mb-5">
                  <Mail className="w-8 h-8 text-orange-400" />
                </div>
                <h2 className="text-xl font-bold text-white mb-2">{t("checkInbox")}</h2>
                <p className="text-sm text-zinc-400 mb-1">{t("resetSentTo")}</p>
                <p className="text-sm font-semibold text-white mb-6">{email}</p>
                <button onClick={() => switchTab("signin")} className="w-full py-3 flex items-center justify-center gap-2 text-sm font-medium text-zinc-500 hover:text-zinc-300 transition-colors">
                  <ArrowLeft className="w-4 h-4" /> {t("backToSignIn")}
                </button>
              </div>
            ) : (
              <>
                <button onClick={() => { setForgotPassword(false); setError(null); }} className="flex items-center gap-2 text-sm text-zinc-500 hover:text-zinc-300 transition-colors mb-5">
                  <ArrowLeft className="w-4 h-4" /> {t("back")}
                </button>
                <h2 className="text-lg font-bold text-white mb-1">{t("forgotPasswordHeading")}</h2>
                <p className="text-sm text-zinc-500 mb-5">{t("forgotPasswordSub")}</p>
                {error && <div className="mb-4 p-3.5 bg-red-500/10 border border-red-500/20 rounded-xl text-sm text-red-400">{error}</div>}
                <form onSubmit={handleForgotPassword} className="space-y-4">
                  <div className="relative">
                    <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-600" />
                    <input type="email" required value={email} onChange={e => setEmail(e.target.value)} placeholder="you@example.com"
                      className="w-full pl-10 pr-4 py-3 bg-zinc-800 border border-zinc-700 rounded-xl text-white text-sm placeholder:text-zinc-600 focus:border-orange-500 focus:ring-2 focus:ring-orange-500/20 focus:outline-none transition-all" />
                  </div>
                  <button type="submit" disabled={loading}
                    className="w-full py-3.5 bg-orange-500 hover:bg-orange-600 text-white font-bold text-sm rounded-xl disabled:opacity-50 flex items-center justify-center gap-2">
                    {loading && <Loader2 className="w-4 h-4 animate-spin" />}
                    {t("sendResetLink")}
                  </button>
                </form>
              </>
            )}
          </div>
        ) : (
          /* ── Login / Signup form ─────────────────────────────── */
          <div className="p-7">
            {/* Header */}
            <div className="flex items-start justify-between mb-5">
              <div>
                <div className="mb-2">
                  <Logo theme="dark" />
                </div>
                {reason === "trial_limit" && (
                  <p className="text-sm text-zinc-400 leading-relaxed">
                    {t("trialLimitMsg", { highlight: t("trialLimitHighlight") })}
                  </p>
                )}
                {reason === "usage_limit" && (
                  <p className="text-sm text-zinc-400 leading-relaxed">
                    {t("usageLimitMsg")}
                  </p>
                )}
                {!reason && (
                  <p className="text-sm text-zinc-500">
                    {tab === "signup" ? t("createAccount") : t("welcomeBack")}
                  </p>
                )}
              </div>
              <button onClick={onClose} className="text-zinc-600 hover:text-zinc-400 transition-colors mt-1">
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Tabs */}
            <div className="flex bg-zinc-800 rounded-2xl p-1 gap-1 mb-5">
              {(["signup", "signin"] as const).map(tabId => (
                <button
                  key={tabId}
                  type="button"
                  onClick={() => switchTab(tabId)}
                  className={`flex-1 py-2 text-sm font-medium rounded-xl transition-all duration-150 ${
                    tab === tabId ? "bg-zinc-700 text-white shadow-sm" : "text-zinc-500 hover:text-zinc-300"
                  }`}
                >
                  {tabId === "signup" ? t("signup") : t("signin")}
                </button>
              ))}
            </div>

            {/* ToS checkbox — shown before any signup method */}
            {tab === "signup" && (
              <label className="flex items-start gap-2.5 cursor-pointer mb-4">
                <input
                  type="checkbox"
                  checked={agreedToTerms}
                  onChange={e => setAgreedToTerms(e.target.checked)}
                  className="mt-0.5 w-4 h-4 rounded border-zinc-600 bg-zinc-800 text-orange-500 accent-orange-500 shrink-0 cursor-pointer"
                />
                <span className="text-xs text-zinc-500 leading-relaxed">
                  {t("tosAgree")}{" "}
                  <a href="/terms" target="_blank" rel="noopener noreferrer" className="text-zinc-300 hover:text-orange-400 underline underline-offset-2 transition-colors">
                    {t("tosTerms")}
                  </a>{" "}
                  {t("tosAnd")}{" "}
                  <a href="/privacy" target="_blank" rel="noopener noreferrer" className="text-zinc-300 hover:text-orange-400 underline underline-offset-2 transition-colors">
                    {t("tosPrivacy")}
                  </a>
                </span>
              </label>
            )}

            {/* Google OAuth */}
            <button
              type="button"
              onClick={handleGoogleSignIn}
              disabled={googleLoading || (tab === "signup" && !agreedToTerms)}
              className="w-full py-3 mb-4 flex items-center justify-center gap-3 bg-white hover:bg-zinc-100 text-zinc-800 text-sm font-semibold rounded-xl transition-all disabled:opacity-60 disabled:cursor-not-allowed"
            >
              {googleLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <GoogleIcon />}
              {t("continueWithGoogle")}
            </button>

            {/* Divider */}
            <div className="flex items-center gap-3 mb-4">
              <div className="flex-1 h-px bg-zinc-800" />
              <span className="text-xs text-zinc-600 font-medium">{t("orContinueWithEmail")}</span>
              <div className="flex-1 h-px bg-zinc-800" />
            </div>

            {/* Error */}
            {error && (
              <div className="mb-4 p-3.5 bg-red-500/10 border border-red-500/20 rounded-xl text-sm text-red-400">
                {error}
              </div>
            )}

            {/* Form */}
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-1.5">
                <label className="block text-[11px] font-bold uppercase tracking-widest text-zinc-500">{t("email")}</label>
                <div className="relative">
                  <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-600" />
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={e => setEmail(e.target.value)}
                    placeholder={t("emailPlaceholder")}
                    className="w-full pl-10 pr-4 py-3 bg-zinc-800 border border-zinc-700 rounded-xl text-white text-sm placeholder:text-zinc-600 focus:border-orange-500 focus:ring-2 focus:ring-orange-500/20 focus:outline-none transition-all"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="block text-[11px] font-bold uppercase tracking-widest text-zinc-500">{t("password")}</label>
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

              {tab === "signin" && (
                <div className="flex justify-end -mt-1">
                  <button type="button" onClick={() => { setForgotPassword(true); setError(null); }}
                    className="text-xs text-zinc-500 hover:text-orange-400 transition-colors">
                    {t("forgotPassword")}
                  </button>
                </div>
              )}

              <button
                type="submit"
                disabled={loading || (tab === "signup" && !agreedToTerms)}
                className="w-full py-3.5 bg-orange-500 hover:bg-orange-600 text-white font-bold text-sm rounded-xl disabled:opacity-50 disabled:cursor-not-allowed transition-all flex items-center justify-center gap-2"
              >
                {loading && <Loader2 className="w-4 h-4 animate-spin" />}
                {tab === "signup" ? t("createFreeAccount") : t("signin")}
              </button>
            </form>

            {tab === "signup" && (
              <p className="text-center text-xs text-zinc-600 mt-4">
                {t("freeTagline")}
              </p>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
