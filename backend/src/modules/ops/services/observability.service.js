import mongoose from "mongoose";
import { getBreakerStates } from "../../../shared/infrastructure/http/circuitBreaker.js";
import { emitEvent } from "../../../shared/infrastructure/events/eventBus.js";
import { getSystemMetricsSnapshot } from "../../../shared/infrastructure/observability/metrics.js";
import { AnalyticsEventModel } from "../../analytics/infrastructure/persistence/mongoose/AnalyticsEventModel.js";
import { AnalyticsCronLogModel } from "../../analytics/infrastructure/persistence/mongoose/AnalyticsCronLogModel.js";
import BlogModel from "../../blog/infrastructure/persistence/mongoose/BlogModel.js";
import { ProjectModel } from "../../project/infrastructure/persistence/mongoose/ProjectModel.js";
import ResourceModel from "../../resources/infrastructure/persistence/mongoose/ResourceModel.js";
import { AuditLogModel, BackupModel, BuildMetricModel, ClientErrorModel, RedirectModel, UptimeModel } from "../models/index.js";
import { getSetting } from "./settings.service.js";
import { isCloudBackupConfigured } from "./backup.service.js";
import { groupBy } from "../../../shared/utils/groupBy.js";

const startedAt = Date.now();
export const VERSION = {
  commit: (process.env.RENDER_GIT_COMMIT || process.env.APP_VERSION || "local").slice(0, 12),
  startedAt: new Date(startedAt).toISOString(),
  node: process.version,
};

// ── Sağlık ──────────────────────────────────────────────────────────────────
export const readiness = async () => {
  const started = Date.now();
  let mongo;
  try {
    await mongoose.connection.db.admin().command({ ping: 1 }, { timeoutMS: 2000 });
    mongo = { ok: true, latencyMs: Date.now() - started };
  } catch {
    mongo = { ok: false, latencyMs: Date.now() - started };
  }
  const rssMb = Math.round(process.memoryUsage().rss / 1_048_576);
  const memory = { ok: rssMb < getSetting("alertRssMb"), rssMb };
  // Yalnız veritabanı trafiği keser; bellek baskısı uyarıdır
  return { ready: mongo.ok, checks: { mongo, memory } };
};

export const recordUptimePing = ({ source, latencyMs }) =>
  UptimeModel.create({
    source: String(source ?? "external").slice(0, 40),
    latencyMs: Math.min(120_000, Math.max(0, Number(latencyMs) || 0)),
    coldStart: Date.now() - startedAt < 60_000,
    ok: true,
  });

export const uptimeSummary = async () => {
  const samples = await UptimeModel.find().sort({ createdAt: -1 }).limit(500).lean();
  return { samples: samples.slice(0, 100), coldStarts: samples.filter((sample) => sample.coldStart).length, lastPingAt: samples[0]?.createdAt ?? null };
};

// ── Yavaş sorgu izleyici ────────────────────────────────────────────────────
const slowQueries = [];
const push = (list, item, max = 60) => {
  list.unshift(item);
  if (list.length > max) list.length = max;
};

/** Mongoose bağlantı olaylarıyla süre ölçer; filtre DEĞERLERİ değil yalnız alan adları saklanır. */
export const startSlowQueryMonitor = () => {
  const pending = new Map();
  const client = mongoose.connection.getClient();
  client.on("commandStarted", (event) => {
    if (pending.size > 1000) pending.clear();
    const collection = event.command[event.commandName];
    if (typeof collection !== "string") return;
    pending.set(event.requestId, { collection, fields: Object.keys(event.command.filter ?? event.command.query ?? {}) });
  });
  const finish = (event) => {
    const context = pending.get(event.requestId);
    pending.delete(event.requestId);
    if (context && event.duration >= getSetting("slowQueryMs")) {
      push(slowQueries, { ...context, command: event.commandName, ms: Math.round(event.duration), at: new Date().toISOString() });
    }
  };
  client.on("commandSucceeded", finish);
  client.on("commandFailed", finish);
};

