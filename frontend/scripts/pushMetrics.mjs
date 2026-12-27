/** Derleme boyutlarını panele gönderir. OPS_API_KEY yoksa sessizce atlar. */
import fs from "node:fs/promises";

const key = process.env.OPS_API_KEY;
const api = process.env.VITE_API_BASE_URL?.replace(/\/+$/, "");
if (!key || !api) {
  console.log("[metrics] OPS_API_KEY veya VITE_API_BASE_URL yok, atlandı.");
  process.exit(0);
}
const metrics = JSON.parse(await fs.readFile(new URL("../dist/build-metrics.json", import.meta.url), "utf8"));
const response = await fetch(`${api}/ops/build-metrics`, {
  method: "POST",
  headers: { "Content-Type": "application/json", "X-Api-Key": key },
  body: JSON.stringify({ commit: process.env.GITHUB_SHA?.slice(0, 7) ?? "", builtAt: metrics.builtAt, entryGzipKb: metrics.entryGzipKb, totalGzipKb: metrics.totalGzipKb, chunkCount: metrics.chunkCount, topChunks: metrics.topChunks.map(({ name, gzipKb }) => ({ name, gzipKb })) }),
  signal: AbortSignal.timeout(60_000),
});
if (!response.ok) throw new Error(`Metrikler gönderilemedi: HTTP ${response.status}`);
console.log("[metrics] Gönderildi.");
