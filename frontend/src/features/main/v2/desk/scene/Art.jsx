import { useMemo } from "react";
import * as THREE from "three";
import { useSvgTexture } from "../../../v3/scene/svgTextures.js";
import { useArtworkTexture } from "../../../v3/scene/useArtworkTexture.js";
import { HALF } from "../layout.js";

/**
 * Wall art: three procedural modern prints + a live poster of the current
 * track's cover. Each piece = oak frame + white mat + print, hung a few mm
 * off the wall so it catches light and casts a soft shadow.
 */

/* ── Procedural prints (canvas, deterministic) ──────────────────────────── */
const paint = (w, h, draw) => {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  draw(c.getContext("2d"), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
};

const paperGrain = (g, w, h, seed = 7) => {
  let s = seed;
  const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < w * h * 0.04; i += 1) {
    g.fillStyle = `rgba(${r() > 0.5 ? "0,0,0" : "255,255,255"},${r() * 0.05})`;
    g.fillRect(r() * w, r() * h, 1.5, 1.5);
  }
};

const bauhaus = () => paint(512, 680, (g, w, h) => {
  g.fillStyle = "#efe7da"; g.fillRect(0, 0, w, h);
  g.fillStyle = "#d4683f"; g.beginPath(); g.arc(w * 0.38, h * 0.36, w * 0.24, 0, Math.PI * 2); g.fill();
  g.fillStyle = "#24364a"; g.fillRect(w * 0.48, h * 0.42, w * 0.34, h * 0.38);
  g.fillStyle = "#e3b04b"; g.beginPath(); g.moveTo(w * 0.14, h * 0.86); g.lineTo(w * 0.44, h * 0.56); g.lineTo(w * 0.44, h * 0.86); g.fill();
  g.strokeStyle = "#1d1b18"; g.lineWidth = 6; g.beginPath(); g.moveTo(w * 0.1, h * 0.18); g.lineTo(w * 0.9, h * 0.18); g.stroke();
  paperGrain(g, w, h, 3);
});

const colorField = () => paint(680, 512, (g, w, h) => {
  g.fillStyle = "#e9e2d6"; g.fillRect(0, 0, w, h);
  const block = (y, hh, c) => {
    const grad = g.createLinearGradient(0, y, 0, y + hh);
    grad.addColorStop(0, c); grad.addColorStop(1, c);
    g.fillStyle = grad;
    g.filter = "blur(3px)";
    g.fillRect(w * 0.08, y, w * 0.84, hh);
    g.filter = "none";
  };
  block(h * 0.08, h * 0.46, "#b8553a");
  block(h * 0.6, h * 0.3, "#3f5866");
  paperGrain(g, w, h, 11);
});

const landscape = () => paint(512, 680, (g, w, h) => {
  g.fillStyle = "#f2ece2"; g.fillRect(0, 0, w, h);
  g.fillStyle = "#e7a35c"; g.beginPath(); g.arc(w * 0.62, h * 0.34, w * 0.13, 0, Math.PI * 2); g.fill();
  g.fillStyle = "#8aa39a";
  g.beginPath(); g.moveTo(0, h * 0.7); g.bezierCurveTo(w * 0.3, h * 0.48, w * 0.5, h * 0.62, w, h * 0.5); g.lineTo(w, h); g.lineTo(0, h); g.fill();
  g.fillStyle = "#4e6a62";
  g.beginPath(); g.moveTo(0, h * 0.82); g.bezierCurveTo(w * 0.35, h * 0.66, w * 0.7, h * 0.86, w, h * 0.72); g.lineTo(w, h); g.lineTo(0, h); g.fill();
  paperGrain(g, w, h, 19);
});

/* ── Frame ──────────────────────────────────────────────────────────────── */
const OAK = { color: "#b08d64", roughness: 0.55 };

