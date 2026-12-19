import { useEffect, useMemo } from "react";
import * as THREE from "three";

/**
 * Hand-authored SVG → THREE.CanvasTexture.
 * All surface art in the scene (grooves, sheen, labels, lettering, notes,
 * sleeves) is drawn here as SVG so the 3D look stays in the same naive ink
 * language as the 2D icons.
 */

const encode = (svg) => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;

export const svgToTexture = (svg, width, height = width, repeat = null) => {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  if (repeat) {
    texture.wrapS = THREE.RepeatWrapping;
    texture.wrapT = THREE.RepeatWrapping;
    texture.repeat.set(repeat[0], repeat[1]);
  }

  const img = new Image();
  img.decoding = "async";
  img.onload = () => {
    const ctx = canvas.getContext("2d");
    ctx.clearRect(0, 0, width, height);
    ctx.drawImage(img, 0, 0, width, height);
    texture.needsUpdate = true;
  };
  img.src = encode(svg);
  return texture;
};

/** Memoised SVG texture; disposed when the SVG string changes or on unmount. */
export const useSvgTexture = (svg, width, height = width, repeatX = 0, repeatY = 0) => {
  const texture = useMemo(
    () => svgToTexture(svg, width, height, repeatX ? [repeatX, repeatY || repeatX] : null),
    [svg, width, height, repeatX, repeatY],
  );
  useEffect(() => () => texture.dispose(), [texture]);
  return texture;
};

/* ── Deterministic wobble so hand-drawn lines look the same every render ── */
const rand = (seed) => {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
};

/** Slightly irregular circle path (naive ink). */
const wobblyCircle = (cx, cy, r, seed, amp = 1.2, steps = 28) => {
  const rnd = rand(seed);
  let d = "";
  for (let i = 0; i <= steps; i += 1) {
    const a = (i / steps) * Math.PI * 2;
    const rr = r + (i === steps ? 0 : (rnd() - 0.5) * amp);
    const x = cx + Math.cos(a) * rr;
    const y = cy + Math.sin(a) * rr;
    d += `${i === 0 ? "M" : "L"}${x.toFixed(1)} ${y.toFixed(1)}`;
  }
  return `${d}Z`;
};

