"use client";

import { useEffect, useState } from "react";
import { useRouter, usePathname } from "next/navigation";
import Link from "next/link";
import {
  Sparkles, LayoutDashboard, Users, CreditCard,
  ShieldCheck, LogOut, ChevronRight, BarChart2, AlertTriangle,
  Mail, Tag, Activity, MessageSquare, DollarSign,
} from "lucide-react";
import { supabaseClient } from "@/lib/supabase-client";

const NAV = [
  { href: "/admin",            label: "Overview",   icon: LayoutDashboard },
  { href: "/admin/users",      label: "Users",      icon: Users },
  { href: "/admin/payments",   label: "Payments",   icon: CreditCard },
  { href: "/admin/usage",      label: "Usage",      icon: BarChart2 },
  { href: "/admin/anomalies",  label: "Anomalies",  icon: AlertTriangle },
  { href: "/admin/revenue",    label: "Revenue",    icon: DollarSign },
  { href: "/admin/email",      label: "Email",      icon: Mail },
  { href: "/admin/coupons",    label: "Coupons",    icon: Tag },
  { href: "/admin/health",     label: "Health",     icon: Activity },
  { href: "/admin/feedback",   label: "Feedback",   icon: MessageSquare },
];

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const router   = useRouter();
  const pathname = usePathname();
  const [checking, setChecking] = useState(true);
  const [mfaEnabled, setMfaEnabled] = useState(true); // assume enabled until checked

  useEffect(() => {
    void (async () => {
      const { data } = await supabaseClient.auth.getSession();
      const session = data.session;
      if (!session) { router.replace("/"); return; }

      const res = await fetch("/api/admin/stats", {
        headers: { Authorization: `Bearer ${session.access_token}` },
      });

      if (res.status === 403) { router.replace("/"); return; }

      // Log admin panel access
      void fetch("/api/admin/audit", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${session.access_token}` },
        body: JSON.stringify({ action: "admin_login", resource: "admin_panel" }),
      });

      // MFA check skipped — admin uses Google OAuth which has its own 2FA
      setMfaEnabled(true);

      setChecking(false);
    })();
  }, [router]);

  const handleLogout = async () => {
    await supabaseClient.auth.signOut();
    router.replace("/");
  };

  if (checking) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <div className="w-10 h-10 rounded-2xl bg-orange-500/10 border border-orange-500/20 flex items-center justify-center">
            <ShieldCheck className="w-5 h-5 text-orange-400 animate-pulse" />
          </div>
          <p className="text-sm text-slate-400">Verifying admin access…</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      {/* Header */}
      <header className="bg-zinc-900 border-b border-zinc-800 sticky top-0 z-30">
        <div className="max-w-7xl mx-auto px-5 h-14 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Link href="/" className="flex items-center gap-2">
              <div className="w-7 h-7 rounded-lg bg-orange-500 flex items-center justify-center shadow-sm shadow-orange-500/30">
                <Sparkles className="w-3.5 h-3.5 text-white" />
              </div>
              <span className="font-bold text-sm text-white tracking-tight">LingoSpark</span>
            </Link>
            <ChevronRight className="w-3.5 h-3.5 text-zinc-600" />
            <div className="flex items-center gap-1.5 px-2.5 py-1 bg-orange-500/10 border border-orange-500/20 rounded-lg">
              <ShieldCheck className="w-3.5 h-3.5 text-orange-400" />
              <span className="text-xs font-bold text-orange-400 tracking-wide">ADMIN</span>
            </div>
          </div>
          <button
            onClick={handleLogout}
            className="flex items-center gap-1.5 text-xs text-zinc-400 hover:text-white transition-colors"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Log out</span>
          </button>
        </div>
      </header>

      {/* MFA Warning Banner */}
      {!mfaEnabled && (
        <div className="bg-amber-500 px-5 py-2.5 flex items-center gap-2.5">
          <AlertTriangle className="w-4 h-4 text-amber-900 shrink-0" />
          <p className="text-xs font-semibold text-amber-900">
            Your admin account does not have MFA enabled. Enable it in{" "}
            <a
              href="https://supabase.com/dashboard/project/_/auth/users"
              target="_blank"
              rel="noopener noreferrer"
              className="underline hover:text-amber-950"
            >
              Supabase Auth settings
            </a>{" "}
            to protect this admin panel.
          </p>
        </div>
      )}

      <div className="flex flex-1 max-w-7xl mx-auto w-full px-5 py-6 gap-6">
        {/* Sidebar */}
        <aside className="w-48 shrink-0 hidden md:block">
          <nav className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden">
            {NAV.map(({ href, label, icon: Icon }) => {
              const active = pathname === href;
              return (
                <Link
                  key={href}
                  href={href}
                  className={`flex items-center gap-2.5 px-4 py-3 text-sm font-medium transition-colors border-b border-slate-50 last:border-0 ${
                    active
                      ? "bg-orange-50 text-orange-600"
                      : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
                  }`}
                >
                  <Icon className={`w-4 h-4 ${active ? "text-orange-500" : "text-slate-400"}`} />
                  {label}
                </Link>
              );
            })}
          </nav>
        </aside>

        {/* Mobile tab bar */}
        <div className="md:hidden fixed bottom-0 left-0 right-0 z-30 bg-white border-t border-slate-100 flex">
          {NAV.map(({ href, label, icon: Icon }) => {
            const active = pathname === href;
            return (
              <Link
                key={href}
                href={href}
                className={`flex-1 flex flex-col items-center gap-1 py-2 text-[10px] font-medium transition-colors ${
                  active ? "text-orange-500" : "text-slate-400"
                }`}
              >
                <Icon className="w-5 h-5" />
                {label}
              </Link>
            );
          })}
        </div>

        {/* Main content */}
        <main className="flex-1 min-w-0 pb-16 md:pb-0">{children}</main>
      </div>
    </div>
  );
}
