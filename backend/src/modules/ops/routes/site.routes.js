import crypto from "node:crypto";
import express from "express";
import { z } from "zod";
import { HttpError } from "../../../shared/errors/HttpError.js";
import { redactText } from "../../../shared/security/redact.js";
import { convertMarkdownToHtml } from "../../../shared/utils/markdown.js";
import { rateLimit } from "../../../shared/interfaces/http/rateLimiter.js";
import { validateRequest } from "../../../shared/interfaces/http/middleware/validation.middleware.js";
import { publicCache } from "../../../shared/interfaces/http/middleware/freshness.middleware.js";
import { isTurnstileEnabled, verifyTurnstileToken } from "../../comment/infrastructure/security/turnstile.js";
import { ClientErrorModel } from "../models/index.js";
import { createMessage } from "../services/audience.service.js";
import { CONTENT_TYPES, readPreviewToken, resolveRedirect } from "../services/content.service.js";
import { getPublicFlags, getSetting } from "../services/settings.service.js";
import { buildLlmsTxt, buildRss, buildSitemap, getPageMeta } from "../services/site.service.js";

const contactSchema = z.object({
  name: z.string().trim().min(2, "Adınızı yazın.").max(120),
  email: z.string().trim().toLowerCase().max(200).regex(/^[^\s@]{1,64}@[^\s@]+\.[^\s@]{2,}$/, "Geçerli bir e-posta adresi girin."),
  subject: z.string().trim().max(200).optional().default(""),
  message: z.string().trim().min(10, "Mesaj çok kısa.").max(5000),
  company: z.string().max(200).optional(),
  cfTurnstileResponse: z.string().max(4096).optional(),
});

const clientErrorSchema = z.object({
  message: z.string().min(1).max(500),
  stack: z.string().max(4000).optional().default(""),
  path: z.string().max(300).optional().default("/"),
  release: z.string().max(60).optional().default(""),
});

const browserOf = (userAgent = "") => userAgent.match(/(Firefox|Edg|OPR|Chrome|Safari)\/[\d]+/)?.[0] ?? "Bilinmiyor";

/** Herkese açık site uçları: bayraklar, beslemeler, yönlendirme, önizleme, iletişim. */
export const createSiteRouter = () => {
  const router = express.Router();
  const document = (type, build) => async (_req, res) => res.type(type).send(await build());

  router.get("/flags", publicCache(30, 60), (_req, res) => res.json(getPublicFlags()));
  router.get("/sitemap.xml", publicCache(600, 3600), document("application/xml", buildSitemap));
  router.get("/rss.xml", publicCache(600, 3600), document("application/rss+xml", buildRss));
  router.get("/llms.txt", publicCache(600, 3600), document("text/markdown", buildLlmsTxt));

  const lookupLimiter = rateLimit({ name: "site-lookup", windowMs: 60_000, max: 120 });
  router.get("/redirect", lookupLimiter, async (req, res) => {
    const hit = await resolveRedirect(req.query.path);
    res.status(hit ? 200 : 404).json(hit ?? { to: null });
  });
  router.get("/meta/:type/:slug", lookupLimiter, publicCache(300, 3600), async (req, res) => {
    const meta = await getPageMeta(req.params.type, req.params.slug);
    if (!meta) throw new HttpError(404, "Sayfa bulunamadı.");
    res.json(meta);
  });

  router.get("/preview/:token", lookupLimiter, async (req, res) => {
    const { type, id, expiresAt } = readPreviewToken(req.params.token);
    const query = CONTENT_TYPES[type].Model.findById(id);
    if (type === "blog") query.populate({ path: "author", select: "username profile.firstName profile.lastName profile.avatar" });
    const doc = await query.lean();
    if (!doc) throw new HttpError(404, "İçerik bulunamadı.");
    res.set("X-Robots-Tag", "noindex, nofollow").json({
      type,
      expiresAt: new Date(expiresAt),
      item: { ...doc, id: String(doc._id), ...(type === "blog" ? { content: convertMarkdownToHtml(doc.content) } : {}) },
    });
  });

  router.post(
    "/contact",
    rateLimit({ name: "contact", windowMs: 60 * 60_000, max: 5, message: "Çok fazla mesaj gönderildi. Lütfen daha sonra tekrar deneyin." }),
    validateRequest(contactSchema),
    async (req, res) => {
      const { company, cfTurnstileResponse, ...message } = req.body;
      if (company) return res.status(201).json({ ok: true }); // honeypot
      if (!getSetting("contactEnabled")) throw new HttpError(503, "İletişim formu geçici olarak kapalı.");
      if (isTurnstileEnabled() && !(await verifyTurnstileToken(cfTurnstileResponse, req.ip))) {
        throw new HttpError(400, "Bot olmadığınızı doğrulayamadık. Sayfayı yenileyip tekrar deneyin.");
      }
      await createMessage({ ...message, ip: req.ip, userAgent: req.get("user-agent") });
      return res.status(201).json({ ok: true });
    },
  );

  router.post(
    "/client-error",
    rateLimit({ name: "client-error", windowMs: 10 * 60_000, max: 20 }),
    express.text({ type: "text/plain", limit: "16kb" }),
    (req, _res, next) => {
      if (typeof req.body === "string") {
        try {
          req.body = JSON.parse(req.body);
        } catch {
          req.body = {};
        }
      }
      next();
    },
    validateRequest(clientErrorSchema),
    async (req, res) => {
      const message = redactText(req.body.message);
      const stack = redactText(req.body.stack);
      const fingerprint = crypto.createHash("sha1").update(`${message}|${stack.split("\n").slice(0, 3).join("|")}`).digest("hex");
      await ClientErrorModel.updateOne(
        { fingerprint },
        { $set: { message, stack, path: redactText(req.body.path), release: req.body.release, browser: browserOf(req.get("user-agent")), lastSeenAt: new Date() }, $inc: { count: 1 } },
        { upsert: true, setDefaultsOnInsert: false },
      );
      res.status(202).json({ ok: true });
    },
  );

  return router;
};

export default createSiteRouter;
