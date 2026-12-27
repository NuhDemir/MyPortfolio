import { HttpError } from "../../../../shared/errors/HttpError.js";
import cron from "node-cron";
import dayjs from "dayjs";
import utc from "dayjs/plugin/utc.js";
import timezone from "dayjs/plugin/timezone.js";
import * as ss from "simple-statistics";
import { emitEvent } from "../../../../shared/infrastructure/events/eventBus.js";
import { getSetting } from "../../../ops/services/settings.service.js";
import { publishDueBlogs, purgeExpiredTrash } from "../../../ops/services/content.service.js";
import { isCloudBackupConfigured, runCloudBackup } from "../../../ops/services/backup.service.js";
import logger from "../../../../shared/infrastructure/logging/logger.js";
import { getSystemMetricsSnapshot } from "../../../../shared/infrastructure/observability/metrics.js";
import { AnalyticsEventModel } from "../../infrastructure/persistence/mongoose/AnalyticsEventModel.js";
import { AnalyticsDailySummaryModel } from "../../infrastructure/persistence/mongoose/AnalyticsDailySummaryModel.js";
import { AnalyticsCronLogModel } from "../../infrastructure/persistence/mongoose/AnalyticsCronLogModel.js";

dayjs.extend(utc);
dayjs.extend(timezone);

const TZ = process.env.ANALYTICS_TIMEZONE || "Europe/Istanbul";
const JOB_DEFS = [
  {
    name: "daily-rollup",
    label: "Günlük Özet Agregasyonu",
    schedule: "5 0 * * *",
    scheduleText: "Her gece 00:05 (TR)",
    description:
      "Ham ziyaretçi olaylarını günlük özet tablosuna (AnalyticsDailySummary) sıkıştırır; 90 gün sonra ham veriler silinse bile yıllık grafikler korunur.",
  },
  {
    name: "retention-cleanup",
    label: "Ham Log Temizliği",
    schedule: "30 0 * * *",
    scheduleText: "Her gece 00:30 (TR)",
    description: `Saklama süresini aşan ham ziyaretçi olaylarını temizleyerek ücretsiz MongoDB kotasını korur.`,
  },
  {
    name: "weekly-digest",
    label: "Haftalık Trafik & Sağlık Özeti",
    schedule: "0 9 * * 1",
    scheduleText: "Her Pazartesi 09:00 (TR)",
    description:
      "Son 7 günlük büyüme, medyan kalış süresi, en popüler sayfalar ve sunucu sağlığı raporunu oluşturur (webhook tanımlıysa gönderir).",
  },
  {
    name: "scheduled-publish",
    label: "Zamanlanmış Yayın",
    schedule: "* * * * *",
    scheduleText: "Dakikada bir",
    description: "Yayın zamanı gelen yazıları otomatik yayınlar.",
    quiet: true,
  },
  {
    name: "trash-purge",
    label: "Çöp Kutusu Temizliği",
    schedule: "45 3 * * *",
    scheduleText: "Her gece 03:45 (TR)",
    description: "30 günden uzun süredir çöpte duran içerikleri kalıcı olarak siler.",
  },
  {
    name: "cloud-backup",
    label: "Şifreli Bulut Yedeği",
    schedule: "15 4 * * 0",
    scheduleText: "Her Pazar 04:15 (TR)",
    description: "Tüm içeriği AES-256 ile şifreleyip Cloudinary'ye yükler (BACKUP_ENCRYPTION_KEY gerekir).",
  },
];

export class AnalyticsScheduler {
  constructor({ analyticsService }) {
    this.analyticsService = analyticsService;
    this.tasks = new Map();
    this.running = new Set();
    this.started = false;
  }

  start() {
    if (this.started) return;
    this.started = true;

    for (const def of JOB_DEFS) {
      const task = cron.schedule(
        def.schedule,
        () => {
          this.runJob(def.name, "cron").catch((err) => {
            logger.error(`Analytics cron job failed: ${def.name}`, {
              error: err.message,
            });
          });
        },
        { timezone: TZ },
      );
      this.tasks.set(def.name, task);
    }

    logger.info("Analytics cron scheduler started", {
      timezone: TZ,
      jobs: JOB_DEFS.map((j) => `${j.name} (${j.schedule})`),
    });
  }

  stop() {
    for (const task of this.tasks.values()) {
      task.stop();
    }
    this.tasks.clear();
    this.started = false;
  }

