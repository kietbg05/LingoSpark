"use client";

import { useEffect, useState } from "react";
import { Activity, Database, Clock, ExternalLink, RefreshCw, CheckCircle } from "lucide-react";
import { supabaseClient } from "@/lib/supabase-client";

type HealthData = {
  tables: {
    subscriptions: number;
    user_lessons: number;
    api_usage_logs: number;
    materials: number;
  };
  lastCronRun: string | null;
  timestamp: string;
};

function TableRow({ name, count }: { name: string; count: number }) {
  return (
    <div className="flex items-center justify-between py-2.5 border-b border-slate-50 last:border-0">
      <div className="flex items-center gap-2">
        <div className="w-2 h-2 rounded-full bg-green-400" />
        <span className="text-sm font-mono text-slate-700">{name}</span>
      </div>
      <span className="text-sm font-bold text-slate-800">{count.toLocaleString()} rows</span>
    </div>
  );
}

export default function AdminHealth() {
  const [data, setData] = useState<HealthData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchHealth = async () => {
    setLoading(true);
    setError(null);
    const { data: auth } = await supabaseClient.auth.getSession();
    const session = auth.session;
    if (!session) { setLoading(false); return; }

    const res = await fetch("/api/admin/health", {
      headers: { Authorization: `Bearer ${session.access_token}` },
    });
    if (!res.ok) { setError("Failed to load health data"); setLoading(false); return; }
    setData(await res.json());
    setLoading(false);
  };

  useEffect(() => { void fetchHealth(); }, []);

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight">System Health</h1>
          <p className="text-sm text-slate-500 mt-1">Database status, cron jobs, and external services.</p>
        </div>
        <button
          onClick={fetchHealth}
          disabled={loading}
          className="flex items-center gap-1.5 px-3 py-2 bg-white border border-slate-200 hover:bg-slate-50 text-slate-600 text-xs font-semibold rounded-xl transition-colors disabled:opacity-50"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
          Refresh
        </button>
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-24">
          <span className="w-8 h-8 border-2 border-orange-200 border-t-orange-500 rounded-full animate-spin" />
        </div>
      ) : error ? (
        <div className="bg-red-50 border border-red-200 rounded-2xl p-6 text-sm text-red-600">{error}</div>
      ) : data ? (
        <div className="space-y-5">
          {/* Status header */}
          <div className="bg-green-50 border border-green-200 rounded-2xl p-5 flex items-center gap-3">
            <CheckCircle className="w-5 h-5 text-green-500 shrink-0" />
            <div>
              <p className="text-sm font-bold text-green-700">All systems operational</p>
              <p className="text-xs text-green-600 mt-0.5">
                Last checked:{" "}
                {new Date(data.timestamp).toLocaleString("en-US", {
                  month: "short",
                  day: "numeric",
                  hour: "2-digit",
                  minute: "2-digit",
                })}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {/* DB Table Sizes */}
            <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-5">
              <div className="flex items-center gap-2 mb-4">
                <Database className="w-4 h-4 text-orange-500" />
                <span className="text-sm font-bold text-slate-700">Database Table Sizes</span>
              </div>
              <div>
                <TableRow name="subscriptions" count={data.tables.subscriptions} />
                <TableRow name="user_lessons" count={data.tables.user_lessons} />
                <TableRow name="api_usage_logs" count={data.tables.api_usage_logs} />
                <TableRow name="materials" count={data.tables.materials} />
              </div>
            </div>

            {/* Cron & jobs */}
            <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-5">
              <div className="flex items-center gap-2 mb-4">
                <Clock className="w-4 h-4 text-orange-500" />
                <span className="text-sm font-bold text-slate-700">Background Jobs</span>
              </div>
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-2 py-2.5 border-b border-slate-50">
                  <div>
                    <p className="text-sm font-semibold text-slate-700">Anomaly Detection</p>
                    <p className="text-xs text-slate-400">Last anomaly flag created</p>
                  </div>
                  <span className="text-xs text-slate-600 text-right shrink-0">
                    {data.lastCronRun
                      ? new Date(data.lastCronRun).toLocaleString("en-US", {
                          month: "short",
                          day: "numeric",
                          hour: "2-digit",
                          minute: "2-digit",
                        })
                      : "No runs yet"}
                  </span>
                </div>
                <div className="flex items-center justify-between py-2.5">
                  <div>
                    <p className="text-sm font-semibold text-slate-700">Usage Reset Cron</p>
                    <p className="text-xs text-slate-400">Monthly reset via Supabase Edge Functions</p>
                  </div>
                  <span className="text-[10px] font-bold bg-blue-50 text-blue-600 border border-blue-100 px-2 py-0.5 rounded-full">
                    Scheduled
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* External services */}
          <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-5">
            <div className="flex items-center gap-2 mb-4">
              <Activity className="w-4 h-4 text-orange-500" />
              <span className="text-sm font-bold text-slate-700">External Services</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {[
                {
                  label: "Error Monitoring",
                  service: "Sentry",
                  href: "https://sentry.io",
                  desc: "View recent errors and performance",
                },
                {
                  label: "Uptime Monitoring",
                  service: "UptimeRobot",
                  href: "https://uptimerobot.com",
                  desc: "Check uptime and response times",
                },
                {
                  label: "Payment Processing",
                  service: "Stripe Dashboard",
                  href: "https://dashboard.stripe.com",
                  desc: "Payments, refunds, and disputes",
                },
              ].map(({ label, service, href, desc }) => (
                <a
                  key={href}
                  href={href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-start gap-3 p-4 border border-slate-100 rounded-xl hover:border-orange-200 hover:bg-orange-50 transition-colors group"
                >
                  <ExternalLink className="w-4 h-4 text-slate-400 group-hover:text-orange-500 transition-colors mt-0.5 shrink-0" />
                  <div>
                    <p className="text-xs font-semibold text-slate-500 tracking-wide">{label}</p>
                    <p className="text-sm font-bold text-slate-800 group-hover:text-orange-700 transition-colors">
                      {service}
                    </p>
                    <p className="text-xs text-slate-400 mt-0.5">{desc}</p>
                  </div>
                </a>
              ))}
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
