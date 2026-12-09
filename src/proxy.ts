// Copyright (c) 2024-2026 Gia-Kiet Bui. All Rights Reserved. — lingospark.us
import { createServerClient } from "@supabase/ssr";
import { NextRequest, NextResponse } from "next/server";
import { Ratelimit } from "@upstash/ratelimit";
import { Redis } from "@upstash/redis";

// Upstash retries 5x with exponential backoff (~4s per failed call) by default.
// Keep failures fast so an unreachable Redis never stalls a request.
const REDIS_FAST_FAIL = { retry: { retries: 1, backoff: () => 100 } };

const hasUpstash = !!(
  process.env.UPSTASH_REDIS_REST_URL &&
  process.env.UPSTASH_REDIS_REST_TOKEN
);

// Rate limit for AI generation: 15 req/hour per device
const ratelimit = hasUpstash
  ? new Ratelimit({
      redis: Redis.fromEnv(REDIS_FAST_FAIL),
      limiter: Ratelimit.slidingWindow(15, "1 h"),
      analytics: false, // background analytics writes reject unhandled when Redis is unreachable
      prefix: "lingospark",
    })
  : null;

// Strict rate limit for auth endpoints: 10 attempts/15min per IP
// Prevents brute-force and credential stuffing attacks
const authRatelimit = hasUpstash
  ? new Ratelimit({
      redis: Redis.fromEnv(REDIS_FAST_FAIL),
      limiter: Ratelimit.slidingWindow(10, "15 m"),
      analytics: false, // background analytics writes reject unhandled when Redis is unreachable
      prefix: "lingospark:auth",
    })
  : null;

export async function proxy(req: NextRequest) {
  /* ── 0. Admin route guard ────────────────────────────────────── */
  // The layout also checks, but this edge guard blocks unauthenticated requests early.
  if (req.nextUrl.pathname.startsWith("/admin")) {
    const supabaseUrl  = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const supabaseAnon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    if (supabaseUrl && supabaseAnon) {
      try {
        const supabase = createServerClient(supabaseUrl, supabaseAnon, {
          cookies: {
            getAll() { return req.cookies.getAll(); },
            setAll() {},
          },
        });
        const { data: { user } } = await supabase.auth.getUser();
        if (!user) {
          return NextResponse.redirect(new URL("/", req.url));
        }
        // Email check against ADMIN_EMAILS
        const adminEmails = (process.env.ADMIN_EMAILS ?? "")
          .split(",").map((e) => e.trim().toLowerCase()).filter(Boolean);
        if (!adminEmails.includes((user.email ?? "").toLowerCase())) {
          return NextResponse.redirect(new URL("/", req.url));
        }
      } catch {
        return NextResponse.redirect(new URL("/", req.url));
      }
    }
  }

  /* ── 1. Supabase session refresh (tất cả các route) ─────────── */
  // Tự động gia hạn JWT token hết hạn, lưu lại vào cookie
  let response = NextResponse.next({ request: req });

  const supabaseUrl  = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseAnon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (supabaseUrl && supabaseAnon) {
    try {
      const supabase = createServerClient(supabaseUrl, supabaseAnon, {
        cookies: {
          getAll() {
            return req.cookies.getAll();
          },
          setAll(cookiesToSet) {
            cookiesToSet.forEach(({ name, value }) => req.cookies.set(name, value));
            response = NextResponse.next({ request: req });
            cookiesToSet.forEach(({ name, value, options }) =>
              response.cookies.set(name, value, options)
            );
          },
        },
      });

      // Refreshes the token nếu sắp hết hạn
      await supabase.auth.getUser();
    } catch {
      // Non-fatal: session refresh failed, continue without crashing all routes
    }
  }

  /* ── 2. Auth route rate limiting ────────────────────────────── */
  // Protect against brute-force login and credential stuffing
  if (authRatelimit && req.nextUrl.pathname.startsWith("/auth/")) {
    const ip =
      req.headers.get("x-forwarded-for")?.split(",")[0].trim() ??
      req.headers.get("x-real-ip") ??
      "anonymous";

    // Fail-open: if Redis is unreachable, skip rate limiting instead of crashing the route.
    const authRl = await authRatelimit.limit(`ip:${ip}`).catch((err) => {
      console.error("Auth rate limiter unavailable, skipping:", err);
      return null;
    });
    if (authRl && !authRl.success) {
      const retryAfter = Math.ceil((authRl.reset - Date.now()) / 1000);
      return NextResponse.json(
        { error: "Too many attempts. Please wait before trying again." },
        { status: 429, headers: { "Retry-After": String(retryAfter) } }
      );
    }
  }

  /* ── 3. Rate limit (chỉ /api/generate) ──────────────────────── */
  if (req.nextUrl.pathname !== "/api/generate") {
    return response;
  }

  if (!ratelimit) return response;

  const existingDeviceId = req.cookies.get("device-id")?.value;
  const deviceId = existingDeviceId || crypto.randomUUID();

  // Fail-open: if Redis is unreachable, skip rate limiting instead of crashing the route.
  const rl = await ratelimit.limit(deviceId).catch((err) => {
    console.error("Rate limiter unavailable, skipping:", err);
    return null;
  });

  if (rl && !rl.success) {
    const { remaining, reset } = rl;
    const retryAfterSeconds = Math.ceil((reset - Date.now()) / 1000);
    return NextResponse.json(
      { error: "You're generating too fast! Please wait a moment and try again." },
      {
        status: 429,
        headers: {
          "Retry-After": String(retryAfterSeconds),
          "X-RateLimit-Remaining": String(remaining),
        },
      }
    );
  }

  if (!existingDeviceId) {
    response.cookies.set("device-id", deviceId, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      maxAge: 60 * 60 * 24 * 365,
      path: "/",
    });
  }

  if (rl) response.headers.set("X-RateLimit-Remaining", String(rl.remaining));
  return response;
}

export const config = {
  matcher: [
    // Áp dụng cho tất cả route, trừ static files và images
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
