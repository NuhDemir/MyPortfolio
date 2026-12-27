import express from "express";
import { rateLimit } from "../../../../../shared/interfaces/http/rateLimiter.js";
import createAnalyticsController from "../controllers/analytics.controller.js";

export const createAnalyticsRouter = ({ analyticsService, analyticsScheduler, middleware }) => {
  const router = express.Router();
  const controller = createAnalyticsController({ analyticsService, analyticsScheduler });
  const admin = [middleware.protect, middleware.authorizeAdmin];

  // Generous per-IP limit for normal navigation + sendBeacon + web-vitals bursts
  const collectLimiter = rateLimit({ name: "collect",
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
  router.get("/admin/insights", ...admin, controller.insights);
  router.get("/admin/logs", ...admin, controller.logs);

  // Technical observability (prom-client)
  router.get("/admin/system", ...admin, controller.systemMetrics);
  router.get("/admin/optimization", ...admin, controller.optimization);
  router.get("/admin/metrics", ...admin, controller.prometheusMetrics);

  // Background automation (node-cron) & RAM cache control (node-cache)
  router.get("/admin/cron", ...admin, controller.cronStatus);
  router.post("/admin/cron/:jobName/run", ...admin, controller.runCronJob);
  router.post("/admin/cache/flush", ...admin, controller.flushCache);

  // One-click UTF-8 CSV reports (@json2csv/plainjs)
  router.get("/admin/export/csv", ...admin, controller.exportCsv);

  return router;
};

export default createAnalyticsRouter;
