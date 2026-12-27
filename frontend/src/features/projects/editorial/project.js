import { isPublicUrl, sizedImage } from "@core/utils/imageUrl.js";
/**
 * project — pure view model for the editorial projects pages (no React).
 * API document (v3 or v4) → one stable shape the UI can render without
 * optional-chaining everywhere.
 */

const PLACEHOLDER_RE = /kullaniciadi|username|example\.com|\.\.\.$/i;
const MOBILE_RE = /mobile|mobil|ios|android|react native|expo|flutter/i;
const API_RE = /backend|\bapi\b|server|cli/i;

const str = (v) => (typeof v === "string" ? v.trim() : v == null ? "" : String(v).trim());
const arr = (v) => (Array.isArray(v) ? v.filter((x) => x != null && x !== "") : []);
/** Real, usable link (drops empty and template placeholders such as github.com/kullaniciadi). */
export const usableUrl = (u) => {
  const s = str(u);
  return isPublicUrl(s) && !PLACEHOLDER_RE.test(s) ? s : "";
};

export const CATEGORY_LABEL = {
  web: "Web", mobile: "Mobil", backend: "Backend", api: "API", desktop: "Masaüstü", data: "Veri", tool: "Araç",
};
export const STATUS_LABEL = { active: "Yayında", maintenance: "Bakımda", archived: "Arşiv", draft: "Taslak" };
export const DIFFICULTY_LABEL = { beginner: "Başlangıç", intermediate: "Orta", advanced: "İleri", expert: "Uzman" };
export const ARCHITECTURE_LABEL = {
  monolithic: "Monolit", microservices: "Mikroservis", serverless: "Serverless", jamstack: "Jamstack",
  spa: "SPA", ssr: "SSR", pwa: "PWA", other: "Diğer",
};
export const ROADMAP_LABEL = { planned: "Planlandı", "in-progress": "Sürüyor", done: "Tamamlandı" };

/** Platform family for filtering: web / mobile / backend. */
export const kindOf = (p) => {
  const s = `${p?.context?.platform ?? ""} ${p?.category ?? ""}`;
  if (MOBILE_RE.test(s)) return "mobile";
  if (API_RE.test(s)) return "backend";
  return "web";
};
export const KIND_LABEL = { web: "Web", mobile: "Mobil", backend: "Backend" };

const frameOf = (p, kind) => {
  const f = p?.presentation?.frame;
  if (f) return f;
  return kind === "mobile" ? "phone" : kind === "backend" ? "terminal" : "browser";
};

const yearOf = (p) => {
  if (p?.year) return Number(p.year);
  const d = p?.context?.startDate || p?.createdAt;
  const y = d ? new Date(d).getFullYear() : NaN;
  return Number.isFinite(y) ? y : null;
};

/** "98", "2.4x", "%35", "0,8 sn" → { prefix, number, decimals, suffix } for count-ups; null if not numeric. */
export const parseFigure = (value) => {
  const s = str(value);
  const m = s.match(/^([^\d-]*?)(-?\d+(?:[.,]\d+)?)(.*)$/);
  if (!m || m[3].length > 14) return null;
  const n = Number(m[2].replace(",", "."));
  if (!Number.isFinite(n)) return null;
  const decimals = (m[2].split(/[.,]/)[1] || "").length;
  return { prefix: m[1], number: n, decimals, suffix: m[3], comma: m[2].includes(",") };
};

const hostOf = (url) => {
  try { return new URL(url).host.replace(/^www\./, ""); } catch { return ""; }
};

const LINK_LABELS = [
  ["liveDemo", "Canlı"], ["github", "Kaynak kod"], ["appStore", "App Store"], ["playStore", "Google Play"],
  ["documentation", "Dokümantasyon"], ["video", "Video"], ["article", "Yazı"], ["figma", "Figma"],
];

const groupTech = (technologies) => {
  const groups = new Map();
  arr(technologies).forEach((t) => {
    const name = str(t?.name ?? t);
    if (!name) return;
    const cat = str(t?.category) || "diğer";
    const key = cat.toLocaleLowerCase("tr-TR");
    if (!groups.has(key)) groups.set(key, { name: cat, items: [] });
    groups.get(key).items.push({ name, why: str(t?.why), proficiency: str(t?.proficiency) });
  });
  return [...groups.values()];
};

const fmtRange = (start, end, duration) => {
  if (duration) return duration;
  const f = (d) => (d ? new Date(d).toLocaleDateString("tr-TR", { month: "short", year: "numeric" }) : "");
  if (start && end) return `${f(start)} – ${f(end)}`;
  return f(start);
};

