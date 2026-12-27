import crypto from "crypto";
import fs from "node:fs";
import path from "node:path";
import requestIp from "request-ip";
import { UAParser } from "ua-parser-js";
import geoip from "geoip-lite";
import { isbot } from "isbot";
import { PostHog } from "posthog-node";
import NodeCache from "node-cache";
import dayjs from "dayjs";
import utc from "dayjs/plugin/utc.js";
import timezone from "dayjs/plugin/timezone.js";
import * as ss from "simple-statistics";
import { Parser as Json2CsvParser } from "@json2csv/plainjs";
import { AnalyticsEventModel } from "../../infrastructure/persistence/mongoose/AnalyticsEventModel.js";
import { AnalyticsDailySummaryModel } from "../../infrastructure/persistence/mongoose/AnalyticsDailySummaryModel.js";
import ProjectModel from "../../../project/infrastructure/persistence/mongoose/ProjectModel.js";
import BlogModel from "../../../blog/infrastructure/persistence/mongoose/BlogModel.js";
import ResourceModel from "../../../resources/infrastructure/persistence/mongoose/ResourceModel.js";
import SubscriberModel from "../../../newsletter/infrastructure/persistence/mongoose/SubscriberModel.js";
import { createSingleflight } from "../../../../shared/infrastructure/cache/singleflight.js";
import { csvRows } from "../../../../shared/csv/csvSafe.js";
import { redact, redactText } from "../../../../shared/security/redact.js";
import { getSetting } from "../../../ops/services/settings.service.js";
import { getSentryStatus } from "../../../../shared/infrastructure/observability/sentry.js";
import {
  ANALYTICS_TZ,
  computeDwellStatistics,
  computeGrowthDelta,
  computeTemporalBreakdowns,
  computeTrafficRegression,
} from "./analyticsStats.js";

dayjs.extend(utc);
dayjs.extend(timezone);

const VALID_TYPES = new Set(["pageview", "duration", "vital", "event"]);
const VALID_VITALS = new Set(["LCP", "INP", "CLS", "FCP", "TTFB"]);

const cleanStr = (v, max = 180) =>
  typeof v === "string" ? v.trim().slice(0, max) : "";

const extractHost = (url) => {
  if (!url) return "";
  try {
    return new URL(url).host.replace(/^www\./, "").toLowerCase();
  } catch {
    return "";
  }
};

const normalizeIp = (rawIp) => {
  if (!rawIp) return "";
  let ip = String(rawIp).split(",")[0].trim();
  if (ip.startsWith("::ffff:")) ip = ip.slice(7);
  return ip;
};

const isPrivateIp = (ip) =>
  !ip ||
  ip === "::1" ||
  ip === "127.0.0.1" ||
  ip.startsWith("10.") ||
  ip.startsWith("192.168.") ||
  ip.startsWith("172.16.");

/** Privacy-preserving daily visitor hash (cannot be reversed to an IP address). */
const hashVisitor = (ip, ua) => {
  const day = dayjs().tz(ANALYTICS_TZ).format("YYYY-MM-DD");
  const salt = process.env.ANALYTICS_SALT || process.env.JWT_SECRET || "nuhdemir-analytics";
  return crypto
    .createHash("sha256")
    .update(`${day}|${ip || "local"}|${ua || ""}|${salt}`)
    .digest("hex")
    .slice(0, 20);
};

const parseDevice = (ua, clientMeta = {}) => {
  const parser = new UAParser(ua || "");
  const result = parser.getResult();
  const rawType = result.device?.type;
  const deviceType =
    rawType === "mobile" || rawType === "wearable"
      ? "mobile"
      : rawType === "tablet"
        ? "tablet"
        : "desktop";
  return {
    type: deviceType,
    browser: cleanStr(result.browser?.name, 40) || "Bilinmiyor",
    os: cleanStr(result.os?.name, 40) || "Bilinmiyor",
    screen: cleanStr(clientMeta?.screen, 24),
    language: cleanStr(clientMeta?.language, 16),
  };
};

const resolveGeo = (ip) => {
  if (isPrivateIp(ip)) {
    return { country: "LOCAL", region: "", city: "Localhost" };
  }
  try {
    const hit = geoip.lookup(ip);
    if (!hit) return { country: "", region: "", city: "" };
    return {
      country: cleanStr(hit.country, 8),
      region: cleanStr(hit.region, 40),
      city: cleanStr(hit.city, 60),
    };
  } catch {
    return { country: "", region: "", city: "" };
  }
};

const VITAL_THRESHOLDS = {
  LCP: { good: 2500, poor: 4000, unit: "ms" },
  INP: { good: 200, poor: 500, unit: "ms" },
  CLS: { good: 0.1, poor: 0.25, unit: "" },
  FCP: { good: 1800, poor: 3000, unit: "ms" },
  TTFB: { good: 800, poor: 1800, unit: "ms" },
};

const rateVital = (name, val) => {
  const t = VITAL_THRESHOLDS[name];
  if (!t) return "good";
  if (val <= t.good) return "good";
  if (val <= t.poor) return "needs-improvement";
  return "poor";
};

