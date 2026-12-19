import mongoose from "mongoose";
import { generateSlug } from "../../../../shared/utils/slug.js";
import { ResourceRevisionModel } from "../../infrastructure/persistence/mongoose/ResourceRevisionModel.js";
import {
  createResourceSchema,
  updateResourceSchema,
} from "../../interfaces/http/validators/resource.schemas.js";

export const RESOURCE_FORMAT = "nuhdemir.resources";
export const RESOURCE_SCHEMA_VERSION = 2;

export class ResourceTransferError extends Error {
  constructor(status, message, details = {}) {
    super(message);
    this.status = status;
    this.details = details;
  }
}

const PORTABLE_FIELDS = [
  "slug",
  "title",
  "url",
  "type",
  "author",
  "description",
  "whyRecommend",
  "rating",
  "language",
  "difficulty",
  "tags",
  "curation",
  "keyTakeaways",
  "quotes",
  "audience",
  "links",
  "notes",
  "coverImage",
  "coverImageFit",
  "isFeatured",
  "isActive",
];

const EMPTY_DEFAULTS = {
  description: "",
  whyRecommend: "",
  author: "",
  type: "diger",
  rating: 0,
  language: "tr",
  difficulty: null,
  tags: [],
  curation: {
    status: null,
    priceModel: null,
    estimatedTime: "",
    releaseYear: null,
    collection: "",
    progress: 0,
    priority: 5,
    verdict: "",
    isEssential: false,
  },
  keyTakeaways: [],
  quotes: [],
  audience: { idealFor: [], skipIf: [] },
  links: [],
  notes: "",
  coverImage: "",
  coverImageFit: "cover",
  isFeatured: false,
  isActive: true,
};

/** Strips Mongo internals & runtime counters so exported JSON stays portable and clean. */
export const toPortableResource = (r) => {
  if (!r) return null;
  const curation = r.curation ?? {};
  const audience = r.audience ?? {};
  return {
    slug: r.slug || "",
    title: r.title || "",
    url: r.url || "",
    type: r.type || "diger",
    author: r.author || "",
    description: r.description || "",
    whyRecommend: r.whyRecommend || "",
    rating: Number(r.rating) || 0,
    language: r.language || "tr",
    difficulty: r.difficulty ?? null,
    tags: Array.isArray(r.tags) ? [...r.tags] : [],
    curation: {
      status: curation.status ?? null,
      priceModel: curation.priceModel ?? null,
      estimatedTime: curation.estimatedTime || "",
      releaseYear: curation.releaseYear ?? null,
      collection: curation.collection || "",
      progress: Number(curation.progress) || 0,
      priority: Number(curation.priority) || 5,
      verdict: curation.verdict || "",
      isEssential: Boolean(curation.isEssential),
    },
    keyTakeaways: Array.isArray(r.keyTakeaways) ? [...r.keyTakeaways] : [],
    quotes: Array.isArray(r.quotes)
      ? r.quotes.map((q) => ({
          text: q.text || "",
          locator: q.locator || "",
          note: q.note || "",
        }))
      : [],
    audience: {
      idealFor: Array.isArray(audience.idealFor) ? [...audience.idealFor] : [],
      skipIf: Array.isArray(audience.skipIf) ? [...audience.skipIf] : [],
    },
    links: Array.isArray(r.links)
      ? r.links.map((l) => ({ label: l.label || "", url: l.url || "" }))
      : [],
    notes: r.notes || "",
    coverImage: r.coverImage || "",
    coverImageFit: r.coverImageFit || "cover",
    isFeatured: Boolean(r.isFeatured),
    isActive: r.isActive !== false,
  };
};

const summarizeVal = (v) => {
  if (v === null || v === undefined || v === "") return null;
  if (Array.isArray(v)) return `${v.length} öğe`;
  if (typeof v === "boolean") return v ? "evet" : "hayır";
  const s = String(v);
  return s.length > 90 ? `${s.slice(0, 87)}…` : s;
};

