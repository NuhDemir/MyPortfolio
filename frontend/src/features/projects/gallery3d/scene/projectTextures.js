import * as THREE from "three";

/**
 * projectTextures — builds and LRU-caches high-DPI CanvasTextures for both
 * sides of every 3D Diasec Glass Monolith:
 *
 *   1. Front plate: cover-fit artwork with museum micro-frame, corner
 *      registration marks, and graceful typographic poster fallback.
 *   2. Back plate: laser-engraved architectural dossier (№, platform, year,
 *      title, pitch, outcomes, role/architecture, tech stack) so flipping a
 *      monolith 180° reveals a crisp, tangible museum spec sheet.
 */

const MAX_CACHE = 24;
const frontCache = new Map();
const backCache = new Map();

const dims = () => (typeof window !== "undefined" && window.innerWidth < 760
  ? { w: 768, h: 480 }
  : { w: 1280, h: 800 });

const hashHue = (s) => {
  let h = 0;
  for (let i = 0; i < s.length; i += 1) h = (h * 31 + s.charCodeAt(i)) >>> 0;
  return h % 360;
};

const putLRU = (map, key, tex) => {
  if (map.has(key)) {
    const old = map.get(key);
    if (old && old !== tex) old.dispose();
    map.delete(key);
  }
  map.set(key, tex);
  while (map.size > MAX_CACHE) {
    const oldestKey = map.keys().next().value;
    const oldestTex = map.get(oldestKey);
    oldestTex?.dispose();
    map.delete(oldestKey);
  }
};

const wrapLines = (ctx, text, maxWidth, maxLines) => {
  const words = String(text || "").trim().split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  const lines = [];
  let line = "";
  for (let i = 0; i < words.length; i += 1) {
    const test = line ? `${line} ${words[i]}` : words[i];
    if (ctx.measureText(test).width > maxWidth && line) {
      lines.push(line);
      line = words[i];
      if (lines.length >= maxLines - 1) break;
    } else {
      line = test;
    }
  }
  if (line && lines.length < maxLines) lines.push(line);
  if (lines.length === maxLines && words.join(" ").length > lines.join(" ").length) {
    lines[maxLines - 1] = `${lines[maxLines - 1].replace(/[.,;:\s]+$/, "")}…`;
  }
  return lines;
};

const drawRegistrationTicks = (ctx, w, h, color = "rgba(255,255,255,0.45)") => {
  const pad = Math.round(w * 0.026);
  const arm = Math.round(w * 0.011);
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = Math.max(1.2, w * 0.0014);
  const corners = [
    [pad, pad],
    [w - pad, pad],
    [pad, h - pad],
    [w - pad, h - pad],
  ];
  corners.forEach(([cx, cy]) => {
    ctx.beginPath();
    ctx.moveTo(cx - arm, cy);
    ctx.lineTo(cx + arm, cy);
    ctx.moveTo(cx, cy - arm);
    ctx.lineTo(cx, cy + arm);
    ctx.stroke();
  });
  ctx.restore();
};