/** Partial ISO ("2026", "2026-03", "2026-03-14") → readable Turkish date. */
export const fmtPartialDate = (d) => {
  const s = str(d);
  if (/^\d{4}$/.test(s)) return s;
  if (/^\d{4}-\d{2}$/.test(s)) return new Date(`${s}-01T12:00:00`).toLocaleDateString("tr-TR", { month: "long", year: "numeric" });
  if (/^\d{4}-\d{2}-\d{2}/.test(s)) return new Date(`${s.slice(0, 10)}T12:00:00`).toLocaleDateString("tr-TR", { day: "numeric", month: "long", year: "numeric" });
  return s;
};

/** Derived chapters when a v3 document has none (the API usually does this already). */
const chaptersOf = (p) => {
  const authored = arr(p?.story?.chapters).filter((c) => c?.title || c?.body || c?.quote || c?.stat?.value);
  if (authored.length) return authored;
  const cs = p?.caseStudy ?? {};
  const out = [];
  if (cs.problem?.description) out.push({ key: "problem", kicker: "Problem", title: cs.problem.title, body: cs.problem.description, layout: "split" });
  if (cs.solution?.description) out.push({ key: "solution", kicker: "Yaklaşım", title: cs.solution.title, body: cs.solution.description, layout: "full" });
  arr(cs.challenges).forEach((c, i) => c?.description && out.push({ key: `challenge-${i}`, kicker: "Zorluk", title: c.title, body: c.description, layout: "text" }));
  return out;
};

export const toProject = (raw, index = 0) => {
  const p = raw ?? {};
  const kind = kindOf(p);
  const v = p.visuals ?? {};
  const cover = usableUrl(v.heroImageUrl) || usableUrl(v.thumbnailUrl) || usableUrl(p.imageUrl);
  const thumb = usableUrl(v.thumbnailUrl) || cover;
  const links = LINK_LABELS
    .map(([key, label]) => ({ key, label, url: usableUrl(p.links?.[key]) }))
    .filter((l) => l.url)
    .concat(arr(p.links?.other).map((o, i) => ({ key: `other-${i}`, label: str(o.label) || hostOf(o.url), url: usableUrl(o.url) })).filter((l) => l.url));
  const ctx = p.context ?? {};
  const technologies = arr(p.technologies);
  const gallery = [...arr(p.galleryImages), ...arr(p.caseStudy?.gallery)]
    .map((g) => ({ ...g, url: sizedImage(usableUrl(g?.url), 1600) }))
    .filter((g) => g.url);
  const code = p.caseStudy?.highlightCode?.codeSnippet ? p.caseStudy.highlightCode : null;

  return {
    id: p.id || p._id || p.slug,
    slug: p.slug || p.id || p._id,
    index,
    number: String(index + 1).padStart(2, "0"),
    title: str(p.title) || "İsimsiz proje",
    tagline: str(p.tagline),
    description: str(p.description),
    pitch: str(p.summary?.pitch) || (p.description && p.description !== p.tagline ? str(p.description) : ""),
    audience: str(p.summary?.audience),
    scope: str(p.summary?.scope),
    hook: str(p.story?.hook) || str(p.tagline),
    intro: str(p.presentation?.intro),
    kind,
    kindLabel: KIND_LABEL[kind],
    category: str(p.category),
    status: p.status || "active",
    statusLabel: STATUS_LABEL[p.status] || "",
    featured: Boolean(p.isFeatured ?? p.featured),
    priority: Number(p.priority ?? 5),
    order: Number(p.order ?? 0),
    year: yearOf(p),
    tags: arr(p.tags).map(str),
    frame: frameOf(p, kind),
    cover: sizedImage(cover, 1600),
    thumb: sizedImage(thumb, 960),
    video: usableUrl(v.heroVideoUrl),
    coverFocus: str(v.coverFocus) || "50% 20%",
    color: str(v.accentColor),
    base: str(v.primaryColor),
    role: str(ctx.role),
    platform: str(ctx.platform),
    teamSize: Number(ctx.teamSize) || 1,
    period: fmtRange(ctx.startDate, ctx.endDate, str(ctx.duration)),
    difficulty: DIFFICULTY_LABEL[ctx.difficulty] || "",
    architectureType: ARCHITECTURE_LABEL[ctx.architecture] || "",
    access: ctx.repositoryAccess || "",
    links,
    live: links.find((l) => l.key === "liveDemo")?.url || "",
    source: links.find((l) => l.key === "github")?.url || "",
    stack: technologies.map((t) => str(t?.name ?? t)).filter(Boolean),
    stackGroups: groupTech(technologies),
    chapters: chaptersOf(p),
    features: arr(p.features).filter((f) => f?.title),
    architecture: p.architecture && (p.architecture.summary || arr(p.architecture.layers).length || arr(p.architecture.flow).length || p.architecture.diagramUrl)
      ? { ...p.architecture, layers: arr(p.architecture.layers), flow: arr(p.architecture.flow), diagramUrl: sizedImage(usableUrl(p.architecture.diagramUrl) || usableUrl(v.architectureDiagramUrl), 1400) }
      : null,
    decisions: arr(p.decisions).filter((d) => d?.title || d?.decision),
    outcomes: arr(p.outcomes).filter((o) => o?.label && o?.value).map((o) => ({ ...o, figure: parseFigure(o.value) })),
    timeline: arr(p.timeline).filter((t) => t?.title).sort((a, b) => str(a.date).localeCompare(str(b.date))),
    learnings: arr(p.learnings).map(str).filter(Boolean),
    roadmap: arr(p.roadmap).filter((r) => r?.title),
    team: arr(p.team).filter((m) => m?.name),
    testimonials: [...arr(p.testimonials), ...(p.client?.testimonial ? [{ quote: p.client.testimonial, author: p.client.name, url: p.client.website }] : [])].filter((t) => t?.quote),
    gallery,
    beforeAfter: usableUrl(v.beforeImageUrl) && usableUrl(v.afterImageUrl) ? { before: usableUrl(v.beforeImageUrl), after: usableUrl(v.afterImageUrl) } : null,
    code,
    devMetrics: p.metrics ?? {},
    views: Number(p.views) || 0,
    likes: Number(p.likes) || 0,
    seo: p.seo ?? {},
    updatedAt: p.updatedAt,
  };
};

