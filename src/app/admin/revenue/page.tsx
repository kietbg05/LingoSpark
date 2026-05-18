"use client";

import { useEffect, useState } from "react";
import { DollarSign, TrendingUp, TrendingDown, Calendar, RefreshCw } from "lucide-react";
import { supabaseClient } from "@/lib/supabase-client";

type RevenueData = {
  mrr: number;
  monthlyCount: number;
  yearlyCount: number;
  totalRevenue: number;
  churnRate: string;
  months: { month: string; new: number; canceled: number; net: number }[];
  totalSubs: number;
  activeSubs: number;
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
    <div
      className={`bg-white rounded-2xl border shadow-sm p-5 flex flex-col gap-3 ${
        accent ? "border-orange-200 bg-orange-50" : "border-slate-100"
      }`}
    >
      <div className="flex items-center justify-between">
        <span
          className={`text-xs font-semibold tracking-wide ${
            accent ? "text-orange-600" : "text-slate-500"
          }`}
        >
          {label}
        </span>
        <div
          className={`w-8 h-8 rounded-xl flex items-center justify-center ${
            accent ? "bg-orange-100" : "bg-slate-100"
          }`}
        >
          <Icon className={`w-4 h-4 ${accent ? "text-orange-500" : "text-slate-500"}`} />
        </div>
      </div>
      <p
        className={`text-3xl font-extrabold tracking-tight ${
          accent ? "text-orange-700" : "text-slate-900"
        }`}
      >
        {value}
      </p>
      {sub && <p className="text-xs text-slate-400">{sub}</p>}
    </div>
  );
}

export default function AdminRevenue() {
  const [data, setData] = useState<RevenueData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchData = async () => {
    setLoading(true);
    setError(null);
    const { data: auth } = await supabaseClient.auth.getSession();
    const session = auth.session;
    if (!session) { setLoading(false); return; }

    const res = await fetch("/api/admin/revenue", {
      headers: { Authorization: `Bearer ${session.access_token}` },
    });
    if (!res.ok) { setError("Failed to load revenue data"); setLoading(false); return; }
    setData(await res.json());
    setLoading(false);
  };

  useEffect(() => { void fetchData(); }, []);

  if (loading) {
    return (
      <div className="flex items-center justify-center py-24">
        <span className="w-8 h-8 border-2 border-orange-200 border-t-orange-500 rounded-full animate-spin" />
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="bg-red-50 border border-red-200 rounded-2xl p-6 text-sm text-red-600">
        {error ?? "Unable to load revenue data."}
      </div>
    );
  }

  const maxNew = Math.max(...data.months.map((m) => m.new), 1);

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight">Revenue</h1>
          <p className="text-sm text-slate-500 mt-1">Subscription metrics and monthly breakdown.</p>
        </div>
        <button
          onClick={fetchData}
          disabled={loading}
          className="flex items-center gap-1.5 px-3 py-2 bg-white border border-slate-200 hover:bg-slate-50 text-slate-600 text-xs font-semibold rounded-xl transition-colors"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          Refresh
        </button>
      </div>

      {/* KPI cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          icon={DollarSign}
          label="EST. MRR"
          value={`$${data.mrr.toFixed(2)}`}
          sub={`${data.monthlyCount} mo · ${data.yearlyCount} yr`}
          accent
        />
        <StatCard
          icon={TrendingUp}
          label="TOTAL REVENUE"
          value={`$${data.totalRevenue.toFixed(2)}`}
          sub="All-time from subscriptions"
          accent
        />
        <StatCard
          icon={Calendar}
          label="ACTIVE SUBS"
          value={data.activeSubs.toString()}
          sub={`of ${data.totalSubs} total`}
        />
        <StatCard
          icon={TrendingDown}
          label="CHURN RATE"
          value={`${data.churnRate}%`}
          sub="Canceled / total ever"
        />
      </div>

      {/* Monthly breakdown */}
      <div className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden">
        <div className="px-5 py-3 border-b border-slate-50 flex items-center gap-2">
          <Calendar className="w-4 h-4 text-slate-400" />
          <span className="text-sm font-bold text-slate-700">Monthly Breakdown</span>
        </div>

        {data.months.length === 0 ? (
          <div className="px-5 py-8 text-center text-sm text-slate-400">No subscription data yet.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-100">
                  <th className="text-left px-4 py-3 text-xs font-semibold text-slate-500">MONTH</th>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-slate-500">NEW SUBS</th>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-slate-500">CANCELED</th>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-slate-500">NET</th>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-slate-500 w-40">TREND</th>
                </tr>
              </thead>
              <tbody>
                {[...data.months].reverse().map((row) => (
                  <tr
                    key={row.month}
                    className="border-b border-slate-50 last:border-0 hover:bg-slate-50 transition-colors"
                  >
                    <td className="px-4 py-3 font-semibold text-slate-800">{row.month}</td>
                    <td className="px-4 py-3 text-green-600 font-bold">+{row.new}</td>
                    <td className="px-4 py-3 text-red-500">
                      {row.canceled > 0 ? `-${row.canceled}` : "—"}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`font-bold ${
                          row.net > 0
                            ? "text-green-600"
                            : row.net < 0
                            ? "text-red-500"
                            : "text-slate-400"
                        }`}
                      >
                        {row.net > 0 ? `+${row.net}` : row.net}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-1.5">
                        <div className="flex-1 bg-slate-100 rounded-full h-1.5 overflow-hidden">
                          <div
                            className="h-full bg-orange-400 rounded-full transition-all"
                            style={{ width: `${Math.round((row.new / maxNew) * 100)}%` }}
                          />
                        </div>
                        <span className="text-[10px] text-slate-400 w-6 text-right">{row.new}</span>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
