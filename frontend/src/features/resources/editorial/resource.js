/**
 * resource — pure view-model for the editorial resources library ("Kaynaklar").
 * Normalizes API documents into a single stable shape with proper Turkish
 * typography, facets, filtering, related items, and masthead statistics.
 */

const str = (v) => (typeof v === "string" ? v.trim() : v == null ? "" : String(v).trim());
const arr = (v) => (Array.isArray(v) ? v.filter((x) => x != null && String(x).trim() !== "") : []);

export const TYPE_ORDER = ["kitap", "video", "makale", "kurs", "arac", "diger"];

export const TYPE_LABEL = {
  kitap: "Kitap",
  video: "Video",
  makale: "Makale",
  kurs: "Kurs",
  arac: "Araç",
  diger: "Diğer",
};

export const TYPE_CODE = {
  kitap: "KTP",
  video: "VDO",
  makale: "MKL",
  kurs: "KRS",
  arac: "ARC",
  diger: "DGR",
};

export const DIFFICULTY_LABEL = {
  baslangic: "Başlangıç",
  orta: "Orta",
  ileri: "İleri",
  uzman: "Uzman",
};

export const LANGUAGE_LABEL = {
  tr: "Türkçe",
  en: "İngilizce",
  de: "Almanca",
  fr: "Fransızca",
  es: "İspanyolca",
};

export const STATUS_LABEL = {
  okudum: "Okudum",
  okuyorum: "İnceliyorum",
  referans: "Başucu Referansı",
  sirada: "Sırada",
};

export const PRICE_LABEL = {
  ucretsiz: "Ücretsiz",
  ucretli: "Ücretli",
  freemium: "Freemium",
};

export const SORT_OPTIONS = [
  { id: "curated", label: "Küratör Sırası" },
  { id: "essential", label: "Önce Altın Raf" },
  { id: "upvotes", label: "En Faydalı" },
  { id: "clicks", label: "En Çok Tıklanan" },
  { id: "rating", label: "En Yüksek Puan" },
  { id: "newest", label: "En Yeni" },
];

/* Authentic bookbinding cloth, leather & parchment tones for the 3D Bookshelf spines. */
const SPINE_THEMES = [
  { bg: "#2b211a", fg: "#f4ecdf", accent: "#d99b52", style: "ribbed", width: 54 },    // dark espresso calfskin + gold ribs
  { bg: "#ece4d4", fg: "#1c1814", accent: "#c7392f", style: "jacket", width: 62 },    // cream cloth + crimson O'Reilly band
  { bg: "#1a2838", fg: "#edf2f7", accent: "#74b3e0", style: "cloth", width: 46 },     // Prussian blue buckram
  { bg: "#4e1e24", fg: "#f7ecec", accent: "#e3b679", style: "ribbed", width: 44 },    // oxblood linen
  { bg: "#233329", fg: "#eef2eb", accent: "#c9b372", style: "jacket", width: 52 },    // British racing green cloth
  { bg: "#d9cdb6", fg: "#1e1a15", accent: "#9a4626", style: "cloth", width: 44 },     // raw archival linen
  { bg: "#1f2027", fg: "#f0eee9", accent: "#e08452", style: "modern", width: 48 },    // obsidian editorial
  { bg: "#6b3120", fg: "#faf1e6", accent: "#f0c27b", style: "ribbed", width: 46 },    // burnt sienna cloth
  { bg: "#2b2434", fg: "#f2edf7", accent: "#d4a8e8", style: "jacket", width: 56 },    // plum archive edition
];

const SPINE_HEIGHTS = [100, 95, 86, 82, 92, 87, 94, 84, 97];

export const fmtNumber = (n) => new Intl.NumberFormat("tr-TR").format(Number(n) || 0);

export const usableUrl = (u) => {
  const s = str(u);
  return s && /^(https?:\/\/|\/)/i.test(s) ? s : "";
};

export const hostOf = (url) => {
  try {
    return new URL(url).host.replace(/^www\./, "");
  } catch {
    return "";
  }
};

