// Email sending via Resend (resend.com — free tier: 3,000 emails/month)
// Requires RESEND_API_KEY environment variable

const RESEND_API_KEY = process.env.RESEND_API_KEY;
const FROM = "LingoSpark <support@lingospark.us>";

interface EmailResult {
  success: boolean;
  error?: string;
}

async function sendEmail(to: string, subject: string, html: string): Promise<EmailResult> {
  if (!RESEND_API_KEY) {
    console.warn("[email] RESEND_API_KEY not set — skipping email");
    return { success: false, error: "RESEND_API_KEY not configured" };
  }

  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${RESEND_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ from: FROM, to, subject, html }),
    });

    if (!res.ok) {
      const err = await res.text();
      console.error("[email] Resend error:", err);
      return { success: false, error: err };
    }

    return { success: true };
  } catch (err: any) {
    console.error("[email] Send failed:", err);
    return { success: false, error: err.message };
  }
}

export async function sendWelcomeEmail(to: string, name: string): Promise<EmailResult> {
  const displayName = name || to.split("@")[0];
  return sendEmail(
    to,
    "Welcome to LingoSpark! 🎉",
    `<!DOCTYPE html>
<html>
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width"></head>
<body style="margin:0;padding:0;background:#f8fafc;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;">
  <div style="max-width:560px;margin:40px auto;background:#fff;border-radius:16px;border:1px solid #e2e8f0;overflow:hidden;">
    <div style="background:#09090b;padding:28px 32px;text-align:center;">
      <div style="display:inline-flex;align-items:center;gap:8px;">
        <div style="width:28px;height:28px;background:#f97316;border-radius:8px;display:inline-flex;align-items:center;justify-content:center;">
          <span style="color:white;font-size:14px;">✦</span>
        </div>
        <span style="color:white;font-weight:700;font-size:16px;">LingoSpark</span>
      </div>
    </div>
    <div style="padding:36px 32px;">
      <h1 style="margin:0 0 8px;font-size:22px;font-weight:800;color:#0f172a;">Welcome, ${displayName}! 👋</h1>
      <p style="color:#64748b;font-size:14px;line-height:1.6;margin:0 0 24px;">
        You now have <strong>4 free lessons per month</strong> to generate complete ESL lesson plans in seconds.
      </p>
      <div style="background:#fff7ed;border:1px solid #fed7aa;border-radius:12px;padding:20px;margin-bottom:24px;">
        <p style="margin:0 0 12px;font-weight:700;color:#9a3412;font-size:13px;text-transform:uppercase;letter-spacing:0.05em;">What you can do</p>
        <ul style="margin:0;padding:0 0 0 16px;color:#431407;font-size:14px;line-height:1.8;">
          <li>Generate lesson plans from any topic in under 10 seconds</li>
          <li>Paste a news article URL and get a discussion plan instantly</li>
          <li>Share lessons with students via QR code or link</li>
          <li>Edit any content directly in the browser</li>
        </ul>
      </div>
      <a href="https://lingospark.us" style="display:block;text-align:center;background:#f97316;color:white;text-decoration:none;font-weight:700;font-size:14px;padding:14px 24px;border-radius:12px;margin-bottom:20px;">
        Generate your first lesson →
      </a>
      <p style="color:#94a3b8;font-size:12px;text-align:center;margin:0;">
        Need help? Reply to this email — we respond within 24h.
      </p>
    </div>
    <div style="border-top:1px solid #f1f5f9;padding:20px 32px;text-align:center;">
      <p style="color:#94a3b8;font-size:11px;margin:0;">
        © 2026 LingoSpark · <a href="https://lingospark.us/privacy" style="color:#94a3b8;">Privacy Policy</a> · <a href="https://lingospark.us/terms" style="color:#94a3b8;">Terms</a>
      </p>
    </div>
  </div>
</body>
</html>`
  );
}

export async function sendLessonsResetEmail(to: string, name: string): Promise<EmailResult> {
  const displayName = name || to.split("@")[0];
  return sendEmail(
    to,
    "Your LingoSpark lessons just reset 🔄",
    `<!DOCTYPE html>
<html>
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width"></head>
<body style="margin:0;padding:0;background:#f8fafc;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;">
  <div style="max-width:560px;margin:40px auto;background:#fff;border-radius:16px;border:1px solid #e2e8f0;overflow:hidden;">
    <div style="background:#09090b;padding:28px 32px;text-align:center;">
      <div style="display:inline-flex;align-items:center;gap:8px;">
        <div style="width:28px;height:28px;background:#f97316;border-radius:8px;display:inline-flex;align-items:center;justify-content:center;">
          <span style="color:white;font-size:14px;">✦</span>
        </div>
        <span style="color:white;font-weight:700;font-size:16px;">LingoSpark</span>
      </div>
    </div>
    <div style="padding:36px 32px;">
      <h1 style="margin:0 0 8px;font-size:22px;font-weight:800;color:#0f172a;">Your lessons just reset, ${displayName}! 🎉</h1>
      <p style="color:#64748b;font-size:14px;line-height:1.6;margin:0 0 24px;">
        Your <strong>4 free lessons</strong> for this month are ready to use. Go generate something great!
      </p>
      <a href="https://lingospark.us" style="display:block;text-align:center;background:#f97316;color:white;text-decoration:none;font-weight:700;font-size:14px;padding:14px 24px;border-radius:12px;margin-bottom:20px;">
        Generate a lesson now →
      </a>
      <p style="color:#94a3b8;font-size:12px;text-align:center;margin:0;">
        Want unlimited lessons? <a href="https://lingospark.us" style="color:#f97316;font-weight:600;">Upgrade to Pro for $4.99/month →</a>
      </p>
    </div>
    <div style="border-top:1px solid #f1f5f9;padding:20px 32px;text-align:center;">
      <p style="color:#94a3b8;font-size:11px;margin:0;">
        © 2026 LingoSpark · <a href="https://lingospark.us/privacy" style="color:#94a3b8;">Privacy Policy</a>
      </p>
    </div>
  </div>
</body>
</html>`
  );
}
