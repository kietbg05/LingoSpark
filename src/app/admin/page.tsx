"use client";

import { useEffect, useState } from "react";
import {
  Users, BookOpen, Crown, TrendingUp,
  DollarSign, Calendar, Activity, ExternalLink,
  ShieldCheck, AlertTriangle, RefreshCw, Bell, ClipboardList, Check,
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

type AnomalyFlag = {
  id: string;
  email: string;
  flag_type: string;
  count: number;
  window_h: number;
  created_at: string;
};

type AuditLog = {
  id: string;
  admin_email: string;
  action: string;
  resource: string | null;
  ip: string | null;
  created_at: string;
};

type SyncCheck = {
  inSync: boolean;
  dbActiveCount: number;
  stripeActiveCount: number;
  mismatchCount: number;
  ghostCount: number;
  missingInDb: { id: string; customer: string }[];
};

export default function AdminOverview() {
  const [stats, setStats]     = useState<Stats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError]     = useState<string | null>(null);
  const [sync, setSync]       = useState<SyncCheck | null>(null);
  const [syncLoading, setSyncLoading] = useState(false);
  const [anomalies, setAnomalies] = useState<AnomalyFlag[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);
  const [resolvingId, setResolvingId] = useState<string | null>(null);

  const fetchData = async () => {
    const { data } = await supabaseClient.auth.getSession();
    const session = data.session;
    if (!session) return;

    const [statsRes, syncRes, anomalyRes] = await Promise.all([
      fetch("/api/admin/stats",      { headers: { Authorization: `Bearer ${session.access_token}` } }),
      fetch("/api/admin/sync-check", { headers: { Authorization: `Bearer ${session.access_token}` } }),
      fetch("/api/admin/anomalies",  { headers: { Authorization: `Bearer ${session.access_token}` } }),
    ]);

    if (!statsRes.ok) { setError("Failed to load stats"); setLoading(false); return; }
    setStats(await statsRes.json());
    if (syncRes.ok) setSync(await syncRes.json());
    if (anomalyRes.ok) {
      const d = await anomalyRes.json();
      setAnomalies(d.anomalies ?? []);
      setAuditLogs(d.auditLogs ?? []);
    }
    setLoading(false);
  };

  useEffect(() => { void fetchData(); }, []);

  const resolveAnomaly = async (id: string) => {
    setResolvingId(id);
    const { data } = await supabaseClient.auth.getSession();
    const session = data.session;
    if (!session) { setResolvingId(null); return; }
    await fetch("/api/admin/anomalies", {
      method: "PATCH",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${session.access_token}` },
      body: JSON.stringify({ id }),
    });
    setAnomalies(prev => prev.filter(a => a.id !== id));
    setResolvingId(null);
  };

  const refreshSync = async () => {
    setSyncLoading(true);
    const { data } = await supabaseClient.auth.getSession();
    const session = data.session;
    if (!session) { setSyncLoading(false); return; }
    const res = await fetch("/api/admin/sync-check", {
      headers: { Authorization: `Bearer ${session.access_token}` },
    });
    if (res.ok) setSync(await res.json());
    setSyncLoading(false);
  };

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

      {/* Subscription Sync Health */}
      <div className={`rounded-2xl border p-5 ${
        sync === null ? "bg-slate-50 border-slate-200" :
        sync.inSync ? "bg-green-50 border-green-200" :
        "bg-red-50 border-red-200"
      }`}>
        <div className="flex items-center justify-between flex-wrap gap-3">
          <div className="flex items-center gap-2.5">
            {sync === null ? (
              <Activity className="w-4 h-4 text-slate-400 animate-pulse" />
            ) : sync.inSync ? (
              <ShieldCheck className="w-4 h-4 text-green-500" />
            ) : (
              <AlertTriangle className="w-4 h-4 text-red-500" />
            )}
            <div>
              <p className={`text-sm font-bold ${
                sync === null ? "text-slate-600" :
                sync.inSync ? "text-green-700" : "text-red-700"
              }`}>
                {sync === null ? "Checking subscription sync…" :
                 sync.inSync ? "Subscriptions in sync ✓" :
                 `⚠ Sync mismatch — ${sync.mismatchCount} subscription(s) not activated`}
              </p>
              {sync && (
                <p className="text-xs text-slate-500 mt-0.5">
                  DB active: {sync.dbActiveCount} · Stripe active: {sync.stripeActiveCount}
                  {sync.ghostCount > 0 && ` · ${sync.ghostCount} ghost (no sub_id)`}
                </p>
              )}
            </div>
          </div>
          <button
            onClick={refreshSync}
            disabled={syncLoading}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-white border border-slate-200 hover:bg-slate-50 text-slate-600 text-xs font-semibold rounded-xl transition-colors disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${syncLoading ? "animate-spin" : ""}`} />
            Refresh
          </button>
        </div>
        {sync && !sync.inSync && sync.missingInDb.length > 0 && (
          <div className="mt-4 space-y-2">
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold text-red-600 uppercase tracking-wide">
                Paid in Stripe but NOT activated in DB:
              </p>
              <button
                onClick={async () => {
                  setSyncLoading(true);
                  const { data: { session } } = await supabaseClient.auth.getSession();
                  if (!session) { setSyncLoading(false); return; }
                  const res = await fetch("/api/admin/sync-check", {
                    method: "POST",
                    headers: { Authorization: `Bearer ${session.access_token}`, "Content-Type": "application/json" },
                    body: JSON.stringify({ subIds: sync.missingInDb.map(s => s.id) }),
                  });
                  const result = await res.json();
                  alert(`✅ Fixed ${result.fixed} subscription(s)${result.errors?.length ? `\n\nErrors:\n${result.errors.join("\n")}` : ""}`);
                  refreshSync();
                }}
                disabled={syncLoading}
                className="flex items-center gap-1.5 px-3 py-1.5 bg-red-500 hover:bg-red-600 disabled:opacity-50 text-white text-xs font-bold rounded-xl transition-colors"
              >
                <Check className="w-3.5 h-3.5" /> Auto-fix all
              </button>
            </div>
            {sync.missingInDb.map(s => (
              <div key={s.id} className="flex items-center gap-3 bg-white rounded-xl px-3 py-2 text-xs border border-red-100">
                <span className="font-mono text-red-600">{s.id}</span>
                <span className="text-slate-400">cus: {s.customer}</span>
                <a
                  href={`https://dashboard.stripe.com/customers/${s.customer}`}
                  target="_blank" rel="noopener noreferrer"
                  className="ml-auto text-orange-500 hover:underline flex items-center gap-1"
                >
                  Fix in Stripe <ExternalLink className="w-3 h-3" />
                </a>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Anomaly Alerts */}
      {anomalies.length > 0 && (
        <div className="bg-white rounded-2xl border border-red-200 shadow-sm overflow-hidden">
          <div className="px-5 py-3 bg-red-50 border-b border-red-100 flex items-center gap-2">
            <Bell className="w-4 h-4 text-red-500" />
            <span className="text-sm font-bold text-red-700">Anomaly Alerts</span>
            <span className="ml-1 px-2 py-0.5 bg-red-500 text-white text-[10px] font-bold rounded-full">
              {anomalies.length}
            </span>
          </div>
          <div className="divide-y divide-red-50">
            {anomalies.map(a => (
              <div key={a.id} className="px-5 py-3 flex items-center gap-3 flex-wrap">
                <div className="flex-1">
                  <p className="text-sm font-semibold text-slate-800">{a.email}</p>
                  <p className="text-xs text-red-600 mt-0.5">
                    Generated <span className="font-bold">{a.count}</span> lessons
                    in the last <span className="font-bold">{a.window_h}h</span>
                    {" "}— <span className="capitalize">{a.flag_type.replace("_", " ")}</span>
                  </p>
                  <p className="text-[10px] text-slate-400 mt-0.5">
                    {new Date(a.created_at).toLocaleString()}
                  </p>
                </div>
                <button
                  onClick={() => resolveAnomaly(a.id)}
                  disabled={resolvingId === a.id}
                  className="flex items-center gap-1.5 px-3 py-1.5 bg-green-500 hover:bg-green-600 text-white text-xs font-semibold rounded-xl transition-colors disabled:opacity-50"
                >
                  <Check className="w-3.5 h-3.5" />
                  Resolve
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Admin Audit Log */}
      {auditLogs.length > 0 && (
        <div className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden">
          <div className="px-5 py-3 border-b border-slate-50 flex items-center gap-2">
            <ClipboardList className="w-4 h-4 text-slate-400" />
            <span className="text-sm font-bold text-slate-700">Admin Activity Log</span>
            <span className="ml-auto text-xs text-slate-400">Last {auditLogs.length} actions</span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-100">
                  <th className="text-left px-4 py-2.5 font-semibold text-slate-500">Time</th>
                  <th className="text-left px-4 py-2.5 font-semibold text-slate-500">Admin</th>
                  <th className="text-left px-4 py-2.5 font-semibold text-slate-500">Action</th>
                  <th className="text-left px-4 py-2.5 font-semibold text-slate-500">Resource</th>
                  <th className="text-left px-4 py-2.5 font-semibold text-slate-500">IP</th>
                </tr>
              </thead>
              <tbody>
                {auditLogs.map(log => (
                  <tr key={log.id} className="border-b border-slate-50 last:border-0 hover:bg-slate-50">
                    <td className="px-4 py-2 text-slate-400 whitespace-nowrap">
                      {new Date(log.created_at).toLocaleString("en-US", { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" })}
                    </td>
                    <td className="px-4 py-2 text-slate-600 truncate max-w-[140px]">{log.admin_email}</td>
                    <td className="px-4 py-2">
                      <span className={`px-1.5 py-0.5 rounded-md font-bold text-[10px] ${
                        log.action === "admin_login"       ? "bg-blue-50 text-blue-600" :
                        log.action === "pricing_updated"   ? "bg-orange-50 text-orange-600" :
                        "bg-slate-100 text-slate-600"
                      }`}>
                        {log.action.replace("_", " ")}
                      </span>
                    </td>
                    <td className="px-4 py-2 text-slate-500">{log.resource ?? "—"}</td>
                    <td className="px-4 py-2 text-slate-400 font-mono">{log.ip ?? "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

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
