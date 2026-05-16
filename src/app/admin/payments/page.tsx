"use client";

import { useEffect, useState, useCallback } from "react";
import {
  CreditCard, ExternalLink, FileText, ChevronRight,
  CheckCircle, XCircle, Clock,
} from "lucide-react";
import { supabaseClient } from "@/lib/supabase-client";

type Payment = {
  id: string;
  amount: number;
  currency: string;
  status: string | null;
  created: number;
  customer_email: string;
  customer_id: string;
  description: string;
  invoice_pdf: string | null;
  hosted_invoice_url: string | null;
  period_start: number;
  period_end: number;
};

function fmt(ts: number) {
  return new Date(ts * 1000).toLocaleDateString("en-US", {
    month: "short", day: "numeric", year: "numeric",
  });
}

function StatusIcon({ status }: { status: string | null }) {
  if (status === "paid")   return <CheckCircle className="w-4 h-4 text-green-500" />;
  if (status === "void" || status === "uncollectible") return <XCircle className="w-4 h-4 text-red-400" />;
  return <Clock className="w-4 h-4 text-slate-400" />;
}

function StatusBadge({ status }: { status: string | null }) {
  const s = status ?? "unknown";
  const cfg: Record<string, string> = {
    paid:          "bg-green-50 text-green-600 border-green-100",
    open:          "bg-blue-50 text-blue-600 border-blue-100",
    void:          "bg-slate-100 text-slate-500 border-slate-200",
    uncollectible: "bg-red-50 text-red-500 border-red-100",
    draft:         "bg-yellow-50 text-yellow-600 border-yellow-100",
  };
  return (
    <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold border capitalize ${cfg[s] ?? cfg.void}`}>
      <StatusIcon status={s} />
      {s}
    </span>
  );
}

export default function AdminPayments() {
  const [payments, setPayments] = useState<Payment[]>([]);
  const [loading, setLoading]   = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [hasMore, setHasMore]   = useState(false);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [error, setError]       = useState<string | null>(null);
  const [token, setToken]       = useState<string | null>(null);

  const fetchPayments = useCallback(async (cursor?: string, tok?: string) => {
    const accessToken = tok ?? token;
    if (!accessToken) return;

    const url = `/api/admin/payments?limit=25${cursor ? `&cursor=${cursor}` : ""}`;
    const res = await fetch(url, {
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    if (!res.ok) { setError("Failed to load payments"); return; }
    const data = await res.json();
    return data;
  }, [token]);

  useEffect(() => {
    void (async () => {
      const { data } = await supabaseClient.auth.getSession();
      const session = data.session;
      if (!session) return;
      setToken(session.access_token);
      const fetched = await fetchPayments(undefined, session.access_token);
      if (fetched) {
        setPayments(fetched.payments);
        setHasMore(fetched.has_more);
        setNextCursor(fetched.next_cursor);
      }
      setLoading(false);
    })();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const loadMore = async () => {
    if (!nextCursor || !hasMore) return;
    setLoadingMore(true);
    const data = await fetchPayments(nextCursor);
    if (data) {
      setPayments((p) => [...p, ...data.payments]);
      setHasMore(data.has_more);
      setNextCursor(data.next_cursor);
    }
    setLoadingMore(false);
  };

  const totalRevenue = payments
    .filter((p) => p.status === "paid")
    .reduce((sum, p) => sum + p.amount, 0);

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

  return (
    <div className="space-y-5">
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight">Payments</h1>
          <p className="text-sm text-slate-500 mt-1">
            {payments.length} invoices shown · paid total{" "}
            <span className="font-semibold text-green-600">${(totalRevenue / 100).toFixed(2)}</span>
          </p>
        </div>
        <a
          href="https://dashboard.stripe.com/payments"
          target="_blank"
          rel="noopener noreferrer"
          className="flex items-center gap-1.5 px-4 py-2 bg-zinc-900 hover:bg-zinc-800 text-white text-xs font-semibold rounded-xl transition-colors"
        >
          Open Stripe <ExternalLink className="w-3.5 h-3.5" />
        </a>
      </div>

      {payments.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-16 text-center">
          <CreditCard className="w-10 h-10 text-slate-200 mx-auto mb-3" />
          <p className="text-sm text-slate-400">No invoices found.</p>
        </div>
      ) : (
        <>
          <div className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-slate-100 bg-slate-50">
                    <th className="text-left px-4 py-3 text-xs font-semibold text-slate-500 tracking-wide">DATE</th>
                    <th className="text-left px-4 py-3 text-xs font-semibold text-slate-500 tracking-wide">CUSTOMER</th>
                    <th className="text-left px-4 py-3 text-xs font-semibold text-slate-500 tracking-wide">DESCRIPTION</th>
                    <th className="text-left px-4 py-3 text-xs font-semibold text-slate-500 tracking-wide">STATUS</th>
                    <th className="text-right px-4 py-3 text-xs font-semibold text-slate-500 tracking-wide">AMOUNT</th>
                    <th className="px-4 py-3" />
                  </tr>
                </thead>
                <tbody>
                  {payments.map((p) => (
                    <tr key={p.id} className="border-b border-slate-50 last:border-0 hover:bg-slate-50 transition-colors">
                      <td className="px-4 py-3 text-xs text-slate-500 whitespace-nowrap">{fmt(p.created)}</td>
                      <td className="px-4 py-3">
                        <span className="font-medium text-slate-800 truncate max-w-[180px] block">{p.customer_email}</span>
                        <a
                          href={`https://dashboard.stripe.com/customers/${p.customer_id}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-[10px] text-slate-400 hover:text-orange-500 font-mono transition-colors"
                        >
                          {p.customer_id.slice(0, 14)}…
                        </a>
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-500 max-w-[200px] truncate">{p.description}</td>
                      <td className="px-4 py-3"><StatusBadge status={p.status} /></td>
                      <td className="px-4 py-3 text-right">
                        <span className={`font-bold text-sm ${p.status === "paid" ? "text-green-600" : "text-slate-400"}`}>
                          ${(p.amount / 100).toFixed(2)}
                        </span>
                        <span className="text-[10px] text-slate-400 ml-1 uppercase">{p.currency}</span>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-1">
                          {p.invoice_pdf && (
                            <a
                              href={p.invoice_pdf}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="p-1.5 text-slate-300 hover:text-orange-500 transition-colors"
                              title="Download PDF"
                            >
                              <FileText className="w-3.5 h-3.5" />
                            </a>
                          )}
                          {p.hosted_invoice_url && (
                            <a
                              href={p.hosted_invoice_url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="p-1.5 text-slate-300 hover:text-orange-500 transition-colors"
                              title="View invoice"
                            >
                              <ExternalLink className="w-3.5 h-3.5" />
                            </a>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {hasMore && (
              <div className="px-4 py-3 border-t border-slate-50 flex justify-center">
                <button
                  onClick={loadMore}
                  disabled={loadingMore}
                  className="flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-xl transition-colors disabled:opacity-50"
                >
                  {loadingMore ? (
                    <span className="w-3.5 h-3.5 border-2 border-slate-300 border-t-slate-600 rounded-full animate-spin" />
                  ) : (
                    <ChevronRight className="w-3.5 h-3.5" />
                  )}
                  Load more
                </button>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}
