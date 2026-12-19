import * as THREE from "three";

/**
 * Procedural surface textures drawn on <canvas> (no downloaded assets).
 * Each generator is deterministic (seeded) and cached for the session.
 */

const rng = (seed) => {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
};

const cache = new Map();
const make = (key, size, draw, { repeat = [1, 1], srgb = true } = {}) => {
  const id = `${key}:${repeat.join("x")}`;
  if (cache.has(id)) return cache.get(id);
  const c = document.createElement("canvas");
  c.width = size[0];
  c.height = size[1];
  draw(c.getContext("2d"), c.width, c.height);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repeat[0], repeat[1]);
  t.anisotropy = 8;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  cache.set(id, t);
  return t;
};

const grainLines = (ctx, x, y, w, h, r, tone, count = 14) => {
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();
  for (let i = 0; i < count; i += 1) {
    const gy = y + r() * h;
    ctx.strokeStyle = `rgba(${tone},${0.05 + r() * 0.09})`;
    ctx.lineWidth = 0.6 + r() * 1.4;
    ctx.beginPath();
    ctx.moveTo(x, gy);
    for (let gx = x; gx <= x + w; gx += 24) ctx.lineTo(gx, gy + Math.sin(gx * 0.01 + i) * (2 + r() * 3));
    ctx.stroke();
  }
  ctx.restore();
};

/** Oak parquet planks. */
export const woodFloor = () =>
  make("floor", [1024, 1024], (ctx, w, h) => {
    const r = rng(7);
    const rows = 8;
    const ph = h / rows;
    for (let row = 0; row < rows; row += 1) {
      let x = -r() * 300;
      while (x < w) {
        const pw = 260 + r() * 260;
        const l = 58 + r() * 10;
        ctx.fillStyle = `hsl(${30 + r() * 6}, ${38 + r() * 10}%, ${l}%)`;
        ctx.fillRect(x, row * ph, pw, ph);
        grainLines(ctx, x, row * ph, pw, ph, r, "90,55,25", 10);
        ctx.fillStyle = "rgba(60,35,15,.35)";
        ctx.fillRect(x, row * ph, 2, ph);
        x += pw;
      }
      ctx.fillStyle = "rgba(60,35,15,.4)";
      ctx.fillRect(0, row * ph, w, 2);
    }
  }, { repeat: [2.2, 2.2] });

/** Warm plaster with subtle mottling. */
export const plaster = () =>
  make("plaster", [512, 512], (ctx, w, h) => {
    const r = rng(3);
    ctx.fillStyle = "#efe9df";
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 1800; i += 1) {
      const a = r() * 0.05;
      ctx.fillStyle = r() > 0.5 ? `rgba(255,255,255,${a})` : `rgba(120,100,80,${a})`;
      const s = 4 + r() * 22;
      ctx.beginPath();
      ctx.arc(r() * w, r() * h, s, 0, Math.PI * 2);
      ctx.fill();
    }
  }, { repeat: [3, 1.2] });

/** Woven fabric (rug / armchair). */
export const fabric = (base = "#7d8b7a", seed = 5) =>
  make(`fabric-${base}-${seed}`, [256, 256], (ctx, w, h) => {
    const r = rng(seed);
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 3) {
      ctx.fillStyle = `rgba(255,255,255,${0.03 + r() * 0.04})`;
      ctx.fillRect(0, y, w, 1);
    }
    for (let x = 0; x < w; x += 3) {
      ctx.fillStyle = `rgba(0,0,0,${0.03 + r() * 0.05})`;
      ctx.fillRect(x, 0, 1, h);
    }
  }, { repeat: [4, 4] });

/** Kilim-style rug with a calm border pattern. */
export const rug = () =>
  make("rug", [1024, 680], (ctx, w, h) => {
    const r = rng(11);
    ctx.fillStyle = "#c9b79c";
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = "#8a5a44";
    ctx.lineWidth = 26;
    ctx.strokeRect(40, 40, w - 80, h - 80);
    ctx.strokeStyle = "#4f6b6a";
    ctx.lineWidth = 8;
    ctx.strokeRect(80, 80, w - 160, h - 160);
    ctx.fillStyle = "#8a5a44";
    for (let i = 0; i < 5; i += 1) {
      const cx = w / 2 + (i - 2) * 150;
      ctx.beginPath();
      ctx.moveTo(cx, h / 2 - 70);
      ctx.lineTo(cx + 55, h / 2);
      ctx.lineTo(cx, h / 2 + 70);
      ctx.lineTo(cx - 55, h / 2);
      ctx.closePath();
      ctx.fill();
    }
    for (let i = 0; i < 9000; i += 1) {
      ctx.fillStyle = `rgba(${r() > 0.5 ? "255,255,255" : "0,0,0"},${r() * 0.06})`;
      ctx.fillRect(r() * w, r() * h, 2, 2);
    }
  });

/** Cork board. */
export const cork = () =>
  make("cork", [512, 512], (ctx, w, h) => {
    const r = rng(13);
    ctx.fillStyle = "#b98a5a";
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 9000; i += 1) {
      ctx.fillStyle = r() > 0.5 ? `rgba(120,75,35,${0.2 + r() * 0.3})` : `rgba(230,190,140,${0.15 + r() * 0.3})`;
      ctx.fillRect(r() * w, r() * h, 1 + r() * 3, 1 + r() * 3);
    }
  });

/** Walnut veneer for furniture. */
export const walnut = (light = false) =>
  make(`walnut-${light}`, [512, 512], (ctx, w, h) => {
    const r = rng(light ? 17 : 19);
    ctx.fillStyle = light ? "#b48a62" : "#6b4a32";
    ctx.fillRect(0, 0, w, h);
    grainLines(ctx, 0, 0, w, h, r, light ? "90,55,25" : "30,18,10", 60);
  });