/* ── Vinyl top: grooves + one band gap per track ───────────────────────── */
export const vinylSVG = (trackCount = 6) => {
  const bands = Math.max(1, Math.min(trackCount, 14));
  const inner = 96; // label edge (px of 512)
  const outer = 246;
  const span = (outer - inner) / bands;
  let grooves = "";
  for (let b = 0; b < bands; b += 1) {
    const start = inner + b * span + 3;
    const end = inner + (b + 1) * span - 3;
    for (let r = start; r < end; r += 2.6) {
      const o = 0.05 + ((r * 7) % 5) * 0.012;
      grooves += `<circle cx="256" cy="256" r="${r.toFixed(1)}" stroke="rgba(255,255,255,${o.toFixed(3)})" stroke-width="1" fill="none"/>`;
    }
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512">
    <circle cx="256" cy="256" r="254" fill="#151517"/>
    ${grooves}
    <path d="${wobblyCircle(256, 256, 251, 7, 1.6)}" fill="none" stroke="#050506" stroke-width="5"/>
    <path d="${wobblyCircle(256, 256, inner - 2, 11, 1.2)}" fill="none" stroke="rgba(255,255,255,.22)" stroke-width="2"/>
    <path d="M118 190c14-34 40-60 74-74" stroke="rgba(255,255,255,.18)" stroke-width="4" stroke-linecap="round" fill="none"/>
  </svg>`;
};

/* ── Static specular sheen (does NOT rotate with the record) ───────────── */
export const sheenSVG = () => `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512">
  <defs>
    <radialGradient id="g" cx="50%" cy="50%" r="50%">
      <stop offset="0.35" stop-color="#fff" stop-opacity="0"/>
      <stop offset="0.7" stop-color="#fff" stop-opacity=".55"/>
      <stop offset="1" stop-color="#fff" stop-opacity="0"/>
    </radialGradient>
    <mask id="m"><rect width="512" height="512" fill="#000"/>
      <path d="M256 256L60 70A280 280 0 0 1 150 20Z" fill="#fff"/>
      <path d="M256 256L452 442A280 280 0 0 1 362 492Z" fill="#fff"/>
    </mask>
  </defs>
  <circle cx="256" cy="256" r="250" fill="url(#g)" mask="url(#m)"/>
</svg>`;

/* ── Record label fallback (no artwork) ─────────────────────────────────── */
export const labelSVG = (bg = "#f2efe8", ink = "#141414") => `<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256" viewBox="0 0 256 256">
  <circle cx="128" cy="128" r="128" fill="${bg}"/>
  <path d="${wobblyCircle(128, 128, 112, 3, 2)}" fill="none" stroke="${ink}" stroke-width="3"/>
  <text x="128" y="92" text-anchor="middle" font-family="Figtree, Helvetica, sans-serif" font-weight="700" font-size="30" fill="${ink}">NUH DEMIR</text>
  <text x="128" y="186" text-anchor="middle" font-family="ui-monospace, Menlo, monospace" font-size="18" fill="${ink}" opacity=".7">SIDE A · 33⅓</text>
  <path d="M70 150c20 8 40-10 58 0s38 8 58 0" stroke="${ink}" stroke-width="3" fill="none" stroke-linecap="round"/>
</svg>`;

/* ── Plinth front plate lettering ───────────────────────────────────────── */
export const plateSVG = (ink = "#141414") => `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="64" viewBox="0 0 512 64">
  <text x="16" y="42" font-family="Figtree, Helvetica, sans-serif" font-weight="700" font-size="30" letter-spacing="6" fill="${ink}">NUH·DEMIR</text>
  <text x="496" y="42" text-anchor="end" font-family="ui-monospace, Menlo, monospace" font-size="22" letter-spacing="3" fill="${ink}" opacity=".6">HI-FI 33⅓ / 45</text>
  <path d="M232 36c18-6 36 6 54 0s36-6 54 0" stroke="${ink}" stroke-width="2.5" fill="none" stroke-linecap="round" opacity=".5"/>
</svg>`;

/* ── Floating notes ─────────────────────────────────────────────────────── */
export const noteSVG = (variant = 0, ink = "#141414") => {
  const paths = [
    // eighth note
    `<path d="M40 92c0 9-8 15-17 14s-14-8-12-15c2-8 11-12 19-10 4 1 8 3 10 6V22c14 2 26 8 34 18" stroke="${ink}" stroke-width="6" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
     <ellipse cx="26" cy="96" rx="13" ry="10" fill="${ink}" transform="rotate(-18 26 96)"/>`,
    // beamed pair
    `<path d="M30 96V30c18-3 36-6 54-10v66" stroke="${ink}" stroke-width="6" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
     <ellipse cx="20" cy="98" rx="12" ry="9" fill="${ink}" transform="rotate(-18 20 98)"/>
     <ellipse cx="74" cy="88" rx="12" ry="9" fill="${ink}" transform="rotate(-18 74 88)"/>`,
    // sparkle
    `<path d="M64 14c3 22 10 32 34 36-24 4-31 14-34 36-3-22-10-32-34-36 24-4 31-14 34-36z" fill="${ink}"/>`,
  ];
  return `<svg xmlns="http://www.w3.org/2000/svg" width="128" height="128" viewBox="0 0 128 128">${paths[variant % paths.length]}</svg>`;
};

/* ═══ 80s / Memphis room textures ═══════════════════════════════════════ */

/** Tileable Memphis wallpaper: squiggles, triangles, dots, zigzags. */
export const memphisWallSVG = ({ bg, ink, a, b, c }) => `<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256" viewBox="0 0 256 256">
  <rect width="256" height="256" fill="${bg}"/>
  <path d="M18 40c10-14 20 14 30 0s20 14 30 0" stroke="${a}" stroke-width="7" fill="none" stroke-linecap="round"/>
  <path d="M150 30l22 38h-44z" fill="${b}" stroke="${ink}" stroke-width="4" stroke-linejoin="round"/>
  <circle cx="216" cy="98" r="13" fill="${c}" stroke="${ink}" stroke-width="4"/>
  <path d="M40 150l14-14 14 14 14-14 14 14" stroke="${ink}" stroke-width="5" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
  <path d="M168 176c10-14 20 14 30 0s20 14 30 0" stroke="${b}" stroke-width="7" fill="none" stroke-linecap="round"/>
  <rect x="104" y="96" width="26" height="26" rx="3" fill="${a}" stroke="${ink}" stroke-width="4" transform="rotate(18 117 109)"/>
  <path d="M60 216l20 22M80 216l-20 22" stroke="${c}" stroke-width="6" stroke-linecap="round"/>
  <g fill="${ink}"><circle cx="120" cy="200" r="3.5"/><circle cx="136" cy="214" r="3.5"/><circle cx="104" cy="226" r="3.5"/><circle cx="236" cy="236" r="3.5"/><circle cx="12" cy="104" r="3.5"/><circle cx="196" cy="24" r="3.5"/></g>
</svg>`;

/** Terrazzo floor with confetti chips. */
export const terrazzoSVG = ({ bg, chips, ink }) => {
  const rnd = rand(41);
  let s = "";
  for (let i = 0; i < 46; i += 1) {
    const x = rnd() * 256;
    const y = rnd() * 256;
    const r = 3 + rnd() * 7;
    const col = chips[i % chips.length];
    const pts = Array.from({ length: 5 }, (_, k) => {
      const a = (k / 5) * Math.PI * 2 + rnd();
      const rr = r * (0.6 + rnd() * 0.6);
      return `${(x + Math.cos(a) * rr).toFixed(1)},${(y + Math.sin(a) * rr).toFixed(1)}`;
    }).join(" ");
    s += `<polygon points="${pts}" fill="${col}"/>`;
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256" viewBox="0 0 256 256"><rect width="256" height="256" fill="${bg}"/>${s}<path d="M0 255.5H256M255.5 0V256" stroke="${ink}" stroke-opacity=".12" stroke-width="2"/></svg>`;
};

/** Synthwave window view — sunset by day, starry neon by night. */
export const synthwaveSVG = (night) => {
  const sky = night
    ? `<stop offset="0" stop-color="#1b1036"/><stop offset=".55" stop-color="#5a1f6b"/><stop offset="1" stop-color="#ff5fa2"/>`
    : `<stop offset="0" stop-color="#7fd3e6"/><stop offset=".55" stop-color="#ffc1d6"/><stop offset="1" stop-color="#ffd27a"/>`;
  const rnd = rand(9);
  const stars = night
    ? Array.from({ length: 40 }, () => `<circle cx="${(rnd() * 512).toFixed(0)}" cy="${(rnd() * 150).toFixed(0)}" r="${(0.8 + rnd() * 1.6).toFixed(1)}" fill="#fff" opacity="${(0.4 + rnd() * 0.6).toFixed(2)}"/>`).join("")
    : "";
  let grid = "";
  for (let i = 0; i < 7; i += 1) {
    const y = 236 + i * i * 4 + i * 6;
    grid += `<path d="M0 ${y}H512" stroke="${night ? "#ff4fd8" : "#c45ab3"}" stroke-width="${1.5 + i * 0.4}"/>`;
  }
  for (let i = -8; i <= 8; i += 1) {
    grid += `<path d="M256 232L${256 + i * 70} 340" stroke="${night ? "#ff4fd8" : "#c45ab3"}" stroke-width="2"/>`;
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="340" viewBox="0 0 512 340">
    <defs><linearGradient id="s" x1="0" y1="0" x2="0" y2="1">${sky}</linearGradient>
    <linearGradient id="sun" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffe46b"/><stop offset="1" stop-color="#ff6aa2"/></linearGradient>
    <clipPath id="cut"><rect x="0" y="0" width="512" height="232"/></clipPath></defs>
    <rect width="512" height="340" fill="url(#s)"/>${stars}
    <g clip-path="url(#cut)"><circle cx="256" cy="220" r="96" fill="url(#sun)"/>
      ${[170, 188, 204, 218].map((y, i) => `<rect x="150" y="${y}" width="212" height="${3 + i * 2}" fill="url(#s)"/>`).join("")}</g>
    <path d="M0 232l60-46 46 30 64-58 70 74H0z" fill="${night ? "#2a0f3d" : "#8a5ab8"}" opacity=".9"/>
    <path d="M512 232l-70-52-50 34-60-40-60 58z" fill="${night ? "#3a1450" : "#a46cc9"}" opacity=".9"/>
    <rect y="232" width="512" height="108" fill="${night ? "#140a26" : "#3b2459"}"/>${grid}
  </svg>`;
};

/** Gig poster for the wall. */
export const posterSVG = ({ bg, ink, a, b, c }) => `<svg xmlns="http://www.w3.org/2000/svg" width="300" height="420" viewBox="0 0 300 420">
  <rect x="6" y="6" width="288" height="408" fill="${bg}" stroke="${ink}" stroke-width="8"/>
  <circle cx="150" cy="150" r="92" fill="${a}" stroke="${ink}" stroke-width="6"/>
  <circle cx="150" cy="150" r="54" fill="${ink}"/><circle cx="150" cy="150" r="18" fill="${c}"/>
  <path d="M30 60l26 44 26-44 26 44" stroke="${b}" stroke-width="8" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
  <path d="M206 262c14-18 28 18 42 0s28 18 42 0" stroke="${b}" stroke-width="7" fill="none" stroke-linecap="round"/>
  <text x="150" y="312" text-anchor="middle" font-family="Figtree, Helvetica, sans-serif" font-weight="800" font-size="40" fill="${ink}">NUH DEMIR</text>
  <text x="150" y="350" text-anchor="middle" font-family="ui-monospace, Menlo, monospace" font-weight="700" font-size="22" fill="${ink}">LIVE · TOUR '86</text>
  <rect x="70" y="370" width="160" height="22" fill="${c}" stroke="${ink}" stroke-width="4"/>
</svg>`;

/** Round rug with zigzag rings. */
export const rugSVG = ({ a, b, c, ink }) => {
  const zig = (r, n, color, w) => {
    let d = "";
    for (let i = 0; i <= n * 2; i += 1) {
      const t = (i / (n * 2)) * Math.PI * 2;
      const rr = r + (i % 2 ? 12 : -12);
      d += `${i ? "L" : "M"}${(256 + Math.cos(t) * rr).toFixed(1)} ${(256 + Math.sin(t) * rr).toFixed(1)}`;
    }
    return `<path d="${d}Z" fill="none" stroke="${color}" stroke-width="${w}" stroke-linejoin="round"/>`;
  };
  return `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512">
    <circle cx="256" cy="256" r="250" fill="${a}" stroke="${ink}" stroke-width="6"/>
    ${zig(205, 30, b, 10)}${zig(140, 22, c, 9)}
    <circle cx="256" cy="256" r="70" fill="${b}" stroke="${ink}" stroke-width="5"/>
  </svg>`;
};

/** Cassette shell top. */
export const cassetteSVG = ({ shell, label, ink }) => `<svg xmlns="http://www.w3.org/2000/svg" width="256" height="160" viewBox="0 0 256 160">
  <rect x="4" y="4" width="248" height="152" rx="14" fill="${shell}" stroke="${ink}" stroke-width="6"/>
  <rect x="28" y="20" width="200" height="74" rx="6" fill="${label}" stroke="${ink}" stroke-width="4"/>
  <path d="M40 40h120M40 56h90" stroke="${ink}" stroke-width="4" stroke-linecap="round"/>
  <rect x="62" y="66" width="132" height="22" rx="11" fill="${ink}"/>
  <circle cx="86" cy="77" r="8" fill="${label}"/><circle cx="170" cy="77" r="8" fill="${label}"/>
  <path d="M60 156l12-34h112l12 34" fill="none" stroke="${ink}" stroke-width="4"/>
</svg>`;

/* ── Record sleeves in the crate (naive scribble covers) ───────────────── */
export const sleeveSVG = (seed, bg, ink = "#141414") => {
  const rnd = rand(seed + 3);
  const motif = seed % 4;
  let art = "";
  if (motif === 0) art = `<path d="${wobblyCircle(128, 128, 70, seed, 6)}" fill="none" stroke="${ink}" stroke-width="7"/><circle cx="128" cy="128" r="10" fill="${ink}"/>`;
  if (motif === 1) {
    for (let i = 0; i < 5; i += 1) {
      const y = 60 + i * 32;
      art += `<path d="M30 ${y}c30 -${12 + rnd() * 10} 60 ${12 + rnd() * 10} 98 0s68 -${10 + rnd() * 8} 98 0" stroke="${ink}" stroke-width="6" fill="none" stroke-linecap="round"/>`;
    }
  }
  if (motif === 2) art = `<path d="M128 40l78 150H50z" fill="none" stroke="${ink}" stroke-width="7" stroke-linejoin="round"/><circle cx="128" cy="140" r="18" fill="${ink}"/>`;
  if (motif === 3) {
    for (let i = 0; i < 9; i += 1) {
      art += `<circle cx="${50 + (i % 3) * 78}" cy="${50 + Math.floor(i / 3) * 78}" r="${10 + rnd() * 14}" fill="${ink}" opacity="${0.5 + rnd() * 0.5}"/>`;
    }
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256" viewBox="0 0 256 256">
    <rect width="256" height="256" fill="${bg}"/>${art}
    <path d="M12 12h232v232H12z" fill="none" stroke="${ink}" stroke-width="5" stroke-linejoin="round"/>
  </svg>`;
};