export const optimizeCover = (url) => {
  const s = usableUrl(url);
  if (!s) return "";
  if (s.includes("res.cloudinary.com") && s.includes("/upload/") && !s.includes("f_auto")) {
    return s.replace("/upload/", "/upload/f_auto,q_auto/");
  }
  return s;
};

export const fmtDate = (value) => {
  if (!value) return "";
  try {
    return new Intl.DateTimeFormat("tr-TR", {
      day: "numeric",
      month: "long",
      year: "numeric",
    }).format(new Date(value));
  } catch {
    return "";
  }
};

export const toResource = (raw, index = 0) => {
  const r = raw ?? {};
  const type = TYPE_LABEL[r.type] ? r.type : "diger";
  const url = usableUrl(r.url);
  const cover = optimizeCover(r.coverImage);
  const fit = ["cover", "contain", "auto"].includes(r.coverImageFit) ? r.coverImageFit : "cover";
  const created = r.createdAt || r.updatedAt || null;
  const year = created ? new Date(created).getFullYear() : NaN;
  const rating = Math.min(5, Math.max(0, Number(r.rating) || 0));
  const difficulty = r.difficulty && DIFFICULTY_LABEL[r.difficulty] ? r.difficulty : "";
  const language = str(r.language).toLowerCase() || "tr";
  const rawCuration = r.curation ?? {};
  const status = rawCuration.status && STATUS_LABEL[rawCuration.status] ? rawCuration.status : "";
  const priceModel = rawCuration.priceModel && PRICE_LABEL[rawCuration.priceModel] ? rawCuration.priceModel : "";
  const rawAudience = r.audience ?? {};
  const num = String(index + 1).padStart(2, "0");

  return {
    id: r._id || r.id || r.slug || `res-${index}`,
    slug: str(r.slug) || r._id || r.id || `res-${index}`,
    index,
    number: num,
    catalogCode: `${TYPE_CODE[type] || "KYN"}-${num}`,
    spine: SPINE_THEMES[index % SPINE_THEMES.length],
    spineHeight: SPINE_HEIGHTS[index % SPINE_HEIGHTS.length],
    title: str(r.title) || "İsimsiz kaynak",
    description: str(r.description),
    whyRecommend: str(r.whyRecommend),
    notes: str(r.notes),
    keyTakeaways: arr(r.keyTakeaways).map(str),
    quotes: (Array.isArray(r.quotes) ? r.quotes : [])
      .map((q) => ({
        text: str(q?.text),
        locator: str(q?.locator),
        note: str(q?.note),
      }))
      .filter((q) => q.text),
    audience: {
      idealFor: arr(rawAudience.idealFor).map(str),
      skipIf: arr(rawAudience.skipIf).map(str),
    },
    curation: {
      status,
      statusLabel: status ? STATUS_LABEL[status] : "",
      priceModel,
      priceLabel: priceModel ? PRICE_LABEL[priceModel] : "",
      estimatedTime: str(rawCuration.estimatedTime),
      releaseYear:
        Number.isFinite(Number(rawCuration.releaseYear)) && Number(rawCuration.releaseYear) > 1900
          ? Number(rawCuration.releaseYear)
          : null,
      collection: str(rawCuration.collection),
      progress: Number.isFinite(Number(rawCuration.progress))
        ? Math.min(100, Math.max(0, Number(rawCuration.progress)))
        : 0,
      priority: Number.isFinite(Number(rawCuration.priority))
        ? Math.min(10, Math.max(1, Number(rawCuration.priority)))
        : 5,
      verdict: str(rawCuration.verdict),
      isEssential: Boolean(rawCuration.isEssential),
      lastReviewedAt: rawCuration.lastReviewedAt || null,
    },
    linkHealth: {
      status: r.linkHealth?.status || "unknown",
      statusCode: r.linkHealth?.statusCode ?? null,
      latencyMs: r.linkHealth?.latencyMs ?? null,
      checkedAt: r.linkHealth?.checkedAt || null,
    },
    links: (Array.isArray(r.links) ? r.links : [])
      .map((l) => ({ label: str(l?.label), url: usableUrl(l?.url) }))
      .filter((l) => l.label && l.url),
    url,
    host: hostOf(url),
    type,
    typeLabel: TYPE_LABEL[type],
    author: str(r.author),
    rating,
    language,
    languageLabel: LANGUAGE_LABEL[language] || language.toUpperCase(),
    difficulty,
    difficultyLabel: difficulty ? DIFFICULTY_LABEL[difficulty] : "",
    tags: arr(r.tags).map(str),
    cover,
    coverFit: fit,
    featured: Boolean(r.isFeatured ?? r.featured),
    isActive: r.isActive !== false,
    views: Number(r.views) || 0,
    upvotes: Number(r.upvotes) || 0,
    clicks: Number(r.clicks) || 0,
    createdAt: created,
    updatedAt: r.updatedAt || null,
    dateLabel: fmtDate(created),
    year: Number.isFinite(year) ? year : null,
  };
};

