import { whenIdle } from "../utils/whenIdle.js";

let initialized = false;
let enabled = false;
let client = null;
const queue = []; // SDK yüklenene kadar yakalanan hatalar

const EMAIL_RE = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi;
const BEARER_RE = /Bearer\s+[A-Za-z0-9\-._~+/]+=*/gi;

const scrubString = (v) =>
  typeof v === "string"
    ? v.replace(EMAIL_RE, "[redacted-email]").replace(BEARER_RE, "Bearer [redacted]")
    : v;

const scrubEventPii = (event) => {
  if (!event) return event;
  if (event.user) {
    delete event.user.email;
    delete event.user.ip_address;
  }
  if (event.request?.headers) {
    delete event.request.headers.Authorization;
    delete event.request.headers.authorization;
    delete event.request.headers.Cookie;
    delete event.request.headers.cookie;
  }
  if (event.message) event.message = scrubString(event.message);
  if (Array.isArray(event.breadcrumbs)) {
    event.breadcrumbs = event.breadcrumbs.map((b) => ({
      ...b,
      message: scrubString(b.message),
    }));
  }
  return event;
};

/** SDK ilk boyamadan sonra yüklenir; o ana kadarki hatalar sıraya alınır. */
export const initClientSentry = () => {
  if (initialized) return enabled;
  initialized = true;

  const dsn = import.meta.env.VITE_SENTRY_DSN?.trim();
  if (!dsn) return false;
  enabled = true;

  const hold = (event) => queue.push(event.error ?? event.reason);
  window.addEventListener("error", hold);
  window.addEventListener("unhandledrejection", hold);
  whenIdle(async () => {
    try {
      const Sentry = await import("@sentry/react");
      window.removeEventListener("error", hold);
      window.removeEventListener("unhandledrejection", hold);
      Sentry.init({
        dsn,
        environment: import.meta.env.MODE || "production",
        release: import.meta.env.VITE_COMMIT || undefined,
        integrations: [Sentry.browserTracingIntegration()],
        tracesSampleRate: Number(import.meta.env.VITE_SENTRY_TRACES_RATE ?? 0.2),
        sendDefaultPii: false,
        beforeSend: scrubEventPii,
      });
      client = Sentry;
      queue.splice(0).filter(Boolean).forEach((error) => Sentry.captureException(error));
    } catch {
      enabled = false;
    }
  });
  return true;
};

export const captureClientException = (error) => {
  if (client) client.captureException(error);
  else if (enabled) queue.push(error);
};

export const getSentryClientStatus = () => ({
  configured: enabled,
  environment: import.meta.env.MODE || "production",
});

