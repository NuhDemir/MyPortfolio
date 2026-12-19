/**
 * Project content (schema v4) — pure helpers, no Mongoose, no Express.
 *
 *  - PROJECT_CONTENT_FIELDS : everything a project export carries
 *  - toPortable()           : DB document → clean, re-importable JSON
 *  - upgradeToV4()          : fills *empty* v4 fields from v3 data (never overwrites)
 *  - diffContent()          : field-level change list between two portable objects
 *  - mergeContent()         : deep merge (objects merge, arrays replace)
 *  - PROJECT_TEMPLATE       : a complete, documented example for the admin
 */
export const PROJECT_SCHEMA_VERSION = 4;
export const PROJECT_EXPORT_FORMAT = "nuhdemir.projects";

export const PROJECT_CONTENT_FIELDS = Object.freeze([
  // identity
  "externalId", "slug", "title", "tagline", "description", "excerpt",
  // classification
  "category", "status", "isFeatured", "priority", "order", "year", "tags",
  // context & media
  "context", "visuals", "presentation", "technologies", "links", "galleryImages",
  // v3 case study (kept, still rendered)
  "caseStudy",
  // v4 presentation content
  "summary", "story", "features", "architecture", "decisions", "outcomes",
  "timeline", "learnings", "roadmap", "team", "testimonials",
  // misc
  "seo", "client", "metrics",
]);

/** Fields that must be arrays (used by replace-mode clearing and validation). */
export const PROJECT_ARRAY_FIELDS = Object.freeze([
  "tags", "technologies", "galleryImages", "features", "decisions", "outcomes",
  "timeline", "learnings", "roadmap", "team", "testimonials",
]);

/** Identity fields an import may not clear. */
export const PROJECT_REQUIRED_FIELDS = Object.freeze(["title", "slug", "description"]);

const isPlainObject = (v) =>
  v !== null && typeof v === "object" && !Array.isArray(v) && !(v instanceof Date) &&
  // ObjectId / Decimal128 etc. carry a _bsontype
  !v._bsontype;

const isEmpty = (v) =>
  v == null || v === "" ||
  (Array.isArray(v) && v.length === 0) ||
  (isPlainObject(v) && Object.values(v).every(isEmpty));

/** Recursively drops Mongo internals (_id, __v), empty values, and stringifies dates/ids. */
export const clean = (value) => {
  if (value instanceof Date) return value.toISOString();
  if (value && value._bsontype) return String(value);
  if (Array.isArray(value)) return value.map(clean).filter((v) => !isEmpty(v));
  if (isPlainObject(value)) {
    const out = {};
    Object.entries(value).forEach(([k, v]) => {
      if (k === "_id" || k === "__v" || k === "id") return;
      const c = clean(v);
      if (!isEmpty(c)) out[k] = c;
    });
    return out;
  }
  return value;
};

/** DB document (or entity) → portable content: only content fields, no internals. */
export const toPortable = (project) => {
  if (!project) return null;
  const out = {};
  PROJECT_CONTENT_FIELDS.forEach((key) => {
    const v = clean(project[key]);
    if (!isEmpty(v) || typeof v === "boolean" || typeof v === "number") out[key] = v;
  });
  return out;
};

const firstSentence = (text = "", max = 220) => {
  const s = String(text).replace(/\s+/g, " ").trim();
  if (!s) return "";
  const cut = s.match(/^.{20,}?[.!?](\s|$)/);
  const sentence = cut ? cut[0].trim() : s;
  return sentence.length > max ? `${sentence.slice(0, max - 1).trimEnd()}…` : sentence;
};

const yearOf = (d) => {
  if (!d) return undefined;
  const y = new Date(d).getFullYear();
  return Number.isFinite(y) && y > 1990 ? y : undefined;
};

const MOBILE_RE = /mobile|mobil|ios|android|react native|expo|flutter/i;
const API_RE = /backend|api\b|server|cli/i;

/** Infers the device frame the cover should be presented in. */
export const inferFrame = (project) => {
  const platform = `${project?.context?.platform ?? ""} ${project?.category ?? ""}`;
  if (MOBILE_RE.test(platform)) return "phone";
  if (API_RE.test(platform)) return "terminal";
  return "browser";
};

/**
 * v3 → v4: fills only the *empty* v4 fields from what the v3 document already
 * says (case study, metrics, dates). Never overwrites authored content, so it
 * is safe to run on every read and as a one-off migration.
 */
