import { NextResponse } from "next/server";
import { createHash } from "crypto";

// HaveIBeenPwned k-anonymity API
// Password is hashed locally — only first 5 chars of SHA1 sent to HIBP
// Safe: HIBP never receives full password or hash
export async function POST(req: Request) {
  try {
    const { password } = await req.json();
    if (!password || typeof password !== "string") {
      return NextResponse.json({ breached: false });
    }

    // SHA1 hash of the password
    const hash    = createHash("sha1").update(password).digest("hex").toUpperCase();
    const prefix  = hash.slice(0, 5);
    const suffix  = hash.slice(5);

    // Query HIBP with only the first 5 chars (k-anonymity model)
    // Timeout: 5s — don't block signup waiting on slow external service
    const res = await fetch(`https://api.pwnedpasswords.com/range/${prefix}`, {
      headers: { "Add-Padding": "true" }, // prevents traffic analysis
      signal: AbortSignal.timeout(5000),
    });

    if (!res.ok) {
      // If HIBP is down, don't block signup — fail open
      return NextResponse.json({ breached: false });
    }

    const text    = await res.text();
    const lines   = text.split("\n");
    const matched = lines.find(line => line.startsWith(suffix));

    if (matched) {
      const count = parseInt(matched.split(":")[1] ?? "0", 10);
      return NextResponse.json({ breached: true, count });
    }

    return NextResponse.json({ breached: false });
  } catch {
    // Fail open — don't block signup if HIBP check fails
    return NextResponse.json({ breached: false });
  }
}
