import mongoose from "mongoose";
import { z } from "zod";
import { generateSlug } from "../../../../shared/utils/slug.js";
import { BlogRevisionModel } from "../../infrastructure/persistence/mongoose/BlogRevisionModel.js";

export const BLOG_FORMAT = "nuhdemir.blogs";
export const BLOG_SCHEMA_VERSION = 2;

export class BlogTransferError extends Error {
  constructor(status, message, details = {}) {
    super(message);
    this.status = status;
    this.details = details;
  }
}

const PORTABLE_FIELDS = [
  "slug",
  "title",
  "content",
  "excerpt",
  "category",
  "tags",
  "thumbnail",
  "galleryImages",
  "status",
  "isPublished",
  "featured",
  "allowComments",
  "readingTime",
  "seo",
];

const EMPTY_DEFAULTS = {
  excerpt: "",
  category: "geliştirme",
  tags: [],
  thumbnail: "",
  galleryImages: [],
  status: "draft",
  isPublished: false,
  featured: false,
  allowComments: true,
  readingTime: 0,
  seo: {
    title: "",
    description: "",
    keywords: [],
    ogImage: "",
    canonicalUrl: "",
    focusKeyword: "",
    metaRobots: "index,follow",
  },
};

const seoSchema = z
  .object({
    title: z.string().trim().max(60).optional().default(""),
    description: z.string().trim().max(160).optional().default(""),
    keywords: z.array(z.string().trim()).optional().default([]),
    ogImage: z.string().trim().optional().default(""),
    canonicalUrl: z.string().trim().optional().default(""),
    focusKeyword: z.string().trim().optional().default(""),
    metaRobots: z
      .enum(["index,follow", "noindex,follow", "index,nofollow", "noindex,nofollow"])
      .optional()
      .default("index,follow"),
  })
  .partial();

const galleryItemSchema = z.object({
  url: z.string().trim().min(1),
  alt: z.string().trim().optional().default(""),
  caption: z.string().trim().optional().default(""),
  order: z.coerce.number().int().optional().default(0),
});

const tagsSchema = z
  .union([
    z.string().transform((v) =>
      v
        .split(",")
        .map((t) => t.trim())
        .filter(Boolean),
    ),
    z.array(z.string().trim().min(1)),
  ])
  .optional();

const baseBlogTransferFields = {
  slug: z.string().trim().optional(),
  title: z.string().trim().min(3, "Başlık en az 3 karakter olmalıdır."),
  content: z.string().min(10, "İçerik en az 10 karakter olmalıdır."),
  excerpt: z.string().trim().max(300, "Özet en fazla 300 karakter olabilir.").optional(),
  category: z.string().trim().optional(),
  tags: tagsSchema,
  thumbnail: z.string().trim().optional(),
  galleryImages: z.array(galleryItemSchema).optional(),
  status: z.enum(["draft", "published", "archived", "scheduled"]).optional(),
  isPublished: z.coerce.boolean().optional(),
  featured: z.coerce.boolean().optional(),
  allowComments: z.coerce.boolean().optional(),
  readingTime: z.coerce.number().min(0).optional(),
  seo: seoSchema.optional(),
};

const createBlogTransferSchema = z.object(baseBlogTransferFields);
const updateBlogTransferSchema = z.object({
  ...baseBlogTransferFields,
  title: baseBlogTransferFields.title.optional(),
  content: baseBlogTransferFields.content.optional(),
});

const estimateReadingTime = (md = "") => {
  const words = String(md).trim().split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.ceil(words / 200));
};

