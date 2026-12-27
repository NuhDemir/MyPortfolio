import { expect, it, vi } from "vitest";
import handler, { applyMeta } from "../../netlify/edge-functions/page-meta.js";

const html = '<head><title>Eski</title><meta name="description" content="eski" /><meta property="og:title" content="eski" /></head>';
const request = (agent) => new Request("https://site.test/blog/yazi", { headers: { "user-agent": agent } });
const context = { next: async () => new Response(html, { headers: { "content-type": "text/html", "content-length": String(html.length) } }) };
const api = (routes) => {
  vi.stubGlobal("Netlify", { env: { get: () => "https://api.test/api" } });
  vi.stubGlobal("fetch", vi.fn(async (url) => Object.entries(routes).find(([key]) => String(url).includes(key))?.[1] ?? new Response("", { status: 404 })));
};

it("kötü niyetli başlığı kaçışlar", () => {
  const out = applyMeta(html, { title: '"><script>$&', description: "d", image: "i", url: "u", kind: "article" });
  expect(out).not.toContain("<script>");
  expect(out.match(/og:title/g)).toHaveLength(1);
});
it("insan ziyaretçiye dokunmaz", async () => {
  api({});
  expect(await handler(request("Mozilla/5.0 Chrome"), context)).toBeUndefined();
  expect(fetch).not.toHaveBeenCalled();
});
it("bota sayfanın başlığını verir ve eski uzunluğu taşımaz", async () => {
  api({ "/meta/": Response.json({ title: "Yeni başlık", description: "d", image: "i", url: "u", kind: "article" }) });
  const response = await handler(request("Twitterbot"), context);
  expect(await response.text()).toContain("<title>Yeni başlık</title>");
  expect(response.headers.get("content-length")).toBeNull();
});
it("taşınan adreste 301, olmayanda 404 döner", async () => {
  api({ "/redirect": Response.json({ to: "/blog/yeni", status: 301 }) });
  expect((await handler(request("Googlebot"), context)).status).toBe(301);
  api({});
  expect((await handler(request("Googlebot"), context)).status).toBe(404);
});
