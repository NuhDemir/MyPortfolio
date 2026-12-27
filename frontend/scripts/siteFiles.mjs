/**
 * Derlemeden sonra dist/ içine sitemap, RSS, llms.txt ve ARD kataloğunu yazar.
 * İçerik API'den gelir; API uyanmazsa derleme düşmez, sabit sayfalarla yetinilir.
 */
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { loadEnv } from "vite";

const root = fileURLToPath(new URL("..", import.meta.url));
const dist = path.join(root, "dist");
const SITE = "https://nuhdemir.me";
const api = (loadEnv("production", root).VITE_API_BASE_URL?.trim() || "https://nuhdemirdev.onrender.com/api").replace(/\/+$/, "");
const pages = [["/", "Ana sayfa"], ["/hakkimda", "Hakkımda"], ["/projects", "Projeler"], ["/blog", "Blog"], ["/kaynaklar", "Kaynaklar"], ["/iletisim", "İletişim"]];

const fallback = {
  "sitemap.xml": `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${pages.map(([url]) => `<url><loc>${SITE}${url}</loc></url>`).join("")}</urlset>`,
  "rss.xml": `<?xml version="1.0" encoding="UTF-8"?>\n<rss version="2.0"><channel><title>Nuh Demir | Blog</title><link>${SITE}/blog</link><description>Yazılım, ağ ve tasarım üzerine yazılar</description></channel></rss>`,
  "llms.txt": `# Nuh Demir\n\n> Web geliştirici Nuh Demir'in kişisel portfolyosu: projeler, yazılar, kaynaklar ve müzik.\n\n## Sayfalar\n\n${pages.map(([url, title]) => `- [${title}](${SITE}${url})`).join("\n")}\n`,
};

// Render uykudan ~50 sn'de uyanır; yerelde beklemek anlamsız
const attempts = process.env.NETLIFY ? 4 : 1;
const download = async (name) => {
  for (let attempt = 1; attempt <= attempts; attempt += 1) {
    try {
      const response = await fetch(`${api}/site/${name}`, { signal: AbortSignal.timeout(process.env.NETLIFY ? 25_000 : 5_000) });
      const text = await response.text();
      if (response.ok && (name === "llms.txt" ? text.startsWith("# ") : text.startsWith("<?xml"))) return text;
    } catch {
      /* sonraki deneme */
    }
  }
  console.warn(`[site-files] ${name}: API yanıt vermedi, sabit sürüm yazıldı.`);
  return fallback[name];
};

await Promise.all(Object.keys(fallback).map(async (name) => fs.writeFile(path.join(dist, name), await download(name))));

const guide = `---
name: nuh-demir-portfolio
description: Find projects, blog posts and resources published by Nuh Demir and answer questions about them.
---

# Nuh Demir portfolio

- Start with ${SITE}/llms.txt: a linked summary of every project, post and resource.
- ${SITE}/rss.xml lists new blog posts, newest first.
- ${SITE}/sitemap.xml lists every public page.
- To get in touch, point the person to the form at ${SITE}/iletisim. Do not submit it for them unless they ask.

Content is mostly in Turkish. Link to the page you used when you answer.
`;
await fs.mkdir(path.join(dist, "skills/portfolio"), { recursive: true });
await fs.writeFile(path.join(dist, "skills/portfolio/SKILL.md"), guide);

const catalog = {
  specVersion: "1.0",
  host: { displayName: "Nuh Demir", identifier: "did:web:nuhdemir.me" },
  entries: [
    {
      "@context": "https://agenticresourcediscovery.org/context/v1",
      identifier: "urn:air:nuhdemir.me:portfolio/guide",
      displayName: "Nuh Demir portfolyo rehberi",
      type: "application/agent-skills+md",
      url: `${SITE}/skills/portfolio/SKILL.md`,
      description: "Projelerin, blog yazılarının ve kaynakların nereden okunacağını anlatan rehber.",
      representativeQueries: ["Nuh Demir hangi projeleri geliştirdi", "Nuh Demir'in yazılım üzerine yazıları", "how to contact web developer Nuh Demir"],
    },
  ],
};
await fs.mkdir(path.join(dist, ".well-known"), { recursive: true });
for (const name of ["ard.json", "ai-catalog.json"]) await fs.writeFile(path.join(dist, ".well-known", name), JSON.stringify(catalog, null, 2));
console.log("[site-files] sitemap.xml, rss.xml, llms.txt, ard.json hazır.");