/** Yönetici IP'sini istatistikten çıkarmak için geri döndürülemez özet. */
export const hashOwnerIp = (ip) =>
  crypto.createHmac("sha256", process.env.ANALYTICS_SALT || process.env.JWT_SECRET || "portfolio").update(`owner|${normalizeIp(ip)}`).digest("hex").slice(0, 32);

export class AnalyticsService {
  constructor() {
    this.posthogKey = process.env.POSTHOG_API_KEY?.trim() || "";
    this.posthogHost = process.env.POSTHOG_HOST?.trim() || "https://eu.i.posthog.com";
    this.posthogClient = this.posthogKey
      ? new PostHog(this.posthogKey, {
          host: this.posthogHost,
          flushAt: 10,
          flushInterval: 10_000,
        })
      : null;

    this.singleflight = createSingleflight();
    this.cache = new NodeCache({
      stdTTL: 60,
      checkperiod: 90,
      useClones: false,
    });
  }

  getCacheStats() {
    const stats = this.cache.getStats();
    const total = stats.hits + stats.misses;
    return {
      keys: stats.keys,
      hits: stats.hits,
      misses: stats.misses,
      hitRatePct: total ? Number(((stats.hits / total) * 100).toFixed(1)) : 0,
      ttlSec: getSetting("analyticsCacheTtlSec"),
    };
  }

  flushCache() {
    const count = this.cache.keys().length;
    this.cache.flushAll();
    return { flushedKeys: count, at: new Date().toISOString() };
  }

  /** Ingests one or a batch of client events, enriched server-side with UA, GeoIP, and bot detection. */
  async collect({ events, req }) {
    const ua = req.headers["user-agent"] || "";
    const bot = isbot(ua);
    const ip = normalizeIp(requestIp.getClientIp(req));
    const visitorHash = hashVisitor(ip, ua);
    const geo = bot ? { country: "", region: "", city: "" } : resolveGeo(ip);

    // Site sahibinin kendi ziyaretleri (IP özeti panelden eklenir; ham IP tutulmaz)
    if (getSetting("excludedIpHashes").includes(hashOwnerIp(ip))) return { accepted: 0, bot, excluded: true };

    const blocklist = getSetting("referrerBlocklist");
    const list = Array.isArray(events) ? events.slice(0, 25) : events ? [events] : [];
    if (!list.length) return { accepted: 0, bot };

    const docs = [];
    for (const raw of list) {
      if (!raw || typeof raw !== "object") continue;
      const type = VALID_TYPES.has(raw.type) ? raw.type : "pageview";
      const path = cleanStr(raw.path || "/", 240) || "/";
      // Never pollute public analytics with admin panel paths
      if (path.startsWith("/admin") || path.startsWith("/dmr217cms")) continue;

      const device = parseDevice(ua, raw);
      const referrer = cleanStr(raw.referrer, 320);
      const referrerHost = extractHost(referrer);
      if (referrerHost && blocklist.some((host) => referrerHost === host || referrerHost.endsWith(`.${host}`))) continue;
      const sessionId = cleanStr(raw.sessionId, 64) || visitorHash;

      const doc = {
        type,
        sessionId,
        visitorHash,
        path,
        title: cleanStr(raw.title, 160),
        referrer,
        referrerHost,
        utm: {
          source: cleanStr(raw.utm?.source, 64),
          medium: cleanStr(raw.utm?.medium, 64),
          campaign: cleanStr(raw.utm?.campaign, 64),
        },
        durationMs:
          type === "duration"
            ? Math.min(3_600_000, Math.max(0, Math.round(Number(raw.durationMs) || 0)))
            : 0,
        scrollDepth:
          type === "duration"
            ? Math.min(100, Math.max(0, Math.round(Number(raw.scrollDepth) || 0)))
            : 0,
        vital:
          type === "vital" && VALID_VITALS.has(raw.vital?.name)
            ? {
                name: raw.vital.name,
                value: Number(raw.vital.value) || 0,
                rating:
                  ["good", "needs-improvement", "poor"].includes(raw.vital.rating)
                    ? raw.vital.rating
                    : rateVital(raw.vital.name, Number(raw.vital.value) || 0),
              }
            : { name: "", value: 0, rating: "" },
        eventName: type === "event" ? cleanStr(raw.eventName, 80) : "",
        meta:
          ["event", "vital"].includes(type) && raw.meta && typeof raw.meta === "object"
            ? redact(raw.meta, 0, { maxItems: 20, maxDepth: 3 })
            : null,
        device,
        geo,
        isBot: bot,
      };

      // Skip invalid vital entries
      if (type === "vital" && !doc.vital.name) continue;
      if (type === "event" && !doc.eventName) continue;

      docs.push(doc);
    }

    if (!docs.length) return { accepted: 0, bot };

    await AnalyticsEventModel.insertMany(docs, { ordered: false });

    // Optional server-side PostHog mirror when POSTHOG_API_KEY is configured
    if (this.posthogClient && !bot) {
      for (const d of docs) {
        try {
          this.posthogClient.capture({
            distinctId: d.visitorHash,
            event:
              d.type === "pageview"
                ? "$pageview"
                : d.type === "vital"
                  ? `web_vital_${d.vital.name.toLowerCase()}`
                  : d.type === "duration"
                    ? "page_engagement"
                    : d.eventName,
            properties: {
              // Koşulsuz maskeleme: şehir/IP/sorgu parametresi üçüncü tarafa gitmez
              $ip: null,
              $current_url: redactText(d.path),
              $referring_domain: d.referrerHost || undefined,
              device_type: d.device.type,
              browser: d.device.browser,
              os: d.device.os,
              country: d.geo.country || undefined,
              duration_ms: d.durationMs || undefined,
              scroll_depth: d.scrollDepth || undefined,
              vital_value: d.vital?.name ? d.vital.value : undefined,
              vital_rating: d.vital?.name ? d.vital.rating : undefined,
              ...(d.meta || {}),
            },
          });
        } catch {
          /* never fail ingest because of external telemetry */
        }
      }
    }

    return { accepted: docs.length, bot };
  }

