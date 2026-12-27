/**
 * public/covers içindeki kapakların renk paletini bir kez hesaplayıp koda gömer:
 *   npm run covers
 * Yeni kapak ekleyince yeniden çalıştırın. Listede olmayan kapaklar tarayıcıda hesaplanır.
 */
import fs from "node:fs/promises";
import process from "node:process";
import { fileURLToPath } from "node:url";
import { chromium } from "@playwright/test";
import { paletteFromPixels } from "../src/shared/editorial/palette.js";

const root = new URL("../", import.meta.url);
const covers = new URL("public/covers/", root);
const files = (await fs.readdir(covers)).filter((name) => name.endsWith(".webp")).sort();
const browser = await chromium.launch({ channel: process.env.CI ? undefined : "chrome" });
const page = await browser.newPage();
const palettes = {};
for (const name of files) {
  const source = `data:image/webp;base64,${(await fs.readFile(new URL(name, covers))).toString("base64")}`;
  // Örnekleme palette.js/paletteFromImage ile aynı: 40×40 tuval
  const pixels = await page.evaluate(async (src) => {
    const image = new Image();
    image.src = src;
    await image.decode();
    const canvas = Object.assign(document.createElement("canvas"), { width: 40, height: 40 });
    const context = canvas.getContext("2d", { willReadFrequently: true });
    context.drawImage(image, 0, 0, 40, 40);
    return [...context.getImageData(0, 0, 40, 40).data];
  }, source);
  palettes[`/covers/${name}`] = paletteFromPixels(pixels);
}
await browser.close();
const target = new URL("src/shared/data/coverPalettes.js", root);
await fs.writeFile(target, `/** scripts/coverPalettes.mjs üretir; elle düzenlemeyin. */\nexport const COVER_PALETTES = ${JSON.stringify(palettes, null, 2)};\n`);
console.log(`${files.length} kapak → ${fileURLToPath(target)}`);