/** Strips Mongo internals & runtime counters so exported JSON stays portable and clean. */
export const toPortableBlog = (b) => {
  if (!b) return null;
  const seo = b.seo ?? {};
  const thumb = typeof b.thumbnail === "string" ? b.thumbnail : b.thumbnail?.url || "";
  return {
    slug: b.slug || "",
    title: b.title || "",
    content: b.content || "",
    excerpt: b.excerpt || "",
    category: b.category || "geliştirme",
    tags: Array.isArray(b.tags) ? [...b.tags] : [],
    thumbnail: thumb,
    galleryImages: Array.isArray(b.galleryImages)
      ? b.galleryImages
          .filter((g) => g?.url)
          .map((g, idx) => ({
            url: g.url,
            alt: g.alt || "",
            caption: g.caption || "",
            order: typeof g.order === "number" ? g.order : idx,
          }))
      : [],
    status: b.status || (b.isPublished ? "published" : "draft"),
    isPublished: Boolean(b.isPublished || b.status === "published"),
    featured: Boolean(b.featured),
    allowComments: b.allowComments !== false,
    readingTime: Number(b.readingTime) || estimateReadingTime(b.content),
    seo: {
      title: seo.title || "",
      description: seo.description || "",
      keywords: Array.isArray(seo.keywords) ? [...seo.keywords] : [],
      ogImage: seo.ogImage || "",
      canonicalUrl: seo.canonicalUrl || "",
      focusKeyword: seo.focusKeyword || "",
      metaRobots: seo.metaRobots || "index,follow",
    },
  };
};

const summarizeVal = (v) => {
  if (v === null || v === undefined || v === "") return null;
  if (Array.isArray(v)) return `${v.length} öğe`;
  if (typeof v === "boolean") return v ? "evet" : "hayır";
  const s = String(v);
  return s.length > 84 ? `${s.slice(0, 81)}…` : s;
};

export const diffBlog = (before, after) => {
  const changes = [];
  const compare = (prefix, a, b) => {
    if (
      a &&
      b &&
      typeof a === "object" &&
      typeof b === "object" &&
      !Array.isArray(a) &&
      !Array.isArray(b)
    ) {
      const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
      keys.forEach((k) => compare(prefix ? `${prefix}.${k}` : k, a[k], b[k]));
      return;
    }
    const ja = JSON.stringify(a ?? null);
    const jb = JSON.stringify(b ?? null);
    if (ja !== jb) {
      changes.push({
        field: prefix,
        from: summarizeVal(a),
        to: summarizeVal(b),
      });
    }
  };
  PORTABLE_FIELDS.forEach((f) => compare(f, before?.[f], after?.[f]));
  return changes;
};

const mergeBlogPayload = (existingPortable, incoming, mode) => {
  if (mode === "replace") {
    const merged = {
      ...EMPTY_DEFAULTS,
      ...incoming,
      slug: incoming.slug || existingPortable.slug,
      seo: { ...EMPTY_DEFAULTS.seo, ...(incoming.seo || {}) },
    };
    if (incoming.status === "published" && incoming.isPublished === undefined) {
      merged.isPublished = true;
    } else if (incoming.isPublished === true && !incoming.status) {
      merged.status = "published";
    }
    return merged;
  }

  const merged = { ...existingPortable };
  Object.entries(incoming).forEach(([key, val]) => {
    if (val === undefined) return;
    if (key === "seo" && val && typeof val === "object") {
      merged.seo = { ...(existingPortable.seo || EMPTY_DEFAULTS.seo), ...val };
    } else {
      merged[key] = val;
    }
  });
  if (incoming.status === "published" && incoming.isPublished === undefined) {
    merged.isPublished = true;
  } else if (incoming.isPublished === true && incoming.status === undefined) {
    merged.status = "published";
  } else if (incoming.isPublished === false && incoming.status === undefined) {
    merged.status = "draft";
  }
  return merged;
};

const extractItems = (data) => {
  if (Array.isArray(data)) return data;
  if (data && typeof data === "object") {
    if (data.format && data.format !== BLOG_FORMAT) {
      throw new BlogTransferError(
        400,
        `Desteklenmeyen dosya biçimi "${data.format}". Beklenen: "${BLOG_FORMAT}".`,
      );
    }
    if (Array.isArray(data.items)) return data.items;
    if (data.blog && typeof data.blog === "object") return [data.blog];
    if (data.title || data.slug || data.content) return [data];
  }
  throw new BlogTransferError(
    400,
    "Geçerli blog verisi bulunamadı: items[], dizi veya tek yazı nesnesi bekleniyor.",
  );
};

