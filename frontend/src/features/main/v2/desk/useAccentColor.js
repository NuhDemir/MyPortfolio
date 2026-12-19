import { useEffect, useState } from "react";

/**
 * Extracts a light-worthy accent colour from cover art: hue-binned histogram
 * weighted by saturation, then normalised (S ≥ 0.6, L ≈ 0.55) so even muddy
 * covers produce a usable neon tint. Falls back to a warm Apple-ish orange.
 */
export const FALLBACK_ACCENT = "#ff9f5a";

const hslToHex = (h, s, l) => {
  const k = (n) => (n + h / 30) % 12;
  const a = s * Math.min(l, 1 - l);
  const f = (n) => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
  return `#${[f(0), f(8), f(4)].map((x) => Math.round(x * 255).toString(16).padStart(2, "0")).join("")}`;
};

const extract = (img) => {
  const c = document.createElement("canvas");
  c.width = 48;
  c.height = 48;
  const ctx = c.getContext("2d", { willReadFrequently: true });
  ctx.drawImage(img, 0, 0, 48, 48);
  const { data } = ctx.getImageData(0, 0, 48, 48);
  const bins = new Array(36).fill(0);
  for (let i = 0; i < data.length; i += 4) {
    const r = data[i] / 255;
    const g = data[i + 1] / 255;
    const b = data[i + 2] / 255;
    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);
    const l = (max + min) / 2;
    const d = max - min;
    if (d < 0.08 || l < 0.08 || l > 0.95) continue; // ignore greys / extremes
    const s = d / (1 - Math.abs(2 * l - 1));
    let h;
    if (max === r) h = ((g - b) / d) % 6;
    else if (max === g) h = (b - r) / d + 2;
    else h = (r - g) / d + 4;
    h = (h * 60 + 360) % 360;
    bins[Math.floor(h / 10)] += s * s;
  }
  let best = -1;
  let idx = 0;
  bins.forEach((v, i) => { if (v > best) { best = v; idx = i; } });
  if (best <= 0) return FALLBACK_ACCENT;
  return hslToHex(idx * 10 + 5, 0.78, 0.56);
};

export const useAccentColor = (url) => {
  const [accent, setAccent] = useState(FALLBACK_ACCENT);
  useEffect(() => {
    if (!url) { setAccent(FALLBACK_ACCENT); return undefined; }
    let alive = true;
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      try { if (alive) setAccent(extract(img)); } catch { if (alive) setAccent(FALLBACK_ACCENT); }
    };
    img.onerror = () => alive && setAccent(FALLBACK_ACCENT);
    img.src = url;
    return () => { alive = false; };
  }, [url]);
  return accent;
};
