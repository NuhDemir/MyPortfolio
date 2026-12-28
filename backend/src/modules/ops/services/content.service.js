import crypto from "node:crypto";
import mongoose from "mongoose";
import { HttpError } from "../../../shared/errors/HttpError.js";
import { inTransaction } from "../../../shared/infrastructure/database/transaction.js";
import { emitEvent } from "../../../shared/infrastructure/events/eventBus.js";
import BlogModel from "../../blog/infrastructure/persistence/mongoose/BlogModel.js";
import { ProjectModel } from "../../project/infrastructure/persistence/mongoose/ProjectModel.js";
import ResourceModel from "../../resources/infrastructure/persistence/mongoose/ResourceModel.js";
import { ApiKeyModel, RedirectModel } from "../models/index.js";
import { groupBy } from "../../../shared/utils/groupBy.js";

export const CONTENT_TYPES = {
  blog: { Model: BlogModel, basePath: "/blog", label: "Blog" },
  project: { Model: ProjectModel, basePath: "/projects", label: "Proje" },
  resource: { Model: ResourceModel, basePath: "/kaynaklar", label: "Kaynak" },
};
const TRASH_DAYS = 30;

const typeOf = (type) => {
  const entry = Object.hasOwn(CONTENT_TYPES, type) ? CONTENT_TYPES[type] : null;
  if (!entry) throw new HttpError(400, "Geçersiz içerik türü.");
  return entry;
};
const assertId = (id) => {
  if (!mongoose.isValidObjectId(id)) throw new HttpError(400, "Geçersiz kimlik.");
};

// ── Çöp kutusu ──────────────────────────────────────────────────────────────
export const listTrash = async () => {
  const groups = await Promise.all(
    Object.entries(CONTENT_TYPES).map(async ([type, { Model, label }]) => {
      const docs = await Model.find({ deletedAt: { $ne: null } }).select("title trashedSlug deletedAt").sort({ deletedAt: -1 }).lean();
      return docs.map((doc) => ({
        id: String(doc._id), type, label, title: doc.title, slug: doc.trashedSlug, deletedAt: doc.deletedAt,
        purgeAt: new Date(doc.deletedAt.getTime() + TRASH_DAYS * 86_400_000),
      }));
    }),
  );
  return groups.flat().sort((a, b) => b.deletedAt - a.deletedAt);
};

export const restoreTrash = async (type, id) => {
  assertId(id);
  const restored = await typeOf(type).Model.restoreFromTrash(id);
  if (!restored) throw new HttpError(404, "Kayıt çöp kutusunda değil.");
  return restored;
};

export const purgeTrash = async (type, id) => {
  assertId(id);
  const { deletedCount } = await typeOf(type).Model.deleteOne({ _id: id, deletedAt: { $ne: null } });
  if (!deletedCount) throw new HttpError(404, "Kayıt çöp kutusunda değil.");
  return { ok: true };
};

export const purgeExpiredTrash = async ({ dryRun = false } = {}) => {
  const filter = { deletedAt: { $ne: null, $lt: new Date(Date.now() - TRASH_DAYS * 86_400_000) } };
  let count = 0;
  for (const { Model } of Object.values(CONTENT_TYPES)) {
    count += dryRun ? await Model.countDocuments(filter) : (await Model.deleteMany(filter)).deletedCount;
  }
  return count;
};

// ── Zamanlanmış yayın ───────────────────────────────────────────────────────
export const publishDueBlogs = async ({ dryRun = false, now = new Date() } = {}) => {
  const due = await BlogModel.find({ status: "scheduled", scheduledFor: { $ne: null, $lte: now } }).select("title slug scheduledFor").lean();
  if (dryRun) return due;
  const published = [];
  for (const blog of due) {
    // status koşulu: eşzamanlı çalışan ikinci instance aynı yazıyı iki kez yayınlamaz
    const result = await BlogModel.updateOne(
      { _id: blog._id, status: "scheduled" },
      { $set: { status: "published", isPublished: true, publishedAt: blog.scheduledFor, updatedAt: now } },
    );
    if (result.modifiedCount) {
      published.push(blog);
      emitEvent("blog.auto_published", { title: blog.title, slug: blog.slug });
      emitEvent("content.changed", { type: "blog", slug: blog.slug });
    }
  }
  return published;
};