const Framed = ({ w, h, map, position, rotation, mat = 0.06, children }) => {
  const fw = 0.022;
  const depth = 0.03;
  return (
    <group position={position} rotation={rotation}>
      {/* frame rails */}
      {[
        [[w + fw * 2, fw, depth], [0, h / 2 + fw / 2, 0]],
        [[w + fw * 2, fw, depth], [0, -h / 2 - fw / 2, 0]],
        [[fw, h, depth], [-w / 2 - fw / 2, 0, 0]],
        [[fw, h, depth], [w / 2 + fw / 2, 0, 0]],
      ].map(([args, pos], i) => (
        <mesh key={i} position={pos} castShadow receiveShadow>
          <boxGeometry args={args} />
          <meshStandardMaterial {...OAK} />
        </mesh>
      ))}
      {/* mat (passe-partout) */}
      <mesh position={[0, 0, -0.004]} receiveShadow>
        <planeGeometry args={[w, h]} />
        <meshStandardMaterial color="#f7f5f0" roughness={0.9} />
      </mesh>
      {/* print */}
      <mesh position={[0, 0, -0.002]}>
        <planeGeometry args={[w - mat * 2, h - mat * 2]} />
        <meshStandardMaterial map={map} roughness={0.85} />
      </mesh>
      {children}
    </group>
  );
};

/* ── Live poster: current cover + track title ───────────────────────────── */
const esc = (v) => String(v || "").replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const NowPlayingPoster = ({ artworkUrl, title, position, rotation }) => {
  const art = useArtworkTexture(artworkUrl);
  const caption = useSvgTexture(
    `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="96" viewBox="0 0 512 96">
      <rect width="512" height="96" fill="#f7f5f0"/>
      <text x="16" y="42" font-family="-apple-system,Segoe UI,sans-serif" font-size="30" font-weight="800" fill="#1d1d1f">${esc(title).slice(0, 26) || "Nuh Demir"}</text>
      <text x="16" y="76" font-family="-apple-system,Segoe UI,sans-serif" font-size="18" fill="#6e6e73">Şimdi çalıyor · SoundCloud</text>
    </svg>`,
    512, 96,
  );
  const w = 0.42;
  const h = 0.56;
  return (
    <Framed w={w} h={h} map={null} position={position} rotation={rotation} mat={0.035}>
      {/* square cover on top, caption strip below */}
      <mesh position={[0, 0.06, -0.0015]}>
        <planeGeometry args={[w - 0.07, w - 0.07]} />
        <meshStandardMaterial map={art} color={art ? "#ffffff" : "#ddd"} roughness={0.6} />
      </mesh>
      <mesh position={[0, -0.215, -0.0015]}>
        <planeGeometry args={[w - 0.07, (w - 0.07) * (96 / 512)]} />
        <meshStandardMaterial map={caption} roughness={0.9} />
      </mesh>
    </Framed>
  );
};

const Art = ({ artworkUrl, title }) => {
  const prints = useMemo(() => ({ a: bauhaus(), b: colorField(), c: landscape() }), []);
  const back = -HALF + 0.018; // just off the back wall
  const left = -HALF + 0.018;
  return (
    <group>
      {/* Back wall: small print above the lamp side, live poster on the right */}
      <Framed w={0.36} h={0.48} map={prints.a} position={[-1.3, 1.62, back]} rotation={[0, 0, 0]} />
      <NowPlayingPoster artworkUrl={artworkUrl} title={title} position={[1.38, 1.62, back]} rotation={[0, 0, 0]} />
      {/* Left wall: landscape-format colour field + a portrait print */}
      <Framed w={0.86} h={0.62} map={prints.b} position={[left, 1.5, 0.95]} rotation={[0, Math.PI / 2, 0]} mat={0.07} />
      <Framed w={0.32} h={0.42} map={prints.c} position={[left, 1.62, 0.3]} rotation={[0, Math.PI / 2, 0]} />
    </group>
  );
};

export default Art;
