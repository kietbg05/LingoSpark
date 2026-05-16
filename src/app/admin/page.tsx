"use client";

import { useEffect, useState } from "react";
import {
  Users, BookOpen, Crown, TrendingUp,
  DollarSign, Calendar, Activity, ExternalLink,
} from "lucide-react";
import { supabaseClient } from "@/lib/supabase-client";

type Stats = {
  totalUsers: number;
  totalLessons: number;
  activeSubscriptions: number;
  monthlySubscriptions: number;
  yearlySubscriptions: number;
  estimatedMRR: number;
  totalUsageCount: number;
  stripeAvailableBalance: number | null;
};

function StatCard({
  icon: Icon,
  label,
  value,
  sub,
  accent,
}: {
  icon: React.ElementType;
  label: string;
  value: string;
  sub?: string;
  accent?: boolean;
}) {
  return (
    <div className={`bg-white rounded-2xl border shadow-sm p-5 flex flex-col gap-3 ${accent ? "border-orange-200 bg-orange-50" : "border-slate-100"}`}>
      <div className="flex items-center justify-between">
        <span className={`text-xs font-semibold tracking-wide ${accent ? "text-orange-600" : "text-slate-500"}`}>{label}</span>
        <div className={`w-8 h-8 rounded-xl flex items-center justify-center ${accent ? "bg-orange-100" : "bg-slate-100"}`}>
          <Icon className={`w-4 h-4 ${accent ? "text-orange-500" : "text-slate-500"}`} />
        </div>
      </div>
      <p className={`text-3xl font-extrabold tracking-tight ${accent ? "text-orange-700" : "text-slate-900"}`}>{value}</p>
      {sub && <p className="text-xs text-slate-400">{sub}</p>}
    </div>
  );
}

export default function AdminOverview() {
  const [stats, setStats]   = useState<Stats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError]   = useState<string | null>(null);

  useEffect(() => {
    void (async () => {
      const { data } = await supabaseClient.auth.getSession();
      const session = data.session;
      if (!session) return;
      const res = await fetch("/api/admin/stats", {
        headers: { Authorization: `Bearer ${session.access_token}` },
      });
      if (!res.ok) { setError("Failed to load stats"); setLoading(false); return; }
      setStats(await res.json());
      setLoading(false);
    })();
  }, []);

  if (loading) {
    return (
      <div className="flex items-center justify-center py-24">
        <span className="w-8 h-8 border-2 border-orange-200 border-t-orange-500 rounded-full animate-spin" />
      </div>
    );
  }

  if (error || !stats) {
    return (
      <div className="bg-red-50 border border-red-200 rounded-2xl p-6 text-sm text-red-600">
        {error ?? "Unable to load statistics."}
      </div>
    );
  }

  const conversionRate = stats.totalUsers > 0
    ? ((stats.activeSubscriptions / stats.totalUsers) * 100).toFixed(1)
    : "0";

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight">Overview</h1>
        <p className="text-sm text-slate-500 mt-1">Live snapshot of LingoSpark's key metrics.</p>
      </div>

      {/* KPI grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          icon={Users}
          label="TOTAL USERS"
          value={stats.totalUsers.toLocaleString()}
          sub="Users with at least 1 lesson"
        />
        <StatCard
          icon={Crown}
          label="ACTIVE SUBS"
          value={stats.activeSubscriptions.toLocaleString()}
          sub={`${conversionRate}% conversion`}
          accent
        />
        <StatCard
          icon={BookOpen}
          label="LESSONS GENERATED"
          value={stats.totalLessons.toLocaleString()}
        />
        <StatCard
          icon={TrendingUp}
          label="EST. MRR"
          value={`$${stats.estimatedMRR.toFixed(2)}`}
          sub={`${stats.monthlySubscriptions} mo · ${stats.yearlySubscriptions} yr`}
          accent
        />
      </div>

      {/* Secondary stats */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-5">
          <div className="flex items-center gap-2 mb-3">
            <Calendar className="w-4 h-4 text-slate-400" />
            <span className="text-xs font-semibold text-slate-500 tracking-wide">PLAN BREAKDOWN</span>
          </div>
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-sm text-slate-600">Monthly ($4.99/mo)</span>
              <span className="text-sm font-bold text-slate-800">{stats.monthlySubscriptions}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-sm text-slate-600">Yearly ($48/yr)</span>
              <span className="text-sm font-bold text-slate-800">{stats.yearlySubscriptions}</span>
            </div>
            <div className="h-px bg-slate-100 my-2" />
            <div className="flex items-center justify-between">
              <span className="text-sm font-semibold text-slate-700">Total Active</span>
              <span className="text-sm font-bold text-orange-600">{stats.activeSubscriptions}</span>
            </div>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-5">
          <div className="flex items-center gap-2 mb-3">
            <Activity className="w-4 h-4 text-slate-400" />
            <span className="text-xs font-semibold text-slate-500 tracking-wide">USAGE</span>
          </div>
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-sm text-slate-600">Total lesson uses</span>
              <span className="text-sm font-bold text-slate-800">{stats.totalUsageCount.toLocaleString()}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-sm text-slate-600">Avg per user</span>
              <span className="text-sm font-bold text-slate-800">
                {stats.totalUsers > 0 ? (stats.totalUsageCount / stats.totalUsers).toFixed(1) : "—"}
              </span>
            </div>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-5">
          <div className="flex items-center gap-2 mb-3">
            <DollarSign className="w-4 h-4 text-slate-400" />
            <span className="text-xs font-semibold text-slate-500 tracking-wide">STRIPE BALANCE</span>
          </div>
          {stats.stripeAvailableBalance !== null ? (
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-sm text-slate-600">Available</span>
                <span className="text-sm font-bold text-green-600">
                  ${(stats.stripeAvailableBalance / 100).toFixed(2)}
                </span>
              </div>
              <a
                href="https://dashboard.stripe.com/balance"
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-1 text-xs text-slate-400 hover:text-orange-500 transition-colors mt-3"
              >
                Open Stripe Dashboard <ExternalLink className="w-3 h-3" />
              </a>
            </div>
          ) : (
            <p className="text-sm text-slate-400">Stripe not connected</p>
          )}
        </div>
      </div>

      {/* Quick links */}
      <div className="bg-zinc-900 rounded-2xl p-5">
        <p className="text-xs font-semibold text-zinc-500 tracking-wide mb-3">QUICK LINKS</p>
        <div className="flex flex-wrap gap-3">
          {[
            { label: "Stripe Dashboard", href: "https://dashboard.stripe.com" },
            { label: "Supabase Studio", href: "https://supabase.com/dashboard" },
            { label: "Vercel Analytics", href: "https://vercel.com/analytics" },
          ].map(({ label, href }) => (
            <a
              key={href}
              href={href}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-1.5 px-3 py-2 bg-zinc-800 hover:bg-zinc-700 text-zinc-300 hover:text-white rounded-xl text-xs font-medium transition-colors"
            >
              {label} <ExternalLink className="w-3 h-3" />
            </a>
          ))}
        </div>
      </div>
    </div>
  );
}
