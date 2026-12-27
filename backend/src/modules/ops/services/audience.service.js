import { marked } from "marked";
import sanitizeHtml from "sanitize-html";
import { HttpError } from "../../../shared/errors/HttpError.js";
import { csvRows } from "../../../shared/csv/csvSafe.js";
import { emitEvent } from "../../../shared/infrastructure/events/eventBus.js";
import { SubscriberModel } from "../../newsletter/infrastructure/persistence/mongoose/SubscriberModel.js";
import { ContactMessageModel } from "../models/index.js";
import { escapeHtml, isMailConfigured, sendMail } from "./mailer.js";
import { siteUrl } from "./site.service.js";

const paging = ({ page, limit }) => ({ size: Math.min(100, Math.max(1, Number(limit) || 30)), current: Math.max(1, Number(page) || 1) });
const escapeRegex = (value) => String(value).slice(0, 80).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// ── İletişim gelen kutusu ───────────────────────────────────────────────────
const MESSAGE_STATUSES = ["new", "read", "replied", "archived", "spam"];

export const createMessage = async ({ name, email, subject = "", message, ip, userAgent }) => {
  const doc = await ContactMessageModel.create({ name, email, subject, message, ipAddress: ip, userAgent: userAgent?.slice(0, 240) });
  emitEvent("message.created", { id: String(doc._id), name: name.slice(0, 60), subject: subject.slice(0, 80) || "(konu yok)" });
  return { id: String(doc._id) };
};

export const listMessages = async ({ status, q, ...query }) => {
  const { size, current } = paging(query);
  const filter = MESSAGE_STATUSES.includes(status) ? { status } : { status: { $nin: ["archived", "spam"] } };
  if (q) {
    const pattern = new RegExp(escapeRegex(q), "i");
    filter.$or = [{ name: pattern }, { email: pattern }, { subject: pattern }, { message: pattern }];
  }
  const [items, total, unread] = await Promise.all([
    ContactMessageModel.find(filter).sort({ createdAt: -1 }).skip((current - 1) * size).limit(size).lean(),
    ContactMessageModel.countDocuments(filter),
    ContactMessageModel.countDocuments({ status: "new" }),
  ]);
  return { items, total, unread, totalPages: Math.ceil(total / size) };
};

export const updateMessage = async (id, status) => {
  if (!MESSAGE_STATUSES.includes(status)) throw new HttpError(400, "Geçersiz durum.");
  const doc = await ContactMessageModel.findByIdAndUpdate(id, { $set: { status } }, { returnDocument: "after" }).lean();
  if (!doc) throw new HttpError(404, "Mesaj bulunamadı.");
  return doc;
};

export const replyToMessage = async (id, body, by) => {
  const text = String(body ?? "").trim();
  if (!text || text.length > 5000) throw new HttpError(400, "Yanıt 1–5000 karakter olmalı.");
  const message = await ContactMessageModel.findById(id).lean();
  if (!message) throw new HttpError(404, "Mesaj bulunamadı.");
  const delivered = await sendMail({
    to: message.email,
    subject: message.subject ? `Re: ${message.subject}` : "Mesajınıza yanıt",
    html: `<p>${escapeHtml(text).replace(/\n/g, "<br>")}</p><hr><blockquote>${escapeHtml(message.message).replace(/\n/g, "<br>")}</blockquote>`,
  });
  if (!delivered) throw new HttpError(502, isMailConfigured() ? "E-posta gönderilemedi. Yanıt kaydedilmedi." : "E-posta gönderimi yapılandırılmamış (BREVO_API_KEY).");
  return ContactMessageModel.findByIdAndUpdate(id, { $set: { status: "replied" }, $push: { replies: { body: text, sentAt: new Date(), delivered, by } } }, { returnDocument: "after" }).lean();
};

// ── Bülten ──────────────────────────────────────────────────────────────────
const segmentFilter = ({ status, source, since, q } = {}) => {
  const filter = {};
  if (["pending", "subscribed", "unsubscribed"].includes(status)) filter.status = status;
  if (typeof source === "string" && source) filter.source = source;
  if (Number.isFinite(Date.parse(since))) filter.createdAt = { $gte: new Date(since) };
  if (typeof q === "string" && q) filter.email = new RegExp(escapeRegex(q), "i");
  return filter;
};

