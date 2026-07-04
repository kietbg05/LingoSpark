// Copyright (c) 2024-2026 Gia-Kiet Bui. All Rights Reserved. — lingospark.us
import { NextResponse } from "next/server";
import { supabase } from "@/lib/supabase";
import { getLearningProgressionDisplay } from "@/lib/learn/progression";

function getUser(req: Request) {
  if (!supabase) return null;
  const token = req.headers.get("authorization")?.replace("Bearer ", "") ?? "";
  if (!token) return null;
  return supabase.auth.getUser(token);
}

export async function GET(req: Request) {
  if (!supabase) return NextResponse.json({ error: "Service unavailable" }, { status: 503 });

  const result = await getUser(req);
  if (!result) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { data: { user } } = result;
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { data, error } = await supabase
    .from("learner_profiles")
    .select("cefr_level, onboarded_at, updated_at")
    .eq("user_id", user.id)
    .single();

  if (error && error.code !== "PGRST116") {
    // PGRST116 = no rows found, which is expected before first onboarding
    return NextResponse.json({ error: "DB error" }, { status: 500 });
  }

  return NextResponse.json({
    profile: data
      ? {
          ...data,
          levelDisplay: getLearningProgressionDisplay(data.cefr_level),
        }
      : null,
  });
}

export async function POST(req: Request) {
  if (!supabase) return NextResponse.json({ error: "Service unavailable" }, { status: 503 });

  const result = await getUser(req);
  if (!result) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { data: { user } } = result;
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const body = await req.json();
    const onboarded: boolean = body.onboarded === true;

    const { data, error } = await supabase
      .from("learner_profiles")
      .upsert(
        {
          user_id:      user.id,
          onboarded_at: onboarded ? new Date().toISOString() : undefined,
          updated_at:   new Date().toISOString(),
        },
        { onConflict: "user_id", ignoreDuplicates: false }
      )
      .select("cefr_level, onboarded_at")
      .single();

    if (error) return NextResponse.json({ error: "DB error" }, { status: 500 });
    return NextResponse.json({
      profile: data
        ? {
            ...data,
            levelDisplay: getLearningProgressionDisplay(data.cefr_level),
          }
        : null,
    });
  } catch {
    return NextResponse.json({ error: "Bad request" }, { status: 400 });
  }
}
