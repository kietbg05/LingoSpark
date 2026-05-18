"use client";

import { useEffect, useState } from "react";
import { Tag, Plus, RefreshCw, Loader2, CheckCircle, AlertCircle, X } from "lucide-react";
import { supabaseClient } from "@/lib/supabase-client";

type Coupon = {
  id: string;
  name: string | null;
  percent_off: number | null;
  amount_off: number | null;
  duration: string;
  max_redemptions: number | null;
  times_redeemed: number;
  valid: boolean;
  created: number;
};

type FormState = {
  name: string;
  percent_off: string;
  duration: "once" | "forever" | "repeating";
  max_redemptions: string;
};

export default function AdminCoupons() {
  const [coupons, setCoupons] = useState<Coupon[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [formLoading, setFormLoading] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [formSuccess, setFormSuccess] = useState<string | null>(null);
  const [form, setForm] = useState<FormState>({
    name: "",
    percent_off: "",
    duration: "once",
    max_redemptions: "",
  });

  const getSession = async () => {
    const { data } = await supabaseClient.auth.getSession();
    return data.session;
  };

  const fetchCoupons = async () => {
    setLoading(true);
    const session = await getSession();
    if (!session) { setLoading(false); return; }

    const res = await fetch("/api/admin/coupons", {
      headers: { Authorization: `Bearer ${session.access_token}` },
    });
    if (res.ok) {
      const json = await res.json();
      setCoupons(json.coupons ?? []);
    }
    setLoading(false);
  };

  useEffect(() => { void fetchCoupons(); }, []);

  const handleCreate = async () => {
    if (!form.name.trim() || !form.percent_off) {
      setFormError("Name and percent off are required.");
      return;
    }
    setFormLoading(true);
    setFormError(null);
    setFormSuccess(null);

    const session = await getSession();
    if (!session) { setFormLoading(false); return; }

    try {
      const res = await fetch("/api/admin/coupons", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({
          name: form.name,
          percent_off: form.percent_off,
          duration: form.duration,
          max_redemptions: form.max_redemptions || undefined,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? "Failed to create coupon");
      setFormSuccess(`Coupon "${json.coupon.id}" created.`);
      setForm({ name: "", percent_off: "", duration: "once", max_redemptions: "" });
      setShowForm(false);
      await fetchCoupons();
    } catch (err: any) {
      setFormError(err.message);
    } finally {
      setFormLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight">Coupons</h1>
          <p className="text-sm text-slate-500 mt-1">Manage Stripe discount coupons.</p>
        </div>
        <div className="flex gap-2">
          <button
            onClick={fetchCoupons}
            disabled={loading}
            className="flex items-center gap-1.5 px-3 py-2 bg-white border border-slate-200 hover:bg-slate-50 text-slate-600 text-xs font-semibold rounded-xl transition-colors disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
            Refresh
          </button>
          <button
            onClick={() => { setShowForm((p) => !p); setFormError(null); setFormSuccess(null); }}
            className="flex items-center gap-1.5 px-3 py-2 bg-orange-500 hover:bg-orange-600 text-white text-xs font-bold rounded-xl transition-colors"
          >
            {showForm ? <X className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
            {showForm ? "Cancel" : "New Coupon"}
          </button>
        </div>
      </div>

      {formSuccess && (
        <div className="flex items-center gap-3 bg-green-50 border border-green-200 rounded-2xl px-5 py-4">
          <CheckCircle className="w-5 h-5 text-green-500 shrink-0" />
          <p className="text-sm font-semibold text-green-700">{formSuccess}</p>
        </div>
      )}

      {/* Create form */}
      {showForm && (
        <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-6 space-y-4">
          <div className="flex items-center gap-2 mb-1">
            <Tag className="w-4 h-4 text-orange-500" />
            <span className="text-sm font-bold text-slate-700">Create Coupon</span>
          </div>

          {formError && (
            <div className="flex items-center gap-2 bg-red-50 border border-red-200 rounded-xl px-4 py-3">
              <AlertCircle className="w-4 h-4 text-red-500 shrink-0" />
              <p className="text-xs text-red-700">{formError}</p>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-500 tracking-wide mb-1.5">NAME</label>
              <input
                type="text"
                value={form.name}
                onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
                placeholder="e.g. Summer50"
                className="w-full px-4 py-2.5 border border-slate-200 rounded-xl text-sm text-slate-700 placeholder:text-slate-400 focus:border-orange-400 focus:ring-4 focus:ring-orange-400/10 focus:outline-none transition-all"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-500 tracking-wide mb-1.5">
                PERCENT OFF
              </label>
              <input
                type="number"
                min="1"
                max="100"
                value={form.percent_off}
                onChange={(e) => setForm((p) => ({ ...p, percent_off: e.target.value }))}
                placeholder="e.g. 50"
                className="w-full px-4 py-2.5 border border-slate-200 rounded-xl text-sm text-slate-700 placeholder:text-slate-400 focus:border-orange-400 focus:ring-4 focus:ring-orange-400/10 focus:outline-none transition-all"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-500 tracking-wide mb-1.5">DURATION</label>
              <select
                value={form.duration}
                onChange={(e) =>
                  setForm((p) => ({ ...p, duration: e.target.value as FormState["duration"] }))
                }
                className="w-full px-4 py-2.5 border border-slate-200 rounded-xl text-sm text-slate-700 focus:border-orange-400 focus:ring-4 focus:ring-orange-400/10 focus:outline-none transition-all bg-white"
              >
                <option value="once">Once</option>
                <option value="forever">Forever</option>
                <option value="repeating">Repeating</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-500 tracking-wide mb-1.5">
                MAX REDEMPTIONS (optional)
              </label>
              <input
                type="number"
                min="1"
                value={form.max_redemptions}
                onChange={(e) => setForm((p) => ({ ...p, max_redemptions: e.target.value }))}
                placeholder="Unlimited"
                className="w-full px-4 py-2.5 border border-slate-200 rounded-xl text-sm text-slate-700 placeholder:text-slate-400 focus:border-orange-400 focus:ring-4 focus:ring-orange-400/10 focus:outline-none transition-all"
              />
            </div>
          </div>

          <button
            onClick={handleCreate}
            disabled={formLoading}
            className="flex items-center gap-2 px-4 py-2.5 bg-orange-500 hover:bg-orange-600 disabled:opacity-50 text-white text-sm font-bold rounded-xl transition-colors"
          >
            {formLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
            {formLoading ? "Creating…" : "Create Coupon"}
          </button>
        </div>
      )}

      {/* Coupons list */}
      {loading ? (
        <div className="flex items-center justify-center py-24">
          <span className="w-8 h-8 border-2 border-orange-200 border-t-orange-500 rounded-full animate-spin" />
        </div>
      ) : coupons.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-12 text-center">
          <Tag className="w-8 h-8 text-slate-300 mx-auto mb-3" />
          <p className="text-sm text-slate-400">No coupons found in Stripe.</p>
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-100">
                  <th className="text-left px-4 py-3 text-xs font-semibold text-slate-500">COUPON</th>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-slate-500">DISCOUNT</th>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-slate-500">DURATION</th>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-slate-500">REDEMPTIONS</th>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-slate-500">STATUS</th>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-slate-500">CREATED</th>
                </tr>
              </thead>
              <tbody>
                {coupons.map((coupon) => (
                  <tr
                    key={coupon.id}
                    className="border-b border-slate-50 last:border-0 hover:bg-slate-50 transition-colors"
                  >
                    <td className="px-4 py-3">
                      <p className="font-semibold text-slate-800">{coupon.name ?? coupon.id}</p>
                      <p className="text-[10px] font-mono text-slate-400">{coupon.id}</p>
                    </td>
                    <td className="px-4 py-3 font-bold text-orange-600">
                      {coupon.percent_off != null
                        ? `${coupon.percent_off}% off`
                        : coupon.amount_off != null
                        ? `$${(coupon.amount_off / 100).toFixed(2)} off`
                        : "—"}
                    </td>
                    <td className="px-4 py-3 capitalize text-slate-600">{coupon.duration}</td>
                    <td className="px-4 py-3 text-slate-600">
                      {coupon.times_redeemed}
                      {coupon.max_redemptions != null && ` / ${coupon.max_redemptions}`}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          coupon.valid
                            ? "bg-green-50 text-green-600 border border-green-200"
                            : "bg-slate-100 text-slate-500 border border-slate-200"
                        }`}
                      >
                        {coupon.valid ? "Active" : "Inactive"}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-400">
                      {new Date(coupon.created * 1000).toLocaleDateString("en-US", {
                        month: "short",
                        day: "numeric",
                        year: "numeric",
                      })}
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
