import * as THREE from "three";

/**
 * discTexture — paints the printed face of a disc onto a canvas:
 * cover art (cover-fit), a darkened rim, hair-line grooves and the track
 * credits set along the rim (like a pressed CD label). Textures are cached
 * per track and evicted LRU so long playlists stay light on the GPU.
 */
const getCanvasSize = () => (typeof window !== "undefined" && window.innerWidth < 760 ? 512 : 768);
const MAX = 18;
const cache = new Map(); // key → THREE.CanvasTexture

const hashHue = (s) => {
  let h = 0;
  for (let i = 0; i < s.length; i += 1) h = (h * 31 + s.charCodeAt(i)) >>> 0;
  return h % 360;
};

const drawCover = (ctx, img, size) => {
  const iw = img.naturalWidth || img.width;
  const ih = img.naturalHeight || img.height;
  if (!iw || !ih) return;
  const c = size / 2;
  const printRadius = size * 0.492;
  const printDiameter = printRadius * 2;
  const scale = Math.max(printDiameter / iw, printDiameter / ih);
  const w = iw * scale;
  const h = ih * scale;

  ctx.save();
  ctx.beginPath();
  ctx.arc(c, c, printRadius, 0, Math.PI * 2);
  ctx.clip();
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(img, c - w / 2, c - h / 2, w, h);
  ctx.restore();
};

const drawPlaceholder = (ctx, title, size) => {
  const hue = hashHue(title);
  const g = ctx.createRadialGradient(size * 0.35, size * 0.3, size * 0.04, size / 2, size / 2, size * 0.7);
  g.addColorStop(0, `hsl(${hue} 55% 46%)`);
  g.addColorStop(1, `hsl(${(hue + 40) % 360} 45% 12%)`);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  ctx.save();
  ctx.fillStyle = "rgba(255,255,255,.9)";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = `400 ${size * 0.075}px "Instrument Serif", Georgia, serif`;
  const words = title.toUpperCase().split(" ");
  const lines = [];
  let line = "";
  words.forEach((w) => {
    const next = line ? `${line} ${w}` : w;
    if (ctx.measureText(next).width > size * 0.62 && line) { lines.push(line); line = w; } else line = next;
  });
  if (line) lines.push(line);
  lines.slice(0, 3).forEach((l, i) => ctx.fillText(l, size / 2, size * 0.74 + i * size * 0.07));
  ctx.restore();
};

const drawRim = (ctx, size) => {
  const c = size / 2;
  const g = ctx.createRadialGradient(c, c, size * 0.4, c, c, size * 0.5);
  g.addColorStop(0, "rgba(0,0,0,0)");
  g.addColorStop(0.74, "rgba(0,0,0,.12)");
  g.addColorStop(0.96, "rgba(0,0,0,.32)");
  g.addColorStop(1, "rgba(215,220,230,.35)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);

  ctx.strokeStyle = "rgba(255,255,255,.22)";
  ctx.lineWidth = Math.max(1.2, size * 0.002);
  ctx.beginPath();
  ctx.arc(c, c, size * 0.494, 0, Math.PI * 2);
  ctx.stroke();

  ctx.lineWidth = 1;
  const grooveStep = Math.max(4, Math.round(size / 150));
  for (let r = size * 0.125; r < size * 0.49; r += grooveStep) {
    ctx.strokeStyle = `rgba(255,255,255,${0.015 + ((Math.round(r / grooveStep) % 3) === 0 ? 0.01 : 0)})`;
    ctx.beginPath();
    ctx.arc(c, c, r, 0, Math.PI * 2);
    ctx.stroke();
  }

  ctx.strokeStyle = "rgba(255,255,255,.28)";
  ctx.lineWidth = Math.max(1, size * 0.0016);
  ctx.beginPath();
  ctx.arc(c, c, size * 0.116, 0, Math.PI * 2);
  ctx.stroke();
};

const drawRimText = (ctx, text, size) => {
  const c = size / 2;
  const radius = size * 0.464;
  ctx.save();
  ctx.translate(c, c);
  ctx.font = `500 ${size * 0.0165}px ui-monospace, "SFMono-Regular", Menlo, Consolas, monospace`;
  ctx.fillStyle = "rgba(255,255,255,.72)";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  const tracking = size * 0.008;
  const chars = [...text];
  const widths = chars.map((ch) => ctx.measureText(ch).width + tracking);
  const total = widths.reduce((a, b) => a + b, 0) / radius;
  const span = Math.min(total, Math.PI * 1.3);
  const k = span / total;
  let a = span / 2;
  chars.forEach((ch, i) => {
    const step = (widths[i] / radius) * k;
    a -= step / 2;
    ctx.save();
    ctx.rotate(a);
    ctx.fillText(ch, 0, radius);
    ctx.restore();
    a -= step / 2;
  });
  ctx.restore();
};

const paint = (img, track, size) => {
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#0c0c0e";
  ctx.fillRect(0, 0, size, size);
  if (img) drawCover(ctx, img, size); else drawPlaceholder(ctx, track.title, size);
  drawRim(ctx, size);
  const credits = [track.title, track.artist, track.genre, track.year, "SOUNDCLOUD"].filter(Boolean).join("   ·   ");
  drawRimText(ctx, credits.toUpperCase(), size);
  return canvas;
};

export const buildDiscTexture = (img, track, anisotropy = 8) => {
  const size = getCanvasSize();
  const id = `${size}|${track.key}|${img ? img.src : "none"}|${track.title}`;
  const hit = cache.get(id);
  if (hit) {
    cache.delete(id);
    cache.set(id, hit); // LRU touch
    return hit;
  }
  const tex = new THREE.CanvasTexture(paint(img, track, size));
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  cache.set(id, tex);
  while (cache.size > MAX) {
    const [oldKey, oldTex] = cache.entries().next().value;
    cache.delete(oldKey);
    oldTex.dispose();
  }
  return tex;
};

/** Radial alpha mask used for the platter shadow under the focused disc. */
let shadowTex = null;
export const platterShadowTexture = () => {
  if (shadowTex) return shadowTex;
  const s = 256;
  const canvas = document.createElement("canvas");
  canvas.width = s;
  canvas.height = s;
  const ctx = canvas.getContext("2d");
  const g = ctx.createRadialGradient(s / 2, s / 2, s * 0.2, s / 2, s / 2, s / 2);
  g.addColorStop(0, "rgba(0,0,0,.55)");
  g.addColorStop(0.6, "rgba(0,0,0,.25)");
  g.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, s, s);
  shadowTex = new THREE.CanvasTexture(canvas);
  return shadowTex;
};
