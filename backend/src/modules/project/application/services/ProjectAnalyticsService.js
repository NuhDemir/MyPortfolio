import { csvRows } from "../../../../shared/csv/csvSafe.js";
import { emitEvent } from "../../../../shared/infrastructure/events/eventBus.js";
import { HttpError } from "../../../../shared/errors/HttpError.js";
import mongoose from "mongoose";
import * as ss from "simple-statistics";
import dayjs from "dayjs";
import utc from "dayjs/plugin/utc.js";
import timezone from "dayjs/plugin/timezone.js";
import { Parser as Json2CsvParser } from "@json2csv/plainjs";
import { ProjectModel } from "../../infrastructure/persistence/mongoose/ProjectModel.js";

dayjs.extend(utc);
dayjs.extend(timezone);

const TZ = process.env.ANALYTICS_TIMEZONE || "Europe/Istanbul";

const STATUS_LABELS = {
  active: "Aktif",
  live: "Yayında",
  completed: "Tamamlandı",
  "in-progress": "Geliştiriliyor",
  development: "Geliştiriliyor",
  beta: "Beta",
  archived: "Arşiv",
  draft: "Taslak",
  paused: "Duraklatıldı",
};

const normalizeStatus = (p) => {
  const raw = String(p?.status || p?.metadata?.status || "active").trim().toLowerCase();
  return raw || "active";
};

const resolveThumb = (p) => p?.visuals?.thumbnailUrl || p?.imageUrl || "";
const resolveTitle = (p) => p?.metadata?.title || p?.title || "İsimsiz Proje";
const resolveCategory = (p) => (p?.category || p?.context?.platform || "web").trim().toLowerCase();

const resolveTechnologies = (p) => {
  if (Array.isArray(p?.technologies) && p.technologies.length > 0) {
    return p.technologies
      .map((t) => (typeof t === "string" ? { name: t, category: "other" } : { name: t?.name, category: t?.category || "other" }))
      .filter((t) => t.name);
  }
  if (Array.isArray(p?.techStack) && p.techStack.length > 0) {
    return p.techStack.flatMap((g) =>
      (g?.items || []).map((name) => ({ name, category: String(g?.category || "other").toLowerCase() })),
    );
  }
  return [];
};

const resolveLinks = (p) => ({
  liveDemo: p?.links?.liveDemo || p?.liveUrl || "",
  github: p?.links?.github || p?.githubUrl || "",
  figma: p?.links?.figma || "",
  documentation: p?.links?.documentation || "",
});

/** Computes a 0..100 portfolio showcase readiness score for a project. */
export const computeProjectReadinessScore = (p) => {
  if (!p) return 0;
  let score = 0;
  const title = resolveTitle(p);
  const thumb = resolveThumb(p);
  const techs = resolveTechnologies(p);
  const links = resolveLinks(p);
  const cs = p.caseStudy || {};
  const hasCaseStudy = Boolean(
    cs.problem || cs.solution || cs.impact || p.story?.problem || p.story?.solution || p.summary,
  );
  const hasSeo = Boolean(p.seo?.title || p.seo?.description || (Array.isArray(p.seo?.keywords) && p.seo.keywords.length > 0));

  if (title.length >= 4) score += 10;
  if (p.tagline || p.metadata?.tagline || p.excerpt || p.summary) score += 10;
  if (thumb) score += 18;
  if (techs.length >= 3) score += 14;
  else if (techs.length > 0) score += 7;
  if (links.liveDemo) score += 14;
  if (links.github) score += 10;
  if (hasCaseStudy) score += 14;
  if (Array.isArray(p.tags) && p.tags.length >= 2) score += 5;
  if (hasSeo) score += 5;

  return Math.min(100, score);
};

export class ProjectAnalyticsService {
  constructor({ projectRepository }) {
    this.projectRepository = projectRepository;
  }

