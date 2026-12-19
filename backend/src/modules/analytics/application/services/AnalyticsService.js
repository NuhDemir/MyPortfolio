import crypto from "crypto";
import requestIp from "request-ip";
import { UAParser } from "ua-parser-js";
import geoip from "geoip-lite";
import { isbot } from "isbot";
import { PostHog } from "posthog-node";
import { AnalyticsEventModel } from "../../infrastructure/persistence/mongoose/AnalyticsEventModel.js";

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
  const day = new Date().toISOString().slice(0, 10);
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

const percentile = (sortedAsc, p) => {
  if (!sortedAsc.length) return 0;
  const idx = Math.min(sortedAsc.length - 1, Math.max(0, Math.ceil((p / 100) * sortedAsc.length) - 1));
  return sortedAsc[idx];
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
  }

  /** Ingests one or a batch of client events, enriched server-side with UA, GeoIP, and bot detection. */
  async collect({ events, req }) {
    const ua = req.headers["user-agent"] || "";
    const bot = isbot(ua);
    const ip = normalizeIp(requestIp.getClientIp(req));
    const visitorHash = hashVisitor(ip, ua);
    const geo = bot ? { country: "", region: "", city: "" } : resolveGeo(ip);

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
        meta: type === "event" && raw.meta && typeof raw.meta === "object" ? raw.meta : null,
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
              $current_url: d.path,
              $referrer: d.referrer || undefined,
              device_type: d.device.type,
              browser: d.device.browser,
              os: d.device.os,
              country: d.geo.country || undefined,
              city: d.geo.city || undefined,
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

  /** Aggregates full analytics dashboard dataset for the last N days. */
  async getOverview({ days = 30 } = {}) {
    const span = Math.min(180, Math.max(1, Number(days) || 30));
    const now = new Date();
    const since = new Date(now.getTime() - span * 24 * 60 * 60 * 1000);
    const liveSince = new Date(now.getTime() - 5 * 60 * 1000);

    const baseHuman = { isBot: false, createdAt: { $gte: since } };

    const [
      pageviews,
      uniqueVisitorsArr,
      sessionsArr,
      liveVisitorsArr,
      botHitsFiltered,
      totalCustomEvents,
      durationStats,
      sessionPageCounts,
      dailyRaw,
      topPagesRaw,
      pageDurationRaw,
      referrersRaw,
      devicesRaw,
      browsersRaw,
      osRaw,
      countriesRaw,
      citiesRaw,
      vitalsRaw,
      customEventsRaw,
      recentRaw,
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
      AnalyticsEventModel.aggregate([
        { $match: { ...baseHuman, type: "duration", durationMs: { $gt: 0 } } },
        {
          $group: {
            _id: null,
            avgDurationMs: { $avg: "$durationMs" },
            avgScrollDepth: { $avg: "$scrollDepth" },
            samples: { $sum: 1 },
          },
        },
      ]),
      AnalyticsEventModel.aggregate([
        { $match: { ...baseHuman, type: "pageview" } },
        { $group: { _id: "$sessionId", count: { $sum: 1 } } },
      ]),
      AnalyticsEventModel.aggregate([
        { $match: { ...baseHuman, type: "pageview" } },
        {
          $group: {
            _id: { $dateToString: { format: "%Y-%m-%d", date: "$createdAt" } },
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
        { $limit: 12 },
      ]),
      AnalyticsEventModel.aggregate([
        { $match: { ...baseHuman, type: "duration", durationMs: { $gt: 0 } } },
        {
          $group: {
            _id: "$path",
            avgDurationMs: { $avg: "$durationMs" },
            avgScrollDepth: { $avg: "$scrollDepth" },
          },
        },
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
        { $limit: 10 },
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
        { $limit: 10 },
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
        { $limit: 10 },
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
        { $limit: 12 },
      ]),
      AnalyticsEventModel.find(
        { ...baseHuman, type: { $in: ["pageview", "event"] } },
        { type: 1, path: 1, eventName: 1, device: 1, geo: 1, referrerHost: 1, createdAt: 1 },
      )
        .sort({ createdAt: -1 })
        .limit(20)
        .lean(),
    ]);

    // Fill missing days in dailySeries so the chart always has a continuous timeline
    const byDate = new Map(dailyRaw.map((d) => [d.date, d]));
    const dailySeries = [];
    for (let i = span - 1; i >= 0; i -= 1) {
      const d = new Date(now.getTime() - i * 24 * 60 * 60 * 1000);
      const key = d.toISOString().slice(0, 10);
      const hit = byDate.get(key);
      dailySeries.push({
        date: key,
        label: key.slice(5),
        views: hit?.views || 0,
        visitors: hit?.visitors || 0,
      });
    }

    // Merge dwell & scroll metrics onto top pages
    const pageDurMap = new Map(pageDurationRaw.map((p) => [p._id, p]));
    const topPages = topPagesRaw.map((p) => {
      const dur = pageDurMap.get(p.path);
      return {
        ...p,
        avgDurationSec: dur ? Math.round((dur.avgDurationMs || 0) / 1000) : 0,
        avgScrollDepth: dur ? Math.round(dur.avgScrollDepth || 0) : 0,
      };
    });

    // Bounce rate (% of sessions with only 1 pageview)
    const totalSessions = sessionPageCounts.length;
    const singlePageSessions = sessionPageCounts.filter((s) => s.count === 1).length;
    const bounceRate = totalSessions ? Math.round((singlePageSessions / totalSessions) * 100) : 0;

    // Aggregate Core Web Vitals (p75 + rating distribution)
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
      const sorted = [...b.values].sort((a, c) => a - c);
      const p75 = percentile(sorted, 75);
      const avg = sorted.length ? sorted.reduce((s, v) => s + v, 0) / sorted.length : 0;
      const threshold = VITAL_THRESHOLDS[b.name];
      const decimals = b.name === "CLS" ? 3 : 0;
      return {
        name: b.name,
        unit: threshold.unit,
        count: sorted.length,
        p75: Number(p75.toFixed(decimals)),
        avg: Number(avg.toFixed(decimals)),
        rating: sorted.length ? rateVital(b.name, p75) : "empty",
        good: b.good,
        needsImprovement: b.needsImprovement,
        poor: b.poor,
        thresholds: { good: threshold.good, poor: threshold.poor },
      };
    });

    const durRow = durationStats[0];

    return {
      period: { days: span, since: since.toISOString(), until: now.toISOString() },
      kpis: {
        pageviews,
        uniqueVisitors: uniqueVisitorsArr.length,
        sessions: sessionsArr.length,
        liveVisitors: liveVisitorsArr.length,
        avgDurationSec: durRow ? Math.round((durRow.avgDurationMs || 0) / 1000) : 0,
        avgScrollDepth: durRow ? Math.round(durRow.avgScrollDepth || 0) : 0,
        bounceRate,
        botHitsFiltered,
        totalCustomEvents,
      },
      dailySeries,
      topPages,
      referrers: referrersRaw,
      devices: devicesRaw,
      browsers: browsersRaw,
      operatingSystems: osRaw,
      countries: countriesRaw,
      cities: citiesRaw,
      webVitals,
      customEvents: customEventsRaw,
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
    };
  }
}

export const createAnalyticsService = () => new AnalyticsService();

export default AnalyticsService;
