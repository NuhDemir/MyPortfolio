import { formatToLocaleDate, resolveBlogThumbnail, resolvePublisherName } from "../utils/blogFormatters.js";

/**
 * post — pure view-model for the editorial blog. Normalises an API blog
 * (any of its historical shapes) and answers the list/detail questions.
 */
const dateOf = (b) => b?.publishedAt || b?.updatedAt || b?.createdAt || null;

export const isPublished = (b) => (b?.status ? b.status === "published" : b?.isPublished === true);

export const toPost = (b, index = 0) => {
  const date = dateOf(b);
  return {
    id: b?._id || b?.id || `post-${index}`,
    slug: b?.slug || b?._id || b?.id,
    title: b?.title || "Başlıksız",
    excerpt: b?.excerpt ? markdownToText(b.excerpt) : standfirstOf(b, 200),
    category: b?.category || "genel",
    tags: Array.isArray(b?.tags) ? b.tags : [],
    readingTime: Number(b?.readingTime) || 0,
    views: Number(b?.views) || 0,
    likes: Number(b?.likes) || 0,
    featured: Boolean(b?.featured || b?.isFeatured),
    date,
    dateLabel: formatToLocaleDate(date) || "Yeni",
    year: date ? String(new Date(date).getFullYear()) : "",
    cover: resolveBlogThumbnail(b),
    author: resolvePublisherName(b?.authorDetails || b?.author || b?.publisher) || "Nuh Demir",
  };
};

/** Published posts, featured first, then newest. */
export const toPublishedPosts = (blogs) =>
  (Array.isArray(blogs) ? blogs : [])
    .filter(isPublished)
    .map(toPost)
    .sort((a, b) => Number(b.featured) - Number(a.featured) || new Date(b.date || 0) - new Date(a.date || 0));

export const categoriesOf = (posts) => {
  const counts = new Map();
  posts.forEach((p) => counts.set(p.category, (counts.get(p.category) || 0) + 1));
  return [{ id: "tümü", count: posts.length }, ...[...counts].map(([id, count]) => ({ id, count }))];
};

export const filterPosts = (posts, { category, term }) => {
  const q = term.trim().toLocaleLowerCase("tr");
  return posts.filter((p) => {
    if (category !== "tümü" && p.category !== category) return false;
    if (!q) return true;
    return [p.title, p.category, p.excerpt, ...p.tags].join(" ").toLocaleLowerCase("tr").includes(q);
  });
};

/** The post after `id` in reading order (wraps around). */
export const nextOf = (posts, id) => {
  if (posts.length < 2) return null;
  const i = posts.findIndex((p) => p.id === id);
  return posts[(i + 1) % posts.length] || posts[0];
};

export const totalReading = (posts) => posts.reduce((s, p) => s + p.readingTime, 0);

/**
 * Markdown → readable plain text (drops code fences — real and single-backtick
 * "pseudo" ones —, inline code, headings, images, link syntax, emphasis).
 */
export const markdownToText = (md = "") =>
  String(md)
    .replace(/\r\n?/g, "\n")
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/`[a-zA-Z][\w:+-]*\n[\s\S]*?`/g, " ")
    .replace(/`([^`]*)`/g, "$1")
    .replace(/<h[1-6][^>]*>[\s\S]*?<\/h[1-6]>/gi, " ")
    .replace(/!\[[^\]]*\]\([^)]*\)/g, " ")
    .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/<[^>]+>/g, " ")
    .replace(/^#{1,6}\s.*$/gm, " ")
    .replace(/^\s*(>|[-*+]|\d+\.)\s+/gm, "")
    .replace(/[*_~]{1,3}/g, "")
    .replace(/\s+/g, " ")
    .trim();

/** Standfirst for the article: the author's excerpt, else the first real sentences. */
/** Drops leading title-like lines ("1. Hook", "Giriş") that auto excerpts carry. */
const dropLeadingLabels = (text = "") => {
  const lines = String(text).replace(/\r\n?/g, "\n").split("\n");
  while (lines.length > 1) {
    const first = lines[0].trim();
    const words = first.replace(/^(#{1,6}|\d+[.)])\s*/, "").split(/\s+/).filter(Boolean);
    if (first && (words.length > 5 || /[.?!:…]$/.test(first))) break;
    lines.shift();
  }
  return lines.join("\n");
};

export const standfirstOf = (blog, max = 220) => {
  const base = (blog?.excerpt && markdownToText(dropLeadingLabels(blog.excerpt))) || markdownToText(blog?.content || "");
  if (base.length <= max) return base;
  const cut = base.slice(0, max);
  const end = Math.max(cut.lastIndexOf(". "), cut.lastIndexOf("? "), cut.lastIndexOf("! "));
  return end > max * 0.5 ? cut.slice(0, end + 1) : `${cut.slice(0, cut.lastIndexOf(" "))}…`;
};

export const fmtNumber = (n) => new Intl.NumberFormat("tr-TR").format(n || 0);