  /**
   * Produces a chart-first artistic analytics payload for /admin/projects:
   *  - 4 lightweight headline summary whispers
   *  - 8 rich chart datasets (Velocity Area, Composed Engagement, Portfolio Maturity Radar,
   *    Tech Ecosystem Distribution, Views-vs-Likes Scatter Bubble, Category & Status Donuts,
   *    Architecture/Difficulty Matrix, Tag Cloud)
   *  - Actionable portfolio health audit queues
   */
  async getStats() {
    const all = await this.projectRepository.findAll({});
    const total = all.length;

    const viewsArr = all.map((p) => Number(p.views) || 0);
    const likesArr = all.map((p) => Number(p.likes) || 0);
    const readinessArr = all.map(computeProjectReadinessScore);
    const featuredCount = all.filter((p) => Boolean(p.isFeatured || p.featured)).length;

    const totalViews = viewsArr.reduce((s, v) => s + v, 0);
    const totalLikes = likesArr.reduce((s, v) => s + v, 0);
    const avgReadiness = readinessArr.length ? Math.round(ss.mean(readinessArr)) : 0;
    const medianViews = viewsArr.length ? Math.round(ss.median(viewsArr)) : 0;
    const likeRatePct = totalViews > 0 ? Number(((totalLikes / totalViews) * 100).toFixed(2)) : 0;

    const statusMap = new Map();
    const categoryMap = new Map();
    const techMap = new Map();
    const techCatMap = new Map();
    const tagMap = new Map();
    const yearMap = new Map();
    const difficultyMap = new Map();

    // Maturity dimensions (0..100 averages across portfolio for RadarChart)
    let dimVisual = 0;
    let dimCaseStudy = 0;
    let dimLiveLinks = 0;
    let dimTechDepth = 0;
    let dimSeo = 0;
    let dimEngagement = 0;

    const nowTz = dayjs().tz(TZ);
    const monthBuckets = [];
    const monthMap = new Map();
    for (let i = 11; i >= 0; i -= 1) {
      const m = nowTz.subtract(i, "month");
      const key = m.format("YYYY-MM");
      const entry = { month: key, label: m.format("MMM YY"), projects: 0, views: 0, likes: 0 };
      monthBuckets.push(entry);
      monthMap.set(key, entry);
    }

    const scatterPoints = [];
    const missingCover = [];
    const missingCaseStudy = [];
    const missingLinks = [];
    const missingTech = [];

    all.forEach((p, idx) => {
      const title = resolveTitle(p);
      const st = normalizeStatus(p);
      const cat = resolveCategory(p);
      const thumb = resolveThumb(p);
      const techs = resolveTechnologies(p);
      const links = resolveLinks(p);
      const views = viewsArr[idx];
      const likes = likesArr[idx];
      const readiness = readinessArr[idx];

      statusMap.set(st, (statusMap.get(st) || 0) + 1);
      categoryMap.set(cat, (categoryMap.get(cat) || 0) + 1);

      const diff = String(p.context?.difficulty || p.difficulty || "intermediate").toLowerCase();
      difficultyMap.set(diff, (difficultyMap.get(diff) || 0) + 1);

      techs.forEach((t) => {
        const name = String(t.name).trim();
        if (!name) return;
        techMap.set(name, (techMap.get(name) || 0) + 1);
        const tc = String(t.category || "other").trim().toLowerCase();
        techCatMap.set(tc, (techCatMap.get(tc) || 0) + 1);
      });

      (p.tags || []).forEach((tag) => {
        const clean = String(tag).trim();
        if (clean) tagMap.set(clean, (tagMap.get(clean) || 0) + 1);
      });

      const refDate = p.context?.startDate || p.startDate || p.createdAt;
      const yr = p.year || (refDate ? dayjs(refDate).year() : nowTz.year());
      yearMap.set(String(yr), (yearMap.get(String(yr)) || 0) + 1);

      if (p.createdAt) {
        const mk = dayjs(p.createdAt).tz(TZ).format("YYYY-MM");
        const bucket = monthMap.get(mk);
        if (bucket) {
          bucket.projects += 1;
          bucket.views += views;
          bucket.likes += likes;
        }
      }

      // Radar dimensions
      const hasCover = Boolean(thumb);
      const hasHeroOrGallery = Boolean(p.visuals?.heroImageUrl || (p.galleryImages || []).length > 0);
      dimVisual += hasCover ? (hasHeroOrGallery ? 100 : 72) : 0;

      const cs = p.caseStudy || {};
      const csCount = [cs.problem || p.story?.problem, cs.solution || p.story?.solution, cs.impact || p.outcomes?.length].filter(Boolean).length;
      dimCaseStudy += Math.min(100, csCount * 34);

      const linkCount = [links.liveDemo, links.github, links.figma, links.documentation].filter(Boolean).length;
      dimLiveLinks += Math.min(100, linkCount * 40);

      dimTechDepth += Math.min(100, techs.length * 18);

      const seoScore = [p.seo?.title, p.seo?.description, (p.seo?.keywords || []).length > 0].filter(Boolean).length * 34;
      dimSeo += Math.min(100, seoScore);

      dimEngagement += views > 0 ? Math.min(100, Math.round(Math.log10(views + 1) * 35 + likes * 4)) : 0;

      scatterPoints.push({
        id: p.id,
        slug: p.slug,
        name: title.length > 22 ? `${title.slice(0, 21)}…` : title,
        fullTitle: title,
        views,
        likes,
        techCount: Math.max(1, techs.length),
        readiness,
        category: cat,
        featured: Boolean(p.isFeatured || p.featured),
      });

      const lite = {
        id: p.id,
        slug: p.slug,
        title,
        category: cat,
        status: st,
        readiness,
        views,
        likes,
      };
      if (!hasCover) missingCover.push(lite);
      if (csCount === 0) missingCaseStudy.push(lite);
      if (!links.liveDemo && !links.github) missingLinks.push(lite);
      if (techs.length === 0) missingTech.push(lite);
    });

    const avgDim = (sum) => (total > 0 ? Math.round(sum / total) : 0);

    const maturityRadar = [
      { axis: "Görsel Vitrin", score: avgDim(dimVisual), target: 90 },
      { axis: "Vaka Analizi", score: avgDim(dimCaseStudy), target: 85 },
      { axis: "Canlı & Kod", score: avgDim(dimLiveLinks), target: 90 },
      { axis: "Teknoloji", score: avgDim(dimTechDepth), target: 85 },
      { axis: "SEO & Meta", score: avgDim(dimSeo), target: 80 },
      { axis: "Etkileşim", score: avgDim(dimEngagement), target: 80 },
    ];

    const toSeries = (map, dict = {}) =>
      [...map.entries()]
        .map(([key, count]) => ({ key, name: dict[key] || key, count }))
        .sort((a, b) => b.count - a.count);

    const topEngagement = [...scatterPoints]
      .sort((a, b) => (b.views + b.likes * 6) - (a.views + a.likes * 6))
      .slice(0, 8);

    const readinessDistribution = [
      { bucket: "90–100 (Vitrin)", count: readinessArr.filter((s) => s >= 90).length },
      { bucket: "70–89 (Güçlü)", count: readinessArr.filter((s) => s >= 70 && s < 90).length },
      { bucket: "50–69 (Orta)", count: readinessArr.filter((s) => s >= 50 && s < 70).length },
      { bucket: "< 50 (Eksik)", count: readinessArr.filter((s) => s < 50).length },
    ];

    const yearlyTimeline = [...yearMap.entries()]
      .map(([year, count]) => ({ year, count }))
      .sort((a, b) => Number(a.year) - Number(b.year));

    return {
      generatedAt: nowTz.toISOString(),
      summary: {
        total,
        featuredCount,
        totalViews,
        totalLikes,
        medianViews,
        likeRatePct,
        avgReadiness,
        uniqueTechs: techMap.size,
      },
      charts: {
        monthlyVelocity: monthBuckets,
        yearlyTimeline,
        maturityRadar,
        topEngagement,
        scatterPoints,
        byStatus: toSeries(statusMap, STATUS_LABELS),
        byCategory: toSeries(categoryMap),
        topTechnologies: toSeries(techMap).slice(0, 14),
        techCategories: toSeries(techCatMap),
        byDifficulty: toSeries(difficultyMap),
        readinessDistribution,
        topTags: toSeries(tagMap).slice(0, 20),
      },
      audit: {
        missingCover,
        missingCaseStudy,
        missingLinks,
        missingTech,
      },
    };
  }

