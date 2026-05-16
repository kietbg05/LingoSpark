"use client";

import { useEffect, useState, useCallback } from "react";
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, Legend,
} from "recharts";
import {
  Zap, CreditCard, DollarSign, BarChart2,
  Users, ChevronDown, ExternalLink, Settings, Check, X,
} from "lucide-react";
import { supabaseClient } from "@/lib/supabase-client";

type Range = "day" | "week" | "month" | "quarter" | "year";
type GroupBy = "all" | "user";
type ApiType = "all" | "gemini" | "stripe";

type Summary = {
  totalCalls: number;
  totalInputTokens: number;
  totalOutputTokens: number;
  totalCost: number;
  uniqueUsers: number;
  geminiCalls: number;
  stripeCalls: number;
};

type ChartPoint = {
  date: string;
  calls: number;
  input_tokens: number;
  output_tokens: number;
  cost_usd: number;
};

type UserRow = {
  user_id: string;
  email: string;
  calls: number;
  input_tokens: number;
  output_tokens: number;
  cost_usd: number;
};

type LogRow = {
  id: string;
  email: string;
  api_type: string;
  event_type: string;
  model_name: string | null;
  stripe_event: string | null;
  input_tokens: number | null;
  output_tokens: number | null;
  estimated_cost_usd: number | null;
  topic: string | null;
  created_at: string;
};

type Pricing = {
  model_name: string;
  input_price_per_1m: number;
  output_price_per_1m: number;
  is_free: boolean;
  notes: string | null;
  updated_at: string;
};

const RANGE_LABELS: Record<Range, string> = {
  day: "Today", week: "7 Days", month: "30 Days", quarter: "90 Days", year: "1 Year",
};

function fmt(n: number, decimals = 0) {
  return n.toLocaleString("en-US", { minimumFractionDigits: decimals, maximumFractionDigits: decimals });
}

function fmtCost(n: number) {
  if (n === 0) return "$0.00";
  if (n < 0.000001) return `$${n.toFixed(8)}`;
  if (n < 0.01) return `$${n.toFixed(6)}`;
  return `$${n.toFixed(4)}`;
}