// ── Event-loop spike izleyici ───────────────────────────────────────────────
const active = new Map();
const spikes = [];
let requestSeq = 0;
export const trackActiveRequest = (req, res, next) => {
  const id = (requestSeq += 1);
  active.set(id, `${req.method} ${req.path}`);
  let done = false;
  const clear = () => {
    if (done) return;
    done = true;
    // Spike tespiti zamanlayıcıda; biten istek bir tur daha görünür kalsın
    setTimeout(() => active.delete(id), 60).unref();
  };
  res.on("finish", clear);
  res.on("close", clear);
  next();
};

export const startSpikeMonitor = () => {
  const interval = 50;
  let expected = performance.now() + interval;
  setInterval(() => {
    const lag = performance.now() - expected;
    expected = performance.now() + interval;
    if (lag >= getSetting("eventLoopSpikeMs")) {
      push(spikes, { lagMs: Math.round(lag), requests: [...new Set(active.values())].slice(0, 10), at: new Date().toISOString() });
    }
  }, interval).unref();
};

// ── Alarm kuralları ─────────────────────────────────────────────────────────
const lastAlert = new Map();
const ALERT_COOLDOWN = 30 * 60_000;
export const evaluateAlerts = (snapshot, previous, limits) => {
  const requests = snapshot.http.total - (previous?.http.total ?? 0);
  const errors = snapshot.http.status5xx - (previous?.http.status5xx ?? 0);
  const rate = requests ? (errors / requests) * 100 : 0;
  const alerts = [];
  if (requests >= 20 && rate > limits.errorRate) alerts.push({ rule: "5xx", title: "5xx oranı eşiği aştı", body: `%${rate.toFixed(1)} (${errors}/${requests} istek)` });
  if (snapshot.process.eventLoopP99Ms > limits.eventLoop) alerts.push({ rule: "event-loop", title: "Event-loop gecikmesi yüksek", body: `p99 ${snapshot.process.eventLoopP99Ms} ms` });
  if (snapshot.process.rssMb > limits.rss) alerts.push({ rule: "memory", title: "Bellek eşiği aşıldı", body: `${snapshot.process.rssMb} MB` });
  return alerts;
};

export const startAlertEngine = () => {
  let previous = null;
  setInterval(() => {
    const snapshot = getSystemMetricsSnapshot();
    const compact = { http: { ...snapshot.http }, process: snapshot.process };
    const alerts = evaluateAlerts(compact, previous, { errorRate: getSetting("alertErrorRatePct"), eventLoop: getSetting("alertEventLoopP99Ms"), rss: getSetting("alertRssMb") });
    previous = compact;
    for (const alert of alerts) {
      if (Date.now() - (lastAlert.get(alert.rule) ?? 0) < ALERT_COOLDOWN) continue;
      lastAlert.set(alert.rule, Date.now());
      emitEvent("alert.triggered", alert);
    }
  }, 60_000).unref();
};

export const getDiagnostics = () => ({ slowQueries, spikes, version: VERSION });

// ── Veritabanı boyutu ───────────────────────────────────────────────────────
export const collectionSizes = async () => {
  const { db } = mongoose.connection;
  const names = (await db.listCollections({}, { nameOnly: true }).toArray()).map((item) => item.name).filter((name) => !name.startsWith("system."));
  const collections = await Promise.all(
    names.map(async (name) => {
      const [stats] = await db.collection(name).aggregate([{ $collStats: { storageStats: {} } }]).toArray();
      const s = stats?.storageStats ?? {};
      // $indexStats yetkisi olmayan kümede panel yine çalışsın
      const indexes = await db.collection(name).aggregate([{ $indexStats: {} }]).toArray().catch(() => []);
      return {
        name, count: s.count ?? 0, dataBytes: s.size ?? 0, storageBytes: s.storageSize ?? 0, indexBytes: s.totalIndexSize ?? 0,
        indexes: indexes.map((index) => ({ name: index.name, uses: Number(index.accesses?.ops ?? 0), since: index.accesses?.since ?? null })),
      };
    }),
  );
  const usedBytes = collections.reduce((sum, item) => sum + item.dataBytes + item.indexBytes, 0);
  return { quotaBytes: (Number(process.env.MONGO_QUOTA_MB) || 512) * 1_048_576, usedBytes, collections: collections.sort((a, b) => b.dataBytes + b.indexBytes - a.dataBytes - a.indexBytes) };
};