export const BLOG_TEMPLATE = {
  format: BLOG_FORMAT,
  schemaVersion: BLOG_SCHEMA_VERSION,
  items: [
    {
      slug: "ornek-yazi-slug",
      title: "Örnek Teknik Yazı Başlığı",
      excerpt: "Yazının listeleme ve sosyal paylaşımlarda görünecek kısa, çarpıcı özeti.",
      category: "mimari",
      tags: ["react", "node", "mimari"],
      status: "draft",
      isPublished: false,
      featured: false,
      allowComments: true,
      thumbnail: "",
      content:
        "## Giriş\n\nBuraya **Markdown** formatında içeriğini yazabilirsin.\n\n### Kod Örneği\n\n```js\nexport const hello = (name) => `Merhaba ${name}`;\n```\n\n> Not: İçe aktardıktan sonra kapak görselini kart üzerindeki hızlı görsel butonuyla tek tıkla yükleyebilirsin.",
      seo: {
        title: "Örnek Teknik Yazı Başlığı",
        description: "Arama motorları için 160 karakteri geçmeyen kısa açıklama.",
        keywords: ["react", "mimari"],
        metaRobots: "index,follow",
      },
    },
  ],
};

export class BlogTransferService {
  constructor({ blogRepository, blogService }) {
    this.blogRepository = blogRepository;
    this.blogService = blogService;
  }

  async nextVersion(blogId) {
    if (!blogId || !mongoose.Types.ObjectId.isValid(blogId)) return 1;
    const latest = await BlogRevisionModel.findOne({ blogId })
      .sort({ version: -1 })
      .select("version")
      .lean();
    return (latest?.version || 0) + 1;
  }

  async recordRevision(blog, { reason = "update", note = "", actorId = null } = {}) {
    if (!blog) return null;
    const portable = toPortableBlog(blog);
    const id = blog.id || blog._id?.toString?.();
    const version = await this.nextVersion(id);
    const doc = await BlogRevisionModel.create({
      blogId: id && mongoose.Types.ObjectId.isValid(id) ? id : undefined,
      slug: blog.slug,
      title: blog.title,
      version,
      reason,
      note: String(note || "").trim().slice(0, 200),
      snapshot: portable,
      editedBy: actorId && mongoose.Types.ObjectId.isValid(actorId) ? actorId : undefined,
    });
    return doc.toObject();
  }

  async exportAll({ ids = [] } = {}) {
    const all = await this.blogRepository.findAll({});
    const wanted = new Set(ids.filter(Boolean));
    const list =
      wanted.size > 0
        ? all.filter((b) => wanted.has(b.id) || wanted.has(b.slug))
        : all;
    return {
      format: BLOG_FORMAT,
      schemaVersion: BLOG_SCHEMA_VERSION,
      exportedAt: new Date().toISOString(),
      count: list.length,
      items: list.map(toPortableBlog),
    };
  }

  async exportOne(idOrSlug) {
    let blog = await this.blogRepository.findBySlug(idOrSlug);
    if (!blog && mongoose.Types.ObjectId.isValid(idOrSlug)) {
      blog = await this.blogRepository.findById(idOrSlug);
    }
    if (!blog) throw new BlogTransferError(404, "Blog yazısı bulunamadı.");
    return {
      format: BLOG_FORMAT,
      schemaVersion: BLOG_SCHEMA_VERSION,
      exportedAt: new Date().toISOString(),
      count: 1,
      items: [toPortableBlog(blog)],
    };
  }

  getTemplate() {
    return BLOG_TEMPLATE;
  }