// ── Taksonomi ───────────────────────────────────────────────────────────────
const TAXONOMY_FIELDS = { tags: { array: true, types: ["blog", "project", "resource"] }, category: { array: false, types: ["blog", "project"] } };
const taxonomyField = (field) => {
  if (!Object.hasOwn(TAXONOMY_FIELDS, field)) throw new HttpError(400, "Geçersiz taksonomi alanı.");
  return TAXONOMY_FIELDS[field];
};

/** "React", "react.js", "ReactJS" → aynı anahtar; olası tekrarları bulmak için. */
export const taxonomyKey = (value) =>
  String(value).toLocaleLowerCase("tr").normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/(\.|\s|-)?js$/, "").replace(/[^\p{L}\p{N}+#]/gu, "");

export const listTaxonomy = async (field) => {
  const { array, types } = taxonomyField(field);
  const totals = new Map();
  for (const type of types) {
    const rows = await CONTENT_TYPES[type].Model.aggregate([
      ...(array ? [{ $unwind: `$${field}` }] : []),
      { $match: { [field]: { $nin: [null, ""] } } },
      { $group: { _id: `$${field}`, count: { $sum: 1 } } },
    ]);
    for (const { _id, count } of rows) {
      const entry = totals.get(_id) ?? { name: _id, total: 0, byType: {} };
      entry.total += count;
      entry.byType[type] = count;
      totals.set(_id, entry);
    }
  }
  const items = [...totals.values()].sort((a, b) => b.total - a.total);
  const groups = groupBy(items, (item) => taxonomyKey(item.name));
  return { items, duplicates: [...groups.values()].filter((group) => group.length > 1).map((group) => group.map((item) => item.name)) };
};

/** Birleştir / yeniden adlandır (to dolu) veya sil (to boş; yalnız etiketler). */
export const changeTaxonomy = async (field, { from, to }) => {
  const { array, types } = taxonomyField(field);
  const sources = [...new Set((Array.isArray(from) ? from : [from]).filter((value) => typeof value === "string" && value))];
  const target = typeof to === "string" ? to.trim() : "";
  if (!sources.length) throw new HttpError(400, "Değiştirilecek değer seçilmedi.");
  if (!array && !target) throw new HttpError(400, "Kategori silinemez; yeni bir ad verin.");

  const affected = await inTransaction(async () => {
    let count = 0;
    for (const type of types) {
      const { Model } = CONTENT_TYPES[type];
      const filter = { [field]: { $in: sources } };
      const update = array
        ? [{
            $set: {
              tags: {
                $reduce: {
                  input: { $ifNull: ["$tags", []] },
                  initialValue: [],
                  in: {
                    $let: {
                      vars: { next: { $cond: [{ $in: ["$$this", { $literal: sources }] }, { $literal: target }, "$$this"] } },
                      in: { $cond: [{ $or: [{ $eq: ["$$next", ""] }, { $in: ["$$next", "$$value"] }] }, "$$value", { $concatArrays: ["$$value", ["$$next"]] }] },
                    },
                  },
                },
              },
            },
          }]
        : { $set: { [field]: target } };
      count += (await Model.updateMany(filter, update, { updatePipeline: array })).modifiedCount;
    }
    return count;
  });
  emitEvent("content.changed", { type: "taxonomy" });
  return { affected };
};

// ── Yönlendirmeler ──────────────────────────────────────────────────────────
const cleanPath = (value) => {
  const path = String(value ?? "").trim();
  // "//evil.com" ve "/\evil.com" tarayıcıda dış adres sayılır
  if (!/^\/(?![/\\])[^\s?#\\]*$/.test(path) || path.length > 300) throw new HttpError(400, "Yol / ile başlayan site içi bir adres olmalı.");
  return path.length > 1 ? path.replace(/\/+$/, "") : path;
};
export const listRedirects = () => RedirectModel.find().sort({ updatedAt: -1 }).limit(500).lean();
export const saveRedirect = async ({ from, to }) => {
  const source = cleanPath(from);
  const target = cleanPath(to);
  if (source === target) throw new HttpError(400, "Kaynak ve hedef aynı olamaz.");
  if (await RedirectModel.exists({ from: target, to: source })) throw new HttpError(409, "Bu kayıt yönlendirme döngüsü oluşturur.");
  return RedirectModel.findOneAndUpdate({ from: source }, { $set: { to: target, auto: false } }, { upsert: true, returnDocument: "after" }).lean();
};
export const deleteRedirect = async (id) => {
  assertId(id);
  await RedirectModel.deleteOne({ _id: id });
  return { ok: true };
};
export const resolveRedirect = async (path) => {
  let clean;
  try {
    clean = cleanPath(path);
  } catch {
    return null;
  }
  const hit = await RedirectModel.findOneAndUpdate({ from: clean }, { $inc: { hits: 1 }, $set: { lastHitAt: new Date() } }, { returnDocument: "after" }).lean();
  return hit ? { to: hit.to } : null;
};

// ── İmzalı taslak önizleme ──────────────────────────────────────────────────
const previewSecret = () => crypto.createHash("sha256").update(`preview|${process.env.PREVIEW_SECRET || process.env.JWT_SECRET}`).digest();
const signPreview = (body) => crypto.createHmac("sha256", previewSecret()).update(body).digest("base64url");

export const createPreviewToken = async (type, id, hours = 48) => {
  assertId(id);
  const { Model } = typeOf(type);
  if (!(await Model.exists({ _id: id }))) throw new HttpError(404, "İçerik bulunamadı.");
  const ttl = Math.min(168, Math.max(1, Number(hours) || 48));
  const expiresAt = Date.now() + ttl * 3_600_000;
  const body = Buffer.from(JSON.stringify({ t: type, i: String(id), e: expiresAt })).toString("base64url");
  return { token: `${body}.${signPreview(body)}`, expiresAt: new Date(expiresAt) };
};

export const readPreviewToken = (token) => {
  const [body, signature] = String(token ?? "").split(".");
  const expected = Buffer.from(signPreview(body ?? ""));
  const given = Buffer.from(signature ?? "");
  if (!body || given.length !== expected.length || !crypto.timingSafeEqual(given, expected)) throw new HttpError(404, "Önizleme bağlantısı geçersiz.");
  const { t: type, i: id, e: expiresAt } = JSON.parse(Buffer.from(body, "base64url").toString());
  if (Date.now() > expiresAt) throw new HttpError(410, "Önizleme bağlantısının süresi dolmuş.");
  return { type, id, expiresAt };
};

// ── Çok dilli ilişkilendirme ────────────────────────────────────────────────
export const linkTranslations = async (ids) => {
  const unique = [...new Set(Array.isArray(ids) ? ids.map(String) : [])];
  if (unique.length < 2) throw new HttpError(400, "En az iki yazı seçin.");
  unique.forEach(assertId);
  const blogs = await BlogModel.find({ _id: { $in: unique } }).select("language translationGroupId").lean();
  if (blogs.length !== unique.length) throw new HttpError(404, "Yazılardan biri bulunamadı.");
  if (new Set(blogs.map((blog) => blog.language)).size !== blogs.length) throw new HttpError(409, "Aynı dilde iki yazı birbirinin çevirisi olamaz.");
  const translationGroupId = blogs.find((blog) => blog.translationGroupId)?.translationGroupId ?? crypto.randomUUID();
  await BlogModel.updateMany({ _id: { $in: unique } }, { $set: { translationGroupId } });
  return { translationGroupId, linked: unique.length };
};

// ── Komut paleti araması ────────────────────────────────────────────────────
export const searchContent = async (query) => {
  const term = String(query ?? "").trim().slice(0, 80);
  if (term.length < 2) return [];
  const pattern = new RegExp(term.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
  const groups = await Promise.all(
    Object.entries(CONTENT_TYPES).map(async ([type, { Model, label }]) => {
      const docs = await Model.find({ $or: [{ title: pattern }, { slug: pattern }, { tags: pattern }] }).select("title slug status").limit(6).lean();
      return docs.map((doc) => ({ id: String(doc._id), type, label, title: doc.title, slug: doc.slug, status: doc.status ?? null }));
    }),
  );
  return groups.flat();
};

export const activeApiKeyCount = () => ApiKeyModel.countDocuments({ revokedAt: null });