// ── Entegrasyon matrisi ─────────────────────────────────────────────────────
export const integrationMatrix = () => {
  const states = getBreakerStates();
  const env = process.env;
  const row = (name, label, configured) => ({ name, label, configured: Boolean(configured), ...(states[name] ?? {}) });
  return [
    row("cloudinary", "Cloudinary", env.CLOUDINARY_API_KEY && env.CLOUDINARY_API_SECRET),
    row("brevo", "Brevo e-posta", env.BREVO_API_KEY),
    row("sentry", "Sentry", env.SENTRY_DSN),
    row("posthog", "PostHog", env.POSTHOG_API_KEY),
    row("turnstile", "Cloudflare Turnstile", env.TURNSTILE_SECRET_KEY),
    row("telegram", "Telegram bildirimi", env.NOTIFY_TELEGRAM_BOT_TOKEN && env.NOTIFY_TELEGRAM_CHAT_ID),
    row("discord", "Discord bildirimi", env.NOTIFY_DISCORD_WEBHOOK_URL),
    row("slack", "Slack bildirimi", env.NOTIFY_SLACK_WEBHOOK_URL),
    row("netlify", "Netlify rebuild", env.NETLIFY_BUILD_HOOK_URL),
    row("backup", "Şifreli bulut yedeği", isCloudBackupConfigured()),
  ];
};