/** Curated order: explicit `order`, then featured, then priority, then newest year. */
export const sortProjects = (list) =>
  [...list].sort((a, b) =>
    (a.order || 999) - (b.order || 999) ||
    Number(b.featured) - Number(a.featured) ||
    b.priority - a.priority ||
    (b.year || 0) - (a.year || 0));

export const toProjects = (rawList) =>
  sortProjects(arr(rawList).filter((p) => !p.status || p.status !== "draft").map((p, i) => toProject(p, i)))
    .map((p, i) => ({ ...p, index: i, number: String(i + 1).padStart(2, "0") }));

/** Filter chips: kinds present + the most used technologies. */
export const facetsOf = (projects) => {
  const kinds = ["web", "mobile", "backend"].map((k) => ({ id: k, label: KIND_LABEL[k], count: projects.filter((p) => p.kind === k).length })).filter((k) => k.count);
  const tally = new Map();
  projects.forEach((p) => p.stack.forEach((s) => {
    const key = s.replace(/\s+\d.*$/, "");
    tally.set(key, (tally.get(key) || 0) + 1);
  }));
  const tech = [...tally.entries()].filter(([, n]) => n > 1).sort((a, b) => b[1] - a[1]).slice(0, 10).map(([id, count]) => ({ id, label: id, count }));
  const years = [...new Set(projects.map((p) => p.year).filter(Boolean))].sort((a, b) => b - a);
  return { kinds, tech, years };
};

const fold = (s) => str(s).toLocaleLowerCase("tr-TR");

export const filterProjects = (projects, { kind = "all", tech = "", term = "" } = {}) => {
  const q = fold(term);
  return projects.filter((p) =>
    (kind === "all" || p.kind === kind) &&
    (!tech || p.stack.some((s) => s.startsWith(tech))) &&
    (!q || [p.title, p.tagline, p.platform, p.role, p.category, ...p.stack, ...p.tags].some((f) => fold(f).includes(q))));
};

export const neighboursOf = (projects, slug) => {
  const i = projects.findIndex((p) => p.slug === slug || p.id === slug);
  if (i < 0 || projects.length < 2) return { prev: null, next: null, position: i };
  return {
    prev: projects[(i - 1 + projects.length) % projects.length],
    next: projects[(i + 1) % projects.length],
    position: i,
  };
};

/** Small stats for the masthead. */
export const totalsOf = (projects) => ({
  count: projects.length,
  live: projects.filter((p) => p.live).length,
  tech: new Set(projects.flatMap((p) => p.stack.map((s) => s.replace(/\s+\d.*$/, "")))).size,
  span: (() => {
    const ys = projects.map((p) => p.year).filter(Boolean);
    return ys.length ? (Math.min(...ys) === Math.max(...ys) ? String(ys[0]) : `${Math.min(...ys)}–${Math.max(...ys)}`) : "";
  })(),
});

export const fmtNumber = (n) => new Intl.NumberFormat("tr-TR").format(n || 0);