/** Computes flat field-level diff between two portable resource snapshots. */
export const diffResource = (before, after) => {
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

/** Deep merge for nested objects (`curation`, `audience`), array replacement for lists. */
const mergeResourcePayload = (existingPortable, incoming, mode) => {
  if (mode === "replace") {
    return {
      ...EMPTY_DEFAULTS,
      ...incoming,
      slug: incoming.slug || existingPortable.slug,
      curation: { ...EMPTY_DEFAULTS.curation, ...(incoming.curation || {}) },
      audience: { ...EMPTY_DEFAULTS.audience, ...(incoming.audience || {}) },
    };
  }

  const merged = { ...existingPortable };
  Object.entries(incoming).forEach(([key, val]) => {
    if (val === undefined) return;
    if (key === "curation" && val && typeof val === "object") {
      merged.curation = { ...(existingPortable.curation || EMPTY_DEFAULTS.curation), ...val };
    } else if (key === "audience" && val && typeof val === "object") {
      merged.audience = { ...(existingPortable.audience || EMPTY_DEFAULTS.audience), ...val };
    } else {
      merged[key] = val;
    }
  });
  return merged;
};

const extractItems = (data) => {
  if (Array.isArray(data)) return data;
  if (data && typeof data === "object") {
    if (data.format && data.format !== RESOURCE_FORMAT) {
      throw new ResourceTransferError(
        400,
        `Desteklenmeyen dosya biçimi "${data.format}". Beklenen: "${RESOURCE_FORMAT}".`,
      );
    }
    if (Array.isArray(data.items)) return data.items;
    if (data.resource && typeof data.resource === "object") return [data.resource];
    if (data.title || data.slug || data.url) return [data];
  }
  throw new ResourceTransferError(
    400,
    "Geçerli kaynak verisi bulunamadı: items[], dizi veya tek kaynak nesnesi bekleniyor.",
  );
};

export const RESOURCE_TEMPLATE = {
  format: RESOURCE_FORMAT,
  schemaVersion: RESOURCE_SCHEMA_VERSION,
  items: [
    {
      slug: "ornek-kaynak-slug",
      title: "Designing Data-Intensive Applications",
      url: "https://dataintensive.net",
      type: "kitap",
      author: "Martin Kleppmann",
      description: "Büyük ölçekli, veri yoğunluklu sistemlerin arkasındaki mimari prensipleri anlatan başucu eseri.",
      whyRecommend: "Dağıtık sistemler, replikasyon ve veri tutarlılığı konularında okuduğum en net ve zamansız kaynak.",
      rating: 5,
      language: "en",
      difficulty: "ileri",
      tags: ["mimari", "veritabanı", "dağıtık-sistemler"],
      curation: {
        status: "referans",
        priceModel: "ucretli",
        estimatedTime: "~20 saat",
        releaseYear: 2017,
        collection: "Mimari Temeller",
        progress: 100,
        priority: 10,
        verdict: "Her backend mühendisinin mutlaka başucunda tutması gereken zamansız sistem tasarımı kitabı.",
        isEssential: true,
      },
      keyTakeaways: [
        "Veri modeli seçimi uygulamanın yıllar boyu nasıl evrileceğini belirler.",
        "Replikasyon gecikmesi ve tutarlılık ödünleşimleri tasarımda en baştan düşünülmeli.",
        "Event-driven ve batch işleme birbirinin rakibi değil tamamlayıcısıdır.",
      ],
      quotes: [
        {
          text: "Data outlives code.",
          locator: "Bölüm 1 · s. 18",
          note: "Şema tasarımına neden özen göstermemiz gerektiğinin özeti.",
        },
      ],
      audience: {
        idealFor: [
          "Backend ve sistem tasarımı alanında derinleşmek isteyen geliştiriciler",
          "Ölçekleme ve veritabanı kararları alan teknik liderler",
        ],
        skipIf: ["Hızlı framework tutorial'ı arayan yeni başlayanlar"],
      },
      links: [
        { label: "Resmi Site", url: "https://dataintensive.net" },
      ],
      notes: "Özellikle **Bölüm 5 (Replikasyon)** ve **Bölüm 7 (Transactions)** üretimde sıkça dönüp baktığım referans bölümler.",
      coverImage: "",
      coverImageFit: "contain",
      isFeatured: true,
      isActive: true,
    },
  ],
};

export class ResourceTransferService {
  constructor({ resourceRepository, resourceService }) {
    this.resourceRepository = resourceRepository;
    this.resourceService = resourceService;
  }

  async nextVersion(resourceId) {
    if (!resourceId || !mongoose.Types.ObjectId.isValid(resourceId)) return 1;
    const latest = await ResourceRevisionModel.findOne({ resourceId })
      .sort({ version: -1 })
      .select("version")
      .lean();
    return (latest?.version || 0) + 1;
  }

  async recordRevision(resource, { reason = "update", note = "", actorId = null } = {}) {
    if (!resource) return null;
    const portable = toPortableResource(resource);
    const version = await this.nextVersion(resource.id);
    const doc = await ResourceRevisionModel.create({
      resourceId: mongoose.Types.ObjectId.isValid(resource.id) ? resource.id : undefined,
      slug: resource.slug,
      title: resource.title,
      version,
      reason,
      note: String(note || "").trim().slice(0, 200),
      snapshot: portable,
      editedBy: actorId && mongoose.Types.ObjectId.isValid(actorId) ? actorId : undefined,
    });
    return doc.toObject();
  }

  async exportAll({ ids = [] } = {}) {
    const all = await this.resourceRepository.findAll({});
    const wanted = new Set(ids.filter(Boolean));
    const list = wanted.size > 0
      ? all.filter((r) => wanted.has(r.id) || wanted.has(r.slug))
      : all;
    return {
      format: RESOURCE_FORMAT,
      schemaVersion: RESOURCE_SCHEMA_VERSION,
      exportedAt: new Date().toISOString(),
      count: list.length,
      items: list.map(toPortableResource),
    };
  }

  async exportOne(idOrSlug) {
    let resource = await this.resourceRepository.findBySlug(idOrSlug);
    if (!resource) resource = await this.resourceRepository.findById(idOrSlug);
    if (!resource) throw new ResourceTransferError(404, "Kaynak bulunamadı.");
    return {
      format: RESOURCE_FORMAT,
      schemaVersion: RESOURCE_SCHEMA_VERSION,
      exportedAt: new Date().toISOString(),
      count: 1,
      items: [toPortableResource(resource)],
    };
  }

  getTemplate() {
    return RESOURCE_TEMPLATE;
  }

  async importResources({ data, mode = "merge", dryRun = false, note = "" } = {}, { actorId = null } = {}) {
    if (!["merge", "replace"].includes(mode)) {
      throw new ResourceTransferError(400, "Geçersiz aktarma modu (merge veya replace olmalı).");
    }

    const rawItems = extractItems(data);
    if (!rawItems.length) {
      throw new ResourceTransferError(400, "İçe aktarılacak en az bir kaynak olmalı.");
    }

    const existingAll = await this.resourceRepository.findAll({});
    const bySlug = new Map(existingAll.map((r) => [r.slug, r]));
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
      const schema = existing && mode === "merge" ? updateResourceSchema : createResourceSchema;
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

      const cleanData = parsed.data;
      if (candidateSlug) cleanData.slug = candidateSlug;

      if (!existing) {
        summary.create += 1;
        planItems.push({
          index,
          slug: candidateSlug,
          title: cleanData.title,
          action: "create",
          payload: cleanData,
          changes: diffResource(EMPTY_DEFAULTS, toPortableResource(cleanData)),
        });
        continue;
      }

      const existingPortable = toPortableResource(existing);
      const nextPortable = mergeResourcePayload(existingPortable, cleanData, mode);
      const changes = diffResource(existingPortable, nextPortable);

      if (changes.length === 0) {
        summary.unchanged += 1;
        planItems.push({
          index,
          slug: existing.slug,
          title: existing.title,
          action: "unchanged",
          changes: [],
        });
      } else {
        summary.update += 1;
        planItems.push({
          index,
          slug: existing.slug,
          title: nextPortable.title || existing.title,
          action: "update",
          existing,
          payload: nextPortable,
          changes,
        });
      }
    }

    const publicPlan = planItems.map(({ payload: _p, existing: _e, ...rest }) => rest);

    if (summary.invalid > 0) {
      throw new ResourceTransferError(
        400,
        `${summary.invalid} kaynakta doğrulama hatası var; hiçbir değişiklik uygulanmadı.`,
        { dryRun: true, summary, items: publicPlan },
      );
    }

    if (dryRun) {
      return { dryRun: true, mode, summary, items: publicPlan };
    }

    const applied = [];
    for (const item of planItems) {
      if (item.action === "create") {
        const created = await this.resourceService.createResource(item.payload);
        applied.push({
          id: created.id,
          slug: created.slug,
          title: created.title,
          coverImage: created.coverImage || "",
          coverImageFit: created.coverImageFit || "cover",
          hasCover: Boolean(created.coverImage),
          action: "create",
        });
      } else if (item.action === "update") {
        await this.recordRevision(item.existing, {
          reason: "import",
          note,
          actorId,
        });
        const updated = await this.resourceRepository.updateById(item.existing.id, item.payload);
        applied.push({
          id: updated.id,
          slug: updated.slug,
          title: updated.title,
          coverImage: updated.coverImage || "",
          coverImageFit: updated.coverImageFit || "cover",
          hasCover: Boolean(updated.coverImage),
          action: "update",
        });
      }
    }

    return { dryRun: false, mode, summary, items: publicPlan, applied };
  }

  async listRevisions({ resourceId = "", slug = "", limit = 40 } = {}) {
    const filter = {};
    if (resourceId && mongoose.Types.ObjectId.isValid(resourceId)) filter.resourceId = resourceId;
    if (slug) filter.slug = slug;
    const cap = Math.min(100, Math.max(1, Number(limit) || 40));
    const docs = await ResourceRevisionModel.find(filter)
      .sort({ createdAt: -1 })
      .limit(cap)
      .select("-snapshot")
      .lean();
    return docs.map((d) => ({
      id: d._id.toString(),
      resourceId: d.resourceId?.toString?.() || "",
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
      throw new ResourceTransferError(404, "Sürüm bulunamadı.");
    }
    const doc = await ResourceRevisionModel.findById(id).lean();
    if (!doc) throw new ResourceTransferError(404, "Sürüm bulunamadı.");
    return {
      id: doc._id.toString(),
      resourceId: doc.resourceId?.toString?.() || "",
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
      throw new ResourceTransferError(400, "Sürüm anlık görüntüsü bozuk.");
    }

    let current = rev.resourceId ? await this.resourceRepository.findById(rev.resourceId) : null;
    if (!current && rev.slug) current = await this.resourceRepository.findBySlug(rev.slug);

    if (current) {
      await this.recordRevision(current, {
        reason: "restore",
        note: note || `v${rev.version} geri yüklemesi öncesi`,
        actorId,
      });
      const updated = await this.resourceRepository.updateById(current.id, {
        ...EMPTY_DEFAULTS,
        ...snap,
      });
      return { created: false, resource: updated };
    }

    const created = await this.resourceService.createResource({
      ...EMPTY_DEFAULTS,
      ...snap,
    });
    return { created: true, resource: created };
  }
}

export const createResourceTransferService = (deps) => new ResourceTransferService(deps);

export default ResourceTransferService;
