import os from "os";
import { monitorEventLoopDelay } from "perf_hooks";
import client from "prom-client";
import * as ss from "simple-statistics";

const register = new client.Registry();
register.setDefaultLabels({ app: "portfolio-backend" });

client.collectDefaultMetrics({
  register,
  prefix: "portfolio_",
});

const httpRequestsTotal = new client.Counter({
  name: "portfolio_http_requests_total",
  help: "Total number of HTTP requests handled by the API",
  labelNames: ["method", "route", "status_code", "status_class"],
  registers: [register],
});

const httpRequestDurationMs = new client.Histogram({
  name: "portfolio_http_request_duration_ms",
  help: "HTTP request duration in milliseconds",
  labelNames: ["method", "route", "status_code"],
  buckets: [5, 15, 30, 60, 120, 250, 500, 1000, 2500, 5000],
  registers: [register],
});

const inFlightRequests = new client.Gauge({
  name: "portfolio_http_in_flight_requests",
  help: "Currently active HTTP requests",
  registers: [register],
});

// High-resolution Node.js event loop delay monitor
const elMonitor = monitorEventLoopDelay({ resolution: 20 });
elMonitor.enable();

// Rolling per-endpoint telemetry store (bounded cardinality & sample cap)
const endpointStats = new Map();
const MAX_ENDPOINTS = 120;
const MAX_SAMPLES_PER_ENDPOINT = 300;

const totals = {
  requests: 0,
  status2xx: 0,
  status3xx: 0,
  status4xx: 0,
  status5xx: 0,
  windowRequests: 0,
  windowErrors: 0,
  windowLatencies: [],
};

// Rolling 10-second system snapshots (last 60 points = 10 minutes)
const systemSeries = [];
const MAX_SERIES_POINTS = 60;
let lastCpuUsage = process.cpuUsage();
let lastCpuTime = process.hrtime.bigint();

const normalizePath = (req) => {
  if (req.route?.path) {
    const base = req.baseUrl || "";
    const routePath = typeof req.route.path === "string" ? req.route.path : "";
    return `${base}${routePath}` || "/";
  }
  const raw = (req.originalUrl || req.url || "/").split("?")[0];
  return raw
    .replace(/\/[0-9a-fA-F]{24}(?=\/|$)/g, "/:id")
    .replace(/\/[0-9a-fA-F-]{36}(?=\/|$)/g, "/:uuid")
    .replace(/\/\d+(?=\/|$)/g, "/:num");
};

const sampleSystemSnapshot = () => {
  const mem = process.memoryUsage();
  const nowHr = process.hrtime.bigint();
  const elapsedMicros = Number(nowHr - lastCpuTime) / 1000;
  const cpuDelta = process.cpuUsage(lastCpuUsage);
  lastCpuUsage = process.cpuUsage();
  lastCpuTime = nowHr;

  const cpuPct =
    elapsedMicros > 0
      ? Math.min(100, Number((((cpuDelta.user + cpuDelta.system) / elapsedMicros) * 100).toFixed(1)))
      : 0;

  const elMeanMs = Number((elMonitor.mean / 1e6).toFixed(2));
  const elP99Ms = Number((elMonitor.percentile(99) / 1e6).toFixed(2));

  const avgLatencyMs = totals.windowLatencies.length
    ? Number(ss.mean(totals.windowLatencies).toFixed(1))
    : 0;
  const p95LatencyMs = totals.windowLatencies.length
    ? Number(ss.quantile(totals.windowLatencies, 0.95).toFixed(1))
    : 0;

  const now = new Date();
  systemSeries.push({
    timestamp: now.toISOString(),
    label: now.toLocaleTimeString("tr-TR", {
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    }),
    cpuPct,
    rssMb: Number((mem.rss / 1024 / 1024).toFixed(1)),
    heapUsedMb: Number((mem.heapUsed / 1024 / 1024).toFixed(1)),
    heapTotalMb: Number((mem.heapTotal / 1024 / 1024).toFixed(1)),
    eventLoopMeanMs: Number.isFinite(elMeanMs) ? elMeanMs : 0,
    eventLoopP99Ms: Number.isFinite(elP99Ms) ? elP99Ms : 0,
    rpm: totals.windowRequests * 6, // 10s window * 6 = req/min rate
    errors: totals.windowErrors,
    avgLatencyMs,
    p95LatencyMs,
  });

  if (systemSeries.length > MAX_SERIES_POINTS) {
    systemSeries.shift();
  }

  totals.windowRequests = 0;
  totals.windowErrors = 0;
  totals.windowLatencies = [];
  elMonitor.reset();
};

// Initial sample immediately so UI never renders an empty series
sampleSystemSnapshot();
const samplerTimer = setInterval(sampleSystemSnapshot, 10_000);
if (typeof samplerTimer.unref === "function") {
  samplerTimer.unref();
}

