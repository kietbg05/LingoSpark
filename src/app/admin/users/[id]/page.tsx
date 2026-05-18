"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import {
  ArrowLeft, Crown, BookOpen, Calendar, Activity,
  ShieldCheck, ShieldOff, Loader2, CheckCircle, AlertCircle,
} from "lucide-react";
import { supabaseClient } from "@/lib/supabase-client";

type UserDetail = {
  user: {
    id: string;
    email: string;
    created_at: string;
    last_sign_in_at: string | null;
  };
  subscription: {
    status: string;
    plan: string | null;
    current_period_end: string | null;
    stripe_customer_id: string | null;
  } | null;
  usage: { count: number; reset_at: string } | null;
  lessons: {
    id: string;
    topic: string;
    level: string | null;
    duration: number | null;
    created_at: string;
  }[];
};

function fmt(iso: string | null) {
  if (!iso) return "—";
  return new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", hour: "2-digit", minute: "2-digit" });
}

function InfoRow({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-4 py-2.5 border-b border-slate-50 last:border-0">
      <span className="text-xs font-semibold text-slate-500 tracking-wide shrink-0">{label}</span>
      <span className="text-sm text-slate-800 text-right">{value}</span>
    </div>
  );
}

export default function UserDetailPage() {
  const params = useParams();
  const router = useRouter();
  const id = params.id as string;

  const [detail, setDetail] = useState<UserDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actionLoading, setActionLoading] = useState<"grant" | "revoke" | null>(null);
  const [actionResult, setActionResult] = useState<string | null>(null);

  const fetchDetail = async () => {
    const { data } = await supabaseClient.auth.getSession();
    const session = data.session;
    if (!session) return;

    const res = await fetch(`/api/admin/users/${id}`, {
      headers: { Authorization: `Bearer ${session.access_token}` },
    });
    if (!res.ok) { setError("User not found"); setLoading(false); return; }
    setDetail(await res.json());
    setLoading(false);
  };

  useEffect(() => { void fetchDetail(); }, [id]);

  const handleSubscriptionAction = async (action: "grant" | "revoke") => {
    setActionLoading(action);
    setActionResult(null);

    const { data } = await supabaseClient.auth.getSession();
    const session = data.session;
    if (!session) { setActionLoading(null); return; }

    try {
      const res = await fetch(`/api/admin/users/${id}/subscription`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({ action }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? "Action failed");
      setActionResult(action === "grant" ? "Pro access granted (30 days)" : "Pro access revoked");
      await fetchDetail();
    } catch (err: any) {
      setActionResult(`Error: ${err.message}`);
    } finally {
      setActionLoading(null);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-24">
        <span className="w-8 h-8 border-2 border-orange-200 border-t-orange-500 rounded-full animate-spin" />
      </div>
    );
  }

  if (error || !detail) {
    return (
      <div className="bg-red-50 border border-red-200 rounded-2xl p-6 text-sm text-red-600">
        {error ?? "Unable to load user."}
      </div>
    );
  }

  const { user, subscription, usage, lessons } = detail;
  const isPro = subscription?.status === "active";

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center gap-3">
        <button
          onClick={() => router.push("/admin/users")}
          className="flex items-center gap-1.5 text-sm text-slate-500 hover:text-slate-900 transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          Users
        </button>
        <span className="text-slate-300">/</span>
        <span className="text-sm font-semibold text-slate-700 truncate max-w-xs">{user.email}</span>
      </div>

      {actionResult && (
        <div
          className={`flex items-center gap-3 rounded-2xl px-5 py-4 border ${
            actionResult.startsWith("Error")
              ? "bg-red-50 border-red-200"
              : "bg-green-50 border-green-200"
          }`}
        >
          {actionResult.startsWith("Error") ? (
            <AlertCircle className="w-5 h-5 text-red-500 shrink-0" />
          ) : (
            <CheckCircle className="w-5 h-5 text-green-500 shrink-0" />
          )}
          <p className={`text-sm font-semibold ${actionResult.startsWith("Error") ? "text-red-700" : "text-green-700"}`}>
            {actionResult}
          </p>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {/* User info */}
        <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-5">
          <div className="flex items-center gap-2 mb-4">
            <Activity className="w-4 h-4 text-orange-500" />
            <span className="text-sm font-bold text-slate-700">User Info</span>
            {isPro && (
              <span className="ml-auto flex items-center gap-1 px-2 py-0.5 bg-orange-50 border border-orange-200 rounded-full text-[10px] font-bold text-orange-600">
                <Crown className="w-2.5 h-2.5" /> PRO
              </span>
            )}
          </div>
          <div>
            <InfoRow label="EMAIL" value={user.email} />
            <InfoRow label="USER ID" value={<span className="font-mono text-xs">{user.id}</span>} />
            <InfoRow label="JOINED" value={fmt(user.created_at)} />
            <InfoRow label="LAST LOGIN" value={fmt(user.last_sign_in_at)} />
          </div>
        </div>

        {/* Subscription */}
        <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-5">
          <div className="flex items-center gap-2 mb-4">
            <Crown className="w-4 h-4 text-orange-500" />
            <span className="text-sm font-bold text-slate-700">Subscription</span>
          </div>
          <div>
            <InfoRow
              label="STATUS"
              value={
                <span
                  className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                    isPro
                      ? "bg-green-50 text-green-600 border border-green-200"
                      : "bg-slate-100 text-slate-500 border border-slate-200"
                  }`}
                >
                  {subscription?.status ?? "free"}
                </span>
              }
            />
            <InfoRow label="PLAN" value={subscription?.plan ?? "—"} />
            <InfoRow label="RENEWS" value={fmt(subscription?.current_period_end ?? null)} />
            <InfoRow
              label="STRIPE CUSTOMER"
              value={
                subscription?.stripe_customer_id ? (
                  <a
                    href={`https://dashboard.stripe.com/customers/${subscription.stripe_customer_id}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-orange-500 hover:underline text-xs font-mono"
                  >
                    {subscription.stripe_customer_id}
                  </a>
                ) : (
                  "—"
                )
              }
            />
          </div>

          {/* Quick actions */}
          <div className="flex gap-2 mt-4 pt-4 border-t border-slate-50">
            <button
              onClick={() => handleSubscriptionAction("grant")}
              disabled={actionLoading !== null}
              className="flex-1 flex items-center justify-center gap-1.5 px-3 py-2.5 bg-orange-500 hover:bg-orange-600 disabled:opacity-50 text-white text-xs font-bold rounded-xl transition-colors"
            >
              {actionLoading === "grant" ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <ShieldCheck className="w-3.5 h-3.5" />
              )}
              Grant Pro (30d)
            </button>
            <button
              onClick={() => handleSubscriptionAction("revoke")}
              disabled={actionLoading !== null || !isPro}
              className="flex-1 flex items-center justify-center gap-1.5 px-3 py-2.5 bg-slate-100 hover:bg-red-50 hover:text-red-600 disabled:opacity-50 text-slate-600 text-xs font-bold rounded-xl transition-colors border border-slate-200"
            >
              {actionLoading === "revoke" ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <ShieldOff className="w-3.5 h-3.5" />
              )}
              Revoke Pro
            </button>
          </div>
        </div>
      </div>

      {/* Usage this month */}
      <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-5">
        <div className="flex items-center gap-2 mb-3">
          <BookOpen className="w-4 h-4 text-orange-500" />
          <span className="text-sm font-bold text-slate-700">Usage This Month</span>
        </div>
        {usage ? (
          <div className="flex items-center gap-6">
            <div>
              <p className="text-3xl font-extrabold text-slate-900">{usage.count}</p>
              <p className="text-xs text-slate-400 mt-0.5">lessons used</p>
            </div>
            <div className="text-xs text-slate-500">
              <p>Resets: {fmt(usage.reset_at)}</p>
            </div>
          </div>
        ) : (
          <p className="text-sm text-slate-400">No usage data.</p>
        )}
      </div>

      {/* Last lessons */}
      <div className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden">
        <div className="px-5 py-3 border-b border-slate-50 flex items-center gap-2">
          <Calendar className="w-4 h-4 text-slate-400" />
          <span className="text-sm font-bold text-slate-700">Recent Lessons</span>
          <span className="ml-auto text-xs text-slate-400">Last {lessons.length}</span>
        </div>
        {lessons.length === 0 ? (
          <div className="px-5 py-8 text-center text-sm text-slate-400">No lessons generated yet.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-100">
                  <th className="text-left px-4 py-2.5 text-xs font-semibold text-slate-500">TOPIC</th>
                  <th className="text-left px-4 py-2.5 text-xs font-semibold text-slate-500">LEVEL</th>
                  <th className="text-left px-4 py-2.5 text-xs font-semibold text-slate-500">DURATION</th>
                  <th className="text-left px-4 py-2.5 text-xs font-semibold text-slate-500">DATE</th>
                </tr>
              </thead>
              <tbody>
                {lessons.map((lesson) => (
                  <tr key={lesson.id} className="border-b border-slate-50 last:border-0 hover:bg-slate-50 transition-colors">
                    <td className="px-4 py-2.5 font-medium text-slate-800 max-w-[200px] truncate">
                      {lesson.topic}
                    </td>
                    <td className="px-4 py-2.5 text-slate-500 capitalize">{lesson.level ?? "—"}</td>
                    <td className="px-4 py-2.5 text-slate-500">
                      {lesson.duration ? `${lesson.duration} min` : "—"}
                    </td>
                    <td className="px-4 py-2.5 text-slate-400 text-xs whitespace-nowrap">
                      {fmt(lesson.created_at)}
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
