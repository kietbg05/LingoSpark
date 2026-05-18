import { supabase } from "@/lib/supabase";

export async function logAdminAction({
  adminEmail,
  action,
  resource,
  metadata = {},
  ip,
}: {
  adminEmail: string;
  action: string;
  resource?: string;
  metadata?: Record<string, unknown>;
  ip?: string | null;
}) {
  if (!supabase) return;

  supabase.from("admin_audit_logs").insert({
    admin_email: adminEmail,
    action,
    resource:    resource ?? null,
    metadata,
    ip:          ip ?? null,
  }).then(({ error }) => {
    if (error) console.error("[audit] Failed to log action:", error);
  });
}
