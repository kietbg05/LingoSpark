import { Ratelimit } from "@upstash/ratelimit";
import { Redis } from "@upstash/redis";

// Upstash retries 5x with exponential backoff (~4s per failed call) by default.
// Keep failures fast so an unreachable Redis never stalls a request.
const REDIS_FAST_FAIL = { retry: { retries: 1, backoff: () => 100 } };

// No-op when Upstash env vars are not configured (local dev without Redis)
const hasUpstash = !!(
  process.env.UPSTASH_REDIS_REST_URL &&
  process.env.UPSTASH_REDIS_REST_TOKEN
);

export const ratelimit = hasUpstash
  ? new Ratelimit({
      redis: Redis.fromEnv(REDIS_FAST_FAIL),
      // 15 generations per IP per hour — generous for real teachers, blocks abuse
      limiter: Ratelimit.slidingWindow(15, "1 h"),
      analytics: false, // background analytics writes reject unhandled when Redis is unreachable
      prefix: "lingospark",
    })
  : null;
