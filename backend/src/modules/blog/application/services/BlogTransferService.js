import { formBoolean } from "../../../../shared/validation/zodHelpers.js";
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
  "excerpt",
  "category",
  "tags",
  "content",
  "contentType",
  "language",
  "status",
  "isPublished",
  "publishedAt",
  "scheduledFor",
  "featured",
  "priority",
  "allowComments",
  "readingTime",
  "thumbnail",
  "galleryImages",
  "tableOfContents",
  "seo",
];

const EMPTY_DEFAULTS = {
  excerpt: "",
  category: "geliştirme",
  tags: [],
  contentType: "markdown",
  language: "tr",
  status: "draft",
  isPublished: false,
  publishedAt: null,
  scheduledFor: null,
  featured: false,
  priority: 5,
  allowComments: true,
  readingTime: 0,
  thumbnail: "",
  galleryImages: [],
  tableOfContents: [],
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

const optionalIsoDateSchema = z
  .union([z.string().trim(), z.date(), z.null()])
  .optional()
  .transform((val) => {
    if (val === undefined) return undefined;
    if (val === null || val === "") return null;
    const d = val instanceof Date ? val : new Date(val);
    return Number.isNaN(d.getTime()) ? null : d.toISOString();
  });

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
  url: z.string().trim().min(1, "Galeri görsel URL'i zorunlu."),
  alt: z.string().trim().optional().default(""),
  caption: z.string().trim().optional().default(""),
  order: z.coerce.number().int().optional().default(0),
});

const tocItemSchema = z.object({
  level: z.coerce.number().int().min(1).max(6),
  title: z.string().trim().min(1, "Başlık zorunlu."),
  anchor: z.string().trim().min(1, "Anchor zorunlu."),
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
  excerpt: z.string().trim().max(300, "Özet en fazla 300 karakter olabilir.").optional(),
  category: z.string().trim().optional(),
  tags: tagsSchema,
  content: z.string().min(10, "İçerik en az 10 karakter olmalıdır."),
  contentType: z.enum(["markdown", "html", "rich-text"]).optional(),
  language: z.enum(["tr", "en", "de", "fr", "es"]).optional(),
  status: z.enum(["draft", "published", "archived", "scheduled"]).optional(),
  isPublished: formBoolean().optional(),
  publishedAt: optionalIsoDateSchema,
  scheduledFor: optionalIsoDateSchema,
  featured: formBoolean().optional(),
  priority: z.coerce.number().int().min(1).max(10).optional(),
  allowComments: formBoolean().optional(),
  readingTime: z.coerce.number().min(0).optional(),
  thumbnail: z.string().trim().optional(),
  galleryImages: z.array(galleryItemSchema).optional(),
  tableOfContents: z.array(tocItemSchema).optional(),
  seo: seoSchema.optional(),
};

const createBlogTransferSchema = z.object(baseBlogTransferFields);
const updateBlogTransferSchema = z.object({
  ...baseBlogTransferFields,
  title: baseBlogTransferFields.title.optional(),
  content: baseBlogTransferFields.content.optional(),
});

/** Sınırı aşan kısa metinler dosyayı reddettirmez; kelime sınırında kırpılır ve bildirilir. */
const clip = (text, max) => {
  const cut = text.slice(0, max - 1);
  const space = cut.lastIndexOf(" ");
  return `${(space > max * 0.6 ? cut.slice(0, space) : cut).trimEnd()}…`;
};
const normalizeRaw = (raw) => {
  const warnings = [];
  // null, "bu alan yok" demektir; tarihlerde ise temizleme anlamı taşır
  const withoutNulls = (object, keep = []) => Object.fromEntries(Object.entries(object).filter(([key, value]) => value !== null || keep.includes(key)));
  const item = withoutNulls(raw, ["publishedAt", "scheduledFor"]);
  if (item.seo && typeof item.seo === "object") item.seo = withoutNulls(item.seo);
  const limit = (target, key, max, label) => {
    if (typeof target?.[key] !== "string" || target[key].trim().length <= max) return;
    warnings.push(`${label} ${target[key].trim().length} karakterdi; ${max} karaktere kırpılacak.`);
    target[key] = clip(target[key].trim(), max);
  };
  limit(item, "excerpt", 300, "Özet");
  limit(item.seo, "title", 60, "SEO başlığı");
  limit(item.seo, "description", 160, "SEO açıklaması");
  return { item, warnings };
};

const estimateReadingTime = (md = "") => {
  const words = String(md).trim().split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.ceil(words / 200));
};

