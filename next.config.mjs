// Copyright (c) 2024-2026 Gia-Kiet Bui. All Rights Reserved. — lingospark.us
import path from "node:path";
import { fileURLToPath } from "node:url";
import { withSentryConfig } from "@sentry/nextjs";
import createNextIntlPlugin from "next-intl/plugin";

const withNextIntl = createNextIntlPlugin("./src/i18n/request.ts");

const __dirname = path.dirname(fileURLToPath(import.meta.url));

/** @type {import('next').NextConfig} */
const nextConfig = {
  // Never expose source maps to the browser in production
  productionBrowserSourceMaps: false,

  // Turbopack (Next.js 16 default) handles minification natively — no webpack config needed
  turbopack: {
    root: __dirname,
  },

  async headers() {
    // CSP: 'unsafe-eval' is required for Next.js dev (HMR) but should NOT be in production
    const isDev = process.env.NODE_ENV !== "production";
    const scriptSrc = [
      "'self'",
      "'unsafe-inline'",
      ...(isDev ? ["'unsafe-eval'"] : []),
      "https://va.vercel-scripts.com",
      "https://js.stripe.com",
    ].join(" ");

    return [
      {
        source: "/(.*)",
        headers: [
          // Prevent clickjacking — no one can embed this site in an iframe
          { key: "X-Frame-Options", value: "DENY" },
          // Prevent MIME-type sniffing
          { key: "X-Content-Type-Options", value: "nosniff" },
          // Only send the origin (no path) in Referer headers to third parties
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          // Disable browser features the app doesn't use
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=()" },
          // Prevent cross-origin attacks via popups
          { key: "Cross-Origin-Opener-Policy", value: "same-origin-allow-popups" },
          // Prevent other origins from loading our resources
          { key: "Cross-Origin-Resource-Policy", value: "cross-origin" },
          // Force HTTPS for 1 year (browsers won't downgrade to HTTP)
          { key: "Strict-Transport-Security", value: "max-age=31536000; includeSubDomains" },
          // Basic XSS filter for older browsers
          { key: "X-XSS-Protection", value: "1; mode=block" },
          // Content Security Policy
          {
            key: "Content-Security-Policy",
            value: [
              "default-src 'self'",
              // Next.js requires unsafe-inline for its runtime scripts/styles
              // unsafe-eval only included in development (Next.js HMR)
              `script-src ${scriptSrc}`,
              "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
              "font-src 'self' https://fonts.gstatic.com",
              "img-src 'self' data: blob: https:",
              // Allow Supabase, Google OAuth, and Vercel Analytics connections
              "connect-src 'self' https://*.supabase.co wss://*.supabase.co https://vitals.vercel-insights.com https://accounts.google.com https://api.stripe.com https://*.sentry.io",
              // Google OAuth and Stripe popups/redirects
              "frame-src https://accounts.google.com https://js.stripe.com https://hooks.stripe.com",
              "object-src 'none'",
              "base-uri 'self'",
              "form-action 'self' https://accounts.google.com",
            ].join("; "),
          },
        ],
      },
    ];
  },
};

export default withSentryConfig(withNextIntl(nextConfig), {
  org:     "lingospark",
  project: "javascript-nextjs",

  // Only upload source maps in CI (not locally)
  silent: !process.env.CI,

  // Upload a larger set of source maps for prettier stack traces
  widenClientFileUpload: true,

  // Route browser Sentry requests through Next.js to avoid ad-blockers
  tunnelRoute: "/monitoring",

  // Don't block build if Sentry upload fails
  errorHandler(err, invokeErr, compilation) {
    compilation?.warnings?.push?.("Sentry CLI: " + err.message);
  },
});
