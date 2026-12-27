/**
 * Sosyal medya ve arama botlarına sayfaya özel başlık, açıklama ve OG görseli verir;
 * taşınan adreslerde 301, olmayan içerikte 404 döner. İnsan ziyaretçiye dokunmaz.
 */
const BOT = /bot|crawl|spider|slurp|facebookexternalhit|whatsapp|telegram|discord|slack|linkedin|twitter|embedly|pinterest|preview|lighthouse/i;
const TYPES = { blog: "blog", projects: "project", kaynaklar: "resource" };
const escape = (value) => String(value ?? "").replace(/[&<>"']/g, (char) => `&#${char.charCodeAt(0)};`);

export const applyMeta = (html, meta) => {
  const tags = [
    ["property", "og:title", meta.title], ["property", "og:description", meta.description], ["property", "og:image", meta.image],
    ["property", "og:url", meta.url], ["property", "og:type", meta.kind], ["name", "twitter:card", "summary_large_image"],
  ].map(([attribute, name, content]) => `<meta ${attribute}="${name}" content="${escape(content)}" />`).join("");
  return html
    .replace(/<meta property="og:(title|description|type)"[^>]*>/g, "")
    .replace(/<title>[\s\S]*?<\/title>/, () => `<title>${escape(meta.title)}</title>`)
    .replace(/<meta name="description"[\s\S]*?\/>/, () => `<meta name="description" content="${escape(meta.description)}" />`)
    .replace("</head>", () => `${tags}<link rel="canonical" href="${escape(meta.url)}" /></head>`);
};

export default async (request, context) => {
  const url = new URL(request.url);
  const [, section, slug, extra] = url.pathname.split("/");
  if (!slug || extra || !BOT.test(request.headers.get("user-agent") ?? "")) return undefined;
  const api = (Netlify.env.get("VITE_API_BASE_URL") || "https://nuhdemirdev.onrender.com/api").replace(/\/+$/, "");
  const get = (path) => fetch(`${api}/site/${path}`, { signal: AbortSignal.timeout(4000) });
  try {
    const response = await get(`meta/${TYPES[section]}/${slug}`);
    if (response.ok) {
      const page = await context.next();
      const headers = new Headers(page.headers);
      headers.delete("content-length"); // gövde uzadı
      headers.delete("content-encoding");
      return new Response(applyMeta(await page.text(), await response.json()), { status: page.status, headers });
    }
    if (response.status !== 404) return undefined;
    const redirect = await get(`redirect?path=${encodeURIComponent(url.pathname)}`);
    if (redirect.ok) {
      const { to, status } = await redirect.json();
      return Response.redirect(new URL(to, url), status === 302 ? 302 : 301);
    }
    const page = await context.next();
    return new Response(page.body, { status: 404, headers: page.headers });
  } catch {
    return undefined; // API uykudaysa normal sayfa verilir
  }
};

export const config = { path: ["/blog/*", "/projects/*", "/kaynaklar/*"] };
