import { supabase } from "@/lib/supabase";

export async function verifyAdmin(
  authHeader: string | null
): Promise<{ email: string; id: string } | null> {
  if (!authHeader?.startsWith("Bearer ") || !supabase) return null;

  const token = authHeader.slice(7);
  const { data: { user } } = await supabase.auth.getUser(token);
  if (!user?.email) return null;

  const adminEmails = (process.env.ADMIN_EMAILS ?? "")
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);

  if (!adminEmails.includes(user.email.toLowerCase())) return null;
  return { email: user.email, id: user.id };
}