export const httpMetricsMiddleware = (req, res, next) => {
  const start = process.hrtime.bigint();
  inFlightRequests.inc();

  res.on("finish", () => {
    inFlightRequests.dec();
    const durationMs = Number(process.hrtime.bigint() - start) / 1e6;
    const method = req.method || "GET";
    const route = normalizePath(req);
    const statusCode = res.statusCode || 200;
    const statusClass = `${Math.floor(statusCode / 100)}xx`;

    httpRequestsTotal.inc({
      method,
      route,
      status_code: String(statusCode),
      status_class: statusClass,
    });
    httpRequestDurationMs.observe(
      { method, route, status_code: String(statusCode) },
      durationMs,
    );

    totals.requests += 1;
    totals.windowRequests += 1;
    totals.windowLatencies.push(durationMs);
    if (totals.windowLatencies.length > 500) totals.windowLatencies.shift();

    if (statusCode >= 500) {
      totals.status5xx += 1;
      totals.windowErrors += 1;
    } else if (statusCode >= 400) {
      totals.status4xx += 1;
      totals.windowErrors += 1;
    } else if (statusCode >= 300) {
      totals.status3xx += 1;
    } else {
      totals.status2xx += 1;
    }

    const key = `${method} ${route}`;
    let entry = endpointStats.get(key);
    if (!entry) {
      if (endpointStats.size >= MAX_ENDPOINTS) {
        const oldestKey = endpointStats.keys().next().value;
        endpointStats.delete(oldestKey);
      }
      entry = {
        method,
        route,
        count: 0,
        errors4xx: 0,
        errors5xx: 0,
        latencies: [],
        lastStatus: statusCode,
        lastSeenAt: new Date().toISOString(),
      };
      endpointStats.set(key, entry);
    }

    entry.count += 1;
    if (statusCode >= 500) entry.errors5xx += 1;
    else if (statusCode >= 400) entry.errors4xx += 1;
    entry.lastStatus = statusCode;
    entry.lastSeenAt = new Date().toISOString();
    entry.latencies.push(durationMs);
    if (entry.latencies.length > MAX_SAMPLES_PER_ENDPOINT) {
      entry.latencies.shift();
    }
  });

  next();
};

export const getSystemMetricsSnapshot = () => {
  const mem = process.memoryUsage();
  const totalSysMem = os.totalmem();
  const freeSysMem = os.freemem();
  const latestPoint = systemSeries[systemSeries.length - 1] || {};

  const endpoints = [...endpointStats.values()]
    .map((e) => {
      const vals = e.latencies;
      const avgMs = vals.length ? Number(ss.mean(vals).toFixed(1)) : 0;
      const medianMs = vals.length ? Number(ss.median(vals).toFixed(1)) : 0;
      const p95Ms = vals.length ? Number(ss.quantile(vals, 0.95).toFixed(1)) : 0;
      const p99Ms = vals.length ? Number(ss.quantile(vals, 0.99).toFixed(1)) : 0;
      const maxMs = vals.length ? Number(ss.max(vals).toFixed(1)) : 0;
      const errorCount = e.errors4xx + e.errors5xx;
      return {
        id: `${e.method}:${e.route}`,
        method: e.method,
        route: e.route,
        count: e.count,
        errors4xx: e.errors4xx,
        errors5xx: e.errors5xx,
        errorRate: e.count ? Number(((errorCount / e.count) * 100).toFixed(1)) : 0,
        avgMs,
        medianMs,
        p95Ms,
        p99Ms,
        maxMs,
        lastStatus: e.lastStatus,
        lastSeenAt: e.lastSeenAt,
      };
    })
    .sort((a, b) => b.count - a.count);

  const errorTotal = totals.status4xx + totals.status5xx;
  const errorRate = totals.requests
    ? Number(((errorTotal / totals.requests) * 100).toFixed(2))
    : 0;

  return {
    collectedAt: new Date().toISOString(),
    process: {
      nodeVersion: process.version,
      platform: `${os.type()} ${os.arch()}`,
      cpus: os.cpus().length,
      uptimeSec: Math.round(process.uptime()),
      pid: process.pid,
      cpuPct: latestPoint.cpuPct ?? 0,
      loadAvg: os.loadavg().map((n) => Number(n.toFixed(2))),
      rssMb: Number((mem.rss / 1024 / 1024).toFixed(1)),
      heapUsedMb: Number((mem.heapUsed / 1024 / 1024).toFixed(1)),
      heapTotalMb: Number((mem.heapTotal / 1024 / 1024).toFixed(1)),
      heapUsagePct: mem.heapTotal
        ? Number(((mem.heapUsed / mem.heapTotal) * 100).toFixed(1))
        : 0,
      externalMb: Number((mem.external / 1024 / 1024).toFixed(1)),
      systemTotalGb: Number((totalSysMem / 1024 / 1024 / 1024).toFixed(1)),
      systemFreeGb: Number((freeSysMem / 1024 / 1024 / 1024).toFixed(1)),
      eventLoopMeanMs: latestPoint.eventLoopMeanMs ?? 0,
      eventLoopP99Ms: latestPoint.eventLoopP99Ms ?? 0,
    },
    http: {
      total: totals.requests,
      status2xx: totals.status2xx,
      status3xx: totals.status3xx,
      status4xx: totals.status4xx,
      status5xx: totals.status5xx,
      errorRate,
      statusBreakdown: [
        { name: "2xx Başarılı", code: "2xx", count: totals.status2xx, color: "#16a34a" },
        { name: "3xx Yönlendirme", code: "3xx", count: totals.status3xx, color: "#2563eb" },
        { name: "4xx İstemci Hatası", code: "4xx", count: totals.status4xx, color: "#f59e0b" },
        { name: "5xx Sunucu Hatası", code: "5xx", count: totals.status5xx, color: "#dc2626" },
      ],
    },
    endpoints,
    series: systemSeries,
  };
};

export const getPrometheusMetricsText = async () => ({
  contentType: register.contentType,
  body: await register.metrics(),
});

export default {
  register,
  httpMetricsMiddleware,
  getSystemMetricsSnapshot,
  getPrometheusMetricsText,
};
