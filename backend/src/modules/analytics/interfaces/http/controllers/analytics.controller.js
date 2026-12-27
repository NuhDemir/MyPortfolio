import { analyticsInsights } from "../../../../ops/services/observability.service.js";
import asyncHandler from "express-async-handler";
import {
  getPrometheusMetricsText,
  getSystemMetricsSnapshot,
} from "../../../../../shared/infrastructure/observability/metrics.js";
import { getSentryStatus } from "../../../../../shared/infrastructure/observability/sentry.js";

/**
 * Safely parses payloads from both JSON fetch and `navigator.sendBeacon()`
 * (which may arrive as text/plain JSON string).
 */
const parseBeaconBody = (body) => {
  if (!body) return {};
  if (typeof body === "string") {
    try {
      return JSON.parse(body);
    } catch {
      return {};
    }
  }
  return body;
};

export const createAnalyticsController = ({ analyticsService, analyticsScheduler }) => {
  const collect = asyncHandler(async (req, res) => {
    const body = parseBeaconBody(req.body);
    const events = Array.isArray(body?.events)
      ? body.events
      : Array.isArray(body)
        ? body
        : body && Object.keys(body).length
          ? [body]
          : [];

    const result = await analyticsService.collect({ events, req });
    res.status(202).json(result);
  });

  const overview = asyncHandler(async (req, res) => {
    const days = Number(req.query.days) || 30;
    const skipCache = req.query.nocache === "1" || req.query.nocache === "true";
    const data = await analyticsService.getOverview({ days, skipCache });
    res.json(data);
  });

  const logs = asyncHandler(async (req, res) => {
    const days = Number(req.query.days) || 30;
    const limit = Number(req.query.limit) || 300;
    const includeBots = req.query.includeBots !== "false";
    const data = await analyticsService.getEventLogs({ days, limit, includeBots });
    res.json(data);
  });

  const systemMetrics = asyncHandler(async (_req, res) => {
    const snapshot = getSystemMetricsSnapshot();
    res.json({
      ...snapshot,
      cache: analyticsService.getCacheStats(),
      sentry: getSentryStatus(),
    });
  });

  const optimization = asyncHandler(async (_req, res) => {
    res.json(await analyticsService.getOptimizationSnapshot());
  });

  const prometheusMetrics = asyncHandler(async (_req, res) => {
    const { contentType, body } = await getPrometheusMetricsText();
    res.set("Content-Type", contentType);
    res.status(200).send(body);
  });

  const cronStatus = asyncHandler(async (_req, res) => {
    const status = await analyticsScheduler.getStatus();
    res.json({
      ...status,
      cache: analyticsService.getCacheStats(),
      sentry: getSentryStatus(),
    });
  });

  const runCronJob = asyncHandler(async (req, res) => {
    const { jobName } = req.params;
    const log = await analyticsScheduler.runJob(jobName, "manual", { dryRun: req.query.dryRun === "1" });
    const status = await analyticsScheduler.getStatus();
    res.json({
      ok: true,
      log,
      status,
    });
  });

  const insights = asyncHandler(async (req, res) => {
    res.json(await analyticsInsights(req.query.days));
  });

  const flushCache = asyncHandler(async (_req, res) => {
    const result = analyticsService.flushCache();
    res.json({
      ok: true,
      ...result,
      cache: analyticsService.getCacheStats(),
    });
  });

  const exportCsv = asyncHandler(async (req, res) => {
    const dataset = String(req.query.dataset || "events").toLowerCase();
    const days = Number(req.query.days) || 30;
    const { filename, csv, rowCount } = await analyticsService.exportCsv({
      dataset,
      days,
    });
    res.setHeader("Content-Type", "text/csv; charset=utf-8");
    res.setHeader("Content-Disposition", `attachment; filename="${filename}"`);
    res.setHeader("X-Export-Rows", String(rowCount));
    res.status(200).send(csv);
  });

  return {
    collect,
    overview,
    logs,
    systemMetrics,
    optimization,
    prometheusMetrics,
    cronStatus,
    runCronJob,
    flushCache,
    insights,
    exportCsv,
  };
};

export default createAnalyticsController;