const toIsoOrNull = (val) => {
  if (!val) return null;
  const d = val instanceof Date ? val : new Date(val);
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
};

/** Strips Mongo internals & runtime counters so exported JSON stays portable and clean. */
export const toPortableBlog = (b) => {
  if (!b) return null;
  const seo = b.seo ?? {};
  const thumb = typeof b.thumbnail === "string" ? b.thumbnail : b.thumbnail?.url || "";
  return {
    slug: b.slug || "",
    title: b.title || "",
    excerpt: b.excerpt || "",
    category: b.category || "geliştirme",
    tags: Array.isArray(b.tags) ? [...b.tags] : [],
    content: b.content || "",
    contentType: b.contentType || "markdown",
    language: b.language || "tr",
    status: b.status || (b.isPublished ? "published" : "draft"),
    isPublished: Boolean(b.isPublished || b.status === "published"),
    publishedAt: toIsoOrNull(b.publishedAt),
    scheduledFor: toIsoOrNull(b.scheduledFor),
    featured: Boolean(b.featured),
    priority: Number.isFinite(Number(b.priority)) ? Number(b.priority) : 5,
    allowComments: b.allowComments !== false,
    readingTime: Number(b.readingTime) || estimateReadingTime(b.content),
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
    tableOfContents: Array.isArray(b.tableOfContents)
      ? b.tableOfContents
          .filter((t) => t?.title && t?.anchor)
          .map((t) => ({
            level: Number(t.level) || 2,
            title: t.title,
            anchor: t.anchor,
          }))
      : [],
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
      slug: "ornek-kapsamli-teknik-yazi",
      title: "Örnek Kapsamlı Teknik Yazı: Modern Web Mimarisi",
      excerpt:
        "Yazının listeleme kartlarında, makale girişinde (standfirst) ve sosyal paylaşımlarda görünecek en fazla 300 karakterlik özet metni.",
      category: "mimari",
      tags: ["react", "node", "mimari", "performans", "web-vitals"],
      contentType: "markdown",
      language: "tr",
      status: "draft",
      isPublished: false,
      publishedAt: null,
      scheduledFor: null,
      featured: true,
      priority: 8,
      allowComments: true,
      readingTime: 6,
      thumbnail: "https://res.cloudinary.com/demo/image/upload/sample.jpg",
      galleryImages: [
        {
          url: "https://res.cloudinary.com/demo/image/upload/sample.jpg",
          alt: "Sistem mimarisi genel görünümü",
          caption: "Şekil 1: İstemci, API ve önbellek katmanlarının etkileşimi",
          order: 0,
        },
        {
          url: "https://res.cloudinary.com/demo/image/upload/cld-sample-2.jpg",
          alt: "Performans kıyaslama ekran görüntüsü",
          caption: "Şekil 2: Önbellek sonrası LCP ve TTFB iyileşmesi",
          order: 1,
        },
      ],
      tableOfContents: [
        { level: 2, title: "Giriş ve Problem Tanımı", anchor: "giris-ve-problem-tanimi" },
        { level: 2, title: "Mimari Diyagram (Mermaid)", anchor: "mimari-diyagram-mermaid" },
        { level: 2, title: "Performans Kıyaslaması (Grafik & Tablo)", anchor: "performans-kiyaslamasi-grafik-tablo" },
        { level: 2, title: "Çoklu Dil Kod Sekmeleri & Canlı Çalıştırıcı", anchor: "coklu-dil-kod-sekmeleri-canli-calistirici" },
        { level: 2, title: "Önce / Sonra Görsel Karşılaştırma", anchor: "once-sonra-gorsel-karsilastirma" },
        { level: 2, title: "Bilgini Test Et (Quiz) & Sonuç", anchor: "bilgini-test-et-quiz-sonuc" },
      ],
      content: [
        "## Giriş ve Problem Tanımı",
        "",
        "Bu şablon, blog motorunun desteklediği **tüm veri alanlarını** ve *interaktif Markdown bileşenlerini* eksiksiz gösterir. Satır içi `code`, [bağlantılar](https://nuhdemir.me), alıntılar ve listeler doğrudan desteklenir.",
        "",
        "> **Editoryal Not:** İçe aktardıktan sonra `thumbnail` boş bırakıldıysa veya yeni kapak yüklemek istiyorsan kart üzerindeki hızlı kapak butonuyla Cloudinary'ye tek tıkla görsel yükleyebilirsin.",
        "",
        "- **Desteklenen status değerleri:** `draft`, `published`, `scheduled`, `archived`",
        "- **Desteklenen diller (`language`):** `tr`, `en`, `de`, `fr`, `es`",
        "- **Desteklenen içerik tipleri (`contentType`):** `markdown`, `html`, `rich-text`",
        "- **Öncelik (`priority`):** `1` ile `10` arasında tam sayı",
        "",
        "## Mimari Diyagram (Mermaid)",
        "",
        "```mermaid",
        "graph LR",
        "  A[Tarayıcı] --> B[CDN / Edge]",
        "  B --> C[Express API]",
        "  C --> D[(RAM Cache)]",
        "  C --> E[(MongoDB)]",
        "```",
        "",
        "## Performans Kıyaslaması (Grafik & Tablo)",
        "",
        "```chart",
        '{"type":"bar","title":"Ortalama API Yanıt Süresi (ms)","data":[{"ad":"Önce","sure":420},{"ad":"Index","sure":165},{"ad":"Cache","sure":28}]}',
        "```",
        "",
        "| Katman | Önce (ms) | Sonra (ms) | Kazanç |",
        "| --- | ---: | ---: | ---: |",
        "| Sorgu Süresi | 420 | 28 | %93 |",
        "| LCP (P75) | 3100 | 1450 | %53 |",
        "| Bellek (RSS) | 240 MB | 165 MB | %31 |",
        "",
        "## Çoklu Dil Kod Sekmeleri & Canlı Çalıştırıcı",
        "",
        "### Standart Kod Bloğu",
        "",
        "```javascript",
        "export const calculateReadingTime = (markdown = '') => {",
        "  const words = markdown.trim().split(/\\s+/).filter(Boolean).length;",
        "  return Math.max(1, Math.ceil(words / 200));",
        "};",
        "```",
        "",
        "### Sekmeli Kod Bloğu (Tabs)",
        "",
        "```tabs",
        '{"tabs":[{"label":"JavaScript","language":"js","content":"const total = [10, 20, 30].reduce((a, b) => a + b, 0);\\nconsole.log(total);"},{"label":"Python","language":"py","content":"total = sum([10, 20, 30])\\nprint(total)"}]}',
        "```",
        "",
        "### Canlı JS Çalıştırıcı (js:live)",
        "",
        "```js:live",
        'const greet = (name) => `Merhaba ${name}, blog motoru canlı çalışıyor!`;',
        'console.log(greet("Nuh"));',
        "```",
        "",
        "## Önce / Sonra Görsel Karşılaştırma",
        "",
        "![before-after Önce | Sonra](https://res.cloudinary.com/demo/image/upload/sample.jpg|https://res.cloudinary.com/demo/image/upload/cld-sample-2.jpg)",
        "",
        "## Yeni Nesil Editoryal Bloklar (48 Bileşen Destekli)",
        "",
        "```tldr",
        '{"title":"30 Saniyede Özet","points":["48 benzersiz editoryal & teknik Markdown bloğu tek kayıt defterinden yönetilir.","Grafik (7 mod + tablo) ve Quiz (çoklu soru + ipucu) sıcak kağıt tasarım sistemine uyumludur.","Tüm bloklar lazy-load ve content-visibility ile 60fps çalışır."]}',
        "```",
        "",
        "```callout",
        '{"variant":"tip","title":"Mimari İpucu","body":"Desteklenen 48 blok: chart, quiz, mermaid, tabs, js:live, before-after, callout, pullquote, quote, tldr, author-note, footnote, definition, key-takeaways, alert-banner, checkpoint, spoiler, accordion, timeline, stepper, pros-cons, comparison, decision-matrix, changelog, roadmap, rubric, checklist, flashcards, code-diff, terminal, api-spec, architecture, file-tree, shortcuts, benchmark, formula, prompt-card, tech-stack, metrics, poll, calculator, rating, color-palette, gallery, annotated-image, link-card, embed, resource-shelf."}',
        "```",
        "",
        "```pros-cons",
        '{"title":"Bileşen Kayıt Defteri (OCP) Kazanımları","pros":["Yeni blok eklemek renderer kodunu büyütmez","Admin editör ve analitik motoru tek kaynaktan beslenir"],"cons":["JSON bloklarında geçerli tırnak sözdizimine dikkat edilmelidir"]}',
        "```",
        "",
        "```benchmark",
        '{"title":"Önbellek Sonrası Yanıt Süresi","unit":"ms","lowerIsBetter":true,"items":[{"label":"Ham MongoDB","value":420},{"label":"Index + Projection","value":110},{"label":"Node-Cache + Index","value":24}]}',
        "```",
        "",
        "```checklist",
        '{"id":"yayin-kontrol","title":"Yayın Öncesi Kontrol","items":["Başlık ve 300 karakterlik özet hazır","Kapak görseli eklendi","En az 1 görsel grafik veya diyagram eklendi"]}',
        "```",
        "",
        "## Bilgini Test Et (Quiz) & Sonuç",
        "",
        "```quiz",
        '{"title":"Mimari Bilgi Testi","questions":[{"question":"Kalış süresi analizinde açık unutulan sekmelerin etkisini en iyi hangi metrik eler?","options":["Ham Aritmetik Ortalama","Medyan (P50) ve IQR Filtresi","Maksimum Değer"],"answer":1,"hint":"Aykırı değerlere (outliers) dayanıklı istatistiği düşün.","explanation":"Medyan ve Tukey IQR eşiği aykırı uzun sekmelerden etkilenmeden gerçek okuma süresini verir."}]}',
        "```",
        "",
        "Kapanış paragrafını buraya yazarak okuyucuyu yorumlara veya ilgili projelere yönlendirebilirsin.",
      ].join("\n"),
      seo: {
        title: "Modern Web Mimarisi — Kapsamlı Rehber",
        description:
          "Arama motorları için en fazla 160 karakterlik, anahtar kelime odaklı özet açıklama.",
        keywords: ["react", "node.js", "web mimarisi", "performans", "core web vitals"],
        ogImage: "https://res.cloudinary.com/demo/image/upload/sample.jpg",
        canonicalUrl: "https://nuhdemir.me/blog/ornek-kapsamli-teknik-yazi",
        focusKeyword: "modern web mimarisi",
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
      const { item: normalized, warnings } = normalizeRaw(raw);
      const parsed = schema.safeParse(normalized);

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
          warnings,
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
          warnings,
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
          publishedAt: item.payload.publishedAt
            ? new Date(item.payload.publishedAt)
            : item.payload.isPublished
              ? new Date()
              : undefined,
          scheduledFor: item.payload.scheduledFor
            ? new Date(item.payload.scheduledFor)
            : undefined,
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
        const nextPublishedAt = item.payload.publishedAt
          ? new Date(item.payload.publishedAt)
          : item.payload.isPublished && !item.existing.publishedAt
            ? new Date()
            : item.payload.publishedAt === null
              ? null
              : item.existing.publishedAt;
        const nextScheduledFor = item.payload.scheduledFor
          ? new Date(item.payload.scheduledFor)
          : item.payload.scheduledFor === null
            ? null
            : item.existing.scheduledFor;
        const updated = await this.blogRepository.updateById(item.existing.id, {
          ...item.payload,
          publishedAt: nextPublishedAt,
          scheduledFor: nextScheduledFor,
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
