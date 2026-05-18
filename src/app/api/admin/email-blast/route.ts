import { NextResponse } from "next/server";
import { verifyAdmin } from "@/lib/admin";
import { supabase } from "@/lib/supabase";

const RESEND_API_KEY = process.env.RESEND_API_KEY;

// Defense-in-depth: cap recipients per blast + rate-limit blasts per admin per day.
// If admin account is compromised, attacker still cannot spam unlimited users.
const MAX_RECIPIENTS_PER_BLAST = 1000;
const MAX_BLASTS_PER_DAY        = 3;

export async function POST(req: Request) {
  const admin = await verifyAdmin(req.headers.get("authorization"));
  if (!admin) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  if (!supabase) return NextResponse.json({ error: "DB not configured" }, { status: 500 });

  // Rate limit: check how many blasts this admin sent in the last 24h
  const since = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
  const { count: recentBlasts } = await supabase
    .from("admin_audit_logs")
    .select("id", { count: "exact", head: true })
    .eq("admin_email", admin.email)
    .eq("action", "email_blast")
    .gte("created_at", since);

  if ((recentBlasts ?? 0) >= MAX_BLASTS_PER_DAY) {
    return NextResponse.json(
      { error: `Rate limit: max ${MAX_BLASTS_PER_DAY} blasts per 24h. Try again tomorrow.` },
      { status: 429 }
    );
  }

  const { subject, body, audience } = await req.json();
  if (!subject || !body) return NextResponse.json({ error: "Missing subject or body" }, { status: 400 });

  const { data: { users: authUsers } } = await supabase.auth.admin.listUsers({ perPage: 1000 });

  let targets = authUsers ?? [];

  if (audience === "pro") {
    const { data: subs } = await supabase.from("subscriptions").select("user_id").eq("status", "active");
    const proIds = new Set((subs ?? []).map((s: { user_id: string }) => s.user_id));
    targets = targets.filter((u) => proIds.has(u.id));
  } else if (audience === "free") {
    const { data: subs } = await supabase.from("subscriptions").select("user_id").eq("status", "active");
    const proIds = new Set((subs ?? []).map((s: { user_id: string }) => s.user_id));
    targets = targets.filter((u) => !proIds.has(u.id));
  }

  const emails = (targets.map((u) => u.email).filter(Boolean) as string[])
    .slice(0, MAX_RECIPIENTS_PER_BLAST);

  if (emails.length === 0) return NextResponse.json({ sent: 0 });

  // XSS protection: escape HTML entities in admin-provided body before rendering
  const escapeHtml = (s: string) =>
    s.replace(/&/g, "&amp;")
     .replace(/</g, "&lt;")
     .replace(/>/g, "&gt;")
     .replace(/"/g, "&quot;")
     .replace(/'/g, "&#x27;");

  const html = `<!DOCTYPE html><html><body style="font-family:-apple-system,sans-serif;max-width:560px;margin:40px auto;color:#1e293b;">
    <div style="background:#09090b;padding:24px;border-radius:12px 12px 0 0;text-align:center;">
      <span style="color:white;font-weight:700;font-size:16px;">&#x2726; LingoSpark</span>
    </div>
    <div style="background:#fff;border:1px solid #e2e8f0;border-top:none;padding:32px;border-radius:0 0 12px 12px;">
      ${body.split("\n").map((line: string) => `<p style="margin:0 0 16px;line-height:1.6;">${escapeHtml(line)}</p>`).join("")}
      <hr style="border:none;border-top:1px solid #f1f5f9;margin:24px 0;">
      <p style="color:#94a3b8;font-size:11px;">&#xA9; 2026 LingoSpark &middot; <a href="https://lingospark.us">lingospark.us</a></p>
    </div>
  </body></html>`;

  let sent = 0;
  for (let i = 0; i < emails.length; i += 50) {
    const batch = emails.slice(i, i + 50);
    await Promise.allSettled(
      batch.map((email) =>
        fetch("https://api.resend.com/emails", {
          method: "POST",
          headers: {
            Authorization: `Bearer ${RESEND_API_KEY}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            from: "LingoSpark <support@lingospark.us>",
            to: email,
            subject,
            html,
          }),
        })
      )
    );
    sent += batch.length;
  }

  await supabase.from("admin_audit_logs").insert({
    admin_email: admin.email,
    action: "email_blast",
    metadata: { subject, audience, recipient_count: sent },
  });

  return NextResponse.json({ sent });
}