  /**
   * Aggregates full statistical & operational analytics dataset for the last N days
   * with RAM caching (node-cache), period-over-period comparisons (dayjs),
   * outlier-resistant dwell stats & OLS trend regression (simple-statistics),
   * hourly/weekday intensity profiles, and cross-module content performance.
   */
  async getOverview({ days = 30, skipCache = false } = {}) {
    const span = Math.min(365, Math.max(1, Number(days) || 30));
    const cacheKey = `overview:${span}`;

    if (!skipCache) {
      const cached = this.cache.get(cacheKey);
      if (cached) {
        return {
          ...cached,
          cache: { ...this.getCacheStats(), hit: true },
        };
      }
    }

    // Aynı anda gelen istekler ağır toplamayı bir kez çalıştırır
    return this.singleflight(cacheKey, () => this.computeOverview(span, cacheKey));
  }

  async computeOverview(span, cacheKey) {
    const nowTz = dayjs().tz(ANALYTICS_TZ);
    const now = nowTz.toDate();
    const sinceTz = nowTz.subtract(span, "day").startOf("day");
    const since = sinceTz.toDate();
    const prevSince = sinceTz.subtract(span, "day").toDate();
    const liveSince = nowTz.subtract(5, "minute").toDate();

    const baseHuman = { isBot: false, createdAt: { $gte: since } };
    const prevHuman = { isBot: false, createdAt: { $gte: prevSince, $lt: since } };

    const [
      pageviews,
      uniqueVisitorsArr,
      sessionsArr,
      liveVisitorsArr,
      botHitsFiltered,
      totalCustomEvents,
      prevPageviews,
      prevUniqueVisitorsArr,
      prevSessionsArr,
      prevBotHits,
      prevCustomEvents,
      prevSessionPageCounts,
      prevDurationDocs,
      durationDocs,
      sessionPageCounts,
      pageviewTimestamps,
      dailyRaw,
      rollupSummaries,
      topPagesRaw,
      referrersRaw,
      devicesRaw,
      browsersRaw,
      osRaw,
      countriesRaw,
      citiesRaw,
      vitalsRaw,
      customEventsRaw,
      recentRaw,
      projectsRaw,
      blogsRaw,
      resourcesRaw,
      subscribersCount,
    ] = await Promise.all([
      AnalyticsEventModel.countDocuments({ ...baseHuman, type: "pageview" }),
      AnalyticsEventModel.distinct("visitorHash", { ...baseHuman, type: "pageview" }),
      AnalyticsEventModel.distinct("sessionId", { ...baseHuman, type: "pageview" }),
      AnalyticsEventModel.distinct("visitorHash", {
        isBot: false,
        createdAt: { $gte: liveSince },
      }),
      AnalyticsEventModel.countDocuments({ isBot: true, createdAt: { $gte: since } }),
      AnalyticsEventModel.countDocuments({ ...baseHuman, type: "event" }),

      AnalyticsEventModel.countDocuments({ ...prevHuman, type: "pageview" }),
      AnalyticsEventModel.distinct("visitorHash", { ...prevHuman, type: "pageview" }),
      AnalyticsEventModel.distinct("sessionId", { ...prevHuman, type: "pageview" }),
      AnalyticsEventModel.countDocuments({
        isBot: true,
        createdAt: { $gte: prevSince, $lt: since },
      }),
      AnalyticsEventModel.countDocuments({ ...prevHuman, type: "event" }),
      AnalyticsEventModel.aggregate([
        { $match: { ...prevHuman, type: "pageview" } },
        { $group: { _id: "$sessionId", count: { $sum: 1 } } },
      ]),
      AnalyticsEventModel.find(
        { ...prevHuman, type: "duration", durationMs: { $gt: 0 } },
        { durationMs: 1, _id: 0 },
      )
        .limit(4000)
        .lean(),

      AnalyticsEventModel.find(
        { ...baseHuman, type: "duration", durationMs: { $gt: 0 } },
        { path: 1, durationMs: 1, scrollDepth: 1, _id: 0 },
      )
        .limit(6000)
        .lean(),
      AnalyticsEventModel.aggregate([
        { $match: { ...baseHuman, type: "pageview" } },
        { $group: { _id: "$sessionId", count: { $sum: 1 } } },
      ]),
      AnalyticsEventModel.find(
        { ...baseHuman, type: "pageview" },
        { createdAt: 1, _id: 0 },
      )
        .limit(12000)
        .lean(),
      AnalyticsEventModel.aggregate([
        { $match: { ...baseHuman, type: "pageview" } },
        {
          $group: {
            _id: {
              $dateToString: {
                format: "%Y-%m-%d",
                date: "$createdAt",
                timezone: ANALYTICS_TZ,
              },
            },
            views: { $sum: 1 },
            visitors: { $addToSet: "$visitorHash" },
          },
        },
        {
          $project: {
            _id: 0,
            date: "$_id",
            views: 1,
            visitors: { $size: "$visitors" },
          },
        },
        { $sort: { date: 1 } },
      ]),
      AnalyticsDailySummaryModel.find(
        { date: { $gte: sinceTz.format("YYYY-MM-DD") } },
        { date: 1, views: 1, uniqueVisitors: 1, _id: 0 },
      ).lean(),
      AnalyticsEventModel.aggregate([
        { $match: { ...baseHuman, type: "pageview" } },
        {
          $group: {
            _id: "$path",
            views: { $sum: 1 },
            visitors: { $addToSet: "$visitorHash" },
          },
        },
        {
          $project: {
            _id: 0,
            path: "$_id",
            views: 1,
            visitors: { $size: "$visitors" },
          },
        },
        { $sort: { views: -1 } },
        { $limit: 50 },
      ]),
      AnalyticsEventModel.aggregate([
        { $match: { ...baseHuman, type: "pageview" } },
        {
          $group: {
            _id: {
              $cond: [
                { $or: [{ $eq: ["$referrerHost", ""] }, { $eq: ["$referrerHost", null] }] },
                "Doğrudan / Yer İmi",
                "$referrerHost",
              ],
            },
            views: { $sum: 1 },
          },
        },
        { $project: { _id: 0, source: "$_id", views: 1 } },
        { $sort: { views: -1 } },
        { $limit: 12 },
      ]),
      AnalyticsEventModel.aggregate([
        { $match: { ...baseHuman, type: "pageview" } },
        { $group: { _id: "$device.type", count: { $sum: 1 } } },
        { $project: { _id: 0, name: { $ifNull: ["$_id", "desktop"] }, count: 1 } },
        { $sort: { count: -1 } },
      ]),
      AnalyticsEventModel.aggregate([
        { $match: { ...baseHuman, type: "pageview" } },
        { $group: { _id: "$device.browser", count: { $sum: 1 } } },
        { $project: { _id: 0, name: { $ifNull: ["$_id", "Bilinmiyor"] }, count: 1 } },
        { $sort: { count: -1 } },
        { $limit: 8 },
      ]),
      AnalyticsEventModel.aggregate([
        { $match: { ...baseHuman, type: "pageview" } },
        { $group: { _id: "$device.os", count: { $sum: 1 } } },
        { $project: { _id: 0, name: { $ifNull: ["$_id", "Bilinmiyor"] }, count: 1 } },
        { $sort: { count: -1 } },
        { $limit: 8 },
      ]),
      AnalyticsEventModel.aggregate([
        { $match: { ...baseHuman, type: "pageview" } },
        {
          $group: {
            _id: {
              $cond: [
                { $or: [{ $eq: ["$geo.country", ""] }, { $eq: ["$geo.country", null] }] },
                "Bilinmiyor",
                "$geo.country",
              ],
            },
            count: { $sum: 1 },
          },
        },
        { $project: { _id: 0, code: "$_id", count: 1 } },
        { $sort: { count: -1 } },
        { $limit: 12 },
      ]),
      AnalyticsEventModel.aggregate([
        { $match: { ...baseHuman, type: "pageview", "geo.city": { $nin: ["", null] } } },
        {
          $group: {
            _id: { city: "$geo.city", country: "$geo.country" },
            count: { $sum: 1 },
          },
        },
        { $project: { _id: 0, city: "$_id.city", country: "$_id.country", count: 1 } },
        { $sort: { count: -1 } },
        { $limit: 12 },
      ]),
      AnalyticsEventModel.find(
        { ...baseHuman, type: "vital", "vital.name": { $ne: "" } },
        { vital: 1, _id: 0 },
      )
        .sort({ createdAt: -1 })
        .limit(2000)
        .lean(),
      AnalyticsEventModel.aggregate([
        { $match: { ...baseHuman, type: "event", eventName: { $ne: "" } } },
        { $group: { _id: "$eventName", count: { $sum: 1 } } },
        { $project: { _id: 0, name: "$_id", count: 1 } },
        { $sort: { count: -1 } },
        { $limit: 15 },
      ]),
      AnalyticsEventModel.find(
        { ...baseHuman, type: { $in: ["pageview", "event"] } },
        { type: 1, path: 1, eventName: 1, device: 1, geo: 1, referrerHost: 1, createdAt: 1 },
      )
        .sort({ createdAt: -1 })
        .limit(25)
        .lean(),
      ProjectModel.find({}, { title: 1, slug: 1, category: 1, status: 1, views: 1, likes: 1 })
        .sort({ views: -1 })
        .limit(20)
        .lean()
        .catch(() => []),
      BlogModel.find({}, { title: 1, slug: 1, category: 1, status: 1, views: 1, likes: 1 })
        .sort({ views: -1 })
        .limit(20)
        .lean()
        .catch(() => []),
      ResourceModel.find(
        {},
        { title: 1, slug: 1, type: 1, rating: 1, views: 1, upvotes: 1, clicks: 1 },
      )
        .sort({ views: -1 })
        .limit(20)
        .lean()
        .catch(() => []),
      SubscriberModel.countDocuments().catch(() => 0),
    ]);

    const rollupByDate = new Map(rollupSummaries.map((r) => [r.date, r]));
    const rawByDate = new Map(dailyRaw.map((d) => [d.date, d]));
    const baseDailySeries = [];
    for (let i = span - 1; i >= 0; i -= 1) {
      const key = nowTz.subtract(i, "day").format("YYYY-MM-DD");
      const rawHit = rawByDate.get(key);
      const rollupHit = rollupByDate.get(key);
      baseDailySeries.push({
        date: key,
        label: key.slice(5),
        views: rawHit ? rawHit.views : rollupHit?.views || 0,
        visitors: rawHit ? rawHit.visitors : rollupHit?.uniqueVisitors || 0,
      });
    }

    const { seriesWithTrend, forecast, summary: regression } =
      computeTrafficRegression(baseDailySeries);

    const dwellStats = computeDwellStatistics(durationDocs.map((d) => d.durationMs));
    const prevDwellStats = computeDwellStatistics(prevDurationDocs.map((d) => d.durationMs));
    const scrollValues = durationDocs.map((d) => Number(d.scrollDepth) || 0).filter((n) => n >= 0);
    const avgScrollDepth = scrollValues.length ? Math.round(ss.mean(scrollValues)) : 0;

    const perPageDurations = new Map();
    for (const d of durationDocs) {
      if (!d.path) continue;
      let bucket = perPageDurations.get(d.path);
      if (!bucket) {
        bucket = { ms: [], scrolls: [] };
        perPageDurations.set(d.path, bucket);
      }
      bucket.ms.push(d.durationMs);
      bucket.scrolls.push(Number(d.scrollDepth) || 0);
    }

    const totalPageviewsSafe = Math.max(1, pageviews);
    const topPages = topPagesRaw.map((p) => {
      const bucket = perPageDurations.get(p.path);
      const secs = bucket ? bucket.ms.map((v) => v / 1000).filter((v) => v > 0) : [];
      return {
        path: p.path,
        views: p.views,
        visitors: p.visitors,
        sharePct: Number(((p.views / totalPageviewsSafe) * 100).toFixed(1)),
        medianDurationSec: secs.length ? Math.round(ss.median(secs)) : 0,
        p95DurationSec: secs.length ? Math.round(ss.quantile(secs, 0.95)) : 0,
        avgDurationSec: secs.length ? Math.round(ss.mean(secs)) : 0,
        avgScrollDepth:
          bucket && bucket.scrolls.length ? Math.round(ss.mean(bucket.scrolls)) : 0,
      };
    });

    const totalSessions = sessionPageCounts.length;
    const singlePageSessions = sessionPageCounts.filter((s) => s.count === 1).length;
    const bounceRate = totalSessions ? Math.round((singlePageSessions / totalSessions) * 100) : 0;

    const prevTotalSessions = prevSessionPageCounts.length;
    const prevSinglePage = prevSessionPageCounts.filter((s) => s.count === 1).length;
    const prevBounceRate = prevTotalSessions
      ? Math.round((prevSinglePage / prevTotalSessions) * 100)
      : 0;

    const comparisons = {
      pageviews: computeGrowthDelta(pageviews, prevPageviews),
      uniqueVisitors: computeGrowthDelta(uniqueVisitorsArr.length, prevUniqueVisitorsArr.length),
      sessions: computeGrowthDelta(sessionsArr.length, prevSessionsArr.length),
      medianDurationSec: computeGrowthDelta(dwellStats.medianSec, prevDwellStats.medianSec),
      bounceRate: computeGrowthDelta(bounceRate, prevBounceRate, { invertTrend: true }),
      customEvents: computeGrowthDelta(totalCustomEvents, prevCustomEvents),
      botHitsFiltered: computeGrowthDelta(botHitsFiltered, prevBotHits),
    };

    const temporal = computeTemporalBreakdowns(pageviewTimestamps.map((x) => x.createdAt));

    const vitalsMap = new Map();
    ["LCP", "INP", "CLS", "FCP", "TTFB"].forEach((name) => {
      vitalsMap.set(name, { name, values: [], good: 0, needsImprovement: 0, poor: 0 });
    });
    vitalsRaw.forEach(({ vital }) => {
      const bucket = vitalsMap.get(vital?.name);
      if (!bucket) return;
      const val = Number(vital.value);
      if (!Number.isFinite(val)) return;
      bucket.values.push(val);
      const r = vital.rating || rateVital(vital.name, val);
      if (r === "good") bucket.good += 1;
      else if (r === "poor") bucket.poor += 1;
      else bucket.needsImprovement += 1;
    });

    const webVitals = [...vitalsMap.values()].map((b) => {
      const threshold = VITAL_THRESHOLDS[b.name];
      const decimals = b.name === "CLS" ? 3 : 0;
      const p75 = b.values.length ? ss.quantile(b.values, 0.75) : 0;
      const median = b.values.length ? ss.median(b.values) : 0;
      const avg = b.values.length ? ss.mean(b.values) : 0;
      return {
        name: b.name,
        unit: threshold.unit,
        count: b.values.length,
        p75: Number(p75.toFixed(decimals)),
        median: Number(median.toFixed(decimals)),
        avg: Number(avg.toFixed(decimals)),
        rating: b.values.length ? rateVital(b.name, p75) : "empty",
        good: b.good,
        needsImprovement: b.needsImprovement,
        poor: b.poor,
        thresholds: { good: threshold.good, poor: threshold.poor },
      };
    });

    const pathViewMap = new Map(topPagesRaw.map((p) => [p.path, p.views]));
    const projectsPerf = projectsRaw.map((p) => ({
      id: String(p._id),
      title: p.title,
      slug: p.slug,
      category: p.category || "Genel",
      status: p.status || "active",
      dbViews: Number(p.views) || 0,
      likes: Number(p.likes) || 0,
      periodViews: pathViewMap.get(`/projects/${p.slug}`) || 0,
    }));
    const blogsPerf = blogsRaw.map((b) => ({
      id: String(b._id),
      title: b.title,
      slug: b.slug,
      category: b.category || "geliştirme",
      status: b.status || "draft",
      dbViews: Number(b.views) || 0,
      likes: Number(b.likes) || 0,
      periodViews: pathViewMap.get(`/blog/${b.slug}`) || 0,
    }));
    const resourcesPerf = resourcesRaw.map((r) => ({
      id: String(r._id),
      title: r.title,
      slug: r.slug,
      type: r.type || "diger",
      rating: Number(r.rating) || 0,
      dbViews: Number(r.views) || 0,
      upvotes: Number(r.upvotes) || 0,
      clicks: Number(r.clicks) || 0,
      periodViews: pathViewMap.get(`/kaynaklar/${r.slug}`) || 0,
    }));

    const payload = {
      period: {
        days: span,
        timezone: ANALYTICS_TZ,
        since: since.toISOString(),
        until: now.toISOString(),
        previousSince: prevSince.toISOString(),
        previousUntil: since.toISOString(),
      },
      kpis: {
        pageviews,
        uniqueVisitors: uniqueVisitorsArr.length,
        sessions: sessionsArr.length,
        liveVisitors: liveVisitorsArr.length,
        medianDurationSec: dwellStats.medianSec,
        p95DurationSec: dwellStats.p95Sec,
        avgDurationSec: dwellStats.meanSec,
        trimmedDurationSec: dwellStats.trimmedMeanSec,
        avgScrollDepth,
        bounceRate,
        botHitsFiltered,
        totalCustomEvents,
        subscribersCount,
      },
      comparisons,
      statistics: {
        dwell: dwellStats,
        regression,
        forecast,
      },
      temporal,
      dailySeries: seriesWithTrend,
      topPages,
      referrers: referrersRaw,
      devices: devicesRaw,
      browsers: browsersRaw,
      operatingSystems: osRaw,
      countries: countriesRaw,
      cities: citiesRaw,
      webVitals,
      customEvents: customEventsRaw,
      contentPerformance: {
        projects: projectsPerf,
        blogs: blogsPerf,
        resources: resourcesPerf,
      },
      recentActivity: recentRaw.map((r) => ({
        id: r._id.toString(),
        type: r.type,
        path: r.path,
        eventName: r.eventName || "",
        deviceType: r.device?.type || "desktop",
        browser: r.device?.browser || "",
        os: r.device?.os || "",
        country: r.geo?.country || "",
        city: r.geo?.city || "",
        referrerHost: r.referrerHost || "",
        createdAt: r.createdAt,
      })),
      posthog: {
        backendConfigured: Boolean(this.posthogClient),
        host: this.posthogHost,
      },
      sentry: getSentryStatus(),
    };

    this.cache.set(cacheKey, payload, getSetting("analyticsCacheTtlSec"));

    return {
      ...payload,
      cache: { ...this.getCacheStats(), hit: false },
    };
  }

