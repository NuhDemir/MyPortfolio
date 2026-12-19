/**
 * Library domain (pure, framework-free): turns blog posts and resources into
 * books placed on the measured shelf boards.
 *
 *   blog       → upper boards (slim paperbacks)
 *   resources  → lower boards (thick manuals with a type label band)
 *   fillers    → decorative, non-interactive books so shelves look lived-in
 *
 * Adding a new content kind = add a SECTION + a mapper (Open/Closed).
 */

/** Board top heights (m), measured from the Poly Haven Shelf_01 geometry. */
export const BOARDS = [0.379, 0.661, 0.942, 1.224, 1.505];
export const INNER = 0.46; // usable half-width of a board (m)
const FILL = 0.74;         // fraction of a board used by books (rest: bookend + air)

const BLOG_COLORS = ["#2f4858", "#8c3b2e", "#c8a464", "#3e5c4a", "#6b4f6e", "#a35d3d", "#28344a", "#7d8b6a", "#b7472a"];
const RES_COLORS = ["#1f2a33", "#3a3f47", "#2d4a3e", "#4a3b2f", "#23304a", "#3d3d42"];
const LIGHT = new Set(["#c8a464", "#d9cbb0", "#e2d6bf"]);

export const TYPE_LABELS = {
  book: { label: "KİTAP", band: "#e3b04b" },
  course: { label: "KURS", band: "#7cc4a4" },
  video: { label: "VİDEO", band: "#e0675a" },
  article: { label: "MAKALE", band: "#8fb3e6" },
  tool: { label: "ARAÇ", band: "#c39be3" },
  podcast: { label: "PODCAST", band: "#f2a65a" },
  documentation: { label: "DOKÜMAN", band: "#9fd3c7" },
  other: { label: "KAYNAK", band: "#cfcfd4" },
};

/** Backend stores Turkish type slugs; accept both vocabularies. */
const TYPE_ALIASES = {
  kitap: "book", kurs: "course", egitim: "course", video: "video", makale: "article", yazi: "article",
  arac: "tool", araç: "tool", podcast: "podcast", dokuman: "documentation", doküman: "documentation",
  diger: "other", diğer: "other",
};
export const normalizeType = (t) => {
  const k = String(t || "").toLocaleLowerCase("tr");
  if (TYPE_LABELS[k]) return k;
  return TYPE_ALIASES[k] || "other";
};

export const hash = (s) => {
  let h = 2166136261;
  for (let i = 0; i < s.length; i += 1) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return Math.abs(h);
};

/* ── Mappers: content → shelf item ──────────────────────────────────────── */
const fmtDate = (d) => {
  if (!d) return null;
  const date = new Date(d);
  return Number.isNaN(date.getTime()) ? null : date.toLocaleDateString("tr-TR", { day: "numeric", month: "short", year: "numeric" });
};

/** Card view-model fields are shared by both kinds (see ui/ContentCard.jsx). */
export const fromPost = (p) => ({
  key: `post:${p.slug}`,
  kind: "post",
  kindLabel: "Blog",
  title: p.title,
  meta: [p.category, p.readingTime && `${p.readingTime} dk okuma`, fmtDate(p.date)].filter(Boolean).join(" · "),
  excerpt: p.excerpt || "",
  image: p.image || null,
  imageFit: "cover",
  tags: (p.tags || []).slice(0, 4),
  author: p.author || "Nuh Demir",
  href: `/blog/${encodeURIComponent(p.slug)}`,
  ctaLabel: "Blog'a gir",
  seed: hash(String(p.slug)),
});

export const fromResource = (r) => {
  const slug = r.slug || r._id || r.id;
  const type = normalizeType(r.type);
  const label = TYPE_LABELS[type].label;
  return {
    key: `res:${slug}`,
    kind: "resource",
    kindLabel: label.charAt(0) + label.slice(1).toLocaleLowerCase("tr"),
    type,
    title: r.title || "Kaynak",
    meta: [r.difficulty && `Seviye: ${r.difficulty}`, r.rating ? `${"★".repeat(Math.round(r.rating))}` : null].filter(Boolean).join(" · "),
    excerpt: r.description || "",
    image: r.image || null,
    imageFit: r.imageFit || "contain",
    tags: (r.tags || []).slice(0, 4),
    author: r.author || null,
    href: `/kaynaklar/${encodeURIComponent(slug)}`,
    externalUrl: r.externalUrl || null,
    ctaLabel: "Kaynağa git",
    seed: hash(String(slug)),
  };
};

/* ── Sections: which boards each kind occupies + book proportions ─────────── */
const SECTIONS = {
  resource: {
    boards: [0, 1],
    size: (s) => ({ t: 0.036 + (s % 4) * 0.007, h: 0.215 + (s % 3) * 0.01, d: 0.18 }),
    color: (s) => RES_COLORS[s % RES_COLORS.length],
  },
  post: {
    boards: [2, 3, 4],
    size: (s) => ({ t: 0.022 + (s % 5) * 0.005, h: 0.19 + (s % 6) * 0.01, d: 0.15 + (s % 3) * 0.012 }),
    color: (s) => BLOG_COLORS[s % BLOG_COLORS.length],
  },
};

const fillerFor = (kind, i) => ({ key: `fill:${kind}:${i}`, kind, filler: true, seed: hash(`${kind}-filler-${i}`) });

/** Pack one section's items onto its boards (left → right), pad with fillers. */
const pack = (kind, items) => {
  const sec = SECTIONS[kind];
  const out = [];
  let bi = 0;
  let x = -INNER;
  const limit = -INNER + INNER * 2 * FILL;
  const queue = [...items];
  let fi = 0;
  while (bi < sec.boards.length) {
    const it = queue.length ? queue.shift() : fillerFor(kind, fi++);
    const { t, h, d } = sec.size(it.seed);
    if (x + t > limit) {
      bi += 1;
      x = -INNER;
      if (bi >= sec.boards.length) break;
    }
    const color = sec.color(it.seed);
    out.push({
      ...it,
      t, h, d, color,
      light: LIGHT.has(color),
      board: sec.boards[bi],
      x: x + t / 2,
      y: BOARDS[sec.boards[bi]] + h / 2,
    });
    x += t + 0.002;
  }
  return { books: out, overflow: queue.length };
};

/**
 * @returns {{ books: object[], counts: {post:number, resource:number}, overflow: number }}
 * overflow = real items that didn't fit (still listed in the DOM panel).
 */
export const buildLibrary = (posts = [], resources = []) => {
  const p = pack("post", posts.map(fromPost));
  const r = pack("resource", resources.map(fromResource));
  return {
    books: [...r.books, ...p.books],
    counts: { post: posts.length, resource: resources.length },
    overflow: p.overflow + r.overflow,
  };
};
