import * as Sentry from "@sentry/node";
import { redact, redactText } from "../../security/redact.js";
import logger from "../logging/logger.js";

let initialized = false;
let enabled = false;
const recentErrors = [];
const MAX_RECENT_ERRORS = 40;

export const initSentry = () => {
  if (initialized) return enabled;
  initialized = true;

  const dsn = process.env.SENTRY_DSN?.trim();
  if (!dsn) {
    logger.info("Sentry backend standby (SENTRY_DSN not configured)");
    return false;
  }

  try {
    Sentry.init({
      dsn,
      environment: process.env.NODE_ENV || "development",
      release: process.env.RENDER_GIT_COMMIT || process.env.APP_VERSION || "portfolio-backend@1.0.0",
      tracesSampleRate: Number(process.env.SENTRY_TRACES_SAMPLE_RATE ?? 0.2),
      sendDefaultPii: false,
      // Koşulsuz: hiçbir ortam değişkeni maskelemeyi kapatamaz
      beforeSend: (event) => {
        delete event.user;
        if (event.request) event.request = { method: event.request.method, url: redactText(event.request.url ?? "") };
        for (const item of event.exception?.values ?? []) item.value = redactText(item.value ?? "");
        event.extra = redact(event.extra);
        return event;
      },
      beforeBreadcrumb: (crumb) => redact(crumb),
    });
    enabled = true;
    logger.info("Sentry backend monitoring enabled");
  } catch (err) {
    logger.warn("Failed to initialize Sentry backend", { error: err.message });
    enabled = false;
  }

  return enabled;
};

export const captureServerError = (err, req = null, statusCode = 500) => {
  let eventId = null;

  if (enabled) {
    try {
      Sentry.withScope((scope) => {
        scope.setTag("status_code", String(statusCode));
        if (req) {
          scope.setTag("method", req.method);
          scope.setContext("request", {
            url: redactText(req.originalUrl),
            requestId: req.id,
            method: req.method,
            userAgent: req.headers?.["user-agent"] || "",
          });
        }
        eventId = Sentry.captureException(err);
      });
    } catch {
      /* never fail error middleware because of telemetry */
    }
  }

  recentErrors.unshift({
    id: eventId || `local-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    timestamp: new Date().toISOString(),
    message: redactText(err?.message ?? "") || "Unknown server error",
    statusCode,
    method: req?.method || "",
    path: redactText(req?.originalUrl ?? ""),
    requestId: req?.id ?? "",
    sentToSentry: Boolean(eventId),
  });

  if (recentErrors.length > MAX_RECENT_ERRORS) {
    recentErrors.length = MAX_RECENT_ERRORS;
  }

  return eventId;
};

export const getSentryStatus = () => ({
  configured: enabled,
  environment: process.env.NODE_ENV || "development",
  recentErrorCount: recentErrors.length,
  recentErrors: recentErrors.slice(0, 15),
});

export default {
  initSentry,
  captureServerError,
  getSentryStatus,
};
