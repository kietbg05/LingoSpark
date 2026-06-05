import { createClient } from "@supabase/supabase-js";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { getStripe } from "@/lib/stripe";

export async function DELETE() {
  // 1. Verify the requester is authenticated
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
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  // 2. Use service role to delete all user data, then the auth account
  const admin = createClient(
    process.env.SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  );

  // Cancel active Stripe subscription before deleting the row
  const { data: sub } = await admin
    .from("subscriptions")
    .select("stripe_subscription_id, status")
    .eq("user_id", user.id)
    .single();

  if (sub?.stripe_subscription_id && sub.status === "active") {
    try {
      await getStripe().subscriptions.cancel(sub.stripe_subscription_id);
    } catch (err) {
      console.error("Failed to cancel Stripe subscription:", err);
      // Non-fatal: still proceed with account deletion
    }
  }

  // GDPR: every delete must succeed or we don't delete the auth account
  const tables = [
    { table: "user_lessons",      col: "user_id" },
    { table: "usage",             col: "user_id" },
    { table: "subscriptions",     col: "user_id" },
    { table: "api_usage_logs",    col: "user_id" },
    { table: "anomaly_flags",     col: "user_id" },
    { table: "admin_audit_logs",  col: "target_user_id" },
  ];
  const results = await Promise.allSettled(
    tables.map(({ table, col }) => admin.from(table).delete().eq(col, user.id))
  );
  const failures = results
    .map((r, i) => ({ r, name: tables[i].table }))
    .filter(({ r }) => r.status === "rejected" || (r.status === "fulfilled" && (r.value as any).error));

  if (failures.length > 0) {
    console.error(`[delete-account] PII deletion failed for user=${user.id}:`, failures.map(f => f.name));
    // Do NOT proceed with auth.deleteUser — leaving orphaned PII would violate GDPR
    return NextResponse.json(
      { error: "Failed to delete all account data. Please contact support." },
      { status: 500 }
    );
  }

  const { error } = await admin.auth.admin.deleteUser(user.id);
  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ success: true });
}
