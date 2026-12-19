import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { useSvgTexture } from "../../../v3/scene/svgTextures.js";
import { PLACEMENTS } from "../../domain/layout.js";
import { roomStore } from "../../application/roomStore.js";
import { cork, walnut } from "../materials.js";
import { Box, Cyl } from "./parts.jsx";
import { METAL_DARK } from "./finishes.js";

/* ── Corkboard = About ──────────────────────────────────────────────────── */
const notesSVG = () => `<svg xmlns="http://www.w3.org/2000/svg" width="640" height="440" viewBox="0 0 640 440">
  <g font-family="'Segoe Print','Bradley Hand','Comic Sans MS',cursive" fill="#2a2622">
    <g transform="rotate(-4 120 110)"><rect x="40" y="40" width="170" height="150" fill="#f6e7a8"/><text x="58" y="88" font-size="22">Software</text><text x="58" y="118" font-size="22">Developer</text><text x="58" y="160" font-size="34">&amp;</text></g>
    <g transform="rotate(3 330 120)"><rect x="250" y="34" width="160" height="200" fill="#fff"/><rect x="264" y="48" width="132" height="132" fill="#c9d6d2"/><circle cx="330" cy="104" r="30" fill="#e9c9a8"/><path d="M290 180c10-34 70-34 80 0" fill="#2f4a45"/><path d="M300 88c8-20 52-20 60 0" stroke="#2a2622" stroke-width="6" fill="none"/><text x="282" y="214" font-size="18">Nuh, 2026</text></g>
    <g transform="rotate(-2 520 120)"><rect x="440" y="50" width="170" height="140" fill="#cfe3d6"/><text x="458" y="100" font-size="24">Musician</text><text x="458" y="140" font-size="20">♪ ♫ ♪</text></g>
    <g transform="rotate(2 160 330)"><rect x="50" y="250" width="240" height="150" fill="#f3d3c4"/><text x="66" y="292" font-size="19">Yazılım</text><text x="66" y="322" font-size="19">Kıraathanesi</text><text x="66" y="356" font-size="15">YouTube'da ▶</text></g>
    <g transform="rotate(-3 470 330)"><rect x="340" y="260" width="250" height="130" fill="#fbf6e9"/><text x="356" y="300" font-size="18">Bu oda =</text><text x="356" y="330" font-size="18">portfolyom.</text><text x="356" y="362" font-size="15">Panoya dokun →</text></g>
  </g>
  <g fill="#c0392b"><circle cx="125" cy="48" r="7"/><circle cx="330" cy="42" r="7"/><circle cx="525" cy="58" r="7"/><circle cx="170" cy="258" r="7"/><circle cx="465" cy="268" r="7"/></g>
</svg>`;

export const Corkboard = () => {
  const corkTex = useMemo(cork, []);
  const frame = useMemo(() => walnut(true), []);
  const notes = useSvgTexture(notesSVG(), 640, 440);
  const { pos, size } = PLACEMENTS.corkboard;
  const [w, h] = size;
  return (
    <group position={pos}>
      <mesh position={[0, 0, 0.012]} receiveShadow>
        <boxGeometry args={[w, h, 0.02]} />
        <meshStandardMaterial map={corkTex} roughness={0.95} />
      </mesh>
      <mesh position={[0, 0, 0.024]}>
        <planeGeometry args={[w * 0.94, h * 0.92]} />
        <meshStandardMaterial map={notes} transparent roughness={0.9} />
      </mesh>
      {[[0, h / 2], [0, -h / 2]].map(([x, y]) => (
        <mesh key={y} position={[x, y, 0.02]} castShadow><boxGeometry args={[w + 0.06, 0.04, 0.04]} /><meshStandardMaterial map={frame} roughness={0.5} /></mesh>
      ))}
      {[-w / 2, w / 2].map((x) => (
        <mesh key={x} position={[x, 0, 0.02]} castShadow><boxGeometry args={[0.04, h, 0.04]} /><meshStandardMaterial map={frame} roughness={0.5} /></mesh>
      ))}
    </group>
  );
};

