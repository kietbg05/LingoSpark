import * as Sentry from "@sentry/nextjs";

Sentry.init({
  dsn: "https://36256aa8e5cd6459447403bc009883b5@o4511409604984833.ingest.us.sentry.io/4511409609506816",

  // Capture 10% of transactions for performance monitoring
  tracesSampleRate: 0.1,

  // Only enable in production
  enabled: process.env.NODE_ENV === "production",

  // Don't send events for these errors (too noisy)
  ignoreErrors: [
    "ResizeObserver loop limit exceeded",
    "Non-Error promise rejection captured",
    "NetworkError",
    "Load failed",
  ],

  beforeSend(event) {
    // Strip any accidental sensitive data
    if (event.request?.cookies) delete event.request.cookies;
    return event;
  },
});
