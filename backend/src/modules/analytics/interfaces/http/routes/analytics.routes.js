import express from "express";
import rateLimit from "express-rate-limit";
import { getStatusMonitor } from "../../../../../shared/infrastructure/observability/statusMonitor.js";
import createAnalyticsController from "../controllers/analytics.controller.js";

/**
 * Allows opening admin-only HTML views (like express-status-monitor) in a new
 * browser tab by accepting `?token=<jwt>` and mapping it to Authorization header.
 */
const acceptQueryTokenForBrowserTab = (req, _res, next) => {
  if (!req.headers.authorization && typeof req.query.token === "string" && req.query.token.trim()) {
    req.headers.authorization = `Bearer ${req.query.token.trim()}`;
  }
  next();
};

export const createAnalyticsRouter = ({ analyticsService, analyticsScheduler, middleware }) => {
  const router = express.Router();
  const controller = createAnalyticsController({ analyticsService, analyticsScheduler });
  const admin = [middleware.protect, middleware.authorizeAdmin];
  const statusMonitor = getStatusMonitor();

  // Generous per-IP limit for normal navigation + sendBeacon + web-vitals bursts
  const collectLimiter = rateLimit({
    windowMs: 60 * 1000,
    max: 120,
    standardHeaders: true,
    legacyHeaders: false,
  });

  // Public ingest endpoint (accepts both JSON and text/plain from sendBeacon)
  router.post(
    "/collect",
    collectLimiter,
    express.text({ type: ["text/plain", "application/json"], limit: "64kb" }),
    controller.collect,
  );

  // Admin overview, statistical analysis, and interactive logs
  router.get("/admin/overview", ...admin, controller.overview);
  router.get("/admin/logs", ...admin, controller.logs);

  // Technical observability (prom-client + express-status-monitor)
  router.get("/admin/system", ...admin, controller.systemMetrics);
  router.get("/admin/optimization", ...admin, controller.optimization);
  router.get("/admin/metrics", ...admin, controller.prometheusMetrics);
  router.get(
    "/admin/status-page",
    acceptQueryTokenForBrowserTab,
    ...admin,
    statusMonitor.pageRoute,
  );

  // Background automation (node-cron) & RAM cache control (node-cache)
  router.get("/admin/cron", ...admin, controller.cronStatus);
  router.post("/admin/cron/:jobName/run", ...admin, controller.runCronJob);
  router.post("/admin/cache/flush", ...admin, controller.flushCache);

  // One-click UTF-8 CSV reports (@json2csv/plainjs)
  router.get("/admin/export/csv", ...admin, controller.exportCsv);

  return router;
};

export default createAnalyticsRouter;
