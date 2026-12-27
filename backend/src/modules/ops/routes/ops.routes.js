import crypto from "node:crypto";
import express from "express";
import mongoose from "mongoose";
import swaggerUi from "swagger-ui-express";
import { z } from "zod";
import { HttpError } from "../../../shared/errors/HttpError.js";
import { rateLimit } from "../../../shared/interfaces/http/rateLimiter.js";
import { validateRequest } from "../../../shared/interfaces/http/middleware/validation.middleware.js";
import { emitEvent, onAnyEvent } from "../../../shared/infrastructure/events/eventBus.js";
import { getSystemMetricsSnapshot } from "../../../shared/infrastructure/observability/metrics.js";
import { hashOwnerIp } from "../../analytics/application/services/AnalyticsService.js";
import AboutModel from "../../about/infrastructure/persistence/mongoose/AboutModel.js";
import { ProjectModel } from "../../project/infrastructure/persistence/mongoose/ProjectModel.js";
import { BuildMetricModel, ClientErrorModel, NotificationModel } from "../models/index.js";
import { API_SCOPES, createApiKey, listApiKeys, revokeApiKey } from "../services/apiKeys.service.js";
import * as audience from "../services/audience.service.js";
import { listAudit } from "../services/audit.service.js";
import { buildBackupZip, downloadBackup, isCloudBackupConfigured, listBackups, restoreFromZip } from "../services/backup.service.js";
import * as content from "../services/content.service.js";
import { enqueueJob, getJob, listJobs } from "../services/jobs.service.js";
import { deleteMedia, listMedia } from "../services/media.service.js";
import * as observability from "../services/observability.service.js";
import { getSetting, listSettings, updateSetting } from "../services/settings.service.js";

const ABOUT_LISTS = ["sections", "experiences", "services", "skills", "principles", "toolbox", "certifications", "awards", "testimonials", "facts", "faq", "socials"];
const today = () => new Date().toISOString().slice(0, 10);
const ids = z.array(z.string().regex(/^[a-f0-9]{24}$/i)).min(1).max(500);
const campaign = z.object({
  subject: z.string().trim().min(1).max(150),
  markdown: z.string().min(10).max(200_000),
  segment: z.object({ source: z.string().max(60).optional(), since: z.string().max(40).optional() }).optional(),
});
const buildMetric = z.object({
  commit: z.string().trim().min(4).max(64),
  builtAt: z.coerce.date(),
  entryGzipKb: z.number().nonnegative(),
  totalGzipKb: z.number().nonnegative(),
  chunkCount: z.number().int().nonnegative(),
  topChunks: z.array(z.object({ name: z.string().max(200), gzipKb: z.number() })).max(20).default([]),
});
const preferences = z.object({
  theme: z.enum(["light", "dark"]),
  language: z.enum(["tr", "en"]),
  timezone: z.string().max(60),
  notifications: z.object({ email: z.boolean(), browser: z.boolean() }),
  admin: z.object({
    density: z.enum(["comfortable", "compact"]).optional(),
    columns: z.record(z.string().max(40), z.array(z.string().max(40)).max(40)).optional(),
    savedViews: z.array(z.object({ id: z.string().max(40), page: z.string().max(40), name: z.string().trim().min(1).max(60), query: z.string().max(1000) })).max(50).optional(),
  }),
}).partial();