function fmtDate(iso: string) {
  return new Date(iso).toLocaleString("en-US", { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" });
}

function StatCard({ icon: Icon, label, value, sub, accent }: {
  icon: React.ElementType; label: string; value: string; sub?: string; accent?: boolean;
}) {
  return (
    <div className={`rounded-2xl border p-4 flex flex-col gap-2 ${accent ? "bg-orange-50 border-orange-200" : "bg-white border-slate-100 shadow-sm"}`}>
      <div className="flex items-center justify-between">
        <span className={`text-[11px] font-bold tracking-wide uppercase ${accent ? "text-orange-600" : "text-slate-400"}`}>{label}</span>
        <div className={`w-7 h-7 rounded-xl flex items-center justify-center ${accent ? "bg-orange-100" : "bg-slate-50"}`}>
          <Icon className={`w-3.5 h-3.5 ${accent ? "text-orange-500" : "text-slate-400"}`} />
        </div>
      </div>
      <p className={`text-2xl font-extrabold tracking-tight ${accent ? "text-orange-700" : "text-slate-900"}`}>{value}</p>
      {sub && <p className="text-xs text-slate-400">{sub}</p>}
    </div>
  );
}

export default function AdminUsage() {
  const [token, setToken]       = useState<string | null>(null);
  const [range, setRange]       = useState<Range>("week");
  const [groupBy, setGroupBy]   = useState<GroupBy>("all");
  const [apiType, setApiType]   = useState<ApiType>("all");
  const [loading, setLoading]   = useState(true);
  const [summary, setSummary]   = useState<Summary | null>(null);
  const [chart, setChart]       = useState<ChartPoint[]>([]);
  const [byUser, setByUser]     = useState<UserRow[] | null>(null);
  const [logs, setLogs]         = useState<LogRow[]>([]);
  const [logsPage, setLogsPage] = useState(0);
  const [logsMore, setLogsMore] = useState(false);
  const [logsLoading, setLogsLoading] = useState(false);
  const [pricing, setPricing]   = useState<Pricing[]>([]);
  const [editPricing, setEditPricing] = useState<Pricing | null>(null);
  const [savingPrice, setSavingPrice] = useState(false);
  const [activeChart, setActiveChart] = useState<"tokens" | "calls" | "cost">("tokens");

  useEffect(() => {
    void (async () => {
      const { data } = await supabaseClient.auth.getSession();
      setToken(data.session?.access_token ?? null);
    })();
  }, []);

  const fetchStats = useCallback(async (tok: string) => {
    setLoading(true);
    const res = await fetch(
      `/api/admin/usage/stats?range=${range}&group_by=${groupBy}&api_type=${apiType}`,
      { headers: { Authorization: `Bearer ${tok}` } }
    );
    if (res.ok) {
      const d = await res.json();
      setSummary(d.summary);
      setChart(d.chartData);
      setByUser(d.byUser);
    }
    setLoading(false);
  }, [range, groupBy, apiType]);

  const fetchLogs = useCallback(async (tok: string, page = 0) => {
    setLogsLoading(true);
    const res = await fetch(
      `/api/admin/usage/logs?page=${page}&api_type=${apiType}`,
      { headers: { Authorization: `Bearer ${tok}` } }
    );
    if (res.ok) {
      const d = await res.json();
      setLogs(prev => page === 0 ? d.logs : [...prev, ...d.logs]);
      setLogsMore(d.has_more);
      setLogsPage(page);
    }
    setLogsLoading(false);
  }, [apiType]);

  const fetchPricing = useCallback(async (tok: string) => {
    const res = await fetch("/api/admin/usage/pricing", { headers: { Authorization: `Bearer ${tok}` } });
    if (res.ok) { const d = await res.json(); setPricing(d.pricing); }
  }, []);

  useEffect(() => {
    if (!token) return;
    fetchStats(token);
    fetchLogs(token, 0);
    fetchPricing(token);
  }, [token, range, groupBy, apiType, fetchStats, fetchLogs, fetchPricing]);

  const savePrice = async () => {
    if (!token || !editPricing) return;
    setSavingPrice(true);
    await fetch("/api/admin/usage/pricing", {
      method: "PUT",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify(editPricing),
    });
    await fetchPricing(token);
    setSavingPrice(false);
    setEditPricing(null);
  };

  return (
    <div className="space-y-6">
      {/* Header + filters */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight">Usage & Cost</h1>
          <p className="text-sm text-slate-500 mt-1">API calls, token usage, and estimated cost.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {/* Range */}
          <div className="flex bg-white border border-slate-200 rounded-xl overflow-hidden shadow-sm">
            {(Object.keys(RANGE_LABELS) as Range[]).map(r => (
              <button key={r} onClick={() => setRange(r)}
                className={`px-3 py-1.5 text-xs font-semibold transition-colors ${range === r ? "bg-orange-500 text-white" : "text-slate-500 hover:bg-slate-50"}`}>
                {RANGE_LABELS[r]}
              </button>
            ))}
          </div>
          {/* Group by */}
          <select value={groupBy} onChange={e => setGroupBy(e.target.value as GroupBy)}
            className="px-3 py-1.5 text-xs font-semibold bg-white border border-slate-200 rounded-xl text-slate-600 shadow-sm">
            <option value="all">All users</option>
            <option value="user">Group by user</option>
          </select>
          {/* API type */}
          <select value={apiType} onChange={e => setApiType(e.target.value as ApiType)}
            className="px-3 py-1.5 text-xs font-semibold bg-white border border-slate-200 rounded-xl text-slate-600 shadow-sm">
            <option value="all">All APIs</option>
            <option value="gemini">Gemini only</option>
            <option value="stripe">Stripe only</option>
          </select>
        </div>
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-20">
          <span className="w-8 h-8 border-2 border-orange-200 border-t-orange-500 rounded-full animate-spin" />
        </div>
      ) : (
        <>
          {/* Summary cards */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <StatCard icon={BarChart2} label="Total Calls"    value={fmt(summary?.totalCalls ?? 0)}       sub={`${fmt(summary?.geminiCalls ?? 0)} Gemini · ${fmt(summary?.stripeCalls ?? 0)} Stripe`} />
            <StatCard icon={Zap}       label="Input Tokens"   value={fmt(summary?.totalInputTokens ?? 0)}  accent />
            <StatCard icon={Zap}       label="Output Tokens"  value={fmt(summary?.totalOutputTokens ?? 0)} />
            <StatCard icon={DollarSign} label="Est. Cost"     value={fmtCost(summary?.totalCost ?? 0)}     sub={`${fmt(summary?.uniqueUsers ?? 0)} unique users`} accent />
          </div>

          {/* Chart */}
          <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-5">
            <div className="flex items-center justify-between mb-4 flex-wrap gap-2">
              <h2 className="text-sm font-bold text-slate-700">Trend</h2>
              <div className="flex gap-1">
                {(["tokens", "calls", "cost"] as const).map(c => (
                  <button key={c} onClick={() => setActiveChart(c)}
                    className={`px-3 py-1 text-xs font-semibold rounded-lg transition-colors capitalize ${activeChart === c ? "bg-orange-500 text-white" : "text-slate-500 hover:bg-slate-100"}`}>
                    {c}
                  </button>
                ))}
              </div>
            </div>
            {chart.length === 0 ? (
              <div className="flex items-center justify-center h-48 text-sm text-slate-400">No data yet for this period.</div>
            ) : (
              <ResponsiveContainer width="100%" height={240}>
                <LineChart data={chart} margin={{ top: 4, right: 8, bottom: 0, left: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                  <XAxis dataKey="date" tick={{ fontSize: 10, fill: "#94a3b8" }} tickLine={false} axisLine={false}
                    tickFormatter={d => d.length > 10 ? d.slice(5, 10) : d.slice(5)} />
                  <YAxis tick={{ fontSize: 10, fill: "#94a3b8" }} tickLine={false} axisLine={false}
                    tickFormatter={v => v >= 1000 ? `${(v/1000).toFixed(1)}k` : String(v)} />
                  <Tooltip
                    contentStyle={{ fontSize: 12, borderRadius: 12, border: "1px solid #e2e8f0" }}
                    // eslint-disable-next-line @typescript-eslint/no-explicit-any
                    formatter={((val: any) => activeChart === "cost" ? `$${Number(val).toFixed(6)}` : fmt(Number(val))) as any} />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                  {activeChart === "tokens" && <>
                    <Line type="monotone" dataKey="input_tokens"  name="Input tokens"  stroke="#f97316" strokeWidth={2} dot={false} />
                    <Line type="monotone" dataKey="output_tokens" name="Output tokens" stroke="#3b82f6" strokeWidth={2} dot={false} />
                  </>}
                  {activeChart === "calls" && (
                    <Line type="monotone" dataKey="calls" name="API calls" stroke="#8b5cf6" strokeWidth={2} dot={false} />
                  )}
                  {activeChart === "cost" && (
                    <Line type="monotone" dataKey="cost_usd" name="Cost (USD)" stroke="#10b981" strokeWidth={2} dot={false} />
                  )}
                </LineChart>
              </ResponsiveContainer>
            )}
          </div>

          {/* Per-user breakdown */}
          {byUser && byUser.length > 0 && (
            <div className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden">
              <div className="px-5 py-3 border-b border-slate-50 flex items-center gap-2">
                <Users className="w-4 h-4 text-slate-400" />
                <span className="text-sm font-bold text-slate-700">Usage by User</span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-100">
                      <th className="text-left px-4 py-2.5 text-xs font-semibold text-slate-500">User</th>
                      <th className="text-right px-4 py-2.5 text-xs font-semibold text-slate-500">Calls</th>
                      <th className="text-right px-4 py-2.5 text-xs font-semibold text-slate-500">Input</th>
                      <th className="text-right px-4 py-2.5 text-xs font-semibold text-slate-500">Output</th>
                      <th className="text-right px-4 py-2.5 text-xs font-semibold text-slate-500">Cost</th>
                    </tr>
                  </thead>
                  <tbody>
                    {byUser.map(u => (
                      <tr key={u.user_id} className="border-b border-slate-50 last:border-0 hover:bg-slate-50">
                        <td className="px-4 py-2.5 text-slate-700 text-xs font-medium truncate max-w-[180px]">{u.email}</td>
                        <td className="px-4 py-2.5 text-right text-slate-600 text-xs">{fmt(u.calls)}</td>
                        <td className="px-4 py-2.5 text-right text-orange-600 text-xs font-medium">{fmt(u.input_tokens)}</td>
                        <td className="px-4 py-2.5 text-right text-blue-600 text-xs font-medium">{fmt(u.output_tokens)}</td>
                        <td className="px-4 py-2.5 text-right text-emerald-600 text-xs font-medium">{fmtCost(u.cost_usd)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Raw logs */}
          <div className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden">
            <div className="px-5 py-3 border-b border-slate-50 flex items-center gap-2">
              <BarChart2 className="w-4 h-4 text-slate-400" />
              <span className="text-sm font-bold text-slate-700">Raw Logs</span>
              <span className="ml-auto text-xs text-slate-400">{logs.length} records</span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-100">
                    <th className="text-left px-4 py-2.5 text-xs font-semibold text-slate-500">Time</th>
                    <th className="text-left px-4 py-2.5 text-xs font-semibold text-slate-500">User</th>
                    <th className="text-left px-4 py-2.5 text-xs font-semibold text-slate-500">API</th>
                    <th className="text-left px-4 py-2.5 text-xs font-semibold text-slate-500">Event</th>
                    <th className="text-right px-4 py-2.5 text-xs font-semibold text-slate-500">In</th>
                    <th className="text-right px-4 py-2.5 text-xs font-semibold text-slate-500">Out</th>
                    <th className="text-right px-4 py-2.5 text-xs font-semibold text-slate-500">Cost</th>
                  </tr>
                </thead>
                <tbody>
                  {logs.length === 0 ? (
                    <tr><td colSpan={7} className="px-4 py-10 text-center text-slate-400">No logs yet. Generate a lesson to start tracking.</td></tr>
                  ) : logs.map(l => (
                    <tr key={l.id} className="border-b border-slate-50 last:border-0 hover:bg-slate-50">
                      <td className="px-4 py-2 text-slate-400 whitespace-nowrap">{fmtDate(l.created_at)}</td>
                      <td className="px-4 py-2 text-slate-600 truncate max-w-[140px]">{l.email}</td>
                      <td className="px-4 py-2">
                        <span className={`px-1.5 py-0.5 rounded-md font-bold text-[10px] ${l.api_type === "gemini" ? "bg-orange-50 text-orange-600" : "bg-violet-50 text-violet-600"}`}>
                          {l.api_type}
                        </span>
                      </td>
                      <td className="px-4 py-2 text-slate-500 truncate max-w-[120px]">{l.stripe_event ?? l.event_type}</td>
                      <td className="px-4 py-2 text-right text-orange-600 font-medium">{l.input_tokens != null ? fmt(l.input_tokens) : "—"}</td>
                      <td className="px-4 py-2 text-right text-blue-600 font-medium">{l.output_tokens != null ? fmt(l.output_tokens) : "—"}</td>
                      <td className="px-4 py-2 text-right text-emerald-600 font-medium">{l.estimated_cost_usd != null ? fmtCost(Number(l.estimated_cost_usd)) : "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {logsMore && (
              <div className="px-4 py-3 border-t border-slate-50 flex justify-center">
                <button onClick={() => token && fetchLogs(token, logsPage + 1)} disabled={logsLoading}
                  className="flex items-center gap-1.5 px-4 py-1.5 text-xs font-semibold text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-xl disabled:opacity-50">
                  {logsLoading ? <span className="w-3 h-3 border-2 border-slate-300 border-t-slate-600 rounded-full animate-spin" /> : <ChevronDown className="w-3.5 h-3.5" />}
                  Load more
                </button>
              </div>
            )}
          </div>

          {/* Model pricing config */}
          <div className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden">
            <div className="px-5 py-3 border-b border-slate-50 flex items-center gap-2">
              <Settings className="w-4 h-4 text-slate-400" />
              <span className="text-sm font-bold text-slate-700">Model Pricing</span>
              <span className="text-xs text-slate-400 ml-1">— update when Gemini changes pricing</span>
            </div>
            <div className="divide-y divide-slate-50">
              {pricing.map(p => (
                <div key={p.model_name} className="px-5 py-3 flex flex-wrap items-center gap-3">
                  {editPricing?.model_name === p.model_name ? (
                    <>
                      <span className="font-mono text-xs text-slate-700 font-bold min-w-[180px]">{p.model_name}</span>
                      <div className="flex items-center gap-2 flex-wrap">
                        <label className="text-xs text-slate-500">Input $/1M</label>
                        <input type="number" step="0.001" value={editPricing.input_price_per_1m}
                          onChange={e => setEditPricing({ ...editPricing, input_price_per_1m: Number(e.target.value) })}
                          className="w-24 px-2 py-1 text-xs border border-orange-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-orange-400/20" />
                        <label className="text-xs text-slate-500">Output $/1M</label>
                        <input type="number" step="0.001" value={editPricing.output_price_per_1m}
                          onChange={e => setEditPricing({ ...editPricing, output_price_per_1m: Number(e.target.value) })}
                          className="w-24 px-2 py-1 text-xs border border-orange-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-orange-400/20" />
                        <label className="flex items-center gap-1 text-xs text-slate-500 cursor-pointer">
                          <input type="checkbox" checked={editPricing.is_free}
                            onChange={e => setEditPricing({ ...editPricing, is_free: e.target.checked })} />
                          Free
                        </label>
                      </div>
                      <div className="flex gap-2 ml-auto">
                        <button onClick={savePrice} disabled={savingPrice}
                          className="p-1.5 bg-green-500 hover:bg-green-600 text-white rounded-lg disabled:opacity-50">
                          <Check className="w-3.5 h-3.5" />
                        </button>
                        <button onClick={() => setEditPricing(null)} className="p-1.5 bg-slate-200 hover:bg-slate-300 text-slate-600 rounded-lg">
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </>
                  ) : (
                    <>
                      <span className="font-mono text-xs text-slate-700 font-bold min-w-[180px]">{p.model_name}</span>
                      {p.is_free ? (
                        <span className="px-2 py-0.5 bg-green-50 text-green-600 border border-green-100 text-[10px] font-bold rounded-full">FREE</span>
                      ) : (
                        <span className="text-xs text-slate-500">
                          ${p.input_price_per_1m}/1M in · ${p.output_price_per_1m}/1M out
                        </span>
                      )}
                      {p.notes && <span className="text-xs text-slate-400 italic">{p.notes}</span>}
                      <button onClick={() => setEditPricing({ ...p })}
                        className="ml-auto text-xs text-slate-400 hover:text-orange-500 transition-colors flex items-center gap-1">
                        <ExternalLink className="w-3 h-3" /> Edit
                      </button>
                    </>
                  )}
                </div>
              ))}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