export const listSubscribers = async (query) => {
  const { size, current } = paging(query);
  const filter = segmentFilter(query);
  const [items, total, counts, sources] = await Promise.all([
    SubscriberModel.find(filter).select("email status source createdAt subscribedAt unsubscribedAt").sort({ createdAt: -1 }).skip((current - 1) * size).limit(size).lean(),
    SubscriberModel.countDocuments(filter),
    SubscriberModel.aggregate([{ $group: { _id: "$status", count: { $sum: 1 } } }]),
    SubscriberModel.distinct("source"),
  ]);
  return { items, total, totalPages: Math.ceil(total / size), counts: Object.fromEntries(counts.map((row) => [row._id, row.count])), sources, mailConfigured: isMailConfigured() };
};

export const exportSubscribers = async (query) => {
  const rows = await SubscriberModel.find(segmentFilter(query)).select("email status source createdAt").sort({ createdAt: -1 }).lean();
  const cell = (value) => `"${String(value ?? "").replace(/"/g, '""')}"`;
  const lines = csvRows(rows.map((row) => ({ email: row.email, status: row.status, source: row.source, createdAt: row.createdAt?.toISOString() }))).map((row) => Object.values(row).map(cell).join(","));
  return `\uFEFF"E-posta","Durum","Kaynak","Kayıt"\n${lines.join("\n")}`;
};

export const deleteSubscriber = async (id) => {
  await SubscriberModel.deleteOne({ _id: id });
  return { ok: true };
};

export const renderNewsletter = (markdown) =>
  sanitizeHtml(marked.parse(String(markdown ?? ""), { async: false }), {
    allowedTags: [...sanitizeHtml.defaults.allowedTags, "img"],
    allowedAttributes: { a: ["href"], img: ["src", "alt", "width"] },
    allowedSchemes: ["https", "mailto"],
  });

const unsubscribeUrl = (token) => `${siteUrl()}/bulten-cikis?token=${token}`;
const apiUrl = () => (process.env.RENDER_EXTERNAL_URL || process.env.PUBLIC_API_URL || "").replace(/\/+$/, "");

const deliver = ({ email, unsubscribeToken }, { subject, html }) => {
  const oneClick = apiUrl() ? `<${apiUrl()}/api/newsletter/unsubscribe?token=${unsubscribeToken}>` : `<${unsubscribeUrl(unsubscribeToken)}>`;
  return sendMail({
    to: email,
    subject,
    html: `${html}<hr><p style="font-size:12px"><a href="${unsubscribeUrl(unsubscribeToken)}">Abonelikten ayrıl</a></p>`,
    headers: { "List-Unsubscribe": oneClick, ...(apiUrl() ? { "List-Unsubscribe-Post": "List-Unsubscribe=One-Click" } : {}) },
  });
};

export const validateCampaign = ({ subject, markdown }) => {
  const title = String(subject ?? "").trim();
  if (!title || title.length > 150 || /[\r\n]/.test(title)) throw new HttpError(400, "Konu 1–150 karakter olmalı.");
  if (String(markdown ?? "").trim().length < 10) throw new HttpError(400, "İçerik çok kısa.");
  if (!isMailConfigured()) throw new HttpError(409, "E-posta gönderimi yapılandırılmamış (BREVO_API_KEY).");
  return { subject: title, html: renderNewsletter(markdown) };
};

export const sendTestCampaign = async (input, email) => {
  const campaign = validateCampaign(input);
  if (!email) throw new HttpError(400, "Test adresi yok.");
  if (!(await sendMail({ to: email, subject: `[TEST] ${campaign.subject}`, html: campaign.html }))) throw new HttpError(502, "Test e-postası gönderilemedi.");
  return { ok: true };
};

/** Kuyruk işi: onaylı abonelere tek tek gönderir. */
export const runCampaign = async (input, { report }) => {
  const campaign = validateCampaign(input);
  const audience = await SubscriberModel.find({ ...segmentFilter(input.segment), status: "subscribed", lastCampaignId: { $ne: input.campaignId } }).select("email unsubscribeToken").lean();
  let sent = 0;
  let failed = 0;
  for (const [index, subscriber] of audience.entries()) {
    const ok = await deliver(subscriber, campaign);
    // İş yarıda kesilip yeniden başlarsa aynı kişiye ikinci kez gitmez
    if (ok) await SubscriberModel.updateOne({ _id: subscriber._id }, { $set: { lastCampaignId: input.campaignId } });
    if (ok) sent += 1;
    else failed += 1;
    await report(((index + 1) / audience.length) * 100, `${index + 1}/${audience.length}`);
  }
  return { audience: audience.length, sent, failed };
};
