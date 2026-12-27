import cloudinary from "cloudinary";
import { withBreaker } from "../../../../shared/infrastructure/http/circuitBreaker.js";
import { assertPublicUrl, safeFetch } from "../../../../shared/infrastructure/http/safeFetch.js";
import { csvRows } from "../../../../shared/csv/csvSafe.js";
import { emitEvent } from "../../../../shared/infrastructure/events/eventBus.js";
import { HttpError } from "../../../../shared/errors/HttpError.js";
import mongoose from "mongoose";
import * as ss from "simple-statistics";
import dayjs from "dayjs";
import utc from "dayjs/plugin/utc.js";
import timezone from "dayjs/plugin/timezone.js";
import { Parser as Json2CsvParser } from "@json2csv/plainjs";
import { ResourceModel } from "../../infrastructure/persistence/mongoose/ResourceModel.js";

dayjs.extend(utc);
dayjs.extend(timezone);

const TZ = process.env.ANALYTICS_TIMEZONE || "Europe/Istanbul";

const TYPE_LABELS = {
  kitap: "Kitap",
  video: "Video",
  makale: "Makale",
  kurs: "Kurs",
  arac: "Araç",
  diger: "Diğer",
};

const DIFF_LABELS = {
  baslangic: "Başlangıç",
  orta: "Orta",
  ileri: "İleri",
  uzman: "Uzman",
};

const STATUS_LABELS = {
  okudum: "Okudum",
  okuyorum: "İnceliyorum",
  referans: "Başucu",
  sirada: "Sırada",
};

const PRICE_LABELS = {
  ucretsiz: "Ücretsiz",
  freemium: "Freemium",
  ucretli: "Ücretli",
};

const LANG_LABELS = {
  tr: "Türkçe",
  en: "İngilizce",
  de: "Almanca",
  fr: "Fransızca",
  es: "İspanyolca",
};

/** Computes a 0..100 curation richness score for a resource document. */
export const computeCurationScore = (r) => {
  if (!r) return 0;
  let score = 0;
  if (r.coverImage) score += 15;
  if (r.description?.trim()) score += 10;
  if (r.whyRecommend?.trim()) score += 15;
  if (r.curation?.verdict?.trim()) score += 10;
  if (Array.isArray(r.keyTakeaways) && r.keyTakeaways.length > 0) score += 15;
  if (Array.isArray(r.quotes) && r.quotes.length > 0) score += 10;
  if (r.notes?.trim()) score += 10;
  if (Number(r.rating) > 0) score += 5;
  if (r.curation?.collection?.trim()) score += 5;
  if (r.author?.trim()) score += 5;
  return Math.min(100, score);
};

const BOT_HEADERS = { "User-Agent": "Mozilla/5.0 (compatible; PortfolioLibraryBot/1.0)" };

/** Aynı linkin yazım farklarını (www, izleme parametresi, sondaki /) tek anahtara indirger. */
export const normalizeUrl = (raw) => {
  try {
    const url = new URL(String(raw).trim());
    for (const key of [...url.searchParams.keys()]) if (/^(utm_|fbclid$|gclid$|ref$|si$)/i.test(key)) url.searchParams.delete(key);
    url.searchParams.sort();
    return `${url.hostname.replace(/^www\./, "").toLowerCase()}${url.pathname.replace(/\/+$/, "")}${url.search}`;
  } catch {
    return "";
  }
};

const visibleWordCount = (html) =>
  html.replace(/<(script|style|noscript|svg|nav|footer|header)\b[\s\S]*?<\/\1>/gi, " ").replace(/<[^>]+>/g, " ").split(/\s+/).filter((word) => word.length > 1).length;

const decodeHtmlEntities = (str = "") =>
  String(str)
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/\s+/g, " ")
    .trim();

const extractMetaTag = (html, keys = []) => {
  for (const key of keys) {
    const re1 = new RegExp(
      `<meta[^>]+(?:property|name)=["']${key}["'][^>]+content=["']([^"']+)["']`,
      "i",
    );
    const re2 = new RegExp(
      `<meta[^>]+content=["']([^"']+)["'][^>]+(?:property|name)=["']${key}["']`,
      "i",
    );
    const m = html.match(re1) || html.match(re2);
    if (m?.[1]) return decodeHtmlEntities(m[1]);
  }
  return "";
};