  /**
   * Returns an actionable frontend optimization snapshot: generated bundle
   * manifest, split candidates, package versions and runtime budgets.
   */
  async getOptimizationSnapshot() {
    const candidates = [
      path.resolve(process.cwd(), "..", "frontend", "public", "build-metrics.json"),
      path.resolve(process.cwd(), "..", "frontend", "dist", "build-metrics.json"),
      path.resolve(process.cwd(), "dist", "build-metrics.json"),
    ];

    let build = null;
    for (const file of candidates) {
      try {
        if (fs.existsSync(file)) {
          build = JSON.parse(fs.readFileSync(file, "utf8"));
          break;
        }
      } catch {
        build = null;
      }
    }

    let packageVersions = null;
    try {
      const packageFile = path.resolve(process.cwd(), "..", "frontend", "package.json");
      const pkg = JSON.parse(fs.readFileSync(packageFile, "utf8"));
      packageVersions = {
        react: pkg.dependencies?.react || "",
        vite: pkg.devDependencies?.vite || "",
        three: pkg.dependencies?.three || "",
        fiber: pkg.dependencies?.["@react-three/fiber"] || "",
        mermaid: pkg.dependencies?.mermaid || "",
        recharts: pkg.dependencies?.recharts || "",
      };
    } catch {
      packageVersions = null;
    }

    const heavyChunks = (build?.topChunks || []).filter((chunk) => chunk.gzipKb >= 250);
    const splitCandidates = heavyChunks.map((chunk) => ({
      file: chunk.file,
      gzipKb: chunk.gzipKb,
      recommendation:
        chunk.file.includes("mermaid")
          ? "Mermaid'i görünüm yaklaşınca lazy yükle; diyagram renderini route/component sınırında tut."
          : chunk.file.includes("three")
            ? "Three.js'i 3D route chunk'ında tut; mobilde DPR 1.25'e düşür."
            : chunk.file.includes("render-") || chunk.file.includes("index-")
              ? "Ana render chunkını route/vendor parçalarına dağıt; markdown, chart ve 3D bölümlerini lazy yükle."
              : "Bu vendor'u kullanım yerine yakın route-bazlı React.lazy ile böl.",
    }));

    return {
      build,
      packageVersions,
      budgets: {
        entryGzipKb: 220,
        routeChunkGzipKb: 180,
        heavyChunkGzipKb: 250,
        lcpMs: 2500,
        inpMs: 200,
        cls: 0.1,
      },
      splitCandidates,
      runtimeChecks: {
        hiddenSourceMaps: process.env.NODE_ENV === "production",
        telemetryPiIScrubbed: true,
        mermaidStrictMode: true,
      },
      generatedAt: new Date().toISOString(),
    };
  }