export const sortResources = (list, sortBy = "curated") => {
  const copy = [...list];
  if (sortBy === "essential") {
    return copy.sort(
      (a, b) =>
        Number(b.curation.isEssential) - Number(a.curation.isEssential) ||
        b.curation.priority - a.curation.priority ||
        b.rating - a.rating,
    );
  }
  if (sortBy === "clicks") {
    return copy.sort((a, b) => b.clicks - a.clicks || b.views - a.views);
  }
  if (sortBy === "upvotes") {
    return copy.sort((a, b) => b.upvotes - a.upvotes || b.rating - a.rating);
  }
  if (sortBy === "rating") {
    return copy.sort((a, b) => b.rating - a.rating || b.upvotes - a.upvotes);
  }
  if (sortBy === "newest") {
    return copy.sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0));
  }
  return copy.sort(
    (a, b) =>
      Number(b.curation.isEssential) - Number(a.curation.isEssential) ||
      Number(b.featured) - Number(a.featured) ||
      b.curation.priority - a.curation.priority ||
      b.rating - a.rating ||
      b.upvotes - a.upvotes ||
      new Date(b.createdAt || 0) - new Date(a.createdAt || 0),
  );
};

export const toResources = (rawList) =>
  sortResources(arr(rawList).map((r, i) => toResource(r, i)).filter((r) => r.isActive)).map(
    (r, i) => {
      const num = String(i + 1).padStart(2, "0");
      return {
        ...r,
        index: i,
        number: num,
        catalogCode: `${TYPE_CODE[r.type] || "KYN"}-${num}`,
        spine: SPINE_THEMES[i % SPINE_THEMES.length],
        spineHeight: SPINE_HEIGHTS[i % SPINE_HEIGHTS.length],
      };
    },
  );

const fold = (s) => str(s).toLocaleLowerCase("tr-TR");

export const facetsOf = (resources) => {
  const types = TYPE_ORDER.map((id) => ({
    id,
    label: TYPE_LABEL[id],
    count: resources.filter((r) => r.type === id).length,
  })).filter((t) => t.count > 0);

  const difficulties = Object.entries(DIFFICULTY_LABEL)
    .map(([id, label]) => ({
      id,
      label,
      count: resources.filter((r) => r.difficulty === id).length,
    }))
    .filter((d) => d.count > 0);

  const priceModels = Object.entries(PRICE_LABEL)
    .map(([id, label]) => ({
      id,
      label,
      count: resources.filter((r) => r.curation.priceModel === id).length,
    }))
    .filter((p) => p.count > 0);

  const statuses = Object.entries(STATUS_LABEL)
    .map(([id, label]) => ({
      id,
      label,
      count: resources.filter((r) => r.curation.status === id).length,
    }))
    .filter((s) => s.count > 0);

  const colMap = new Map();
  resources.forEach((r) => {
    if (r.curation.collection) {
      colMap.set(r.curation.collection, (colMap.get(r.curation.collection) || 0) + 1);
    }
  });
  const collections = [...colMap.entries()]
    .sort((a, b) => b[1] - a[1])
    .map(([id, count]) => ({ id, label: id, count }));

  const langCounts = new Map();
  resources.forEach((r) => {
    if (r.language) langCounts.set(r.language, (langCounts.get(r.language) || 0) + 1);
  });
  const languages = [...langCounts.entries()]
    .sort((a, b) => b[1] - a[1])
    .map(([id, count]) => ({
      id,
      label: id.toUpperCase(),
      fullLabel: LANGUAGE_LABEL[id] || id.toUpperCase(),
      count,
    }));

  const tagCounts = new Map();
  resources.forEach((r) =>
    r.tags.forEach((t) => {
      tagCounts.set(t, (tagCounts.get(t) || 0) + 1);
    }),
  );
  const allTags = [...tagCounts.entries()].sort(
    (a, b) => b[1] - a[1] || a[0].localeCompare(b[0], "tr"),
  );
  const repeated = allTags.filter(([, n]) => n > 1);
  const tags = (repeated.length >= 3 ? repeated : allTags)
    .slice(0, 12)
    .map(([id, count]) => ({ id, label: id, count }));

  const essentialCount = resources.filter((r) => r.curation.isEssential).length;
  return { types, collections, difficulties, priceModels, statuses, languages, tags, essentialCount };
};

