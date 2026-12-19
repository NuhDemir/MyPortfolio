import * as THREE from "three";

/**
 * discTexture — paints the printed face of a disc onto a canvas:
 * cover art (cover-fit), a darkened rim, hair-line grooves and the track
 * credits set along the rim (like a pressed CD label). Textures are cached
 * per track and evicted LRU so long playlists stay light on the GPU.
 */
const SIZE = 1024;
const MAX = 18;
const cache = new Map(); // key → THREE.CanvasTexture

const hashHue = (s) => {
  let h = 0;
  for (let i = 0; i < s.length; i += 1) h = (h * 31 + s.charCodeAt(i)) >>> 0;
  return h % 360;
};

const drawCover = (ctx, img) => {
  const r = Math.max(SIZE / img.width, SIZE / img.height);
  const w = img.width * r;
  const h = img.height * r;
  ctx.drawImage(img, (SIZE - w) / 2, (SIZE - h) / 2, w, h);
};

const drawPlaceholder = (ctx, title) => {
  const hue = hashHue(title);
  const g = ctx.createRadialGradient(SIZE * 0.35, SIZE * 0.3, 40, SIZE / 2, SIZE / 2, SIZE * 0.7);
  g.addColorStop(0, `hsl(${hue} 55% 46%)`);
  g.addColorStop(1, `hsl(${(hue + 40) % 360} 45% 12%)`);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, SIZE, SIZE);
  ctx.save();
  ctx.fillStyle = "rgba(255,255,255,.9)";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = `400 ${SIZE * 0.075}px "Instrument Serif", Georgia, serif`;
  const words = title.toUpperCase().split(" ");
  const lines = [];
  let line = "";
  words.forEach((w) => {
    const next = line ? `${line} ${w}` : w;
    if (ctx.measureText(next).width > SIZE * 0.62 && line) { lines.push(line); line = w; } else line = next;
  });
  if (line) lines.push(line);
  lines.slice(0, 3).forEach((l, i) => ctx.fillText(l, SIZE / 2, SIZE * 0.74 + i * SIZE * 0.07));
  ctx.restore();
};

const drawRim = (ctx) => {
  const c = SIZE / 2;
  const g = ctx.createRadialGradient(c, c, SIZE * 0.36, c, c, SIZE * 0.5);
  g.addColorStop(0, "rgba(0,0,0,0)");
  g.addColorStop(0.78, "rgba(0,0,0,.18)");
  g.addColorStop(1, "rgba(0,0,0,.55)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, SIZE, SIZE);
  // Hair-line grooves (very faint) — reads as pressed media under the clearcoat.
  ctx.lineWidth = 1;
  for (let r = SIZE * 0.14; r < SIZE * 0.5; r += 5) {
    ctx.strokeStyle = `rgba(255,255,255,${0.018 + ((r / 5) % 3 === 0 ? 0.012 : 0)})`;
    ctx.beginPath();
    ctx.arc(c, c, r, 0, Math.PI * 2);
    ctx.stroke();
  }
  // Soft clear band around the hub, like the unprinted inner ring of a CD.
  const hub = ctx.createRadialGradient(c, c, SIZE * 0.12, c, c, SIZE * 0.17);
  hub.addColorStop(0, "rgba(225,228,234,.55)");
  hub.addColorStop(1, "rgba(225,228,234,0)");
  ctx.fillStyle = hub;
  ctx.beginPath();
  ctx.arc(c, c, SIZE * 0.17, 0, Math.PI * 2);
  ctx.fill();
};

/**
 * Credits along the lower rim, left → right through the bottom, letter tops
 * pointing at the hub (readable when the disc is upright, like a pressed CD).
 * θ = 0 is the bottom of the disc; decreasing θ moves to the reader's right.
 */
const drawRimText = (ctx, text) => {
  const c = SIZE / 2;
  const radius = SIZE * 0.452;
  ctx.save();
  ctx.translate(c, c);
  ctx.font = `500 ${SIZE * 0.019}px ui-monospace, "SFMono-Regular", Menlo, Consolas, monospace`;
  ctx.fillStyle = "rgba(255,255,255,.8)";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  const tracking = SIZE * 0.009;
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

const paint = (img, track) => {
  const canvas = document.createElement("canvas");
  canvas.width = SIZE;
  canvas.height = SIZE;
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#0c0c0e";
  ctx.fillRect(0, 0, SIZE, SIZE);
  if (img) drawCover(ctx, img); else drawPlaceholder(ctx, track.title);
  drawRim(ctx);
  const credits = [track.title, track.artist, track.genre, track.year, "SOUNDCLOUD"].filter(Boolean).join("   ·   ");
  drawRimText(ctx, credits.toUpperCase());
  return canvas;
};

export const buildDiscTexture = (img, track, anisotropy = 8) => {
  const id = `${track.key}|${img ? img.src : "none"}|${track.title}`;
  const hit = cache.get(id);
  if (hit) {
    cache.delete(id);
    cache.set(id, hit); // LRU touch
    return hit;
  }
  const tex = new THREE.CanvasTexture(paint(img, track));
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
