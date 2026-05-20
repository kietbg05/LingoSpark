// This file configures the initialization of Sentry on the client.
// The added config here will be used whenever a users loads a page in their browser.
// https://docs.sentry.io/platforms/javascript/guides/nextjs/

import * as Sentry from "@sentry/nextjs";

Sentry.init({
  dsn: "https://36256aa8e5cd6459447403bc009883b5@o4511409604984833.ingest.us.sentry.io/4511409609506816",

  // Add optional integrations for additional features
  integrations: [Sentry.replayIntegration()],

  // Keep local traces rich, but avoid burning production quota.
  tracesSampleRate: process.env.NODE_ENV === "production" ? 0.1 : 1.0,
  // Enable logs to be sent to Sentry
  enableLogs: true,

  // Define how likely Replay events are sampled.
  // This sets the sample rate to be 10%. You may want this to be 100% while
  // in development and sample at a lower rate in production
  replaysSessionSampleRate: 0.1,

  // Define how likely Replay events are sampled when an error occurs.
  replaysOnErrorSampleRate: 1.0,

  // Avoid sending accidental user-provided lesson content or identifiers.
  sendDefaultPii: false,

  beforeSend(event) {
    if (event.request?.cookies) delete event.request.cookies;
    if (event.user?.email) delete event.user.email;
    if (event.user?.ip_address) delete event.user.ip_address;
    return event;
  },
});

export const onRouterTransitionStart = Sentry.captureRouterTransitionStart;