export const createOpsRouter = ({ middleware, userRepository, scheduler, getOpenApi }) => {
  const router = express.Router();
  const actor = (req) => req.user?.username ?? "";

  // ── Dış izleme (UptimeRobot vb.): gizli anahtar varsa zorunlu ──
  router.get("/uptime-ping", rateLimit({ name: "uptime", windowMs: 60_000, max: 30 }), async (req, res) => {
    const secret = process.env.UPTIME_PING_TOKEN;
    const same = (value) => crypto.createHash("sha256").update(String(value ?? "")).digest();
    if (!secret || !crypto.timingSafeEqual(same(req.query.token), same(secret))) throw new HttpError(404, "Not Found");
    await observability.recordUptimePing({ source: req.query.source, latencyMs: req.query.latency });
    res.json({ ok: true, uptime: Math.round(process.uptime()) });
  });

  router.use(middleware.protect, middleware.authorizeAdmin);

  // ── Canlı akış (SSE) ──
  router.get("/stream", (req, res) => {
    res.set({ "Content-Type": "text/event-stream", "Cache-Control": "no-store, no-transform", Connection: "keep-alive", "X-Accel-Buffering": "no" });
    res.flushHeaders();
    const send = (event, data) => res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
    const metrics = () => {
      const { process: proc, http } = getSystemMetricsSnapshot();
      send("metrics", { at: Date.now(), cpuPct: proc.cpuPct, rssMb: proc.rssMb, eventLoopP99Ms: proc.eventLoopP99Ms, requests: http.total, errors: http.status5xx });
    };
    metrics();
    const timer = setInterval(metrics, 5000);
    // Oturum iptal edildiğinde akış açık kalmasın; istemci yeniden bağlanırken yetki tekrar denetlenir
    const expire = setTimeout(() => res.end(), 10 * 60_000);
    const stop = onAnyEvent(({ type, payload, at }) => send("activity", { type, payload, at }));
    res.on("close", () => {
      clearInterval(timer);
      clearTimeout(expire);
      stop();
    });
  });

  // ── Bildirim merkezi ──
  router.get("/notifications", async (_req, res) => {
    const [items, unread] = await Promise.all([
      NotificationModel.find().sort({ createdAt: -1 }).limit(50).lean(),
      NotificationModel.countDocuments({ readAt: null }),
    ]);
    res.json({ items, unread });
  });
  router.post("/notifications/read", async (req, res) => {
    const filter = mongoose.isValidObjectId(req.body?.id) ? { _id: req.body.id } : { readAt: null };
    await NotificationModel.updateMany(filter, { $set: { readAt: new Date() } });
    res.json({ ok: true });
  });

  // ── Gözlemlenebilirlik ──
  router.get("/audit", async (req, res) => res.json(await listAudit(req.query)));
  router.get("/health-score", async (_req, res) => res.json(await observability.healthScore(userRepository)));
  router.get("/security", async (_req, res) => res.json(await observability.securityBoard(userRepository)));
  router.get("/diagnostics", (_req, res) => res.json(observability.getDiagnostics()));
  router.get("/database", async (_req, res) => res.json(await observability.collectionSizes()));
  router.get("/integrations", (_req, res) => res.json(observability.integrationMatrix()));
  router.get("/uptime", async (_req, res) => res.json(await observability.uptimeSummary()));
  router.get("/client-errors", async (_req, res) => res.json(await ClientErrorModel.find().sort({ lastSeenAt: -1 }).limit(100).lean()));
  router.get("/build-metrics", async (_req, res) => res.json(await BuildMetricModel.find().sort({ builtAt: -1 }).limit(40).lean()));
  router.post("/build-metrics", validateRequest(buildMetric), async (req, res) => {
    await BuildMetricModel.updateOne({ commit: req.body.commit }, { $set: req.body }, { upsert: true });
    res.status(201).json({ ok: true });
  });

  // ── Ayarlar ve kişisel hariç tutma ──
  router.get("/settings", (req, res) => {
    const hash = hashOwnerIp(req.ip);
    res.json({ items: listSettings().filter((item) => item.group !== "internal"), ipExcluded: getSetting("excludedIpHashes").includes(hash) });
  });
  router.put("/settings/:key", validateRequest(z.object({ value: z.union([z.boolean(), z.number(), z.array(z.string()), z.null()]) })), async (req, res) => {
    res.json(await updateSetting(req.params.key, req.body.value, actor(req)));
  });
  router.post("/exclude-my-ip", async (req, res) => {
    const hash = hashOwnerIp(req.ip);
    const current = getSetting("excludedIpHashes");
    const excluded = !current.includes(hash);
    await updateSetting("excludedIpHashes", excluded ? [...current, hash].slice(-20) : current.filter((item) => item !== hash), actor(req));
    res.json({ ipExcluded: excluded });
  });

  router.get("/preferences", async (req, res) => res.json(await userRepository.getPreferences(req.user.id)));
  router.patch("/preferences", validateRequest(preferences), async (req, res) => res.json(await userRepository.updatePreferences(req.user.id, req.body)));

  // ── API anahtarları ──
  router.get("/api-keys", async (_req, res) =>
    res.json({ keys: await listApiKeys(), scopes: Object.entries(API_SCOPES).map(([id, { label }]) => ({ id, label })) }));
  router.post("/api-keys", validateRequest(z.object({ name: z.string().trim().min(1).max(80), scopes: z.array(z.string()).min(1), expiresInDays: z.number().int().min(1).max(365).default(90) })), async (req, res) =>
    res.status(201).json(await createApiKey({ ...req.body, createdBy: String(req.user.id) })));
  router.delete("/api-keys/:id", async (req, res) => res.json(await revokeApiKey(req.params.id)));

  // ── İş kuyruğu ──
  router.get("/jobs", async (_req, res) => res.json(await listJobs()));
  router.get("/jobs/:id", async (req, res) => res.json(await getJob(req.params.id)));
  router.post("/jobs/media-orphans", async (req, res) => res.status(202).json(await enqueueJob("media-orphans", {}, String(req.user.id))));

  // ── Çöp kutusu, yönlendirme, taksonomi, arama ──
  router.get("/trash", async (_req, res) => res.json(await content.listTrash()));
  router.post("/trash/:type/:id/restore", async (req, res) => res.json(await content.restoreTrash(req.params.type, req.params.id)));
  router.delete("/trash/:type/:id", async (req, res) => res.json(await content.purgeTrash(req.params.type, req.params.id)));

  router.get("/redirects", async (_req, res) => res.json(await content.listRedirects()));
  router.post("/redirects", validateRequest(z.object({ from: z.string().max(300), to: z.string().max(300) })), async (req, res) => res.status(201).json(await content.saveRedirect(req.body)));
  router.delete("/redirects/:id", async (req, res) => res.json(await content.deleteRedirect(req.params.id)));

  router.get("/taxonomy/:field", async (req, res) => res.json(await content.listTaxonomy(req.params.field)));
  router.post("/taxonomy/:field", validateRequest(z.object({ from: z.array(z.string().min(1)).min(1).max(50), to: z.string().trim().max(80).default("") })), async (req, res) =>
    res.json(await content.changeTaxonomy(req.params.field, req.body)));

  router.get("/search", async (req, res) => res.json(await content.searchContent(req.query.q)));
  router.post("/preview-token", validateRequest(z.object({ type: z.string(), id: z.string(), hours: z.number().optional() })), async (req, res) =>
    res.status(201).json(await content.createPreviewToken(req.body.type, req.body.id, req.body.hours)));
  router.post("/translations/link", validateRequest(z.object({ ids })), async (req, res) => res.json(await content.linkTranslations(req.body.ids)));

  // ── Sıralama ──
  router.post("/order/projects", validateRequest(z.object({ ids })), async (req, res) => {
    await ProjectModel.bulkWrite(
      req.body.ids.map((id, index) => ({ updateOne: { filter: { _id: id }, update: { $set: { sortOrder: index + 1 } }, timestamps: false } })),
    );
    emitEvent("content.changed", { type: "project" });
    res.json({ ok: true });
  });
  router.post("/order/about/:list", validateRequest(z.object({ order: z.array(z.number().int().nonnegative()).min(1).max(200) })), async (req, res) => {
    if (!ABOUT_LISTS.includes(req.params.list)) throw new HttpError(400, "Bu liste sıralanamaz.");
    const doc = await AboutModel.findOne({ slug: "main" });
    const list = doc?.[req.params.list];
    const { order } = req.body;
    if (!Array.isArray(list) || order.length !== list.length || new Set(order).size !== order.length || Math.max(...order) >= list.length) {
      throw new HttpError(409, "Liste siz sıralarken değişti; sayfayı yenileyin.", { code: "EDIT_CONFLICT" });
    }
    const items = list.map((item) => item.toObject?.() ?? item);
    doc[req.params.list] = order.map((from, index) => ({ ...items[from], order: index }));
    await doc.save();
    emitEvent("content.changed", { type: "about" });
    res.json({ ok: true });
  });

  // ── Medya ──
  router.get("/media", async (req, res) => res.json(await listMedia(req.query.cursor)));
  router.delete("/media", async (req, res) => res.json(await deleteMedia(req.body?.publicIds)));

  // ── Yedekler ──
  router.get("/backup", async (_req, res) => res.json({ configured: isCloudBackupConfigured(), items: await listBackups() }));
  router.get("/backup/export", async (_req, res) => {
    const { buffer } = await buildBackupZip();
    res.attachment(`portfolyo-yedek-${today()}.zip`).type("application/zip").send(buffer);
  });
  router.post("/backup/run", async (req, res) => res.json(await scheduler.runJob("cloud-backup", "manual")));
  router.get("/backup/download/:id", async (req, res) => {
    res.attachment(`portfolyo-yedek-${today()}.zip`).type("application/zip").send(await downloadBackup(req.params.id));
  });
  router.post("/backup/restore", validateRequest(z.object({ id: z.string(), dryRun: z.boolean().default(true) })), async (req, res) => {
    res.json(await restoreFromZip(await downloadBackup(req.body.id), { dryRun: req.body.dryRun }));
  });

  // ── Mesajlar ──
  router.get("/messages", async (req, res) => res.json(await audience.listMessages(req.query)));
  router.patch("/messages/:id", async (req, res) => res.json(await audience.updateMessage(req.params.id, req.body?.status)));
  router.post("/messages/:id/reply", async (req, res) => res.json(await audience.replyToMessage(req.params.id, req.body?.body, actor(req))));

  // ── Bülten ──
  router.get("/newsletter", async (req, res) => res.json(await audience.listSubscribers(req.query)));
  router.get("/newsletter/export", async (req, res) => res.attachment(`aboneler-${today()}.csv`).type("text/csv").send(await audience.exportSubscribers(req.query)));
  router.delete("/newsletter/:id", async (req, res) => res.json(await audience.deleteSubscriber(req.params.id)));
  router.post("/newsletter/preview", (req, res) => res.json({ html: audience.renderNewsletter(req.body?.markdown) }));
  router.post("/newsletter/test", validateRequest(campaign), async (req, res) => res.json(await audience.sendTestCampaign(req.body, req.user.email)));
  router.post("/newsletter/send", validateRequest(campaign), async (req, res) => {
    audience.validateCampaign(req.body);
    res.status(202).json(await enqueueJob("newsletter-send", { ...req.body, campaignId: crypto.randomUUID() }, String(req.user.id)));
  });

  // ── API dokümanı ──
  router.get("/openapi.json", (_req, res) => res.json(getOpenApi()));
  router.use("/docs", swaggerUi.serve, (req, res, next) => swaggerUi.setup(getOpenApi())(req, res, next));

  return router;
};

export default createOpsRouter;
