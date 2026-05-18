import { NextResponse } from "next/server";
import { supabase } from "@/lib/supabase";

export async function POST(req: Request) {
  const authHeader = req.headers.get("authorization");
  const token = authHeader?.startsWith("Bearer ") ? authHeader.slice(7) : null;
  if (!token || !supabase) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { data: { user } } = await supabase.auth.getUser(token);
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  // Revoke all sessions for this user across all devices
  const { error } = await supabase.auth.admin.signOut(user.id, "global");
  if (error) {
    console.error("[logout-all] Error:", error);
    return NextResponse.json({ error: "Failed to logout all devices" }, { status: 500 });
  }

  console.log(`[logout-all] All sessions revoked for user=${user.id}`);
  return NextResponse.json({ success: true });
}