export const filterResources = (
  resources,
  {
    type = "all",
    collection = "",
    tag = "",
    difficulty = "",
    priceModel = "",
    status = "",
    language = "",
    essentialOnly = false,
    term = "",
    sortBy = "curated",
  } = {},
) => {
  const q = fold(term);
  const targetTag = fold(tag);
  const filtered = resources.filter((r) => {
    if (type && type !== "all" && r.type !== type) return false;
    if (essentialOnly && !r.curation.isEssential) return false;
    if (collection && r.curation.collection !== collection) return false;
    if (difficulty && r.difficulty !== difficulty) return false;
    if (priceModel && r.curation.priceModel !== priceModel) return false;
    if (status && r.curation.status !== status) return false;
    if (language && r.language !== language) return false;
    if (targetTag && !r.tags.some((t) => fold(t) === targetTag)) return false;
    if (!q) return true;
    return [
      r.title,
      r.author,
      r.description,
      r.whyRecommend,
      r.curation.verdict,
      r.notes,
      r.typeLabel,
      r.difficultyLabel,
      r.languageLabel,
      r.curation.collection,
      r.host,
      ...r.tags,
      ...r.keyTakeaways,
    ].some((field) => fold(field).includes(q));
  });
  return sortResources(filtered, sortBy);
};

export const neighboursOf = (resources, slugOrId) => {
  const i = resources.findIndex((r) => r.slug === slugOrId || r.id === slugOrId);
  if (i < 0 || resources.length < 2) return { prev: null, next: null, position: i };
  return {
    prev: resources[(i - 1 + resources.length) % resources.length],
    next: resources[(i + 1) % resources.length],
    position: i,
  };
};

/** Up to 3 related resources scored by shared tags, collection, and type. */
export const relatedOf = (resources, current, limit = 3) => {
  if (!current || resources.length < 2) return [];
  const currentTags = new Set(current.tags.map(fold));
  return resources
    .filter((r) => r.id !== current.id)
    .map((r) => {
      const sharedTags = r.tags.reduce((acc, t) => acc + (currentTags.has(fold(t)) ? 1 : 0), 0);
      const sameCollection =
        current.curation.collection && r.curation.collection === current.curation.collection ? 2 : 0;
      const sameType = r.type === current.type ? 1.5 : 0;
      const score = sharedTags * 3 + sameCollection + sameType + (r.featured ? 0.5 : 0);
      return { r, score };
    })
    .filter(({ score }) => score > 0)
    .sort((a, b) => b.score - a.score || b.r.rating - a.r.rating)
    .slice(0, limit)
    .map(({ r }) => r);
};

/** 4-column masthead statistics. */
export const totalsOf = (resources) => {
  const rated = resources.filter((r) => r.rating > 0);
  const avg = rated.length
    ? (rated.reduce((s, r) => s + r.rating, 0) / rated.length).toFixed(1).replace(".", ",")
    : "";
  const upvotes = resources.reduce((s, r) => s + r.upvotes, 0);
  return {
    count: resources.length,
    types: new Set(resources.map((r) => r.type)).size,
    tags: new Set(resources.flatMap((r) => r.tags.map(fold))).size,
    upvotes,
    rating: avg ? `${avg} / 5` : "—",
  };
};