  /** Aggregates a single local day (YYYY-MM-DD in TZ) into AnalyticsDailySummary. */
  async rollupDay(dateStr) {
    const start = dayjs.tz(`${dateStr} 00:00:00`, TZ).toDate();
    const end = dayjs.tz(`${dateStr} 00:00:00`, TZ).add(1, "day").toDate();

    const baseHuman = { isBot: false, createdAt: { $gte: start, $lt: end } };

    const [
      views,
      uniqueVisitorsArr,
      sessionsArr,
      sessionCounts,
      durations,
      customEvents,
      botHits,
      topPagesRaw,
      devicesRaw,
      countriesRaw,
      vitalsRaw,
    ] = await Promise.all([
      AnalyticsEventModel.countDocuments({ ...baseHuman, type: "pageview" }),
      AnalyticsEventModel.distinct("visitorHash", { ...baseHuman, type: "pageview" }),
      AnalyticsEventModel.distinct("sessionId", { ...baseHuman, type: "pageview" }),
      AnalyticsEventModel.aggregate([
        { $match: { ...baseHuman, type: "pageview" } },
        { $group: { _id: "$sessionId", count: { $sum: 1 } } },
      ]),
      AnalyticsEventModel.find(
        { ...baseHuman, type: "duration", durationMs: { $gt: 0 } },
        { durationMs: 1, scrollDepth: 1, _id: 0 },
      ).lean(),
      AnalyticsEventModel.countDocuments({ ...baseHuman, type: "event" }),
      AnalyticsEventModel.countDocuments({ isBot: true, createdAt: { $gte: start, $lt: end } }),
      AnalyticsEventModel.aggregate([
        { $match: { ...baseHuman, type: "pageview" } },
        {
          $group: {
            _id: "$path",
            views: { $sum: 1 },
            visitors: { $addToSet: "$visitorHash" },
          },
        },
        { $project: { _id: 0, path: "$_id", views: 1, visitors: { $size: "$visitors" } } },
        { $sort: { views: -1 } },
        { $limit: 10 },
      ]),
      AnalyticsEventModel.aggregate([
        { $match: { ...baseHuman, type: "pageview" } },
        { $group: { _id: "$device.type", count: { $sum: 1 } } },
      ]),
      AnalyticsEventModel.aggregate([
        { $match: { ...baseHuman, type: "pageview", "geo.country": { $nin: ["", null] } } },
        { $group: { _id: "$geo.country", count: { $sum: 1 } } },
        { $project: { _id: 0, code: "$_id", count: 1 } },
        { $sort: { count: -1 } },
        { $limit: 10 },
      ]),
      AnalyticsEventModel.find(
        { ...baseHuman, type: "vital", "vital.name": { $ne: "" } },
        { vital: 1, _id: 0 },
      ).lean(),
    ]);

    const durSecs = durations.map((d) => (Number(d.durationMs) || 0) / 1000).filter((n) => n > 0);
    const scrolls = durations.map((d) => Number(d.scrollDepth) || 0);
    const totalSessions = sessionCounts.length;
    const bounces = sessionCounts.filter((s) => s.count === 1).length;

    const devices = { desktop: 0, mobile: 0, tablet: 0 };
    devicesRaw.forEach((d) => {
      if (d._id === "mobile" || d._id === "tablet" || d._id === "desktop") {
        devices[d._id] = d.count;
      } else {
        devices.desktop += d.count;
      }
    });

    const vitalBuckets = { LCP: [], INP: [], CLS: [], FCP: [], TTFB: [] };
    vitalsRaw.forEach(({ vital }) => {
      if (vital?.name && vitalBuckets[vital.name] && Number.isFinite(Number(vital.value))) {
        vitalBuckets[vital.name].push(Number(vital.value));
      }
    });

    const webVitalsP75 = {};
    for (const [k, arr] of Object.entries(vitalBuckets)) {
      if (!arr.length) {
        webVitalsP75[k] = 0;
      } else {
        const q = ss.quantile(arr, 0.75);
        webVitalsP75[k] = k === "CLS" ? Number(q.toFixed(3)) : Math.round(q);
      }
    }

    const payload = {
      date: dateStr,
      timezone: TZ,
      views,
      uniqueVisitors: uniqueVisitorsArr.length,
      sessions: sessionsArr.length,
      bounceRate: totalSessions ? Math.round((bounces / totalSessions) * 100) : 0,
      medianDurationSec: durSecs.length ? Math.round(ss.median(durSecs)) : 0,
      p95DurationSec: durSecs.length ? Math.round(ss.quantile(durSecs, 0.95)) : 0,
      avgDurationSec: durSecs.length ? Math.round(ss.mean(durSecs)) : 0,
      avgScrollDepth: scrolls.length ? Math.round(ss.mean(scrolls)) : 0,
      customEvents,
      botHits,
      topPages: topPagesRaw,
      devices,
      countries: countriesRaw,
      webVitalsP75,
      generatedAt: new Date(),
    };

    await AnalyticsDailySummaryModel.findOneAndUpdate(
      { date: dateStr },
      { $set: payload },
      { upsert: true, returnDocument: "after" },
    );

    return payload;
  }