  /** Returns structured event logs (up to 500 rows) for the TanStack Table explorer. */
  async getEventLogs({ days = 30, limit = 300, includeBots = true } = {}) {
    const span = Math.min(365, Math.max(1, Number(days) || 30));
    const cap = Math.min(500, Math.max(20, Number(limit) || 300));
    const since = dayjs().tz(ANALYTICS_TZ).subtract(span, "day").startOf("day").toDate();

    const query = { createdAt: { $gte: since } };
    if (!includeBots) query.isBot = false;

    const rows = await AnalyticsEventModel.find(query)
      .sort({ createdAt: -1 })
      .limit(cap)
      .lean();

    return {
      total: rows.length,
      days: span,
      rows: rows.map((r) => ({
        id: String(r._id),
        createdAt: r.createdAt,
        localTime: dayjs(r.createdAt).tz(ANALYTICS_TZ).format("YYYY-MM-DD HH:mm:ss"),
        type: r.type,
        path: r.path || "/",
        eventName:
          r.type === "event"
            ? r.eventName
            : r.type === "vital" && r.vital?.name
              ? `${r.vital.name}: ${r.vital.value} (${r.vital.rating})`
              : r.type === "duration"
                ? `${Math.round((r.durationMs || 0) / 1000)} sn · %${r.scrollDepth || 0}`
                : "Sayfa Görüntüleme",
        durationSec: Math.round((r.durationMs || 0) / 1000),
        scrollDepth: r.scrollDepth || 0,
        deviceType: r.device?.type || "desktop",
        browser: r.device?.browser || "Bilinmiyor",
        os: r.device?.os || "Bilinmiyor",
        country: r.geo?.country || "Bilinmiyor",
        city: r.geo?.city || "",
        referrerHost: r.referrerHost || "Doğrudan",
        utmSource: r.utm?.source || "",
        isBot: Boolean(r.isBot),
        trafficClass: r.isBot ? "Bot" : "İnsan",
        sessionShort: (r.sessionId || "").slice(0, 8),
      })),
    };
  }

