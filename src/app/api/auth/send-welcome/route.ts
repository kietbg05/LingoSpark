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

  const { data: existing } = await admin
    .from("api_usage_logs")
    .select("id")
    .eq("user_id", user.id)
    .eq("event_type", "welcome_email_sent")
    .single();

  if (existing) {
    return NextResponse.json({ skipped: true });
  }

  const name = user.user_metadata?.full_name || user.user_metadata?.name || "";
  const result = await sendWelcomeEmail(user.email, name);

  if (result.success) {
    // Log it so we don't send again
    await admin.from("api_usage_logs").insert({
      user_id:    user.id,
      api_type:   "email",
      event_type: "welcome_email_sent",
      metadata:   { email: user.email },
    });
  }

  return NextResponse.json({ success: result.success });
}
