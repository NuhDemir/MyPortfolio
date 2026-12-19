import * as Sentry from "@sentry/node";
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
      release: process.env.APP_VERSION || "portfolio-backend@1.0.0",
      tracesSampleRate: Number(process.env.SENTRY_TRACES_SAMPLE_RATE ?? 0.2),
      sendDefaultPii: false,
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
            url: req.originalUrl,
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
    message: err?.message || "Unknown server error",
    statusCode,
    method: req?.method || "",
    path: req?.originalUrl || "",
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