  /** Generates RFC-4180 UTF-8 CSV (with BOM for Excel Turkish support) using @json2csv/plainjs. */
  async exportCsv({ dataset = "events", days = 30 } = {}) {
    const span = Math.min(365, Math.max(1, Number(days) || 30));
    const dateStamp = dayjs().tz(ANALYTICS_TZ).format("YYYY-MM-DD");
    let rows = [];
    let fields = [];

    if (dataset === "pages") {
      const overview = await this.getOverview({ days: span });
      rows = overview.topPages;
      fields = [
        { label: "Sayfa", value: "path" },
        { label: "Görüntüleme", value: "views" },
        { label: "Tekil Ziyaretçi", value: "visitors" },
        { label: "Pay (%)", value: "sharePct" },
        { label: "Medyan Süre (sn)", value: "medianDurationSec" },
        { label: "P95 Süre (sn)", value: "p95DurationSec" },
        { label: "Ort. Süre (sn)", value: "avgDurationSec" },
        { label: "Ort. Kaydırma (%)", value: "avgScrollDepth" },
      ];
    } else if (dataset === "daily") {
      const overview = await this.getOverview({ days: span });
      rows = overview.dailySeries;
      fields = [
        { label: "Tarih", value: "date" },
        { label: "Görüntüleme", value: "views" },
        { label: "Tekil Ziyaretçi", value: "visitors" },
        { label: "Regresyon Trendi", value: "trendViews" },
      ];
    } else if (dataset === "projects") {
      const docs = await ProjectModel.find(
        {},
        { title: 1, slug: 1, category: 1, status: 1, isFeatured: 1, views: 1, likes: 1, createdAt: 1 },
      )
        .sort({ views: -1 })
        .lean();
      rows = docs.map((p) => ({
        title: p.title,
        slug: p.slug,
        category: p.category || "",
        status: p.status || "",
        featured: p.isFeatured ? "Evet" : "Hayır",
        views: p.views || 0,
        likes: p.likes || 0,
        createdAt: p.createdAt ? dayjs(p.createdAt).tz(ANALYTICS_TZ).format("YYYY-MM-DD") : "",
      }));
      fields = [
        { label: "Başlık", value: "title" },
        { label: "Slug", value: "slug" },
        { label: "Kategori", value: "category" },
        { label: "Durum", value: "status" },
        { label: "Öne Çıkan", value: "featured" },
        { label: "Görüntüleme", value: "views" },
        { label: "Beğeni", value: "likes" },
        { label: "Oluşturulma", value: "createdAt" },
      ];
    } else if (dataset === "blogs") {
      const docs = await BlogModel.find(
        {},
        { title: 1, slug: 1, category: 1, status: 1, featured: 1, views: 1, likes: 1, publishedAt: 1 },
      )
        .sort({ views: -1 })
        .lean();
      rows = docs.map((b) => ({
        title: b.title,
        slug: b.slug,
        category: b.category || "",
        status: b.status || "",
        featured: b.featured ? "Evet" : "Hayır",
        views: b.views || 0,
        likes: b.likes || 0,
        publishedAt: b.publishedAt ? dayjs(b.publishedAt).tz(ANALYTICS_TZ).format("YYYY-MM-DD") : "",
      }));
      fields = [
        { label: "Başlık", value: "title" },
        { label: "Slug", value: "slug" },
        { label: "Kategori", value: "category" },
        { label: "Durum", value: "status" },
        { label: "Öne Çıkan", value: "featured" },
        { label: "Görüntüleme", value: "views" },
        { label: "Beğeni", value: "likes" },
        { label: "Yayın Tarihi", value: "publishedAt" },
      ];
    } else if (dataset === "resources") {
      const docs = await ResourceModel.find(
        {},
        { title: 1, slug: 1, type: 1, author: 1, rating: 1, views: 1, upvotes: 1, clicks: 1, url: 1 },
      )
        .sort({ views: -1 })
        .lean();
      rows = docs.map((r) => ({
        title: r.title,
        slug: r.slug,
        type: r.type || "",
        author: r.author || "",
        rating: r.rating || 0,
        views: r.views || 0,
        upvotes: r.upvotes || 0,
        clicks: r.clicks || 0,
        url: r.url || "",
      }));
      fields = [
        { label: "Kaynak", value: "title" },
        { label: "Slug", value: "slug" },
        { label: "Tür", value: "type" },
        { label: "Yazar", value: "author" },
        { label: "Puan", value: "rating" },
        { label: "Görüntüleme", value: "views" },
        { label: "Oy", value: "upvotes" },
        { label: "Dış Tıklama", value: "clicks" },
        { label: "URL", value: "url" },
      ];
    } else if (dataset === "subscribers") {
      const docs = await SubscriberModel.find({}, { email: 1, status: 1, source: 1, createdAt: 1 })
        .sort({ createdAt: -1 })
        .lean();
      rows = docs.map((s) => ({
        email: s.email,
        status: s.status,
        source: s.source || "website",
        createdAt: s.createdAt ? dayjs(s.createdAt).tz(ANALYTICS_TZ).format("YYYY-MM-DD HH:mm") : "",
      }));
      fields = [
        { label: "E-posta", value: "email" },
        { label: "Durum", value: "status" },
        { label: "Kaynak", value: "source" },
        { label: "Kayıt Tarihi", value: "createdAt" },
      ];
    } else {
      const logs = await this.getEventLogs({ days: span, limit: 500, includeBots: true });
      rows = logs.rows;
      fields = [
        { label: "Zaman (TR)", value: "localTime" },
        { label: "Tip", value: "type" },
        { label: "Sayfa", value: "path" },
        { label: "Detay", value: "eventName" },
        { label: "Süre (sn)", value: "durationSec" },
        { label: "Kaydırma (%)", value: "scrollDepth" },
        { label: "Cihaz", value: "deviceType" },
        { label: "Tarayıcı", value: "browser" },
        { label: "İşletim Sistemi", value: "os" },
        { label: "Ülke", value: "country" },
        { label: "Şehir", value: "city" },
        { label: "Kaynak", value: "referrerHost" },
        { label: "Trafik", value: "trafficClass" },
      ];
    }

    const parser = new Json2CsvParser({ fields, defaultValue: "" });
    const csvBody = rows.length
      ? parser.parse(csvRows(rows))
      : fields.map((f) => `"${f.label}"`).join(",");

    return {
      filename: `portfolio-${dataset}-${dateStamp}.csv`,
      csv: `\uFEFF${csvBody}`,
      rowCount: rows.length,
    };
  }
}

export const createAnalyticsService = () => new AnalyticsService();

export default AnalyticsService;