const guessTypeFromUrl = (url = "") => {
  const u = url.toLowerCase();
  if (/youtube\.com|youtu\.be|vimeo\.com|twitch\.tv/.test(u)) return "video";
  if (/udemy\.com|coursera\.org|edx\.org|frontendmasters|egghead|pluralsight/.test(u)) return "kurs";
  if (/goodreads\.com|amazon\.|oreilly\.com|manning\.com|pragprog\.com/.test(u)) return "kitap";
  if (/github\.com|npmjs\.com|vercel\.com|figma\.com|linear\.app|raycast\.com/.test(u)) return "arac";
  return "makale";
};

const probeUrl = async (url) => {
  const started = Date.now();
  const report = (status, statusCode, error) => ({ status, statusCode, latencyMs: Date.now() - started, checkedAt: new Date(), error });
  try {
    let result = await safeFetch(url, { method: "HEAD", headers: BOT_HEADERS, timeoutMs: 5500 });
    // Bazı sunucular HEAD isteğini reddeder ama GET'e izin verir
    if ([403, 405, 501].includes(result.status)) result = await safeFetch(url, { headers: BOT_HEADERS, timeoutMs: 5500 });
    const alive = result.status >= 200 && result.status < 400;
    // Bot engeli (401/403/429) linkin kırık olduğunu göstermez
    if ([401, 403, 429].includes(result.status)) return report("ok", result.status, "Bot koruması; tarayıcıda açılır.");
    return report(alive ? "ok" : "broken", result.status, alive ? "" : `HTTP ${result.status}`);
  } catch (error) {
    return report("broken", 0, error?.name === "TimeoutError" ? "Zaman aşımı (5.5sn)" : error?.message || "Bağlantı hatası");
  }
};

export class ResourceAnalyticsService {
  constructor({ resourceRepository, resourceService, resourceTransferService }) {
    this.resourceRepository = resourceRepository;
    this.resourceService = resourceService;
    this.resourceTransferService = resourceTransferService;
  }