const paintFrontFallback = (ctx, project, w, h) => {
  const hue = hashHue(project.title || "project");
  const g = ctx.createLinearGradient(0, 0, w, h);
  g.addColorStop(0, `hsl(${hue} 28% 18%)`);
  g.addColorStop(1, `hsl(${(hue + 36) % 360} 22% 9%)`);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);

  // Subtle architectural grid
  ctx.strokeStyle = "rgba(255,255,255,0.06)";
  ctx.lineWidth = 1;
  const step = Math.round(w / 12);
  for (let x = step; x < w; x += step) {
    ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke();
  }
  for (let y = step; y < h; y += step) {
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke();
  }

  ctx.fillStyle = "rgba(244,241,236,0.92)";
  ctx.font = `400 ${Math.round(w * 0.072)}px "Instrument Serif", Georgia, serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  const lines = wrapLines(ctx, (project.title || "PROJE").toUpperCase(), w * 0.78, 2);
  lines.forEach((l, i) => {
    ctx.fillText(l, w / 2, h * 0.48 + (i - (lines.length - 1) / 2) * (w * 0.082));
  });
};

/** Front archival Diasec print — 100% pure unobstructed cover artwork. */
export const getFrontTexture = (project, img) => {
  const key = `${project.id}:${img ? "img" : "ph"}`;
  const hit = frontCache.get(key);
  if (hit) return hit;

  const { w, h } = dims();
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");

  if (img && (img.naturalWidth || img.width)) {
    const iw = img.naturalWidth || img.width;
    const ih = img.naturalHeight || img.height;
    const scale = Math.max(w / iw, h / ih);
    const dw = iw * scale;
    const dh = ih * scale;
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(img, (w - dw) / 2, (h - dh) / 2, dw, dh);
  } else {
    paintFrontFallback(ctx, project, w, h);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  tex.needsUpdate = true;
  putLRU(frontCache, key, tex);
  return tex;
};

/** Back plate technical dossier texture (laser-engraved on dark anodized aluminum). */
export const getBackTexture = (project, accent = "#ff7a45") => {
  const key = `${project.id}:${accent}`;
  const hit = backCache.get(key);
  if (hit) return hit;

  const { w, h } = dims();
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");

  // Brushed anodized aluminum base
  const bg = ctx.createLinearGradient(0, 0, w, h);
  bg.addColorStop(0, "#17181c");
  bg.addColorStop(0.5, "#121317");
  bg.addColorStop(1, "#0d0e11");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Subtle horizontal brushed-metal grain lines
  ctx.fillStyle = "rgba(255,255,255,0.016)";
  for (let y = 0; y < h; y += 3) {
    ctx.fillRect(0, y, w, 1);
  }

  const pad = Math.round(w * 0.055);
  const innerW = w - pad * 2;

  drawRegistrationTicks(ctx, w, h, "rgba(255,255,255,0.22)");

  // Top hairline & metadata bar
  ctx.fillStyle = accent;
  ctx.fillRect(pad, pad, Math.round(w * 0.045), 2);
  ctx.fillStyle = "rgba(244,241,236,0.22)";
  ctx.fillRect(pad + Math.round(w * 0.055), pad, innerW - Math.round(w * 0.055), 1);

  ctx.font = `600 ${Math.round(w * 0.0155)}px "Figtree", system-ui, sans-serif`;
  ctx.fillStyle = accent;
  ctx.textAlign = "left";
  ctx.textBaseline = "top";
  ctx.fillText(`TEKNİK KÜNYE  ·  № ${project.number}`, pad, pad + Math.round(h * 0.025));

  ctx.fillStyle = "rgba(244,241,236,0.58)";
  ctx.textAlign = "right";
  const metaRight = [project.kindLabel, project.year, project.statusLabel].filter(Boolean).join("  ·  ").toUpperCase();
  ctx.fillText(metaRight, w - pad, pad + Math.round(h * 0.025));

  // Monumental serif title
  const titleY = pad + Math.round(h * 0.095);
  ctx.fillStyle = "#f4f1ec";
  ctx.textAlign = "left";
  ctx.font = `400 ${Math.round(w * 0.058)}px "Instrument Serif", Georgia, serif`;
  const titleLines = wrapLines(ctx, project.title, innerW, 2);
  titleLines.forEach((line, i) => {
    ctx.fillText(line, pad, titleY + i * Math.round(h * 0.092));
  });

  // Pitch / tagline
  const pitchY = titleY + titleLines.length * Math.round(h * 0.092) + Math.round(h * 0.02);
  ctx.fillStyle = "rgba(244,241,236,0.72)";
  ctx.font = `400 ${Math.round(w * 0.022)}px "Figtree", system-ui, sans-serif`;
  const pitchText = project.tagline || project.pitch || project.description || "Fikirden yayına tam kapsamlı mühendislik ve arayüz çalışması.";
  const pitchLines = wrapLines(ctx, pitchText, innerW * 0.92, 3);
  pitchLines.forEach((line, i) => {
    ctx.fillText(line, pad, pitchY + i * Math.round(h * 0.048));
  });

  // Middle divider + 3-column architectural specs (Role / Architecture / Outcomes)
  const specY = Math.round(h * 0.56);
  ctx.fillStyle = "rgba(244,241,236,0.16)";
  ctx.fillRect(pad, specY, innerW, 1);

  const facts = [];
  if (project.outcomes?.length) {
    project.outcomes.slice(0, 2).forEach((o) => facts.push([o.label, o.value]));
  }
  if (facts.length < 3 && project.role) facts.push(["ROL", project.role]);
  if (facts.length < 3 && project.architectureType) facts.push(["MİMARİ", project.architectureType]);
  if (facts.length < 3 && project.period) facts.push(["SÜREÇ", project.period]);
  if (facts.length < 3) facts.push(["PLATFORM", project.platform || project.kindLabel || "Web"]);

  const cols = Math.min(3, facts.length);
  const colW = innerW / Math.max(1, cols);
  facts.slice(0, 3).forEach(([k, v], i) => {
    const cx = pad + i * colW;
    ctx.fillStyle = "rgba(244,241,236,0.48)";
    ctx.font = `600 ${Math.round(w * 0.013)}px "Figtree", system-ui, sans-serif`;
    ctx.fillText(String(k).toUpperCase().slice(0, 22), cx, specY + Math.round(h * 0.032));

    ctx.fillStyle = i === 0 ? accent : "#f4f1ec";
    ctx.font = `400 ${Math.round(w * 0.034)}px "Instrument Serif", Georgia, serif`;
    ctx.fillText(String(v).slice(0, 20), cx, specY + Math.round(h * 0.072));
  });

  // Bottom tech stack index
  const stackY = Math.round(h * 0.8);
  ctx.fillStyle = "rgba(244,241,236,0.16)";
  ctx.fillRect(pad, stackY, innerW, 1);

  ctx.fillStyle = "rgba(244,241,236,0.45)";
  ctx.font = `600 ${Math.round(w * 0.013)}px "Figtree", system-ui, sans-serif`;
  ctx.fillText("TEKNOLOJİ YIĞINI", pad, stackY + Math.round(h * 0.032));

  const stackText = (project.stack?.length ? project.stack.slice(0, 6).join("   ·   ") : "React · Node.js · WebGL");
  ctx.fillStyle = "rgba(244,241,236,0.88)";
  ctx.font = `500 ${Math.round(w * 0.018)}px ui-monospace, "SFMono-Regular", Menlo, monospace`;
  const stackLines = wrapLines(ctx, stackText, innerW * 0.78, 1);
  if (stackLines[0]) ctx.fillText(stackLines[0], pad, stackY + Math.round(h * 0.075));

  // Subtle laser-etched museum archive barcode on bottom-right
  const barX = w - pad - Math.round(w * 0.13);
  const barY = stackY + Math.round(h * 0.032);
  const barH = Math.round(h * 0.068);
  ctx.fillStyle = "rgba(244,241,236,0.34)";
  let cursor = barX;
  const seed = hashHue(project.slug || project.title || "nd");
  for (let b = 0; b < 18; b += 1) {
    const bw = ((seed >> (b % 8)) & 1) ? 3.2 : 1.6;
    ctx.fillRect(cursor, barY, bw, barH);
    cursor += bw + 4;
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  tex.needsUpdate = true;
  putLRU(backCache, key, tex);
  return tex;
};

export const disposeAllProjectTextures = () => {
  frontCache.forEach((t) => t?.dispose());
  backCache.forEach((t) => t?.dispose());
  frontCache.clear();
  backCache.clear();
};
