import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { sendWelcomeEmail } from "@/lib/email";

export async function POST() {
  const cookieStore = await cookies();
  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() { return cookieStore.getAll(); },
        setAll() {},
      },
    }
  );

  const { data: { user } } = await supabase.auth.getUser();
  if (!user?.email) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  // Check if we already sent welcome email (idempotency)
  const admin = createClient(
    process.env.SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  );

  // Atomic idempotency: write the "sent" marker FIRST. If insert fails (duplicate),
  // we know another request already handled it. This prevents the read-then-write race
  // where two concurrent requests both see existing=null and both send the email.
  const name = user.user_metadata?.full_name || user.user_metadata?.name || "";

  const { error: insertErr } = await admin.from("api_usage_logs").insert({
    user_id:    user.id,
    api_type:   "email",
    event_type: "welcome_email_sent",
    metadata:   { email: user.email },
  });

  if (insertErr) {
    // Check if it's because we already sent (existing row) vs a real error
    const { data: existing } = await admin
      .from("api_usage_logs")
      .select("id")
      .eq("user_id", user.id)
      .eq("event_type", "welcome_email_sent")
      .limit(1)
      .single();

    if (existing) {
      return NextResponse.json({ skipped: true });
    }
    return NextResponse.json({ error: insertErr.message }, { status: 500 });
  }

  const result = await sendWelcomeEmail(user.email, name);

  if (!result.success) {
    // Email sending failed — clean up the marker so a retry can succeed
    await admin
      .from("api_usage_logs")
      .delete()
      .eq("user_id", user.id)
      .eq("event_type", "welcome_email_sent");
    return NextResponse.json({ success: false, error: result.error }, { status: 500 });
  }

  return NextResponse.json({ success: true });
}