  /**
   * Computes 26+ statistical KPIs, Recharts distributions, top performers,
   * and actionable audit queues using simple-statistics & dayjs.
   */
  async getStats() {
    const all = await this.resourceRepository.findAll({});
    const total = all.length;

    const activeItems = all.filter((r) => r.isActive !== false);
    const draftItems = all.filter((r) => r.isActive === false);
    const featuredItems = all.filter((r) => r.isFeatured);
    const essentialItems = all.filter((r) => r.curation?.isEssential);

    const scores = all.map(computeCurationScore);
    const curatedCount = all.filter(
      (r) =>
        Boolean(r.whyRecommend?.trim()) ||
        (r.keyTakeaways?.length || 0) > 0 ||
        (r.quotes?.length || 0) > 0,
    ).length;

    const viewsArr = all.map((r) => Number(r.views) || 0);
    const upvotesArr = all.map((r) => Number(r.upvotes) || 0);
    const clicksArr = all.map((r) => Number(r.clicks) || 0);
    const ratingsRated = all.map((r) => Number(r.rating) || 0).filter((v) => v > 0);
    const progressVals = all
      .map((r) => Number(r.curation?.progress) || 0)
      .filter((v) => v > 0);

    const totalViews = viewsArr.reduce((s, v) => s + v, 0);
    const totalUpvotes = upvotesArr.reduce((s, v) => s + v, 0);
    const totalClicks = clicksArr.reduce((s, v) => s + v, 0);

    const avgCtrPct = totalViews > 0 ? Number(((totalClicks / totalViews) * 100).toFixed(1)) : 0;
    const upvoteRatePct = totalViews > 0 ? Number(((totalUpvotes / totalViews) * 100).toFixed(1)) : 0;

    const avgRating = ratingsRated.length ? Number(ss.mean(ratingsRated).toFixed(2)) : 0;
    const medianRating = ratingsRated.length ? Number(ss.median(ratingsRated).toFixed(1)) : 0;
    const curationScoreAvg = scores.length ? Math.round(ss.mean(scores)) : 0;
    const curationScoreMedian = scores.length ? Math.round(ss.median(scores)) : 0;
    const p90Views = viewsArr.length ? Math.round(ss.quantile(viewsArr, 0.9)) : 0;
    const viewsStdDev = viewsArr.length > 1 ? Math.round(ss.standardDeviation(viewsArr)) : 0;
    const avgProgressPct = progressVals.length ? Math.round(ss.mean(progressVals)) : 0;

    const totalQuotes = all.reduce((s, r) => s + (r.quotes?.length || 0), 0);
    const totalTakeaways = all.reduce((s, r) => s + (r.keyTakeaways?.length || 0), 0);
    const totalExtraLinks = all.reduce((s, r) => s + (r.links?.length || 0), 0);
    const withCover = all.filter((r) => Boolean(r.coverImage?.trim())).length;
    const coverCoveragePct = total ? Math.round((withCover / total) * 100) : 0;

    const freeCount = all.filter((r) => r.curation?.priceModel === "ucretsiz").length;
    const freeSharePct = total ? Math.round((freeCount / total) * 100) : 0;

    const checkedLinksCount = all.filter((r) => r.linkHealth?.status && r.linkHealth.status !== "unknown").length;
    const healthyLinksCount = all.filter((r) => r.linkHealth?.status === "ok").length;
    const brokenLinksCount = all.filter((r) => r.linkHealth?.status === "broken").length;

    const collectionMap = new Map();
    const tagMap = new Map();
    const typeMap = new Map();
    const diffMap = new Map();
    const statusMap = new Map();
    const priceMap = new Map();
    const langMap = new Map();

    all.forEach((r) => {
      const t = r.type || "diger";
      typeMap.set(t, (typeMap.get(t) || 0) + 1);

      const d = r.difficulty || "belirtilmedi";
      diffMap.set(d, (diffMap.get(d) || 0) + 1);

      const st = r.curation?.status || "belirtilmedi";
      statusMap.set(st, (statusMap.get(st) || 0) + 1);

      const pr = r.curation?.priceModel || "belirtilmedi";
      priceMap.set(pr, (priceMap.get(pr) || 0) + 1);

      const lg = r.language || "tr";
      langMap.set(lg, (langMap.get(lg) || 0) + 1);

      const col = r.curation?.collection?.trim();
      if (col) collectionMap.set(col, (collectionMap.get(col) || 0) + 1);

      (r.tags || []).forEach((tag) => {
        const clean = String(tag).trim();
        if (clean) tagMap.set(clean, (tagMap.get(clean) || 0) + 1);
      });
    });

    // 30-day & 6-month temporal additions via dayjs
    const nowTz = dayjs().tz(TZ);
    const d30 = nowTz.subtract(30, "day");
    const d60 = nowTz.subtract(60, "day");

    let addedLast30Days = 0;
    let addedPrev30Days = 0;
    const monthBuckets = [];
    const monthMap = new Map();
    for (let i = 5; i >= 0; i -= 1) {
      const m = nowTz.subtract(i, "month");
      const key = m.format("YYYY-MM");
      const entry = { month: key, label: m.format("MMM YY"), added: 0, views: 0 };
      monthBuckets.push(entry);
      monthMap.set(key, entry);
    }

    all.forEach((r) => {
      if (!r.createdAt) return;
      const dt = dayjs(r.createdAt).tz(TZ);
      if (dt.isAfter(d30)) addedLast30Days += 1;
      else if (dt.isAfter(d60)) addedPrev30Days += 1;

      const mk = dt.format("YYYY-MM");
      const bucket = monthMap.get(mk);
      if (bucket) {
        bucket.added += 1;
        bucket.views += Number(r.views) || 0;
      }
    });

    const addedGrowthPct =
      addedPrev30Days === 0
        ? addedLast30Days > 0
          ? 100
          : 0
        : Math.round(((addedLast30Days - addedPrev30Days) / addedPrev30Days) * 100);

    const toSeries = (map, labelDict) =>
      [...map.entries()]
        .map(([key, count]) => ({
          key,
          name: labelDict[key] || (key === "belirtilmedi" ? "Belirtilmedi" : key),
          count,
        }))
        .sort((a, b) => b.count - a.count);

    const topPerformers = [...all]
      .map((r) => {
        const views = Number(r.views) || 0;
        const clicks = Number(r.clicks) || 0;
        const upvotes = Number(r.upvotes) || 0;
        return {
          id: r.id,
          slug: r.slug,
          title: r.title,
          type: r.type,
          typeLabel: TYPE_LABELS[r.type] || r.type,
          views,
          clicks,
          upvotes,
          rating: Number(r.rating) || 0,
          ctr: views > 0 ? Number(((clicks / views) * 100).toFixed(1)) : 0,
          curationScore: computeCurationScore(r),
          score: views + clicks * 3 + upvotes * 5,
        };
      })
      .sort((a, b) => b.score - a.score)
      .slice(0, 10);

    const needsAttention = {
      missingCover: all
        .filter((r) => !r.coverImage?.trim())
        .map((r) => ({ id: r.id, slug: r.slug, title: r.title, type: r.type })),
      brokenLinks: all
        .filter((r) => r.linkHealth?.status === "broken")
        .map((r) => ({
          id: r.id,
          slug: r.slug,
          title: r.title,
          url: r.url,
          statusCode: r.linkHealth?.statusCode,
          error: r.linkHealth?.error,
          checkedAt: r.linkHealth?.checkedAt,
        })),
      lowCuration: all
        .filter((r) => computeCurationScore(r) < 55)
        .map((r) => ({
          id: r.id,
          slug: r.slug,
          title: r.title,
          type: r.type,
          curationScore: computeCurationScore(r),
        }))
        .sort((a, b) => a.curationScore - b.curationScore)
        .slice(0, 20),
      zeroViews: all
        .filter((r) => r.isActive !== false && (Number(r.views) || 0) === 0)
        .map((r) => ({ id: r.id, slug: r.slug, title: r.title, type: r.type }))
        .slice(0, 20),
    };

    return {
      generatedAt: new Date().toISOString(),
      kpis: {
        total,
        activeCount: activeItems.length,
        draftCount: draftItems.length,
        featuredCount: featuredItems.length,
        essentialCount: essentialItems.length,
        curatedCount,
        curationScoreAvg,
        curationScoreMedian,
        totalViews,
        totalUpvotes,
        totalClicks,
        avgCtrPct,
        upvoteRatePct,
        avgRating,
        medianRating,
        p90Views,
        viewsStdDev,
        uniqueCollections: collectionMap.size,
        uniqueTags: tagMap.size,
        totalQuotes,
        totalTakeaways,
        totalExtraLinks,
        coverCoveragePct,
        freeSharePct,
        avgProgressPct,
        checkedLinksCount,
        healthyLinksCount,
        brokenLinksCount,
        addedLast30Days,
        addedGrowthPct,
      },
      distributions: {
        byType: toSeries(typeMap, TYPE_LABELS),
        byDifficulty: toSeries(diffMap, DIFF_LABELS),
        byStatus: toSeries(statusMap, STATUS_LABELS),
        byPrice: toSeries(priceMap, PRICE_LABELS),
        byLanguage: toSeries(langMap, LANG_LABELS),
        byCollection: [...collectionMap.entries()]
          .map(([name, count]) => ({ name, count }))
          .sort((a, b) => b.count - a.count)
          .slice(0, 12),
        topTags: [...tagMap.entries()]
          .map(([name, count]) => ({ name, count }))
          .sort((a, b) => b.count - a.count)
          .slice(0, 16),
      },
      monthlyAdditions: monthBuckets,
      topPerformers,
      needsAttention,
    };
  }