/* ── Mailbox = Contact (flag rises after a message is sent) ─────────────── */
export const Mailbox = () => {
  const flag = useRef();
  useFrame((_, dt) => {
    const up = roomStore.getState().contactSent;
    flag.current.rotation.z += ((up ? 0 : -Math.PI / 2) - flag.current.rotation.z) * (1 - Math.exp(-6 * dt));
  });
  return (
    <group position={PLACEMENTS.mailbox.pos} rotation={[0, -Math.PI / 2, 0]}>
      <Box size={[0.36, 0.26, 0.16]} position={[0, 0, 0.08]} color="#3f5d58" metalness={0.4} roughness={0.45} />
      <Box size={[0.3, 0.02, 0.005]} position={[0, 0.05, 0.162]} color="#1d2422" cast={false} />
      <Box size={[0.38, 0.03, 0.18]} position={[0, 0.14, 0.08]} color="#344f4a" metalness={0.4} roughness={0.45} />
      <group ref={flag} position={[0.19, -0.02, 0.1]}>
        <Box size={[0.012, 0.2, 0.012]} position={[0, 0.1, 0]} {...METAL_DARK} />
        <Box size={[0.012, 0.06, 0.08]} position={[0, 0.17, 0.04]} color="#c0392b" roughness={0.5} />
      </group>
      <Box size={[0.24, 0.04, 0.005]} position={[0, -0.07, 0.162]} color="#d8cfb9" cast={false} />
    </group>
  );
};

/* ── Lounge corner ──────────────────────────────────────────────────────── */
export const Armchair = ({ fabricMap }) => (
  <group position={PLACEMENTS.armchair.pos} rotation={[0, Math.PI + 0.35, 0]}>
    {[
      [[0.78, 0.18, 0.74], [0, 0.32, 0]],
      [[0.78, 0.55, 0.16], [0, 0.6, -0.31]],
      [[0.14, 0.28, 0.72], [-0.33, 0.52, 0]],
      [[0.14, 0.28, 0.72], [0.33, 0.52, 0]],
      [[0.52, 0.12, 0.56], [0, 0.46, 0.06]],
    ].map(([args, p], i) => (
      <mesh key={i} position={p} castShadow receiveShadow>
        <boxGeometry args={args} />
        <meshStandardMaterial map={fabricMap} color="#c9cfc3" roughness={0.95} />
      </mesh>
    ))}
    {[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([sx, sz]) => (
      <Cyl key={`${sx}${sz}`} r={0.018} rb={0.012} h={0.23} position={[sx * 0.32, 0.115, sz * 0.3]} color="#4b3424" roughness={0.5} />
    ))}
  </group>
);

export const FloorLamp = ({ night }) => (
  <group position={PLACEMENTS.floorLamp.pos}>
    <Cyl r={0.14} rb={0.15} h={0.03} position={[0, 0.015, 0]} {...METAL_DARK} />
    <Cyl r={0.012} h={1.5} position={[0, 0.77, 0]} {...METAL_DARK} />
    <mesh position={[0, 1.58, 0]} castShadow>
      <cylinderGeometry args={[0.16, 0.22, 0.26, 32, 1, true]} />
      <meshStandardMaterial color="#efe6d3" roughness={0.9} side={2} emissive="#ffcf8a" emissiveIntensity={night ? 0.9 : 0} />
    </mesh>
    {night && <pointLight position={[0, 1.5, 0]} intensity={4.5} distance={5.5} decay={1.7} color="#ffc483" />}
  </group>
);

export const SideTable = () => (
  <group position={PLACEMENTS.sideTable.pos}>
    <Cyl r={0.22} h={0.03} position={[0, 0.52, 0]} color="#e8e2d6" roughness={0.35} seg={36} />
    <Cyl r={0.025} h={0.5} position={[0, 0.26, 0]} {...METAL_DARK} />
    <Cyl r={0.15} h={0.02} position={[0, 0.01, 0]} {...METAL_DARK} />
    <Cyl r={0.04} h={0.09} position={[0.06, 0.58, 0.02]} color="#4f6b6a" roughness={0.3} />
    <Box size={[0.16, 0.025, 0.22]} position={[-0.06, 0.548, -0.02]} rotation={[0, 0.5, 0]} color="#d9cbb0" roughness={0.8} />
  </group>
);

export const Plant = () => {
  const leaves = useMemo(() => Array.from({ length: 9 }, (_, i) => ({ a: (i / 9) * Math.PI * 2, t: 0.5 + (i % 3) * 0.18, h: 0.55 + (i % 4) * 0.12 })), []);
  return (
    <group position={PLACEMENTS.plant.pos}>
      <Cyl r={0.2} rb={0.16} h={0.36} position={[0, 0.18, 0]} color="#d9cdb8" roughness={0.85} />
      <Cyl r={0.19} h={0.02} position={[0, 0.35, 0]} color="#3b2a1e" roughness={1} />
      {leaves.map(({ a, t, h }, i) => (
        <group key={i} position={[0, 0.36, 0]} rotation={[0, a, 0]}>
          <mesh position={[0, h * 0.55, 0.12]} rotation={[t, 0, 0]} scale={[0.09, h * 0.5, 0.012]} castShadow>
            <sphereGeometry args={[1, 12, 10]} />
            <meshStandardMaterial color={i % 2 ? "#4d6b45" : "#5f7f52"} roughness={0.7} />
          </mesh>
        </group>
      ))}
    </group>
  );
};
