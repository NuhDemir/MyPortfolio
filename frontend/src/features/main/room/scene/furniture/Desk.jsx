import { useMemo, useState } from "react";
import { useCursor } from "@react-three/drei";
import { useSvgTexture } from "../../../v3/scene/svgTextures.js";
import { PLACEMENTS } from "../../domain/layout.js";
import { walnut } from "../materials.js";
import { Box, Cyl } from "./parts.jsx";
import { METAL_DARK, METAL_BRUSHED } from "./finishes.js";

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const clip = (s, n) => (s.length > n ? `${s.slice(0, n - 1)}…` : s);

/** Monitor UI drawn as SVG: a calm code-editor listing real project titles. */
const screenSVG = (projects) => {
  const rows = (projects.length ? projects : [{ title: "Projeler yükleniyor…" }]).slice(0, 7);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="640" height="380" viewBox="0 0 640 380">
    <rect width="640" height="380" fill="#16181d"/>
    <rect width="640" height="30" fill="#22252c"/>
    <circle cx="20" cy="15" r="6" fill="#ff5f57"/><circle cx="40" cy="15" r="6" fill="#febc2e"/><circle cx="60" cy="15" r="6" fill="#28c840"/>
    <text x="320" y="20" text-anchor="middle" font-family="ui-monospace,Menlo,monospace" font-size="13" fill="#9aa0aa">~/nuh/projects</text>
    <text x="24" y="64" font-family="ui-monospace,Menlo,monospace" font-size="15" fill="#7f8896">$ ls --featured</text>
    ${rows.map((p, i) => `
      <text x="24" y="${100 + i * 38}" font-family="ui-monospace,Menlo,monospace" font-size="19" fill="${i === 0 ? "#f3f1ea" : "#c9ccd3"}">
        <tspan fill="#7cc4a4">▸ </tspan>${esc(clip(p.title, 34))}
      </text>
      ${p.tags?.length ? `<text x="420" y="${100 + i * 38}" font-family="ui-monospace,Menlo,monospace" font-size="13" fill="#6f7785">${esc(clip(p.tags.join(" · "), 26))}</text>` : ""}`).join("")}
    <rect x="24" y="352" width="10" height="16" fill="#f3f1ea" opacity=".8"/>
  </svg>`;
};

const DeskLamp = ({ night, onToggle }) => {
  const [hover, setHover] = useState(false);
  useCursor(hover);
  return (
    <group
      position={[-0.58, 0.75, -0.18]}
      onPointerOver={(e) => { e.stopPropagation(); setHover(true); }}
      onPointerOut={() => setHover(false)}
      onClick={(e) => { e.stopPropagation(); if (e.delta <= 6) onToggle(); }}
    >
      <Cyl r={0.08} rb={0.09} h={0.02} position={[0, 0.01, 0]} {...METAL_DARK} />
      <Cyl r={0.012} h={0.42} position={[0.04, 0.22, 0]} rotation={[0, 0, -0.2]} {...METAL_DARK} />
      <Cyl r={0.011} h={0.3} position={[0.16, 0.48, 0.0]} rotation={[0, 0, -1.25]} {...METAL_DARK} />
      <group position={[0.3, 0.5, 0.02]} rotation={[0, 0, 0.9]}>
        <mesh castShadow>
          <coneGeometry args={[0.075, 0.13, 24, 1, true]} />
          <meshStandardMaterial color="#2f4a45" roughness={0.45} side={2} />
        </mesh>
        <mesh position={[0, -0.04, 0]}>
          <sphereGeometry args={[0.03, 12, 10]} />
          <meshStandardMaterial color="#fff3d6" emissive="#ffcf8a" emissiveIntensity={night ? 3 : 0.05} toneMapped={!night} />
        </mesh>
        {night && <spotLight position={[0, -0.05, 0]} angle={0.9} penumbra={0.8} intensity={6} distance={3} decay={1.6} color="#ffc98a" />}
      </group>
    </group>
  );
};

const Chair = () => (
  <group position={[0.05, 0, 0.7]} rotation={[0, 0.18, 0]}>
    <Cyl r={0.26} h={0.03} position={[0, 0.06, 0]} {...METAL_DARK} seg={5} />
    <Cyl r={0.025} h={0.36} position={[0, 0.25, 0]} {...METAL_BRUSHED} />
    <Box size={[0.48, 0.07, 0.46]} position={[0, 0.46, 0]} color="#3d4b4a" roughness={0.9} />
    <Box size={[0.46, 0.5, 0.05]} position={[0, 0.76, 0.22]} rotation={[-0.12, 0, 0]} color="#3d4b4a" roughness={0.9} />
  </group>
);

const Desk = ({ projects, night, onToggleTheme }) => {
  const top = useMemo(() => walnut(false), []);
  const screen = useSvgTexture(screenSVG(projects), 640, 380);
  const { pos, size } = PLACEMENTS.desk;
  const [w, h, d] = size;

  return (
    <group position={pos}>
      {/* Top + steel frame */}
      <mesh position={[0, h - 0.02, 0]} castShadow receiveShadow>
        <boxGeometry args={[w, 0.04, d]} />
        <meshStandardMaterial map={top} roughness={0.45} />
      </mesh>
      {[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([sx, sz]) => (
        <Box key={`${sx}${sz}`} size={[0.04, h - 0.04, 0.04]} position={[sx * (w / 2 - 0.05), (h - 0.04) / 2, sz * (d / 2 - 0.05)]} {...METAL_DARK} />
      ))}
      <Box size={[w - 0.1, 0.04, 0.03]} position={[0, h - 0.08, -d / 2 + 0.06]} {...METAL_DARK} />

      {/* Monitor */}
      <group position={[0.05, h, -0.15]}>
        <Box size={[0.24, 0.015, 0.16]} position={[0, 0.008, 0]} {...METAL_BRUSHED} />
        <Box size={[0.04, 0.3, 0.03]} position={[0, 0.16, -0.04]} {...METAL_BRUSHED} />
        <Box size={[0.78, 0.46, 0.025]} position={[0, 0.42, 0]} color="#1b1c1f" roughness={0.4} />
        <mesh position={[0, 0.425, 0.0135]}>
          <planeGeometry args={[0.74, 0.42]} />
          <meshBasicMaterial map={screen} toneMapped={false} />
        </mesh>
      </group>

      {/* Keyboard, mouse, notebook, mug */}
      <Box size={[0.42, 0.018, 0.13]} position={[0.02, h + 0.009, 0.14]} color="#e7e5df" roughness={0.5} />
      <Box size={[0.06, 0.02, 0.1]} position={[0.34, h + 0.01, 0.15]} color="#e7e5df" roughness={0.4} />
      <Box size={[0.2, 0.02, 0.27]} position={[-0.42, h + 0.01, 0.14]} rotation={[0, 0.3, 0]} color="#c46a4a" roughness={0.8} />
      <Cyl r={0.04} h={0.09} position={[0.56, h + 0.045, 0.06]} color="#f2efe8" roughness={0.3} />

      <DeskLamp night={night} onToggle={onToggleTheme} />
      <Chair />
    </group>
  );
};

export default Desk;