  /** Son 14 günde eksik kalan özetleri de tamamlar (sunucu o gece uyuduysa kendini onarır). */
  async runDailyRollup({ dryRun, report, backfillAll }) {
    const dates = Array.from({ length: 14 }, (_, i) => dayjs().tz(TZ).subtract(13 - i, "day").format("YYYY-MM-DD"));
    const stored = new Set((await AnalyticsDailySummaryModel.find({ date: { $in: dates } }).select("date").lean()).map((row) => row.date));
    const targets = dates.filter((date, index) => index >= 12 || !stored.has(date) || (backfillAll && index >= 7));
    if (dryRun) return { summary: `${targets.length} gün özetlenecek (${targets.join(", ")}).`, details: { targets } };

    const processed = [];
    for (const [index, date] of targets.entries()) {
      const doc = await this.rollupDay(date);
      processed.push({ date, views: doc.views, uniqueVisitors: doc.uniqueVisitors });
      report(((index + 1) / targets.length) * 100, date);
    }
    this.analyticsService?.flushCache?.();
    return { summary: `${processed.length} gün özetlendi (${targets[0]} → ${targets.at(-1)})`, details: { processed } };
  }

  async runRetentionCleanup({ dryRun }) {
    const retentionDays = getSetting("analyticsRetentionDays");
    const cutoff = dayjs().tz(TZ).subtract(retentionDays, "day").toDate();
    const filter = { createdAt: { $lt: cutoff } };
    if (dryRun) {
      const count = await AnalyticsEventModel.countDocuments(filter);
      return { summary: `${retentionDays} günden eski ${count} ham olay silinecek.`, details: { retentionDays, count } };
    }
    const { deletedCount = 0 } = await AnalyticsEventModel.deleteMany(filter);
    this.analyticsService?.flushCache?.();
    return { summary: `${retentionDays} günden eski ${deletedCount} ham olay temizlendi.`, details: { retentionDays, cutoff: cutoff.toISOString(), deletedCount } };
  }

  async runScheduledPublish({ dryRun }) {
    const items = await publishDueBlogs({ dryRun });
    return { summary: items.length ? `${items.length} yazı ${dryRun ? "yayınlanacak" : "yayınlandı"}: ${items.map((blog) => blog.title).join(", ")}` : "Yayın zamanı gelen yazı yok.", details: { count: items.length }, empty: !items.length };
  }

  async runTrashPurge({ dryRun }) {
    const count = await purgeExpiredTrash({ dryRun });
    return { summary: `${count} içerik kalıcı olarak ${dryRun ? "silinecek" : "silindi"}.`, details: { count } };
  }

  async runBackup({ dryRun, triggeredBy }) {
    if (!isCloudBackupConfigured()) return { summary: "Atlandı: BACKUP_ENCRYPTION_KEY tanımlı değil.", details: { skipped: true } };
    if (dryRun) return { summary: "Yedek alınıp Cloudinary'ye yüklenecek.", details: {} };
    const result = await runCloudBackup(triggeredBy);
    return { summary: `Yedek yüklendi (${Math.round(result.bytes / 1024)} KB).`, details: result.counts };
  }

