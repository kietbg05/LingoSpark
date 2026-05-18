"use client";

import { useEffect, useState } from "react";
import { AlertTriangle, Check, Loader2, RefreshCw } from "lucide-react";
import { supabaseClient } from "@/lib/supabase-client";

type Anomaly = {
  id: string;
  email: string;
  flag_type: string;
  count: number;
  window_h: number;
  created_at: string;
  resolved: boolean;
};

type Filter = "unresolved" | "all";

export default function AdminAnomalies() {
  const [anomalies, setAnomalies] = useState<Anomaly[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<Filter>("unresolved");
  const [resolvingId, setResolvingId] = useState<string | null>(null);

  const fetchAnomalies = async () => {
    setLoading(true);
    const { data } = await supabaseClient.auth.getSession();
    const session = data.session;
    if (!session) { setLoading(false); return; }

    const res = await fetch("/api/admin/anomalies?all=1", {
      headers: { Authorization: `Bearer ${session.access_token}` },
    });
    if (res.ok) {
      const json = await res.json();
      setAnomalies(json.anomalies ?? []);
    }
    setLoading(false);
  };

  useEffect(() => { void fetchAnomalies(); }, []);

  const resolve = async (id: string) => {
    setResolvingId(id);
    const { data } = await supabaseClient.auth.getSession();
    const session = data.session;
    if (!session) { setResolvingId(null); return; }

    await fetch("/api/admin/anomalies", {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${session.access_token}`,
      },
      body: JSON.stringify({ id, resolved: true }),
    });

    setAnomalies((prev) =>
      prev.map((a) => (a.id === id ? { ...a, resolved: true } : a))
    );
    setResolvingId(null);
  };

  const displayed =
    filter === "unresolved" ? anomalies.filter((a) => !a.resolved) : anomalies;

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight">Anomalies</h1>
          <p className="text-sm text-slate-500 mt-1">Unusual usage patterns flagged by the system.</p>
        </div>
        <button
          onClick={fetchAnomalies}
          disabled={loading}
          className="flex items-center gap-1.5 px-3 py-2 bg-white border border-slate-200 hover:bg-slate-50 text-slate-600 text-xs font-semibold rounded-xl transition-colors disabled:opacity-50"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
          Refresh
        </button>
      </div>

      {/* Filter */}
      <div className="flex gap-2">
        {(["unresolved", "all"] as Filter[]).map((f) => (
          <button
            key={f}
            onClick={() => setFilter(f)}
            className={`px-3 py-2 rounded-xl text-xs font-semibold transition-colors capitalize ${
              filter === f
                ? "bg-orange-500 text-white"
                : "bg-white border border-slate-200 text-slate-600 hover:bg-slate-50"
            }`}
          >
            {f === "unresolved" ? "Unresolved" : "All flags"}
          </button>
        ))}
        <span className="ml-auto text-xs text-slate-400 self-center">
          {displayed.length} shown
        </span>
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-24">
          <span className="w-8 h-8 border-2 border-orange-200 border-t-orange-500 rounded-full animate-spin" />
        </div>
      ) : displayed.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-12 text-center">
          <AlertTriangle className="w-8 h-8 text-slate-300 mx-auto mb-3" />
          <p className="text-sm text-slate-400">No {filter === "unresolved" ? "unresolved " : ""}anomalies found.</p>
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-100">
                  <th className="text-left px-4 py-3 text-xs font-semibold text-slate-500">USER</th>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-slate-500">FLAG TYPE</th>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-slate-500">COUNT</th>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-slate-500">WINDOW</th>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-slate-500">FLAGGED AT</th>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-slate-500">STATUS</th>
                  <th className="px-4 py-3" />
                </tr>
              </thead>
              <tbody>
                {displayed.map((a) => (
                  <tr
                    key={a.id}
                    className={`border-b border-slate-50 last:border-0 transition-colors ${
                      a.resolved ? "opacity-50 bg-slate-50" : "hover:bg-slate-50"
                    }`}
                  >
                    <td className="px-4 py-3">
                      <span className="font-medium text-slate-800">{a.email}</span>
                    </td>
                    <td className="px-4 py-3">
                      <span className="px-2 py-0.5 bg-red-50 border border-red-100 text-red-600 text-[10px] font-bold rounded-md capitalize">
                        {a.flag_type.replace(/_/g, " ")}
                      </span>
                    </td>
                    <td className="px-4 py-3 font-bold text-slate-700">{a.count}</td>
                    <td className="px-4 py-3 text-slate-500">{a.window_h}h</td>
                    <td className="px-4 py-3 text-slate-400 text-xs whitespace-nowrap">
                      {new Date(a.created_at).toLocaleString("en-US", {
                        month: "short",
                        day: "numeric",
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </td>
                    <td className="px-4 py-3">
                      {a.resolved ? (
                        <span className="text-[10px] font-bold text-green-600 bg-green-50 border border-green-100 px-2 py-0.5 rounded-full">
                          Resolved
                        </span>
                      ) : (
                        <span className="text-[10px] font-bold text-orange-600 bg-orange-50 border border-orange-100 px-2 py-0.5 rounded-full">
                          Open
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      {!a.resolved && (
                        <button
                          onClick={() => resolve(a.id)}
                          disabled={resolvingId === a.id}
                          className="flex items-center gap-1.5 px-3 py-1.5 bg-green-500 hover:bg-green-600 text-white text-xs font-semibold rounded-xl transition-colors disabled:opacity-50"
                        >
                          {resolvingId === a.id ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <Check className="w-3.5 h-3.5" />
                          )}
                          Resolve
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