  /** Bulk mutations across selected resource IDs with automatic revision snapshots on destructive ops. */
  async bulkAction({ ids = [], action = "", payload = {} } = {}, { actorId = null } = {}) {
    const validIds = Array.isArray(ids)
      ? ids.filter((id) => mongoose.Types.ObjectId.isValid(id))
      : [];
    if (!validIds.length) {
      throw new HttpError(400, "En az bir geçerli kaynak seçilmelidir.");
    }

    const filter = { _id: { $in: validIds } };
    let affected = 0;

    switch (action) {
      case "activate": {
        const res = await ResourceModel.updateMany(filter, { $set: { isActive: true, updatedAt: new Date() } });
        affected = res.modifiedCount ?? validIds.length;
        break;
      }
      case "deactivate": {
        const res = await ResourceModel.updateMany(filter, { $set: { isActive: false, updatedAt: new Date() } });
        affected = res.modifiedCount ?? validIds.length;
        break;
      }
      case "feature": {
        const res = await ResourceModel.updateMany(filter, { $set: { isFeatured: true, updatedAt: new Date() } });
        affected = res.modifiedCount ?? validIds.length;
        break;
      }
      case "unfeature": {
        const res = await ResourceModel.updateMany(filter, { $set: { isFeatured: false, updatedAt: new Date() } });
        affected = res.modifiedCount ?? validIds.length;
        break;
      }
      case "essential": {
        const res = await ResourceModel.updateMany(filter, { $set: { "curation.isEssential": true, updatedAt: new Date() } });
        affected = res.modifiedCount ?? validIds.length;
        break;
      }
      case "unessential": {
        const res = await ResourceModel.updateMany(filter, { $set: { "curation.isEssential": false, updatedAt: new Date() } });
        affected = res.modifiedCount ?? validIds.length;
        break;
      }
      case "setStatus": {
        const st = payload?.status || null;
        if (st && !["okudum", "okuyorum", "referans", "sirada"].includes(st)) {
          throw new HttpError(400, "Geçersiz kürasyon durumu.");
        }
        const update = { "curation.status": st, updatedAt: new Date() };
        if (st === "okudum") update["curation.progress"] = 100;
        const res = await ResourceModel.updateMany(filter, { $set: update });
        affected = res.modifiedCount ?? validIds.length;
        break;
      }
      case "setCollection": {
        const col = String(payload?.collection || "").trim();
        const res = await ResourceModel.updateMany(filter, {
          $set: { "curation.collection": col, updatedAt: new Date() },
        });
        affected = res.modifiedCount ?? validIds.length;
        break;
      }
      case "addTag": {
        const tag = String(payload?.tag || "").trim();
        if (!tag) throw new HttpError(400, "Eklenecek etiket boş olamaz.");
        const res = await ResourceModel.updateMany(filter, {
          $addToSet: { tags: tag },
          $set: { updatedAt: new Date() },
        });
        affected = res.modifiedCount ?? validIds.length;
        break;
      }
      case "delete": {
        if (this.resourceTransferService) {
          for (const id of validIds) {
            const doc = await this.resourceRepository.findById(id);
            if (doc) {
              await this.resourceTransferService.recordRevision(doc, {
                reason: "delete",
                note: "Toplu silme öncesi yedek",
                actorId,
              });
            }
          }
        }
        affected = await ResourceModel.moveToTrash(filter);
        break;
      }
      default:
        throw new HttpError(400, `Desteklenmeyen toplu işlem: ${action}`);
    }

    emitEvent("content.changed", { type: "resource" });
    return { ok: true, action, requested: validIds.length, affected };
  }