  /** Bulk admin actions on selected project IDs. */
  async bulkAction({ ids = [], action, value }) {
    const validIds = ids
      .map((id) => String(id).trim())
      .filter((id) => mongoose.Types.ObjectId.isValid(id));

    if (validIds.length === 0) {
      return { matched: 0, modified: 0, action };
    }

    const filter = { _id: { $in: validIds } };
    let result;

    switch (action) {
      case "feature":
        result = await ProjectModel.updateMany(filter, { $set: { isFeatured: true, featured: true } });
        break;
      case "unfeature":
        result = await ProjectModel.updateMany(filter, { $set: { isFeatured: false, featured: false } });
        break;
      case "setStatus": {
        const nextStatus = String(value || "active").trim();
        result = await ProjectModel.updateMany(filter, {
          $set: { status: nextStatus, "metadata.status": nextStatus },
        });
        break;
      }
      case "setCategory": {
        const nextCat = String(value || "web").trim();
        result = await ProjectModel.updateMany(filter, { $set: { category: nextCat } });
        break;
      }
      case "addTag": {
        const tag = String(value || "").trim();
        if (!tag) return { matched: 0, modified: 0, action };
        result = await ProjectModel.updateMany(filter, { $addToSet: { tags: tag } });
        break;
      }
      case "delete":
        return { matched: validIds.length, modified: await ProjectModel.moveToTrash(filter), action };
      default:
        throw new HttpError(400, `Desteklenmeyen toplu işlem: ${action}`);
    }

    emitEvent("content.changed", { type: "project" });
    return {
      matched: result.matchedCount ?? validIds.length,
      modified: result.modifiedCount ?? 0,
      action,
    };
  }