// ── Analitik içgörüler ──────────────────────────────────────────────────────
const percentile = (values, p) => {
  const sorted = values.filter(Number.isFinite).sort((a, b) => a - b);
  return sorted.length ? sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * p))] : null;
};
/** /blog/x-y → /blog/:slug — matriste rota başına tek satır. */
export const routeOf = (path) => String(path).split(/[?#]/)[0].replace(/^\/(blog|projects|kaynaklar)\/[^/]+.*$/, "/$1/:slug") || "/";

const FUNNELS = {
  contact: { label: "Ziyaret → Proje → İletişim", steps: [["Ziyaret", {}], ["Proje görüntüleme", { path: /^\/projects/ }], ["İletişim sayfası", { path: "/iletisim" }], ["Mesaj gönderimi", { eventName: "contact_submit" }]] },
  recruiter: { label: "Recruiter modu → CV", steps: [["Recruiter modu", { eventName: "role_recruiter" }], ["CV indirme", { eventName: "cv_download" }]] },
  demo: { label: "Proje → Canlı demo", steps: [["Proje görüntüleme", { path: /^\/projects/ }], ["Demo tıklaması", { eventName: "project_demo_click" }]] },
};

export const analyticsInsights = async (days = 30) => {
  const span = Math.min(180, Math.max(1, Number(days) || 30));
  const base = { isBot: false, createdAt: { $gte: new Date(Date.now() - span * 86_400_000) } };
  const [vitals, missing, ...funnelSets] = await Promise.all([
    AnalyticsEventModel.find({ ...base, type: "vital" }).select("path device.type vital").sort({ createdAt: -1 }).limit(8000).lean(),
    AnalyticsEventModel.aggregate([
      { $match: { ...base, type: "event", eventName: "not_found" } },
      { $group: { _id: "$path", hits: { $sum: 1 }, lastAt: { $max: "$createdAt" }, referrer: { $last: "$referrerHost" } } },
      { $sort: { hits: -1 } },
      { $limit: 30 },
    ]),
    ...Object.values(FUNNELS).map(({ steps }) => Promise.all(steps.map(([, match]) => AnalyticsEventModel.distinct("sessionId", { ...base, ...match })))),
  ]);

  const cells = groupBy(vitals, ({ path, device, vital }) => `${routeOf(path)}|${device?.type ?? "desktop"}|${vital.name}`);
  const vitalsMatrix = [...cells].map(([key, rows]) => {
    const [route, device, metric] = key.split("|");
    return { route, device, metric, samples: rows.length, p75: Number(percentile(rows.map((row) => row.vital.value), 0.75).toFixed(metric === "CLS" ? 3 : 0)) };
  });
  const funnels = Object.entries(FUNNELS).map(([id, { label, steps }], index) => {
    // Her adım, önceki adımların tamamını yapmış oturumlarla kesişir
    let survivors = null;
    return {
      id, label,
      steps: steps.map(([name], stepIndex) => {
        const sessions = new Set(funnelSets[index][stepIndex]);
        survivors = survivors ? new Set([...survivors].filter((session) => sessions.has(session))) : sessions;
        return { name, sessions: survivors.size };
      }),
    };
  });
  const redirects = new Set((await RedirectModel.find({ from: { $in: missing.map((row) => row._id) } }).select("from").lean()).map((row) => row.from));
  return {
    days: span,
    vitalsMatrix: vitalsMatrix.sort((a, b) => b.samples - a.samples),
    funnels,
    notFound: missing.map((row) => ({ path: row._id, hits: row.hits, lastAt: row.lastAt, referrer: row.referrer, redirected: redirects.has(row._id) })),
  };
};

// ── Güvenlik panosu ─────────────────────────────────────────────────────────
const limited = [];
export const recordRateLimit = (req, name) => push(limited, { ip: req.ip, limiter: name, path: req.path, at: new Date().toISOString() }, 200);
export const securityBoard = async (userRepository) => ({
  rateLimited: limited.slice(0, 100),
  failedLogins: await AuditLogModel.find({ action: /^auth\.login/, success: false }).sort({ createdAt: -1 }).limit(50).select("ip userAgent createdAt statusCode action").lean(),
  lockedAccounts: await userRepository.listLocked(),
});

// ── Sistem Sağlığı Skoru ────────────────────────────────────────────────────
export const healthScore = async (userRepository) => {
  const week = new Date(Date.now() - 7 * 86_400_000);
  const [blogsNoOg, brokenLinks, cronFailures, clientErrors, lastBackup, build, admins, twoFactorOff] = await Promise.all([
    BlogModel.countDocuments({ status: "published", thumbnail: { $in: [null, ""] }, "seo.ogImage": { $in: [null, ""] } }),
    ResourceModel.countDocuments({ "linkHealth.status": "broken" }),
    AnalyticsCronLogModel.countDocuments({ status: "error", createdAt: { $gte: week } }),
    ClientErrorModel.countDocuments({ lastSeenAt: { $gte: week } }),
    BackupModel.findOne().sort({ createdAt: -1 }).lean(),
    BuildMetricModel.findOne().sort({ builtAt: -1 }).lean(),
    userRepository.countAdmins(),
    userRepository.countAdmins({ "twoFactor.enabled": { $ne: true } }),
  ]);
  const projectsNoAlt = await ProjectModel.countDocuments({ status: { $ne: "draft" }, imageUrl: { $in: [null, ""] }, "visuals.thumbnailUrl": { $in: [null, ""] } });
  const check = (id, label, ok, weight, detail) => ({ id, label, ok, weight, detail });
  const checks = [
    check("2fa", "Tüm adminlerde 2FA açık", admins > 0 && twoFactorOff === 0, 25, twoFactorOff ? `${twoFactorOff} hesapta kapalı` : "Etkin"),
    check("backup", "Son 8 günde yedek alındı", Boolean(lastBackup && Date.now() - lastBackup.createdAt.getTime() < 8 * 86_400_000), 20, lastBackup ? `Son: ${lastBackup.createdAt.toISOString().slice(0, 10)}` : "Yedek yok"),
    check("links", "Kırık kaynak linki yok", brokenLinks === 0, 15, `${brokenLinks} kırık`),
    check("cron", "Son 7 günde cron hatası yok", cronFailures === 0, 10, `${cronFailures} hata`),
    check("client", "Son 7 günde az istemci hatası", clientErrors < 5, 10, `${clientErrors} farklı hata`),
    check("og", "Yayınlarda kapak/OG görseli var", blogsNoOg + projectsNoAlt === 0, 10, `${blogsNoOg + projectsNoAlt} eksik`),
    check("bundle", "Giriş paketi 220 KB bütçesinde", Boolean(build && build.entryGzipKb <= 220), 10, build ? `${build.entryGzipKb} KB gzip` : "Build kaydı yok"),
  ];
  return { score: checks.reduce((sum, item) => sum + (item.ok ? item.weight : 0), 0), checks };
};
