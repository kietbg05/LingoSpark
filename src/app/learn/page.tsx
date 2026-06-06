// Copyright (c) 2024-2026 Gia-Kiet Bui. All Rights Reserved. — lingospark.us
// Entry point — checks auth + profile, then routes to the right sub-page.
"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { Sparkles } from "lucide-react";
import { supabaseClient } from "@/lib/supabase-client";

export default function LearnPage() {
  const router = useRouter();

  useEffect(() => {
    supabaseClient.auth.getSession().then(async ({ data: { session } }) => {
      if (!session) {
        router.replace("/learn/landing");
        return;
      }

      const res = await fetch("/api/learn/profile", {
        headers: { Authorization: `Bearer ${session.access_token}` },
      });

      if (!res.ok) {
        router.replace("/learn/onboarding");
        return;
      }

      const { profile } = await res.json();

      if (!profile || !profile.onboarded_at) {
        router.replace("/learn/onboarding");
      } else {
        router.replace("/learn/assessment");
      }
    });
  }, [router]);

  return (
    <div className="min-h-screen bg-slate-50 flex items-center justify-center">
      <div className="flex flex-col items-center gap-3">
        <div className="w-10 h-10 rounded-2xl bg-blue-500/10 border border-blue-500/20 flex items-center justify-center">
          <Sparkles className="w-5 h-5 text-blue-400 animate-pulse" />
        </div>
        <p className="text-sm text-slate-400">Loading…</p>
      </div>
    </div>
  );
}
