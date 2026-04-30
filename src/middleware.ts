import { NextRequest, NextResponse } from "next/server";
import { Ratelimit } from "@upstash/ratelimit";
import { Redis } from "@upstash/redis";

// Initialize Upstash rate limiter
// 10 requests per 60-second sliding window, per device
const ratelimit = new Ratelimit({
  redis: Redis.fromEnv(),
  limiter: Ratelimit.slidingWindow(10, "60 s"),
  analytics: true,
  prefix: "clubspark:ratelimit",
});

export async function middleware(req: NextRequest) {
  // Only rate-limit the AI generation endpoint
  if (req.nextUrl.pathname !== "/api/generate") {
    return NextResponse.next();
  }

  // --- Device-based identifier (classroom-friendly) ---
  // Use a persistent device-id cookie instead of IP so that
  // 30+ students on the same Wi-Fi don't block each other.
  const existingDeviceId = req.cookies.get("device-id")?.value;
  const deviceId = existingDeviceId || crypto.randomUUID();

  const { success, remaining, reset } = await ratelimit.limit(deviceId);

  if (!success) {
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

  // If the request is allowed, continue — and set the cookie if it's new
  const response = NextResponse.next();

  if (!existingDeviceId) {
    response.cookies.set("device-id", deviceId, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      maxAge: 60 * 60 * 24 * 365, // 1 year
      path: "/",
    });
  }

  // Always pass remaining limit info in headers
  response.headers.set("X-RateLimit-Remaining", String(remaining));

  return response;
}

export const config = {
  matcher: "/api/:path*",
};