  async runWeeklyDigest({ dryRun }) {
    const overview = await this.analyticsService.getOverview({ days: 7, skipCache: true });
    const sys = getSystemMetricsSnapshot();
    const digest = {
      generatedAt: dayjs().tz(TZ).format("YYYY-MM-DD HH:mm"),
      period: "Son 7 Gün",
      pageviews: overview.kpis.pageviews,
      pageviewsDeltaPct: overview.comparisons?.pageviews?.deltaPct ?? 0,
      uniqueVisitors: overview.kpis.uniqueVisitors,
      medianDurationSec: overview.kpis.medianDurationSec,
      bounceRate: overview.kpis.bounceRate,
      topPage: overview.topPages?.[0]?.path || "/",
      serverErrorRate: sys.http.errorRate,
      rssMb: sys.process.rssMb,
    };

    let webhookSent = false;
    const webhookUrl = process.env.WEEKLY_DIGEST_WEBHOOK_URL?.trim();
    if (webhookUrl && !dryRun) {
      try {
        await fetch(webhookUrl, {
          method: "POST",
          signal: AbortSignal.timeout(8000),
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            text: `Haftalık Portfolyo Özeti (${digest.generatedAt}): ${digest.pageviews} görüntüleme (${digest.pageviewsDeltaPct >= 0 ? "+" : ""}${digest.pageviewsDeltaPct}%), ${digest.uniqueVisitors} tekil, medyan kalış ${digest.medianDurationSec}sn, en popüler sayfa: ${digest.topPage}, sunucu hata oranı: %${digest.serverErrorRate}.`,
            digest,
          }),
        });
        webhookSent = true;
      } catch (err) {
        logger.warn("Weekly digest webhook failed", { error: err.message });
      }
    }

    return {
      summary: `Haftalık özet oluşturuldu: ${digest.pageviews} görüntüleme (${digest.pageviewsDeltaPct >= 0 ? "+" : ""}${digest.pageviewsDeltaPct}%), ${digest.uniqueVisitors} tekil${webhookSent ? " · Webhook gönderildi" : ""}.`,
      details: { digest, webhookSent },
    };
  }

  async runJob(jobName, triggeredBy = "manual", { dryRun = false } = {}) {
    const def = JOB_DEFS.find((j) => j.name === jobName);
    if (!def) {
      throw new HttpError(400, `Geçersiz görev adı: ${jobName}`);
    }
    if (this.running.has(jobName)) {
      throw new HttpError(409, `"${def.label}" görevi şu anda zaten çalışıyor.`);
    }

    this.running.add(jobName);
    const startedAt = new Date();
    try {
      const report = (progress, message = "") => emitEvent("cron.progress", { jobName, progress: Math.round(progress), message });
      const runners = {
        "daily-rollup": (context) => this.runDailyRollup(context),
        "retention-cleanup": (context) => this.runRetentionCleanup(context),
        "weekly-digest": (context) => this.runWeeklyDigest(context),
        "scheduled-publish": (context) => this.runScheduledPublish(context),
        "trash-purge": (context) => this.runTrashPurge(context),
        "cloud-backup": (context) => this.runBackup(context),
      };
      if (!def.quiet) report(0);
      const result = await runners[jobName]({ dryRun, report, triggeredBy, backfillAll: triggeredBy === "manual" });
      if (!def.quiet) report(100, result.summary);
      // Deneme koşusu iz bırakmaz; dakikalık görev yalnız iş yaptığında loglanır
      if (dryRun || (def.quiet && result.empty && triggeredBy === "cron")) return { jobName, dryRun, summary: result.summary, details: result.details };

      const finishedAt = new Date();
      const logDoc = await AnalyticsCronLogModel.create({
        jobName,
        status: "success",
        triggeredBy,
        startedAt,
        finishedAt,
        durationMs: finishedAt.getTime() - startedAt.getTime(),
        summary: result.summary,
        details: result.details,
      });

      return logDoc.toObject();
    } catch (err) {
      emitEvent("cron.failed", { jobName, error: err.message });
      const finishedAt = new Date();
      await AnalyticsCronLogModel.create({
        jobName,
        status: "error",
        triggeredBy,
        startedAt,
        finishedAt,
        durationMs: finishedAt.getTime() - startedAt.getTime(),
        summary: err.message,
        details: { stack: err.stack?.slice(0, 400) },
      });
      throw err;
    } finally {
      this.running.delete(jobName);
    }
  }

  async getStatus() {
    const [recentLogs, rollupCount, latestRollups] = await Promise.all([
      AnalyticsCronLogModel.find().sort({ createdAt: -1 }).limit(30).lean(),
      AnalyticsDailySummaryModel.countDocuments(),
      AnalyticsDailySummaryModel.find().sort({ date: -1 }).limit(14).lean(),
    ]);

    const lastByJob = new Map();
    for (const log of recentLogs) {
      if (!lastByJob.has(log.jobName)) {
        lastByJob.set(log.jobName, log);
      }
    }

    return {
      schedulerActive: this.started,
      timezone: TZ,
      retentionDays: getSetting("analyticsRetentionDays"),
      webhookConfigured: Boolean(process.env.WEEKLY_DIGEST_WEBHOOK_URL?.trim()),
      rollupDaysStored: rollupCount,
      jobs: JOB_DEFS.map((def) => {
        const last = lastByJob.get(def.name);
        return {
          ...def,
          isRunning: this.running.has(def.name),
          lastRunAt: last?.finishedAt || null,
          lastStatus: last?.status || "idle",
          lastDurationMs: last?.durationMs || 0,
          lastSummary: last?.summary || "Henüz çalıştırılmadı.",
        };
      }),
      recentLogs: recentLogs.map((l) => ({
        id: String(l._id),
        jobName: l.jobName,
        status: l.status,
        triggeredBy: l.triggeredBy,
        startedAt: l.startedAt,
        finishedAt: l.finishedAt,
        durationMs: l.durationMs,
        summary: l.summary,
      })),
      latestRollups: latestRollups.map((r) => ({
        date: r.date,
        views: r.views,
        uniqueVisitors: r.uniqueVisitors,
        sessions: r.sessions,
        medianDurationSec: r.medianDurationSec,
        p95DurationSec: r.p95DurationSec,
        bounceRate: r.bounceRate,
        botHits: r.botHits,
      })),
    };
  }
}

export const createAnalyticsScheduler = (deps) => new AnalyticsScheduler(deps);

export default AnalyticsScheduler;