  /** Duplicates an existing project as a clean draft clone with a unique slug. */
  async duplicateProject(id) {
    if (!mongoose.Types.ObjectId.isValid(id)) return null;
    const source = await ProjectModel.findById(id).lean();
    if (!source) return null;

    const baseTitle = resolveTitle(source);
    const suffix = Date.now().toString(36).slice(-4);
    const nextSlug = `${source.slug || "proje"}-kopya-${suffix}`;

    const cloneData = { ...source };
    delete cloneData._id;
    delete cloneData.__v;
    delete cloneData.createdAt;
    delete cloneData.updatedAt;

    cloneData.title = `${baseTitle} (Kopya)`;
    if (cloneData.metadata) {
      cloneData.metadata = { ...cloneData.metadata, title: `${baseTitle} (Kopya)`, status: "draft" };
    }
    cloneData.slug = nextSlug;
    cloneData.externalId = source.externalId ? `${source.externalId}-${suffix}` : undefined;
    cloneData.status = "draft";
    cloneData.isFeatured = false;
    cloneData.featured = false;
    cloneData.views = 0;
    cloneData.likes = 0;

    const created = await ProjectModel.create(cloneData);
    return this.projectRepository.findById(created._id.toString());
  }

  /** Exports all projects as UTF-8 BOM CSV for Excel/BI tools. */
  async exportCsv() {
    const all = await this.projectRepository.findAll({});
    const rows = all.map((p) => {
      const techs = resolveTechnologies(p).map((t) => t.name).join(", ");
      const links = resolveLinks(p);
      return {
        Başlık: resolveTitle(p),
        Slug: p.slug || "",
        Kategori: resolveCategory(p),
        Durum: normalizeStatus(p),
        "Öne Çıkan": p.isFeatured || p.featured ? "Evet" : "Hayır",
        Öncelik: p.priority ?? 5,
        Görüntülenme: Number(p.views) || 0,
        Beğeni: Number(p.likes) || 0,
        "Hazırlık Skoru": computeProjectReadinessScore(p),
        Teknolojiler: techs,
        "Canlı Demo": links.liveDemo,
        GitHub: links.github,
        Etiketler: (p.tags || []).join(", "),
        Oluşturulma: p.createdAt ? dayjs(p.createdAt).tz(TZ).format("YYYY-MM-DD HH:mm") : "",
      };
    });

    const parser = new Json2CsvParser({
      fields: [
        "Başlık", "Slug", "Kategori", "Durum", "Öne Çıkan", "Öncelik",
        "Görüntülenme", "Beğeni", "Hazırlık Skoru", "Teknolojiler",
        "Canlı Demo", "GitHub", "Etiketler", "Oluşturulma",
      ],
    });
    const csv = `\uFEFF${rows.length ? parser.parse(csvRows(rows)) : "Başlık,Slug,Kategori,Durum"}`;
    return { csv, rowCount: rows.length };
  }
}

export const createProjectAnalyticsService = (deps) => new ProjectAnalyticsService(deps);
export default ProjectAnalyticsService;
