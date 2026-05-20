// This file configures the initialization of Sentry for edge features (middleware, edge routes, and so on).
// The config you add here will be used whenever one of the edge features is loaded.
// Note that this config is unrelated to the Vercel Edge Runtime and is also required when running locally.
// https://docs.sentry.io/platforms/javascript/guides/nextjs/

import * as Sentry from "@sentry/nextjs";

Sentry.init({
  dsn: "https://36256aa8e5cd6459447403bc009883b5@o4511409604984833.ingest.us.sentry.io/4511409609506816",

  // Keep local traces rich, but avoid burning production quota.
  tracesSampleRate: process.env.NODE_ENV === "production" ? 0.1 : 1.0,

  // Enable logs to be sent to Sentry
  enableLogs: true,

  // Avoid sending accidental user-provided lesson content or identifiers.
  sendDefaultPii: false,

  beforeSend(event) {
    if (event.request?.cookies) delete event.request.cookies;
    if (event.user?.email) delete event.user.email;
    if (event.user?.ip_address) delete event.user.ip_address;
    return event;
  },
});
