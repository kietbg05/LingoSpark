"use client";

import { useEffect, useState } from "react";
import {
  Crown, Search, Users, BookOpen, ExternalLink,
  ChevronDown, ChevronUp, Minus,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { supabaseClient } from "@/lib/supabase-client";

type UserRow = {
  id: string;
  email: string;
  created_at: string;
  last_sign_in: string | null;
  subscription: {
    status: string;
    plan: string | null;
    current_period_end: string | null;
    stripe_customer_id: string;
  } | null;
  usage: { count: number; reset_at: string } | null;
  lesson_count: number;
};

function fmt(iso: string | null) {
  if (!iso) return "—";
  return new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}

function StatusBadge({ status }: { status: string }) {
  const cfg: Record<string, string> = {
    active:   "bg-green-50 text-green-600 border-green-100",
    canceled: "bg-red-50 text-red-500 border-red-100",
    inactive: "bg-slate-100 text-slate-500 border-slate-200",
  };
  return (
    <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold border ${cfg[status] ?? cfg.inactive}`}>
      {status === "active" && <Crown className="w-2.5 h-2.5" />}
      {status.charAt(0).toUpperCase() + status.slice(1)}
    </span>
  );
}

type SortKey = "created_at" | "lesson_count" | "usage" | "status";

export default function AdminUsers() {
  const router = useRouter();
  const [users, setUsers]     = useState<UserRow[]>([]);
  const [filtered, setFiltered] = useState<UserRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError]     = useState<string | null>(null);
  const [search, setSearch]   = useState("");
  const [sortKey, setSortKey] = useState<SortKey>("status");
  const [sortAsc, setSortAsc] = useState(false);
  const [filterPlan, setFilterPlan] = useState<"all" | "active" | "free">("all");

  useEffect(() => {
    void (async () => {
      const { data } = await supabaseClient.auth.getSession();
      const session = data.session;
      if (!session) return;
      const res = await fetch("/api/admin/users", {
        headers: { Authorization: `Bearer ${session.access_token}` },
      });
      if (!res.ok) { setError("Failed to load users"); setLoading(false); return; }
      const { users } = await res.json();
      setUsers(users);
      setFiltered(users);
      setLoading(false);
    })();
  }, []);

  useEffect(() => {
    let list = [...users];

    if (filterPlan === "active") list = list.filter((u) => u.subscription?.status === "active");
    if (filterPlan === "free")   list = list.filter((u) => u.subscription?.status !== "active");

    if (search.trim()) {
      const q = search.toLowerCase();
      list = list.filter((u) => u.email.toLowerCase().includes(q));
    }

    list.sort((a, b) => {
      let va: number | string, vb: number | string;
      if (sortKey === "created_at") { va = a.created_at; vb = b.created_at; }
      else if (sortKey === "lesson_count") { va = a.lesson_count; vb = b.lesson_count; }
      else if (sortKey === "usage") { va = a.usage?.count ?? 0; vb = b.usage?.count ?? 0; }
      else { va = a.subscription?.status === "active" ? 1 : 0; vb = b.subscription?.status === "active" ? 1 : 0; }

      if (va < vb) return sortAsc ? -1 : 1;
      if (va > vb) return sortAsc ? 1 : -1;
      return 0;
    });

    setFiltered(list);
  }, [users, search, sortKey, sortAsc, filterPlan]);

  function toggleSort(key: SortKey) {
    if (sortKey === key) setSortAsc((p) => !p);
    else { setSortKey(key); setSortAsc(false); }
  }

  function SortIcon({ col }: { col: SortKey }) {
    if (sortKey !== col) return <Minus className="w-3 h-3 text-slate-300" />;
    return sortAsc ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />;
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center py-24">
        <span className="w-8 h-8 border-2 border-orange-200 border-t-orange-500 rounded-full animate-spin" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="bg-red-50 border border-red-200 rounded-2xl p-6 text-sm text-red-600">{error}</div>
    );
  }

  const activeCount = users.filter((u) => u.subscription?.status === "active").length;

  return (
    <div className="space-y-5">
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight">Users</h1>
          <p className="text-sm text-slate-500 mt-1">
            {users.length.toLocaleString()} total · {activeCount} Pro
          </p>
        </div>
      </div>

      {/* Filters */}
      <div className="flex items-center gap-3 flex-wrap">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" />
          <input
            type="text"
            placeholder="Search by email…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-10 pr-4 py-2.5 bg-white border border-slate-200 rounded-xl text-sm text-slate-700 placeholder:text-slate-400 focus:border-orange-400 focus:ring-4 focus:ring-orange-400/10 focus:outline-none transition-all"
          />
        </div>
        {(["all", "active", "free"] as const).map((f) => (
          <button
            key={f}
            onClick={() => setFilterPlan(f)}
            className={`px-3 py-2 rounded-xl text-xs font-semibold transition-colors capitalize ${
              filterPlan === f
                ? "bg-orange-500 text-white"
                : "bg-white border border-slate-200 text-slate-600 hover:bg-slate-50"
            }`}
          >
            {f === "all" ? "All users" : f === "active" ? "Pro only" : "Free only"}
          </button>
        ))}
      </div>

      {/* Table */}
      <div className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-100 bg-slate-50">
                <th className="text-left px-4 py-3 text-xs font-semibold text-slate-500 tracking-wide">
                  <div className="flex items-center gap-1.5">
                    <Users className="w-3.5 h-3.5" /> USER
                  </div>
                </th>
                <th
                  className="text-left px-4 py-3 text-xs font-semibold text-slate-500 tracking-wide cursor-pointer hover:text-slate-900"
                  onClick={() => toggleSort("status")}
                >
                  <div className="flex items-center gap-1">PLAN <SortIcon col="status" /></div>
                </th>
                <th
                  className="text-left px-4 py-3 text-xs font-semibold text-slate-500 tracking-wide cursor-pointer hover:text-slate-900"
                  onClick={() => toggleSort("lesson_count")}
                >
                  <div className="flex items-center gap-1">
                    <BookOpen className="w-3.5 h-3.5" /> LESSONS <SortIcon col="lesson_count" />
                  </div>
                </th>
                <th
                  className="text-left px-4 py-3 text-xs font-semibold text-slate-500 tracking-wide cursor-pointer hover:text-slate-900"
                  onClick={() => toggleSort("created_at")}
                >
                  <div className="flex items-center gap-1">JOINED <SortIcon col="created_at" /></div>
                </th>
                <th className="text-left px-4 py-3 text-xs font-semibold text-slate-500 tracking-wide">
                  RENEWS
                </th>
                <th className="px-4 py-3" />
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-12 text-center text-sm text-slate-400">
                    No users match your filters.
                  </td>
                </tr>
              ) : (
                filtered.map((u) => (
                  <tr
                    key={u.id}
                    onClick={() => router.push(`/admin/users/${u.id}`)}
                    className="border-b border-slate-50 last:border-0 hover:bg-orange-50 transition-colors cursor-pointer"
                  >
                    <td className="px-4 py-3">
                      <span className="font-medium text-slate-800 truncate max-w-[200px] block">{u.email}</span>
                      <span className="text-[10px] text-slate-400 font-mono">{u.id.slice(0, 8)}…</span>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex flex-col gap-1">
                        <StatusBadge status={u.subscription?.status ?? "free"} />
                        {u.subscription?.plan && (
                          <span className="text-[10px] text-slate-400 capitalize">{u.subscription.plan}</span>
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <span className="font-semibold text-slate-700">{u.lesson_count}</span>
                      {u.usage && (
                        <span className="text-[10px] text-slate-400 ml-1">({u.usage.count} used)</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-slate-500 text-xs">{fmt(u.created_at)}</td>
                    <td className="px-4 py-3 text-slate-500 text-xs">
                      {u.subscription?.current_period_end ? fmt(u.subscription.current_period_end) : "—"}
                    </td>
                    <td className="px-4 py-3">
                      {u.subscription?.stripe_customer_id && (
                        <a
                          href={`https://dashboard.stripe.com/customers/${u.subscription.stripe_customer_id}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="p-1.5 text-slate-300 hover:text-orange-500 transition-colors"
                          title="Open in Stripe"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                        </a>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        <div className="px-4 py-3 border-t border-slate-50 text-xs text-slate-400">
          Showing {filtered.length} of {users.length} users
        </div>
      </div>
    </div>
  );
}
