import cloudinary from "cloudinary";
import AboutModel from "../../about/infrastructure/persistence/mongoose/AboutModel.js";
import { escapeHtml } from "./mailer.js";
import { CONTENT_TYPES } from "./content.service.js";
import { groupBy } from "../../../shared/utils/groupBy.js";

export const siteUrl = () => (process.env.PUBLIC_SITE_URL || "https://nuhdemir.me").replace(/\/+$/, "");
const PUBLIC_FILTER = { blog: { status: "published" }, project: { status: { $ne: "draft" } }, resource: { isActive: true } };
const STATIC_PAGES = ["/", "/hakkimda", "/projects", "/blog", "/kaynaklar", "/iletisim"];

const publicDocs = (type, fields, limit = 1000) =>
  CONTENT_TYPES[type].Model.find(PUBLIC_FILTER[type]).select(fields).sort({ createdAt: -1 }).limit(limit).lean();
const summaryOf = (doc) => String(doc.excerpt || doc.tagline || doc.description || "").replace(/\s+/g, " ").trim().slice(0, 300);

export const buildSitemap = async () => {
  const base = siteUrl();
  const groups = await Promise.all(
    Object.entries(CONTENT_TYPES).map(async ([type, { basePath }]) =>
      (await publicDocs(type, "slug updatedAt language translationGroupId")).map((doc) => ({ ...doc, loc: `${base}${basePath}/${encodeURIComponent(doc.slug)}` })),
    ),
  );
  const docs = groups.flat();
  const translations = groupBy(docs.filter((doc) => doc.translationGroupId), (doc) => doc.translationGroupId);
  const entry = (loc, updatedAt, alternates = []) =>
    `<url><loc>${escapeHtml(loc)}</loc>${updatedAt ? `<lastmod>${new Date(updatedAt).toISOString()}</lastmod>` : ""}${alternates
      .map((item) => `<xhtml:link rel="alternate" hreflang="${escapeHtml(item.language)}" href="${escapeHtml(item.loc)}"/>`)
      .join("")}</url>`;
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">${STATIC_PAGES.map((page) => entry(`${base}${page}`)).join("")}${docs
    .map((doc) => {
      const group = translations.get(doc.translationGroupId) ?? [];
      return entry(doc.loc, doc.updatedAt, group.length > 1 ? group : []);
    })
    .join("")}</urlset>`;
};

export const buildRss = async () => {
  const base = siteUrl();
  const blogs = await publicDocs("blog", "title slug excerpt publishedAt createdAt tags", 50);
  const items = blogs.map((blog) => {
    const link = `${base}/blog/${encodeURIComponent(blog.slug)}`;
    return `<item><title>${escapeHtml(blog.title)}</title><link>${link}</link><guid isPermaLink="true">${link}</guid><pubDate>${new Date(blog.publishedAt ?? blog.createdAt).toUTCString()}</pubDate><description>${escapeHtml(summaryOf(blog))}</description>${(blog.tags ?? []).map((tag) => `<category>${escapeHtml(tag)}</category>`).join("")}</item>`;
  });
  return `<?xml version="1.0" encoding="UTF-8"?>\n<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom"><channel><title>Nuh Demir | Blog</title><link>${base}/blog</link><atom:link href="${base}/rss.xml" rel="self" type="application/rss+xml"/><description>Yazılım, ağ ve tasarım üzerine yazılar</description><language>tr</language>${items.join("")}</channel></rss>`;
};

const mdText = (value) => String(value ?? "").replace(/[\r\n]+/g, " ").replace(/[[\]]/g, "").trim();

export const buildLlmsTxt = async () => {
  const base = siteUrl();
  const [about, projects, blogs, resources] = await Promise.all([
    AboutModel.findOne({ slug: "main" }).select("bio.short seo.description").lean(),
    publicDocs("project", "title slug tagline description", 40),
    publicDocs("blog", "title slug excerpt", 60),
    publicDocs("resource", "title slug description", 40),
  ]);
  const list = (docs, basePath) => docs.map((doc) => `- [${mdText(doc.title)}](${base}${basePath}/${encodeURIComponent(doc.slug)})${summaryOf(doc) ? `: ${mdText(summaryOf(doc)).slice(0, 180)}` : ""}`).join("\n");
  return `# Nuh Demir\n\n> ${mdText(about?.bio?.short || about?.seo?.description) || "Web geliştirici Nuh Demir'in kişisel portfolyosu: projeler, yazılar ve kaynaklar."}\n\n## Sayfalar\n\n- [Hakkımda](${base}/hakkimda)\n- [Projeler](${base}/projects)\n- [Blog](${base}/blog)\n- [Kaynaklar](${base}/kaynaklar)\n- [İletişim](${base}/iletisim)\n\n## Projeler\n\n${list(projects, "/projects")}\n\n## Yazılar\n\n${list(blogs, "/blog")}\n\n## Optional\n\n${list(resources, "/kaynaklar")}\n`;
};

/** Başlık + etiket + okuma süresinden 1200×630 OG kartı (Cloudinary dönüşümü; depolama yok). */
export const buildOgImage = ({ title, tags = [], readingTime, image }) => {
  const publicId = String(image ?? "").match(/res\.cloudinary\.com\/[^/]+\/image\/upload\/(?:[^/]+,[^/]+\/)*(?:v\d+\/)?(.+?)(?:\.\w+)?$/)?.[1];
  const meta = [tags.slice(0, 3).join("  ·  "), readingTime ? `${readingTime} dk okuma` : ""].filter(Boolean).join("   |   ");
  const text = (value) => String(value).slice(0, 110);
  return cloudinary.v2.url(publicId ? decodeURIComponent(publicId) : process.env.OG_BASE_PUBLIC_ID || "sample", {
    secure: true,
    transformation: [
      { width: 1200, height: 630, crop: "fill", gravity: "auto", effect: "brightness:-65" },
      { overlay: { font_family: "Montserrat", font_size: 64, font_weight: "bold", text: text(title) }, color: "white", width: 1040, crop: "fit" },
      { flags: "layer_apply", gravity: "west", x: 80 },
      ...(meta ? [{ overlay: { font_family: "Montserrat", font_size: 28, text: text(meta) }, color: "#d8d4c8" }, { flags: "layer_apply", gravity: "south_west", x: 80, y: 70 }] : []),
      { fetch_format: "jpg", quality: "auto" },
    ],
  });
};

/** Sosyal medya botları ve yönlendirme için sayfa meta verisi (Netlify edge kullanır). */
export const getPageMeta = async (type, slug) => {
  const entry = Object.hasOwn(CONTENT_TYPES, type) ? CONTENT_TYPES[type] : null;
  if (!entry) return null;
  const doc = await entry.Model.findOne({ ...PUBLIC_FILTER[type], slug: String(slug) }).lean();
  if (!doc) return null;
  const image = doc.seo?.ogImage || buildOgImage({
    title: doc.title, tags: doc.tags, readingTime: doc.readingTime,
    image: doc.thumbnail || doc.visuals?.thumbnailUrl || doc.imageUrl || doc.coverImage,
  });
  return {
    title: doc.seo?.title || doc.title,
    description: (doc.seo?.description || summaryOf(doc)).slice(0, 160),
    image,
    url: `${siteUrl()}${entry.basePath}/${encodeURIComponent(doc.slug)}`,
    kind: type === "blog" ? "article" : "website",
  };
};
