import express from "express";
import rateLimit from "express-rate-limit";
import createAnalyticsController from "../controllers/analytics.controller.js";

export const createAnalyticsRouter = ({ analyticsService, middleware }) => {
  const router = express.Router();
  const controller = createAnalyticsController({ analyticsService });
  const admin = [middleware.protect, middleware.authorizeAdmin];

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

  // Admin overview & metrics dashboard
  router.get("/admin/overview", ...admin, controller.overview);

  return router;
};

export default createAnalyticsRouter;