export const upgradeToV4 = (project) => {
  if (!project) return project;
  const p = { ...project };
  const cs = p.caseStudy ?? {};

  if (isEmpty(p.summary?.pitch)) {
    const pitch = p.description && p.description !== p.tagline
      ? firstSentence(p.description, 320)
      : firstSentence(cs.solution?.description, 320);
    if (pitch) p.summary = { ...(p.summary ?? {}), pitch };
  }

  if (isEmpty(p.story?.chapters)) {
    const chapters = [];
    if (cs.problem?.description) {
      chapters.push({ key: "problem", kicker: "Problem", title: cs.problem.title || "Neyi çözüyoruz?", body: cs.problem.description, layout: "split" });
    }
    if (cs.solution?.description) {
      chapters.push({
        key: "solution",
        kicker: "Yaklaşım",
        title: cs.solution.title || "Nasıl çözdük?",
        body: cs.solution.description,
        layout: "full",
        media: p.visuals?.heroImageUrl || p.visuals?.thumbnailUrl
          ? { type: "image", url: p.visuals.heroImageUrl || p.visuals.thumbnailUrl, alt: p.title }
          : undefined,
      });
    }
    (cs.challenges ?? []).filter((c) => c?.description).forEach((c, i) => {
      chapters.push({ key: `challenge-${i + 1}`, kicker: "Zorluk", title: c.title || `Zorluk ${i + 1}`, body: c.description, layout: "text" });
    });
    if (cs.impact) chapters.push({ key: "impact", kicker: "Etki", title: "Sonuç", body: cs.impact, layout: "quote", quote: cs.impact });
    if (chapters.length) p.story = { ...(p.story ?? {}), hook: p.story?.hook || p.tagline, chapters };
  }

  if (isEmpty(p.outcomes) && Array.isArray(cs.metrics) && cs.metrics.length) {
    p.outcomes = cs.metrics.filter((m) => m?.label && m?.value).map(({ label, value, unit }) => ({ label, value: String(value), unit }));
  }

  if (isEmpty(p.features) && Array.isArray(cs.highlights) && cs.highlights.length) {
    p.features = cs.highlights.filter(Boolean).map((title) => ({ title }));
  }

  if (p.year == null) p.year = yearOf(p.context?.startDate) ?? yearOf(p.createdAt);
  if (isEmpty(p.presentation?.frame)) p.presentation = { ...(p.presentation ?? {}), frame: inferFrame(p) };

  return p;
};

/** Deep merge for imports: objects merge key by key, arrays and scalars replace. */
export const mergeContent = (base = {}, patch = {}) => {
  const out = { ...base };
  Object.entries(patch).forEach(([k, v]) => {
    if (v === undefined) return;
    out[k] = isPlainObject(v) && isPlainObject(base[k]) ? mergeContent(base[k], v) : v;
  });
  return out;
};

const stable = (v) => JSON.stringify(clean(v) ?? null);

const preview = (v) => {
  if (v == null) return null;
  if (Array.isArray(v)) return `${v.length} öğe`;
  if (isPlainObject(v)) return `${Object.keys(v).length} alan`;
  const s = String(v);
  return s.length > 80 ? `${s.slice(0, 79)}…` : s;
};

/** Field-level differences (top level; nested objects listed one level deep). */
export const diffContent = (before = {}, after = {}) => {
  const changes = [];
  PROJECT_CONTENT_FIELDS.forEach((field) => {
    const a = before?.[field];
    const b = after?.[field];
    if (stable(a) === stable(b)) return;
    if (isPlainObject(a) && isPlainObject(b)) {
      const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
      keys.forEach((k) => {
        if (stable(a[k]) !== stable(b[k])) changes.push({ field: `${field}.${k}`, from: preview(a[k]), to: preview(b[k]) });
      });
      return;
    }
    changes.push({ field, from: preview(a), to: preview(b) });
  });
  return changes;
};