  /** Duplicates an existing resource as an inactive draft with a unique slug. */
  async duplicateResource(id) {
    const src = await this.resourceRepository.findById(id);
    if (!src) throw new HttpError(404, "Kopyalanacak kaynak bulunamadı.");

    const clone = await this.resourceService.createResource({
      title: `${src.title} (Kopya)`,
      slug: `${src.slug}-kopya`,
      url: src.url,
      description: src.description,
      type: src.type,
      tags: [...(src.tags || [])],
      coverImage: src.coverImage,
      coverImageFit: src.coverImageFit,
      author: src.author,
      rating: src.rating,
      language: src.language,
      difficulty: src.difficulty,
      notes: src.notes,
      whyRecommend: src.whyRecommend,
      keyTakeaways: [...(src.keyTakeaways || [])],
      quotes: (src.quotes || []).map((q) => ({ ...q })),
      audience: {
        idealFor: [...(src.audience?.idealFor || [])],
        skipIf: [...(src.audience?.skipIf || [])],
      },
      curation: {
        ...(src.curation || {}),
      },
      links: (src.links || []).map((l) => ({ ...l })),
      isActive: false,
      isFeatured: false,
    });

    return clone;
  }

  /** Checks external URL liveness & latency for one, several, or all resources (batched). */
  async checkLinks({ ids = [], report = async () => {} } = {}) {
    const validIds = Array.isArray(ids)
      ? ids.filter((id) => mongoose.Types.ObjectId.isValid(id))
      : [];
    const filter = validIds.length ? { _id: { $in: validIds } } : {};
    const targets = await ResourceModel.find(filter, { title: 1, slug: 1, url: 1 }).lean();

    const results = [];
    const CONCURRENCY = 5;
    for (let i = 0; i < targets.length; i += CONCURRENCY) {
      const slice = targets.slice(i, i + CONCURRENCY);
      const batch = await Promise.all(
        slice.map(async (item) => {
          const health = await probeUrl(item.url);
          await ResourceModel.updateOne(
            { _id: item._id },
            { $set: { linkHealth: health } },
            { timestamps: false },
          );
          return {
            id: String(item._id),
            slug: item.slug,
            title: item.title,
            url: item.url,
            ...health,
          };
        }),
      );
      results.push(...batch);
      await report((results.length / targets.length) * 100, `${results.length}/${targets.length} link`);
    }

    const okCount = results.filter((r) => r.status === "ok").length;
    const brokenCount = results.filter((r) => r.status === "broken").length;

    if (brokenCount) emitEvent("links.broken", { broken: brokenCount, checked: results.length });
    return {
      checked: results.length,
      ok: okCount,
      broken: brokenCount,
      results,
    };
  }

