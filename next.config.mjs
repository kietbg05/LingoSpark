// Copyright (c) 2024-2026 Gia-Kiet Bui. All Rights Reserved. — lingospark.us
/** @type {import('next').NextConfig} */
const nextConfig = {
  // Never expose source maps to the browser in production
  productionBrowserSourceMaps: false,

  webpack(config, { isServer, dev }) {
    if (!dev && !isServer) {
      // Aggressive Terser minification to make reverse-engineering harder
      config.optimization.minimizer?.forEach((plugin) => {
        if (plugin.constructor.name === "TerserPlugin") {
          plugin.options.terserOptions = {
            ...plugin.options.terserOptions,
            compress: {
              drop_console: true,   // strip all console.* calls
              drop_debugger: true,
              passes: 3,            // 3 compression passes for maximum shrinkage
            },
            mangle: {
              toplevel: true,       // rename top-level variables/functions
            },
            format: {
              comments: false,      // strip all comments from output
            },
          };
        }
      });

      // Obfuscate CSS module class names with a short hash (e.g. "_a3f2b")
      config.module.rules.forEach((rule) => {
        const uses = rule.use || rule.oneOf?.flatMap?.(r => r.use || []) || [];
        uses.forEach?.((use) => {
          if (use?.loader?.includes?.("css-loader") && use.options?.modules) {
            use.options.modules.localIdentName = "[hash:base64:5]";
          }
        });
      });
    }
    return config;
  },

  async headers() {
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
          { key: "Permissions-Policy", value: "camera=(), geolocation=(), payment=()" },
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
              "script-src 'self' 'unsafe-inline' 'unsafe-eval' https://va.vercel-scripts.com",
              "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
              "font-src 'self' https://fonts.gstatic.com",
              "img-src 'self' data: blob: https:",
              // Allow Supabase, Google OAuth, and Vercel Analytics connections
              "connect-src 'self' https://*.supabase.co wss://*.supabase.co https://vitals.vercel-insights.com https://accounts.google.com",
              // Google OAuth popup/redirect
              "frame-src https://accounts.google.com",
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

export default nextConfig;
