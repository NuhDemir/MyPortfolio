/**
 * palette — derives an ambience palette from cover art (pure; works on raw
 * RGBA pixels so it can be unit-tested without a DOM).
 *
 *  accent : the most saturated, most present hue (normalised so it always glows)
 *  deep   : a dark shade of that hue for washes / dark surfaces
 *  soft   : a pale tint for light surfaces
 *  base   : the average colour of the art (what the blurred backdrop reads as)
 *  isDark : whether that average is dark → choose light ink over it
 */
export const FALLBACK_PALETTE = Object.freeze({
  accent: "#ff7a45",
  deep: "#2a1710",
  soft: "#f6e6dc",
  base: "#8a7f76",
  ink: "#141210",
  isDark: false,
});

export const hslToHex = (h, s, l) => {
  const k = (n) => (n + h / 30) % 12;
  const a = s * Math.min(l, 1 - l);
  const f = (n) => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
  return `#${[f(0), f(8), f(4)].map((x) => Math.round(x * 255).toString(16).padStart(2, "0")).join("")}`;
};

const toHex = (r, g, b) => `#${[r, g, b].map((x) => Math.round(x).toString(16).padStart(2, "0")).join("")}`;

/** Relative luminance (sRGB, 0–1). */
export const luminance = (r, g, b) => {
  const lin = (c) => {
    const v = c / 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
};

export const paletteFromPixels = (data) => {
  const bins = new Array(36).fill(0);
  let sr = 0, sg = 0, sb = 0, n = 0;
  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] < 128) continue;
    const r = data[i], g = data[i + 1], b = data[i + 2];
    sr += r; sg += g; sb += b; n += 1;
    const R = r / 255, G = g / 255, B = b / 255;
    const max = Math.max(R, G, B);
    const min = Math.min(R, G, B);
    const l = (max + min) / 2;
    const d = max - min;
    if (d < 0.08 || l < 0.07 || l > 0.95) continue; // greys and extremes carry no hue
    const s = d / (1 - Math.abs(2 * l - 1));
    let h;
    if (max === R) h = ((G - B) / d) % 6;
    else if (max === G) h = (B - R) / d + 2;
    else h = (R - G) / d + 4;
    h = (h * 60 + 360) % 360;
    bins[Math.floor(h / 10) % 36] += s * s;
  }
  if (!n) return FALLBACK_PALETTE;
  const avg = [sr / n, sg / n, sb / n];
  const lum = luminance(...avg);
  // Threshold tuned for WCAG AA contrast over dimmed/blurred artwork scrims:
  // mid-tone covers (< 0.34 luminance) read far better with crisp light ink.
  const isDark = lum < 0.34;

  let best = -1, idx = -1;
  bins.forEach((v, i) => { if (v > best) { best = v; idx = i; } });
  // Monochrome art (black & white covers): keep a neutral, slightly warm palette.
  if (best <= 0.5) {
    return { accent: isDark ? "#e9e4dc" : "#1b1a18", deep: "#101012", soft: "#f2efe9", base: toHex(...avg), ink: isDark ? "#f6f3ee" : "#121110", isDark };
  }
  const hue = idx * 10 + 5;
  return {
    accent: hslToHex(hue, 0.78, isDark ? 0.62 : 0.46),
    deep: hslToHex(hue, 0.44, 0.09),
    soft: hslToHex(hue, 0.48, 0.94),
    base: toHex(...avg),
    ink: isDark ? "#f6f3ee" : hslToHex(hue, 0.38, 0.08),
    isDark,
  };
};

/** Browser helper: sample an <img> through a tiny canvas. */
export const paletteFromImage = (img) => {
  try {
    const c = document.createElement("canvas");
    c.width = 40;
    c.height = 40;
    const ctx = c.getContext("2d", { willReadFrequently: true });
    ctx.drawImage(img, 0, 0, 40, 40);
    return paletteFromPixels(ctx.getImageData(0, 0, 40, 40).data);
  } catch {
    return FALLBACK_PALETTE; // tainted canvas (no CORS) → stay neutral
  }
};