  /** Fetches OpenGraph & HTML metadata from a public URL to autofill the admin form. */
  async fetchUrlMetadata(rawUrl, { rehostCover = false } = {}) {
    const url = String(rawUrl || "").trim();
    const page = await withBreaker(
      "fetch-metadata",
      () => safeFetch(url, { readBody: true, maxBytes: 600_000, headers: { ...BOT_HEADERS, Accept: "text/html,application/xhtml+xml;q=0.9,*/*;q=0.5" } }),
      { timeoutMs: 8000, threshold: 8 },
    ).catch((error) => {
      if (error instanceof HttpError) throw error;
      throw new HttpError(502, error?.name === "TimeoutError" ? "Sayfa zamanında yanıt vermedi." : "Sayfa bilgileri çekilemedi.");
    });
    if (!page.ok) throw new HttpError(502, `Sayfa yanıt vermedi (HTTP ${page.status}).`);

    const html = page.text;
    const titleTag = html.match(/<title[^>]*>([^<]+)<\/title>/i)?.[1] || "";
    let coverImage = extractMetaTag(html, ["og:image", "twitter:image"]);
    try {
      coverImage = coverImage ? new URL(coverImage, page.url).toString() : "";
    } catch {
      coverImage = "";
    }
    if (rehostCover && /^https?:/i.test(coverImage)) coverImage = await this.rehostImage(coverImage);

    const htmlLang = html.match(/<html[^>]+lang=["']([a-z]{2})/i)?.[1]?.toLowerCase() || "";
    const key = normalizeUrl(page.url);
    const existing = (await ResourceModel.find({}, { title: 1, slug: 1, url: 1 }).lean()).find((item) => [key, normalizeUrl(url)].includes(normalizeUrl(item.url)));
    const words = visibleWordCount(html);
    return {
      url,
      title: extractMetaTag(html, ["og:title", "twitter:title"]) || decodeHtmlEntities(titleTag),
      description: extractMetaTag(html, ["og:description", "twitter:description", "description"]).slice(0, 360),
      coverImage,
      author: extractMetaTag(html, ["author", "article:author", "og:site_name"]).slice(0, 100),
      type: guessTypeFromUrl(url),
      language: ["tr", "en", "de", "fr", "es"].includes(htmlLang) ? htmlLang : "en",
      readingTimeMinutes: words >= 150 ? Math.ceil(words / 220) : null,
      duplicate: existing ? { id: String(existing._id), title: existing.title, slug: existing.slug } : null,
    };
  }

  /** Dış kapak görselini Cloudinary'ye taşır; hotlink kırılmasını önler. Hata olursa özgün adres kalır. */
  async rehostImage(imageUrl) {
    if (!process.env.CLOUDINARY_API_SECRET) return imageUrl;
    return withBreaker("cloudinary", async () => {
      await assertPublicUrl(imageUrl);
      const uploaded = await cloudinary.v2.uploader.upload(imageUrl, { folder: "resources", resource_type: "image" });
      return uploaded.secure_url;
    }, { timeoutMs: 15_000, fallback: imageUrl });
  }

  /** Exports all resources to Excel-compatible UTF-8 BOM CSV. */
  async exportCsv() {
    const all = await this.resourceRepository.findAll({});
    const stamp = dayjs().tz(TZ).format("YYYY-MM-DD");
    const rows = all.map((r) => {
      const views = Number(r.views) || 0;
      const clicks = Number(r.clicks) || 0;
      return {
        title: r.title,
        slug: r.slug,
        type: TYPE_LABELS[r.type] || r.type,
        author: r.author || "",
        collection: r.curation?.collection || "",
        status: STATUS_LABELS[r.curation?.status] || "",
        price: PRICE_LABELS[r.curation?.priceModel] || "",
        difficulty: DIFF_LABELS[r.difficulty] || "",
        language: (r.language || "tr").toUpperCase(),
        rating: r.rating || 0,
        progress: r.curation?.progress ?? 0,
        priority: r.curation?.priority ?? 5,
        curationScore: computeCurationScore(r),
        essential: r.curation?.isEssential ? "Evet" : "Hayır",
        featured: r.isFeatured ? "Evet" : "Hayır",
        active: r.isActive !== false ? "Yayında" : "Gizli",
        views,
        clicks,
        upvotes: Number(r.upvotes) || 0,
        ctrPct: views > 0 ? Number(((clicks / views) * 100).toFixed(1)) : 0,
        linkHealth: r.linkHealth?.status || "unknown",
        tags: (r.tags || []).join(", "),
        url: r.url,
      };
    });

    const fields = [
      { label: "Başlık", value: "title" },
      { label: "Slug", value: "slug" },
      { label: "Tür", value: "type" },
      { label: "Yazar", value: "author" },
      { label: "Koleksiyon", value: "collection" },
      { label: "Okuma Durumu", value: "status" },
      { label: "Fiyat", value: "price" },
      { label: "Zorluk", value: "difficulty" },
      { label: "Dil", value: "language" },
      { label: "Puan", value: "rating" },
      { label: "İlerleme (%)", value: "progress" },
      { label: "Öncelik", value: "priority" },
      { label: "Kürasyon Skoru", value: "curationScore" },
      { label: "Altın Raf", value: "essential" },
      { label: "Başucu", value: "featured" },
      { label: "Yayın", value: "active" },
      { label: "Görüntüleme", value: "views" },
      { label: "Tıklama", value: "clicks" },
      { label: "Faydalı Oy", value: "upvotes" },
      { label: "CTR (%)", value: "ctrPct" },
      { label: "Link Durumu", value: "linkHealth" },
      { label: "Etiketler", value: "tags" },
      { label: "URL", value: "url" },
    ];

    const parser = new Json2CsvParser({ fields, defaultValue: "" });
    const body = rows.length ? parser.parse(csvRows(rows)) : fields.map((f) => `"${f.label}"`).join(",");
    return {
      filename: `kaynaklar-${stamp}.csv`,
      csv: `\uFEFF${body}`,
      rowCount: rows.length,
    };
  }
}

export const createResourceAnalyticsService = (deps) => new ResourceAnalyticsService(deps);

export default ResourceAnalyticsService;
