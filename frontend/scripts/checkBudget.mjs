/** Performans bütçesi: açılışta inen dosyalar sınırı aşarsa CI düşer. */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import zlib from "node:zlib";

const dist = fileURLToPath(new URL("../dist", import.meta.url));
const LIMITS_KB = { "Giriş JS": 130, "Giriş CSS": 40, "HTML": 10 };
const html = fs.readFileSync(path.join(dist, "index.html"), "utf8");
const gzip = (file) => zlib.gzipSync(fs.readFileSync(path.join(dist, file))).byteLength / 1024;
const matches = (pattern) => [...html.matchAll(pattern)].reduce((sum, [, file]) => sum + gzip(file), 0);
const sizes = {
  "Giriş JS": matches(/(?:src|href)="(\/assets\/[^"]+\.js)"/g),
  "Giriş CSS": matches(/href="(\/assets\/[^"]+\.css)"/g),
  "HTML": gzip("index.html"),
};
let failed = false;
for (const [name, size] of Object.entries(sizes)) {
  const over = size > LIMITS_KB[name];
  failed ||= over;
  console.log(`${over ? "AŞILDI" : "tamam "}  ${name}: ${size.toFixed(1)} KB / ${LIMITS_KB[name]} KB (gzip)`);
}
process.exit(failed ? 1 : 0);