  async importBlogs(
    { data, mode = "merge", dryRun = false, note = "" } = {},
    { actorId = null } = {},
  ) {
    if (!["merge", "replace"].includes(mode)) {
      throw new BlogTransferError(400, "Geçersiz aktarma modu (merge veya replace olmalı).");
    }

    const rawItems = extractItems(data);
    if (!rawItems.length) {
      throw new BlogTransferError(400, "İçe aktarılacak en az bir blog yazısı olmalı.");
    }

    const existingAll = await this.blogRepository.findAll({});
    const bySlug = new Map(existingAll.map((b) => [b.slug, b]));
    const seenSlugs = new Set();

    const planItems = [];
    const summary = { create: 0, update: 0, unchanged: 0, invalid: 0 };

    for (let index = 0; index < rawItems.length; index += 1) {
      const raw = rawItems[index];
      if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
        summary.invalid += 1;
        planItems.push({
          index,
          slug: "",
          title: `#${index + 1}`,
          action: "invalid",
          issues: [{ path: "", message: "Her öğe bir JSON nesnesi olmalı." }],
          changes: [],
        });
        continue;
      }

      const candidateSlug = raw.slug
        ? generateSlug(raw.slug)
        : raw.title
          ? generateSlug(raw.title)
          : "";

      if (candidateSlug && seenSlugs.has(candidateSlug)) {
        summary.invalid += 1;
        planItems.push({
          index,
          slug: candidateSlug,
          title: raw.title || candidateSlug,
          action: "invalid",
          issues: [{ path: "slug", message: `Dosya içinde tekrarlayan slug: "${candidateSlug}".` }],
          changes: [],
        });
        continue;
      }
      if (candidateSlug) seenSlugs.add(candidateSlug);

      const existing = candidateSlug ? bySlug.get(candidateSlug) : null;
      const schema = existing && mode === "merge" ? updateBlogTransferSchema : createBlogTransferSchema;
      const parsed = schema.safeParse(raw);

      if (!parsed.success) {
        summary.invalid += 1;
        planItems.push({
          index,
          slug: candidateSlug,
          title: raw.title || existing?.title || `#${index + 1}`,
          action: "invalid",
          issues: parsed.error.issues.map((i) => ({
            path: i.path.join("."),
            message: i.message,
          })),
          changes: [],
        });
        continue;
      }

      const cleanData = { ...parsed.data };
      if (candidateSlug) cleanData.slug = candidateSlug;
      if (!cleanData.readingTime && cleanData.content) {
        cleanData.readingTime = estimateReadingTime(cleanData.content);
      }

      if (!existing) {
        const nextDoc = {
          ...EMPTY_DEFAULTS,
          ...cleanData,
          seo: { ...EMPTY_DEFAULTS.seo, ...(cleanData.seo || {}) },
        };
        if (nextDoc.status === "published") nextDoc.isPublished = true;
        else if (nextDoc.isPublished) nextDoc.status = "published";

        summary.create += 1;
        planItems.push({
          index,
          slug: candidateSlug,
          title: nextDoc.title,
          hasCover: Boolean(nextDoc.thumbnail),
          action: "create",
          payload: nextDoc,
          changes: diffBlog(EMPTY_DEFAULTS, toPortableBlog(nextDoc)),
        });
        continue;
      }

      const existingPortable = toPortableBlog(existing);
      const nextPortable = mergeBlogPayload(existingPortable, cleanData, mode);
      const changes = diffBlog(existingPortable, nextPortable);

      if (changes.length === 0) {
        summary.unchanged += 1;
        planItems.push({
          index,
          slug: existing.slug,
          title: existing.title,
          hasCover: Boolean(existingPortable.thumbnail),
          action: "unchanged",
          changes: [],
        });
      } else {
        summary.update += 1;
        planItems.push({
          index,
          slug: existing.slug,
          title: nextPortable.title || existing.title,
          hasCover: Boolean(nextPortable.thumbnail),
          action: "update",
          existing,
          payload: nextPortable,
          changes,
        });
      }
    }

