import { csvRows } from "../../../../shared/csv/csvSafe.js";
import { emitEvent } from "../../../../shared/infrastructure/events/eventBus.js";
import { HttpError } from "../../../../shared/errors/HttpError.js";
import mongoose from "mongoose";
import * as ss from "simple-statistics";
import dayjs from "dayjs";
import utc from "dayjs/plugin/utc.js";
import timezone from "dayjs/plugin/timezone.js";
import { Parser as Json2CsvParser } from "@json2csv/plainjs";
import { BlogModel } from "../../infrastructure/persistence/mongoose/BlogModel.js";

dayjs.extend(utc);
dayjs.extend(timezone);

const TZ = process.env.ANALYTICS_TIMEZONE || "Europe/Istanbul";

const STATUS_LABELS = {
  published: "Yayında",
  draft: "Taslak",
  scheduled: "Zamanlı",
  archived: "Arşiv",
};

const LANG_LABELS = {
  tr: "Türkçe",
  en: "İngilizce",
  de: "Almanca",
  fr: "Fransızca",
  es: "İspanyolca",
};

export const countWords = (md = "") => {
  const clean = String(md || "")
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/[#*_`~>[\]()]/g, " ")
    .trim();
  if (!clean) return 0;
  return clean.split(/\s+/).filter(Boolean).length;
};

const EDITORIAL_BLOCK_RE = /```(?:callout|admonition|note|tip|warning|pullquote|quote|citation|tldr|summary|author-note|footnote|marginalia|definition|glossary|key-takeaways|takeaways|alert-banner|banner|checkpoint|spoiler|reveal|accordion|faq)\b/gi;
const STRUCTURED_BLOCK_RE = /```(?:timeline|stepper|steps|pros-cons|tradeoffs|comparison|matrix|decision-matrix|changelog|release-notes|roadmap|rubric|scorecard|checklist|tasks|flashcards|cards)\b/gi;
const TECHNICAL_BLOCK_RE = /```(?:code-diff|diff|terminal|cli|shell-session|api-spec|endpoint|architecture|layers|file-tree|tree|shortcuts|keymap|benchmark|perf|formula|math-box|prompt-card|ai-prompt|tech-stack|stack)\b/gi;
const VISUAL_BLOCK_RE = /```(?:metrics|kpi|stats|poll|vote|calculator|calc|simulator|rating|verdict|color-palette|palette|swatches|gallery|carousel|annotated-image|hotspots|link-card|bookmark|embed|video|audio-embed|resource-shelf|reading-list)\b/gi;

export const detectInteractiveWidgets = (md = "") => {
  const src = String(md || "");
  const mermaid = (src.match(/```mermaid\b/gi) || []).length;
  const chart = (src.match(/```(?:chart|graph)\b/gi) || []).length;
  const quiz = (src.match(/```(?:quiz|question)\b/gi) || []).length;
  const tabs = (src.match(/```tabs\b/gi) || []).length;
  const liveCode = (src.match(/```(?:[\w-]+:live|live)\b/gi) || []).length;
  const beforeAfter = (src.match(/!\[[^\]]*before-after[^\]]*\]\([^)]*\|[^)]*\)/gi) || []).length;
  const editorial = (src.match(EDITORIAL_BLOCK_RE) || []).length;
  const structured = (src.match(STRUCTURED_BLOCK_RE) || []).length;
  const technical = (src.match(TECHNICAL_BLOCK_RE) || []).length;
  const visual = (src.match(VISUAL_BLOCK_RE) || []).length;
  const total = mermaid + chart + quiz + tabs + liveCode + beforeAfter + editorial + structured + technical + visual;
  return {
    mermaid,
    chart,
    quiz,
    tabs,
    liveCode,
    beforeAfter,
    editorial,
    structured,
    technical,
    visual,
    total,
  };
};

/** Computes a 0..100 editorial & SEO readiness score for a blog post. */
export const computeBlogSeoScore = (b) => {
  if (!b) return 0;
  let score = 0;
  const thumb = typeof b.thumbnail === "string" ? b.thumbnail : b.thumbnail?.url;
  const words = countWords(b.content);
  const seo = b.seo || {};

  if (b.title?.trim() && b.title.trim().length >= 12) score += 10;
  if (thumb?.trim()) score += 15;
  if (b.excerpt?.trim() && b.excerpt.trim().length >= 40) score += 15;
  if (Array.isArray(b.tags) && b.tags.length >= 2) score += 10;
  if (words >= 250) score += 10;
  if (/^#{2,3}\s+.+/m.test(String(b.content || ""))) score += 10;
  if (seo.title?.trim()) score += 10;
  if (seo.description?.trim() && seo.description.trim().length >= 50) score += 10;
  if (Array.isArray(seo.keywords) && seo.keywords.length > 0) score += 5;
  if (seo.ogImage?.trim() || thumb?.trim()) score += 5;
  return Math.min(100, score);
};

const isPostPublished = (b) => b?.status === "published" || Boolean(b?.isPublished);

export class BlogAnalyticsService {
  constructor({ blogRepository, blogService, blogTransferService }) {
    this.blogRepository = blogRepository;
    this.blogService = blogService;
    this.blogTransferService = blogTransferService;
  }

  /**
   * Computes 28+ statistical KPIs, Recharts distributions, interactive widget usage,
   * top performers, and actionable SEO/editorial audit queues.
   */
  async getStats() {
    const all = await this.blogRepository.findAll({});
    const total = all.length;

    const published = all.filter((b) => isPostPublished(b));
    const drafts = all.filter((b) => !isPostPublished(b) && b.status !== "archived" && b.status !== "scheduled");
    const scheduled = all.filter((b) => b.status === "scheduled");
    const archived = all.filter((b) => b.status === "archived");
    const featured = all.filter((b) => Boolean(b.featured || b.isFeatured));
    const commentsEnabled = all.filter((b) => b.allowComments !== false);

    const viewsArr = all.map((b) => Number(b.views) || 0);
    const likesArr = all.map((b) => Number(b.likes) || 0);
    const sharesArr = all.map((b) => Number(b.shares) || 0);
    const wordsArr = all.map((b) => countWords(b.content));
    const readingArr = all.map((b) => Number(b.readingTime) || Math.max(1, Math.ceil(countWords(b.content) / 200)));
    const seoScores = all.map(computeBlogSeoScore);

    const totalViews = viewsArr.reduce((s, v) => s + v, 0);
    const totalLikes = likesArr.reduce((s, v) => s + v, 0);
    const totalShares = sharesArr.reduce((s, v) => s + v, 0);
    const totalWords = wordsArr.reduce((s, v) => s + v, 0);
    const totalReadingMinutes = readingArr.reduce((s, v) => s + v, 0);

    const avgViews = viewsArr.length ? Math.round(ss.mean(viewsArr)) : 0;
    const medianViews = viewsArr.length ? Math.round(ss.median(viewsArr)) : 0;
    const p90Views = viewsArr.length ? Math.round(ss.quantile(viewsArr, 0.9)) : 0;
    const viewsStdDev = viewsArr.length > 1 ? Math.round(ss.standardDeviation(viewsArr)) : 0;
    const likeRatePct = totalViews > 0 ? Number(((totalLikes / totalViews) * 100).toFixed(2)) : 0;

    const avgWords = wordsArr.length ? Math.round(ss.mean(wordsArr)) : 0;
    const medianWords = wordsArr.length ? Math.round(ss.median(wordsArr)) : 0;
    const avgReadingTime = readingArr.length ? Number(ss.mean(readingArr).toFixed(1)) : 0;
    const medianReadingTime = readingArr.length ? Math.round(ss.median(readingArr)) : 0;
    const avgSeoScore = seoScores.length ? Math.round(ss.mean(seoScores)) : 0;
    const medianSeoScore = seoScores.length ? Math.round(ss.median(seoScores)) : 0;

    const withCover = all.filter((b) => {
      const t = typeof b.thumbnail === "string" ? b.thumbnail : b.thumbnail?.url;
      return Boolean(t?.trim());
    }).length;
    const coverCoveragePct = total ? Math.round((withCover / total) * 100) : 0;

    const statusMap = new Map();
    const categoryMap = new Map();
    const langMap = new Map();
    const tagMap = new Map();
    const readingBuckets = {
      "< 3 dk": 0,
      "3–6 dk": 0,
      "7–10 dk": 0,
      "10+ dk": 0,
    };
    const widgetTotals = {
      mermaid: 0,
      chart: 0,
      quiz: 0,
      tabs: 0,
      liveCode: 0,
      beforeAfter: 0,
      editorial: 0,
      structured: 0,
      technical: 0,
      visual: 0,
    };
    let interactivePostsCount = 0;

    all.forEach((b, idx) => {
      const st = b.status || (b.isPublished ? "published" : "draft");
      statusMap.set(st, (statusMap.get(st) || 0) + 1);

      const cat = (b.category || "geliştirme").trim();
      categoryMap.set(cat, (categoryMap.get(cat) || 0) + 1);

      const lg = b.language || "tr";
      langMap.set(lg, (langMap.get(lg) || 0) + 1);

      (b.tags || []).forEach((t) => {
        const clean = String(t).trim();
        if (clean) tagMap.set(clean, (tagMap.get(clean) || 0) + 1);
      });

      const rt = readingArr[idx] || 1;
      if (rt < 3) readingBuckets["< 3 dk"] += 1;
      else if (rt <= 6) readingBuckets["3–6 dk"] += 1;
      else if (rt <= 10) readingBuckets["7–10 dk"] += 1;
      else readingBuckets["10+ dk"] += 1;

      const w = detectInteractiveWidgets(b.content);
      if (w.total > 0) interactivePostsCount += 1;
      Object.keys(widgetTotals).forEach((k) => {
        widgetTotals[k] += w[k];
      });
    });

    const interactiveBlocksCount = Object.values(widgetTotals).reduce((s, v) => s + v, 0);

    // 30-day & 6-month velocity via dayjs
    const nowTz = dayjs().tz(TZ);
    const d30 = nowTz.subtract(30, "day");
    const d60 = nowTz.subtract(60, "day");
    const d14 = nowTz.subtract(14, "day");

    let publishedLast30Days = 0;
    let publishedPrev30Days = 0;
    const monthBuckets = [];
    const monthMap = new Map();
    for (let i = 5; i >= 0; i -= 1) {
      const m = nowTz.subtract(i, "month");
      const key = m.format("YYYY-MM");
      const entry = { month: key, label: m.format("MMM YY"), posts: 0, views: 0 };
      monthBuckets.push(entry);
      monthMap.set(key, entry);
    }

    all.forEach((b) => {
      const refDate = b.publishedAt || b.createdAt;
      if (!refDate) return;
      const dt = dayjs(refDate).tz(TZ);
      if (isPostPublished(b)) {
        if (dt.isAfter(d30)) publishedLast30Days += 1;
        else if (dt.isAfter(d60)) publishedPrev30Days += 1;
      }
      const mk = dt.format("YYYY-MM");
      const bucket = monthMap.get(mk);
      if (bucket) {
        bucket.posts += 1;
        bucket.views += Number(b.views) || 0;
      }
    });

    const publishGrowthPct =
      publishedPrev30Days === 0
        ? publishedLast30Days > 0
          ? 100
          : 0
        : Math.round(((publishedLast30Days - publishedPrev30Days) / publishedPrev30Days) * 100);

    const toSeries = (map, dict = {}) =>
      [...map.entries()]
        .map(([key, count]) => ({
          key,
          name: dict[key] || key,
          count,
        }))
        .sort((a, b) => b.count - a.count);

    const topPerformers = [...all]
      .map((b) => {
        const views = Number(b.views) || 0;
        const likes = Number(b.likes) || 0;
        const shares = Number(b.shares) || 0;
        const words = countWords(b.content);
        return {
          id: b.id,
          slug: b.slug,
          title: b.title,
          category: b.category || "geliştirme",
          status: b.status || (b.isPublished ? "published" : "draft"),
          views,
          likes,
          shares,
          words,
          readingTime: Number(b.readingTime) || Math.max(1, Math.ceil(words / 200)),
          seoScore: computeBlogSeoScore(b),
          likeRate: views > 0 ? Number(((likes / views) * 100).toFixed(1)) : 0,
          score: views + likes * 5 + shares * 8,
        };
      })
      .sort((a, b) => b.score - a.score)
      .slice(0, 10);

    const needsAttention = {
      missingCover: all
        .filter((b) => {
          const t = typeof b.thumbnail === "string" ? b.thumbnail : b.thumbnail?.url;
          return !t?.trim();
        })
        .map((b) => ({ id: b.id, slug: b.slug, title: b.title, category: b.category })),
      lowSeo: all
        .filter((b) => computeBlogSeoScore(b) < 60)
        .map((b) => ({
          id: b.id,
          slug: b.slug,
          title: b.title,
          seoScore: computeBlogSeoScore(b),
        }))
        .sort((a, b) => a.seoScore - b.seoScore)
        .slice(0, 20),
      missingExcerpt: all
        .filter((b) => !b.excerpt?.trim() || b.excerpt.trim().length < 30)
        .map((b) => ({ id: b.id, slug: b.slug, title: b.title }))
        .slice(0, 20),
      staleDrafts: drafts
        .filter((b) => b.updatedAt && dayjs(b.updatedAt).tz(TZ).isBefore(d14))
        .map((b) => ({
          id: b.id,
          slug: b.slug,
          title: b.title,
          updatedAt: b.updatedAt,
        }))
        .slice(0, 20),
      zeroViews: published
        .filter((b) => (Number(b.views) || 0) === 0)
        .map((b) => ({ id: b.id, slug: b.slug, title: b.title }))
        .slice(0, 20),
    };

    return {
      generatedAt: new Date().toISOString(),
      kpis: {
        total,
        publishedCount: published.length,
        draftCount: drafts.length,
        scheduledCount: scheduled.length,
        archivedCount: archived.length,
        featuredCount: featured.length,
        commentsEnabledCount: commentsEnabled.length,
        totalViews,
        totalLikes,
        totalShares,
        avgViews,
        medianViews,
        p90Views,
        viewsStdDev,
        likeRatePct,
        zeroViewsPublished: needsAttention.zeroViews.length,
        totalWords,
        avgWords,
        medianWords,
        totalReadingMinutes,
        avgReadingTime,
        medianReadingTime,
        avgSeoScore,
        medianSeoScore,
        coverCoveragePct,
        interactiveBlocksCount,
        interactivePostsCount,
        uniqueCategories: categoryMap.size,
        uniqueTags: tagMap.size,
        publishedLast30Days,
        publishGrowthPct,
      },
      distributions: {
        byStatus: toSeries(statusMap, STATUS_LABELS),
        byCategory: toSeries(categoryMap).slice(0, 12),
        byLanguage: toSeries(langMap, LANG_LABELS),
        byReadingBucket: Object.entries(readingBuckets).map(([name, count]) => ({
          name,
          count,
        })),
        interactiveUsage: [
          { name: "Veri Grafiği (Chart)", count: widgetTotals.chart },
          { name: "Soru / Quiz", count: widgetTotals.quiz },
          { name: "Editoryal Bloklar (12)", count: widgetTotals.editorial },
          { name: "Yapısal & Karar (10)", count: widgetTotals.structured },
          { name: "Teknik & Mühendislik (10)", count: widgetTotals.technical },
          { name: "Görsel & Etkileşimli (10)", count: widgetTotals.visual },
          { name: "Mermaid Diyagram", count: widgetTotals.mermaid },
          { name: "Kod Sekmeleri (Tabs)", count: widgetTotals.tabs },
          { name: "Canlı JS Playground", count: widgetTotals.liveCode },
          { name: "Önce / Sonra Slider", count: widgetTotals.beforeAfter },
        ],
        topTags: toSeries(tagMap).slice(0, 18),
      },
      monthlyPublishing: monthBuckets,
      topPerformers,
      needsAttention,
    };
  }

  /** Bulk operations across selected blog IDs with revision backups before deletion. */
  async bulkAction({ ids = [], action = "", payload = {} } = {}, { actorId = null } = {}) {
    const validIds = Array.isArray(ids)
      ? ids.filter((id) => mongoose.Types.ObjectId.isValid(id))
      : [];
    if (!validIds.length) {
      throw new HttpError(400, "En az bir geçerli blog yazısı seçilmelidir.");
    }

    const filter = { _id: { $in: validIds } };
    let affected = 0;

    switch (action) {
      case "publish": {
        const res = await BlogModel.updateMany(filter, {
          $set: { status: "published", isPublished: true, publishedAt: new Date(), updatedAt: new Date() },
        });
        affected = res.modifiedCount ?? validIds.length;
        break;
      }
      case "unpublish": {
        const res = await BlogModel.updateMany(filter, {
          $set: { status: "draft", isPublished: false, updatedAt: new Date() },
        });
        affected = res.modifiedCount ?? validIds.length;
        break;
      }
      case "archive": {
        const res = await BlogModel.updateMany(filter, {
          $set: { status: "archived", isPublished: false, updatedAt: new Date() },
        });
        affected = res.modifiedCount ?? validIds.length;
        break;
      }
      case "feature": {
        const res = await BlogModel.updateMany(filter, {
          $set: { featured: true, updatedAt: new Date() },
        });
        affected = res.modifiedCount ?? validIds.length;
        break;
      }
      case "unfeature": {
        const res = await BlogModel.updateMany(filter, {
          $set: { featured: false, updatedAt: new Date() },
        });
        affected = res.modifiedCount ?? validIds.length;
        break;
      }
      case "enableComments": {
        const res = await BlogModel.updateMany(filter, {
          $set: { allowComments: true, updatedAt: new Date() },
        });
        affected = res.modifiedCount ?? validIds.length;
        break;
      }
      case "disableComments": {
        const res = await BlogModel.updateMany(filter, {
          $set: { allowComments: false, updatedAt: new Date() },
        });
        affected = res.modifiedCount ?? validIds.length;
        break;
      }
      case "setCategory": {
        const category = String(payload?.category || "").trim();
        if (!category) throw new HttpError(400, "Kategori adı boş olamaz.");
        const res = await BlogModel.updateMany(filter, {
          $set: { category, updatedAt: new Date() },
        });
        affected = res.modifiedCount ?? validIds.length;
        break;
      }
      case "addTag": {
        const tag = String(payload?.tag || "").trim();
        if (!tag) throw new HttpError(400, "Etiket adı boş olamaz.");
        const res = await BlogModel.updateMany(filter, {
          $addToSet: { tags: tag },
          $set: { updatedAt: new Date() },
        });
        affected = res.modifiedCount ?? validIds.length;
        break;
      }
      case "delete": {
        if (this.blogTransferService) {
          for (const id of validIds) {
            const doc = await this.blogRepository.findById(id);
            if (doc) {
              await this.blogTransferService.recordRevision(doc, {
                reason: "delete",
                note: "Toplu silme öncesi yedek",
                actorId,
              });
            }
          }
        }
        affected = await BlogModel.moveToTrash(filter);
        break;
      }
      default:
        throw new HttpError(400, `Desteklenmeyen toplu işlem: ${action}`);
    }

    emitEvent("content.changed", { type: "blog" });
    return { ok: true, action, requested: validIds.length, affected };
  }

  /** Deep-clones an existing blog post as a fresh draft with unique slug. */
  async duplicateBlog(id, { actorId = null } = {}) {
    const src = await this.blogRepository.findById(id);
    if (!src) throw new HttpError(404, "Kopyalanacak blog yazısı bulunamadı.");

    const thumb = typeof src.thumbnail === "string" ? src.thumbnail : src.thumbnail?.url || "";
    const cloned = await this.blogService.createBlog({
      title: `${src.title} (Kopya)`,
      slug: `${src.slug}-kopya`,
      content: src.content,
      excerpt: src.excerpt || "",
      category: src.category || "geliştirme",
      tags: [...(src.tags || [])],
      contentType: src.contentType || "markdown",
      language: src.language || "tr",
      status: "draft",
      isPublished: false,
      featured: false,
      priority: src.priority ?? 5,
      allowComments: src.allowComments !== false,
      thumbnail: thumb,
      galleryImages: Array.isArray(src.galleryImages) ? src.galleryImages.map((g) => ({ ...g })) : [],
      seo: src.seo ? { ...src.seo } : undefined,
      author: actorId || src.author,
    });

    return cloned;
  }

  /** Exports all blog posts to Excel-compatible UTF-8 BOM CSV. */
  async exportCsv() {
    const all = await this.blogRepository.findAll({});
    const stamp = dayjs().tz(TZ).format("YYYY-MM-DD");

    const rows = all.map((b) => {
      const views = Number(b.views) || 0;
      const likes = Number(b.likes) || 0;
      const words = countWords(b.content);
      return {
        title: b.title,
        slug: b.slug,
        category: b.category || "geliştirme",
        status: STATUS_LABELS[b.status] || (b.isPublished ? "Yayında" : "Taslak"),
        language: (b.language || "tr").toUpperCase(),
        featured: b.featured || b.isFeatured ? "Evet" : "Hayır",
        priority: b.priority ?? 5,
        words,
        readingTime: b.readingTime || Math.max(1, Math.ceil(words / 200)),
        seoScore: computeBlogSeoScore(b),
        views,
        likes,
        likeRate: views > 0 ? Number(((likes / views) * 100).toFixed(1)) : 0,
        comments: b.allowComments !== false ? "Açık" : "Kapalı",
        tags: (b.tags || []).join(", "),
        publishedAt: b.publishedAt ? dayjs(b.publishedAt).tz(TZ).format("YYYY-MM-DD") : "",
      };
    });

    const fields = [
      { label: "Başlık", value: "title" },
      { label: "Slug", value: "slug" },
      { label: "Kategori", value: "category" },
      { label: "Durum", value: "status" },
      { label: "Dil", value: "language" },
      { label: "Öne Çıkan", value: "featured" },
      { label: "Öncelik", value: "priority" },
      { label: "Kelime", value: "words" },
      { label: "Okuma (dk)", value: "readingTime" },
      { label: "SEO Skoru", value: "seoScore" },
      { label: "Okunma", value: "views" },
      { label: "Beğeni", value: "likes" },
      { label: "Beğeni Oranı (%)", value: "likeRate" },
      { label: "Yorumlar", value: "comments" },
      { label: "Etiketler", value: "tags" },
      { label: "Yayın Tarihi", value: "publishedAt" },
    ];

    const parser = new Json2CsvParser({ fields, defaultValue: "" });
    const body = rows.length ? parser.parse(csvRows(rows)) : fields.map((f) => `"${f.label}"`).join(",");
    return {
      filename: `bloglar-${stamp}.csv`,
      csv: `\uFEFF${body}`,
      rowCount: rows.length,
    };
  }
}

export const createBlogAnalyticsService = (deps) => new BlogAnalyticsService(deps);

export default BlogAnalyticsService;