/** A complete, realistic example: every v4 block with a short explanation. */
export const PROJECT_TEMPLATE = Object.freeze({
  format: PROJECT_EXPORT_FORMAT,
  schemaVersion: PROJECT_SCHEMA_VERSION,
  items: [
    {
      slug: "ornek-proje",
      title: "Örnek Proje",
      tagline: "Bir cümlelik vaat: kim için, ne sağlıyor.",
      description: "Kartlarda ve SEO'da kullanılan 2–3 cümlelik açıklama.",
      category: "web",
      status: "active",
      isFeatured: true,
      priority: 8,
      order: 1,
      year: 2026,
      tags: ["react", "node", "pwa"],
      context: {
        role: "Full-Stack Developer",
        teamSize: 1,
        platform: "Web Application",
        duration: "3 ay",
        startDate: "2026-01-10",
        endDate: "2026-04-05",
        difficulty: "advanced",
        repositoryAccess: "public",
        architecture: "spa",
      },
      visuals: {
        thumbnailUrl: "https://res.cloudinary.com/.../cover.jpg",
        heroImageUrl: "https://res.cloudinary.com/.../hero.jpg",
        heroVideoUrl: "https://res.cloudinary.com/.../preview.mp4",
        accentColor: "#ff7a45",
        coverFocus: "50% 30%",
      },
      presentation: { frame: "browser", theme: "auto", cover: "video", intro: "Sahnede ilk görünen kısa cümle." },
      summary: {
        pitch: "Asansör konuşması: problem → çözüm → sonuç, en fazla 3 cümle.",
        audience: "Kimin için yapıldı?",
        scope: "Tasarım, frontend, backend, yayın",
      },
      technologies: [
        { name: "React", category: "frontend", proficiency: "advanced", why: "Bileşen tabanlı arayüz" },
        { name: "Node.js", category: "backend" },
      ],
      links: {
        liveDemo: "https://ornek.app",
        github: "https://github.com/kullanici/ornek",
        documentation: "",
        video: "",
        other: [{ label: "Sunum", url: "https://..." }],
      },
      story: {
        hook: "Okuyucuyu içeri çeken ilk cümle.",
        chapters: [
          { key: "problem", kicker: "Problem", title: "Neyi çözüyoruz?", body: "Markdown destekli paragraf.", layout: "split", media: { type: "image", url: "https://...", alt: "Eski akış" } },
          { key: "approach", kicker: "Yaklaşım", title: "Nasıl düşündük?", body: "…", layout: "full", media: { type: "video", url: "https://...mp4", poster: "https://...jpg" } },
          { key: "quote", kicker: "Not", title: "Bir alıntı", layout: "quote", quote: "Hız bir özelliktir." },
          { key: "number", kicker: "Rakam", title: "İlk yükleme", layout: "stat", stat: { value: "0.8", unit: "sn", label: "LCP" } },
        ],
      },
      features: [{ title: "Anlık arama", description: "Sayfa yenilenmeden filtreleme.", icon: "search", mediaUrl: "" }],
      architecture: {
        summary: "Katmanlar ve veri akışı tek paragrafta.",
        diagramUrl: "",
        layers: [
          { name: "İstemci", description: "React + Vite", items: ["Router", "Context"] },
          { name: "API", description: "Express", items: ["Auth", "Orders"] },
          { name: "Veri", description: "MongoDB", items: ["Products", "Users"] },
        ],
        flow: ["İstemci isteği", "JWT doğrulama", "Servis", "Veritabanı"],
      },
      decisions: [
        { title: "Redux yerine Context + reducer", context: "Küçük durum ağacı", decision: "Yerleşik API", consequence: "Daha az bağımlılık", alternatives: ["Redux Toolkit", "Zustand"] },
      ],
      outcomes: [{ label: "Lighthouse performans", before: "62", value: "98", unit: "/100", note: "Mobil ölçüm" }],
      timeline: [
        { date: "2026-01", title: "Keşif", description: "Kullanıcı görüşmeleri", kind: "start" },
        { date: "2026-04", title: "Yayın", kind: "launch" },
      ],
      learnings: ["Erken ölçmek, sonradan optimize etmekten ucuz."],
      roadmap: [{ title: "Çoklu dil", status: "planned" }],
      team: [{ name: "Nuh Demir", role: "Geliştirici", url: "https://nuhdemir.dev" }],
      testimonials: [{ quote: "Satışlarımız ilk ayda arttı.", author: "Müşteri Adı", role: "Kurucu" }],
      galleryImages: [{ url: "https://...", alt: "Ana ekran", caption: "Ana ekran", type: "screenshot", device: "desktop" }],
      caseStudy: {
        highlightCode: { language: "javascript", fileName: "cart.js", codeSnippet: "export const total = (items) => …" },
      },
      seo: { title: "Örnek Proje — Nuh Demir", description: "160 karakteri geçmeyen açıklama", keywords: ["react"] },
      metrics: { commits: 240, testCoverage: 82, deployments: 31 },
    },
  ],
});
