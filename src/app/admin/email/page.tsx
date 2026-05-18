"use client";

import { useState } from "react";
import { Mail, Send, Users, Eye, CheckCircle, AlertCircle, Loader2 } from "lucide-react";
import { supabaseClient } from "@/lib/supabase-client";

type Audience = "all" | "pro" | "free";

// Renders preview lines safely without dangerouslySetInnerHTML
function PreviewBody({ body }: { body: string }) {
  const lines = body.split("\n");
  return (
    <div className="text-slate-700 leading-relaxed space-y-3">
      {lines.map((line, i) => (
        <p key={i} className="text-sm">
          {line || <span>&nbsp;</span>}
        </p>
      ))}
    </div>
  );
}

export default function AdminEmailBlast() {
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [audience, setAudience] = useState<Audience>("all");
  const [showPreview, setShowPreview] = useState(false);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<{ sent: number } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [confirmed, setConfirmed] = useState(false);

  const audienceOptions: { value: Audience; label: string; desc: string }[] = [
    { value: "all",  label: "All users",      desc: "Everyone signed up" },
    { value: "pro",  label: "Pro users only",  desc: "Active subscribers" },
    { value: "free", label: "Free users only", desc: "Non-subscribers" },
  ];

  const handleSend = async () => {
    if (!subject.trim() || !body.trim()) {
      setError("Subject and body are required.");
      return;
    }
    if (!confirmed) {
      setError("Please confirm you want to send this email.");
      return;
    }

    setLoading(true);
    setError(null);
    setResult(null);

    const { data } = await supabaseClient.auth.getSession();
    const session = data.session;
    if (!session) { setError("Not authenticated"); setLoading(false); return; }

    try {
      const res = await fetch("/api/admin/email-blast", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({ subject, body, audience }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? "Send failed");
      setResult(json);
      setConfirmed(false);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight">Email Blast</h1>
        <p className="text-sm text-slate-500 mt-1">Send a message to your users via Resend.</p>
      </div>

      {result && (
        <div className="flex items-center gap-3 bg-green-50 border border-green-200 rounded-2xl px-5 py-4">
          <CheckCircle className="w-5 h-5 text-green-500 shrink-0" />
          <p className="text-sm font-semibold text-green-700">
            Sent to {result.sent} recipient{result.sent !== 1 ? "s" : ""} successfully.
          </p>
        </div>
      )}

      {error && (
        <div className="flex items-center gap-3 bg-red-50 border border-red-200 rounded-2xl px-5 py-4">
          <AlertCircle className="w-5 h-5 text-red-500 shrink-0" />
          <p className="text-sm text-red-700">{error}</p>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Compose form */}
        <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-6 space-y-5">
          <div className="flex items-center gap-2 mb-1">
            <Mail className="w-4 h-4 text-orange-500" />
            <span className="text-sm font-bold text-slate-700">Compose</span>
          </div>

          {/* Audience */}
          <div>
            <label className="block text-xs font-semibold text-slate-500 tracking-wide mb-2">
              <Users className="inline w-3.5 h-3.5 mr-1" />
              AUDIENCE
            </label>
            <div className="flex flex-col gap-2">
              {audienceOptions.map((opt) => (
                <button
                  key={opt.value}
                  onClick={() => setAudience(opt.value)}
                  className={`flex items-start gap-3 px-4 py-3 rounded-xl border text-left transition-colors ${
                    audience === opt.value
                      ? "border-orange-300 bg-orange-50"
                      : "border-slate-200 hover:bg-slate-50"
                  }`}
                >
                  <div
                    className={`w-4 h-4 mt-0.5 rounded-full border-2 shrink-0 flex items-center justify-center ${
                      audience === opt.value ? "border-orange-500 bg-orange-500" : "border-slate-300"
                    }`}
                  >
                    {audience === opt.value && <div className="w-1.5 h-1.5 rounded-full bg-white" />}
                  </div>
                  <div>
                    <p
                      className={`text-sm font-semibold ${
                        audience === opt.value ? "text-orange-700" : "text-slate-700"
                      }`}
                    >
                      {opt.label}
                    </p>
                    <p className="text-xs text-slate-400">{opt.desc}</p>
                  </div>
                </button>
              ))}
            </div>
          </div>

          {/* Subject */}
          <div>
            <label className="block text-xs font-semibold text-slate-500 tracking-wide mb-1.5">
              SUBJECT
            </label>
            <input
              type="text"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="Your email subject…"
              className="w-full px-4 py-2.5 bg-white border border-slate-200 rounded-xl text-sm text-slate-700 placeholder:text-slate-400 focus:border-orange-400 focus:ring-4 focus:ring-orange-400/10 focus:outline-none transition-all"
            />
          </div>

          {/* Body */}
          <div>
            <label className="block text-xs font-semibold text-slate-500 tracking-wide mb-1.5">
              BODY
            </label>
            <textarea
              value={body}
              onChange={(e) => setBody(e.target.value)}
              placeholder="Write your message here. Each new line becomes a paragraph."
              rows={8}
              className="w-full px-4 py-3 bg-white border border-slate-200 rounded-xl text-sm text-slate-700 placeholder:text-slate-400 focus:border-orange-400 focus:ring-4 focus:ring-orange-400/10 focus:outline-none transition-all resize-none"
            />
          </div>

          {/* Confirm */}
          <label className="flex items-center gap-3 cursor-pointer select-none">
            <button
              type="button"
              onClick={() => setConfirmed((p) => !p)}
              className={`w-5 h-5 rounded border-2 flex items-center justify-center transition-colors shrink-0 ${
                confirmed ? "bg-orange-500 border-orange-500" : "border-slate-300"
              }`}
            >
              {confirmed && <CheckCircle className="w-3.5 h-3.5 text-white" />}
            </button>
            <span className="text-sm text-slate-600">
              I confirm I want to send this email to{" "}
              <span className="font-semibold text-slate-800">
                {audience === "all" ? "all users" : audience === "pro" ? "Pro users" : "Free users"}
              </span>
            </span>
          </label>

          <div className="flex gap-3">
            <button
              onClick={() => setShowPreview((p) => !p)}
              className="flex items-center gap-2 px-4 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 text-sm font-semibold rounded-xl transition-colors"
            >
              <Eye className="w-4 h-4" />
              {showPreview ? "Hide" : "Preview"}
            </button>
            <button
              onClick={handleSend}
              disabled={loading || !subject || !body || !confirmed}
              className="flex-1 flex items-center justify-center gap-2 px-4 py-2.5 bg-orange-500 hover:bg-orange-600 disabled:opacity-50 disabled:cursor-not-allowed text-white text-sm font-bold rounded-xl transition-colors"
            >
              {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
              {loading ? "Sending…" : "Send Email"}
            </button>
          </div>
        </div>

        {/* Preview */}
        <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-6">
          <div className="flex items-center gap-2 mb-4">
            <Eye className="w-4 h-4 text-orange-500" />
            <span className="text-sm font-bold text-slate-700">Email Preview</span>
          </div>
          {showPreview && (subject || body) ? (
            <div className="rounded-xl border border-slate-200 overflow-hidden text-sm">
              <div className="bg-zinc-900 px-5 py-4 text-center">
                <span className="text-white font-bold text-base">&#x2726; LingoSpark</span>
              </div>
              <div className="p-6 bg-white">
                {subject && (
                  <p className="text-xs font-semibold text-slate-500 tracking-wide mb-3">
                    SUBJECT: {subject}
                  </p>
                )}
                <PreviewBody body={body} />
                <hr className="border-slate-100 my-4" />
                <p className="text-[11px] text-slate-400 text-center">
                  &copy; 2025 LingoSpark &middot; lingospark.us
                </p>
              </div>
            </div>
          ) : (
            <div className="flex items-center justify-center h-48 text-sm text-slate-400 border border-dashed border-slate-200 rounded-xl">
              Click &ldquo;Preview&rdquo; after writing your email
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