    const publicPlan = planItems.map(({ payload: _p, existing: _e, ...rest }) => rest);

    if (summary.invalid > 0) {
      throw new BlogTransferError(
        400,
        `${summary.invalid} yazıda doğrulama hatası var; hiçbir değişiklik uygulanmadı.`,
        { dryRun: true, summary, items: publicPlan },
      );
    }

    if (dryRun) {
      return { dryRun: true, mode, summary, items: publicPlan };
    }

    const applied = [];
    for (const item of planItems) {
      if (item.action === "create") {
        const created = await this.blogService.createBlog({
          ...item.payload,
          author: actorId,
          ...(item.payload.isPublished ? { publishedAt: new Date() } : {}),
        });
        applied.push({
          id: created.id,
          slug: created.slug,
          title: created.title,
          hasCover: Boolean(created.thumbnail),
          action: "create",
        });
      } else if (item.action === "update") {
        await this.recordRevision(item.existing, {
          reason: "import",
          note,
          actorId,
        });
        const updated = await this.blogRepository.updateById(item.existing.id, {
          ...item.payload,
          ...(item.payload.isPublished && !item.existing.publishedAt ? { publishedAt: new Date() } : {}),
        });
        applied.push({
          id: updated.id,
          slug: updated.slug,
          title: updated.title,
          hasCover: Boolean(updated.thumbnail),
          action: "update",
        });
      }
    }

    return { dryRun: false, mode, summary, items: publicPlan, applied };
  }

  async listRevisions({ blogId = "", slug = "", limit = 40 } = {}) {
    const filter = {};
    if (blogId && mongoose.Types.ObjectId.isValid(blogId)) filter.blogId = blogId;
    if (slug) filter.slug = slug;
    const cap = Math.min(100, Math.max(1, Number(limit) || 40));
    const docs = await BlogRevisionModel.find(filter)
      .sort({ createdAt: -1 })
      .limit(cap)
      .select("-snapshot")
      .lean();
    return docs.map((d) => ({
      id: d._id.toString(),
      blogId: d.blogId?.toString?.() || "",
      slug: d.slug,
      title: d.title,
      version: d.version,
      reason: d.reason,
      note: d.note || "",
      createdAt: d.createdAt,
    }));
  }

  async getRevision(id) {
    if (!mongoose.Types.ObjectId.isValid(id)) {
      throw new BlogTransferError(404, "Sürüm bulunamadı.");
    }
    const doc = await BlogRevisionModel.findById(id).lean();
    if (!doc) throw new BlogTransferError(404, "Sürüm bulunamadı.");
    return {
      id: doc._id.toString(),
      blogId: doc.blogId?.toString?.() || "",
      slug: doc.slug,
      title: doc.title,
      version: doc.version,
      reason: doc.reason,
      note: doc.note || "",
      snapshot: doc.snapshot,
      createdAt: doc.createdAt,
    };
  }

  async restoreRevision(id, { actorId = null, note = "" } = {}) {
    const rev = await this.getRevision(id);
    const snap = rev.snapshot;
    if (!snap || typeof snap !== "object") {
      throw new BlogTransferError(400, "Sürüm anlık görüntüsü bozuk.");
    }

    let current = rev.blogId ? await this.blogRepository.findById(rev.blogId) : null;
    if (!current && rev.slug) current = await this.blogRepository.findBySlug(rev.slug);

    if (current) {
      await this.recordRevision(current, {
        reason: "restore",
        note: note || `v${rev.version} geri yüklemesi öncesi`,
        actorId,
      });
      const updated = await this.blogRepository.updateById(current.id, {
        ...EMPTY_DEFAULTS,
        ...snap,
      });
      return { created: false, blog: updated };
    }

    const created = await this.blogService.createBlog({
      ...EMPTY_DEFAULTS,
      ...snap,
      author: actorId,
    });
    return { created: true, blog: created };
  }
}

export const createBlogTransferService = (deps) => new BlogTransferService(deps);

export default BlogTransferService;
