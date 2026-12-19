import { useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { RoundedBox } from "@react-three/drei";
import { ToonMat, Ink, usePalette } from "./toon.jsx";
import { useScene } from "./sceneContext.js";
import {
  useSvgTexture, memphisWallSVG, terrazzoSVG, synthwaveSVG, posterSVG, rugSVG, cassetteSVG,
} from "./svgTextures.js";

/**
 * Room — the 80s Memphis bedroom-studio around the desk.
 * Two walls + floor form an isometric "diorama corner"; the open sides fade
 * into fog that matches the background colour, so no void is ever visible.
 */
export const FLOOR_Y = -3.4;
const BACK_Z = -5;
const LEFT_X = -7.5;
const WALL_H = 13;
const SPAN = 40;

const Wall = ({ position, rotation, color, map }) => (
  <mesh position={position} rotation={rotation} receiveShadow>
    <planeGeometry args={[SPAN, WALL_H]} />
    <ToonMat color={color} map={map} />
  </mesh>
);

/* ── Window with synthwave view ─────────────────────────────────────────── */
const Window = ({ night }) => {
  const p = usePalette();
  const view = useSvgTexture(synthwaveSVG(night), 512, 340);
  const W = 4.4;
  const H = 2.9;
  const frame = [
    [[W + 0.3, 0.18, 0.2], [0, H / 2 + 0.06, 0]],
    [[W + 0.5, 0.22, 0.42], [0, -H / 2 - 0.08, 0.1]],
    [[0.18, H, 0.2], [-W / 2 - 0.06, 0, 0]],
    [[0.18, H, 0.2], [W / 2 + 0.06, 0, 0]],
    [[0.12, H, 0.14], [0, 0, 0]],
    [[W, 0.1, 0.14], [0, 0.35, 0]],
  ];
  return (
    <group position={[1.8, 3.3, BACK_Z + 0.02]}>
      <mesh position={[0, 0, -0.01]}>
        <planeGeometry args={[W, H]} />
        <meshBasicMaterial map={view} toneMapped={false} />
      </mesh>
      {frame.map(([args, pos], i) => (
        <RoundedBox key={i} args={args} radius={0.03} smoothness={2} position={pos} castShadow>
          <ToonMat color={p.lamp} />
          <Ink thickness={0.02} />
        </RoundedBox>
      ))}
      {/* Venetian blind, half-drawn */}
      <group position={[0, H / 2 - 0.42, 0.12]}>
        {Array.from({ length: 6 }, (_, i) => (
          <mesh key={i} position={[0, -i * 0.11, 0]} rotation={[0.5, 0, 0]}>
            <boxGeometry args={[W, 0.08, 0.01]} />
            <ToonMat color={p.accentB} />
          </mesh>
        ))}
      </group>
    </group>
  );
};

/* ── Neon squiggle sign (glows at night) ───────────────────────────────── */
const Neon = ({ night }) => {
  const p = usePalette();
  const { live } = useScene();
  const glow = useRef();
  const geo = useMemo(() => {
    const pts = [];
    for (let i = 0; i <= 10; i += 1) pts.push(new THREE.Vector3(i * 0.32 - 1.6, (i % 2 ? 0.28 : -0.28) + Math.sin(i) * 0.05, 0));
    return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 120, 0.05, 8);
  }, []);
  const halo = useMemo(() => new THREE.TubeGeometry(geo.parameters.path, 120, 0.16, 8), [geo]);

  useFrame((state) => {
    if (!glow.current) return;
    const { isPlaying, beat, reduced } = live.current;
    const flicker = reduced ? 1 : 0.85 + Math.sin(state.clock.elapsedTime * 11) * 0.03;
    glow.current.material.opacity = (night ? 0.28 : 0.1) * flicker + (isPlaying && !reduced ? beat * 0.12 : 0);
  });

  return (
    <group position={[-4.2, 4.6, BACK_Z + 0.08]}>
      <mesh geometry={geo}>
        <meshBasicMaterial color={night ? p.neon : p.accentA} toneMapped={false} />
      </mesh>
      <mesh ref={glow} geometry={halo}>
        <meshBasicMaterial color={p.neon} transparent opacity={0.2} depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} />
      </mesh>
      {night && <pointLight position={[0, 0, 0.8]} color={p.neon} intensity={6} distance={6} decay={1.8} />}
    </group>
  );
};

/* ── Cassette stack on the desk ─────────────────────────────────────────── */
const Cassettes = ({ position }) => {
  const p = usePalette();
  const looks = [
    { shell: p.accentD, label: p.label },
    { shell: p.accentA, label: p.accentC },
    { shell: p.rubber, label: p.accentB },
  ];
  const tex = [
    useSvgTexture(cassetteSVG({ ...looks[0], ink: p.ink }), 256, 160),
    useSvgTexture(cassetteSVG({ ...looks[1], ink: p.ink }), 256, 160),
    useSvgTexture(cassetteSVG({ ...looks[2], ink: p.ink }), 256, 160),
  ];
  return (
    <group position={position}>
      {looks.map((l, i) => (
        <group key={i} position={[(i % 2) * 0.06, 0.07 + i * 0.13, 0]} rotation={[0, i * 0.22 - 0.2, 0]}>
          <mesh castShadow>
            <boxGeometry args={[0.8, 0.12, 0.5]} />
            <ToonMat color={l.shell} />
            <Ink thickness={0.01} />
          </mesh>
          <mesh position={[0, 0.061, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <planeGeometry args={[0.78, 0.48]} />
            <meshBasicMaterial map={tex[i]} toneMapped={false} />
          </mesh>
        </group>
      ))}
    </group>
  );
};

/* ═══════════════════════════════════════════════════════════════════════ */
const Room = ({ night }) => {
  const p = usePalette();
  const pal = { ink: p.ink, a: p.accentA, b: p.accentB, c: p.accentC };
  const wallTex = useSvgTexture(memphisWallSVG({ bg: p.wall, ...pal }), 256, 256, SPAN / 3, WALL_H / 3);
  const sideTex = useSvgTexture(memphisWallSVG({ bg: p.wallSide, ...pal }), 256, 256, SPAN / 3, WALL_H / 3);
  const floorTex = useSvgTexture(
    terrazzoSVG({ bg: p.floor, chips: [p.accentA, p.accentB, p.accentC, p.accentD, p.ink], ink: p.ink }),
    256, 256, SPAN / 4, SPAN / 4,
  );
  const posterTex = useSvgTexture(posterSVG({ bg: p.label, ...pal }), 300, 420);
  const rugTex = useSvgTexture(rugSVG({ a: p.accentD, b: p.accentC, c: p.accentA, ink: p.ink }), 512);

  const wallMid = WALL_H / 2 + FLOOR_Y;

  return (
    <group>
      {/* Floor */}
      <mesh position={[LEFT_X + SPAN / 2, FLOOR_Y, BACK_Z + SPAN / 2]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[SPAN, SPAN]} />
        <ToonMat color="#ffffff" map={floorTex} />
      </mesh>

      {/* Walls */}
      <Wall position={[LEFT_X + SPAN / 2, wallMid, BACK_Z]} rotation={[0, 0, 0]} color="#ffffff" map={wallTex} />
      <Wall position={[LEFT_X, wallMid, BACK_Z + SPAN / 2]} rotation={[0, Math.PI / 2, 0]} color="#ffffff" map={sideTex} />

      {/* Baseboards + corner trim */}
      <mesh position={[LEFT_X + SPAN / 2, FLOOR_Y + 0.2, BACK_Z + 0.06]}>
        <boxGeometry args={[SPAN, 0.4, 0.12]} />
        <ToonMat color={p.trim} />
        <Ink thickness={0.02} />
      </mesh>
      <mesh position={[LEFT_X + 0.06, FLOOR_Y + 0.2, BACK_Z + SPAN / 2]}>
        <boxGeometry args={[0.12, 0.4, SPAN]} />
        <ToonMat color={p.trim} />
        <Ink thickness={0.02} />
      </mesh>
      <mesh position={[LEFT_X + 0.05, wallMid, BACK_Z + 0.05]}>
        <boxGeometry args={[0.1, WALL_H, 0.1]} />
        <meshBasicMaterial color={p.ink} />
      </mesh>

      {/* Rug */}
      <mesh position={[0, FLOOR_Y + 0.012, 0.6]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <circleGeometry args={[5.2, 64]} />
        <ToonMat color="#ffffff" map={rugTex} />
      </mesh>

      <Window night={night} />
      <Neon night={night} />

      {/* Poster on the side wall */}
      <group position={[LEFT_X + 0.03, 3.0, -0.6]} rotation={[0, Math.PI / 2, -0.04]}>
        <mesh>
          <planeGeometry args={[2.1, 2.94]} />
          <meshBasicMaterial map={posterTex} toneMapped={false} />
        </mesh>
        {[[-0.9, 1.32], [0.9, 1.32]].map(([x, y]) => (
          <mesh key={x} position={[x, y, 0.03]}>
            <sphereGeometry args={[0.06, 10, 8]} />
            <ToonMat color={p.accentA} />
          </mesh>
        ))}
      </group>

      {/* Floating shelf with a tiny cactus and records */}
      <group position={[LEFT_X + 0.5, 2.2, 3.0]}>
        <RoundedBox args={[0.9, 0.12, 2.4]} radius={0.03} castShadow receiveShadow>
          <ToonMat color={p.accentC} />
          <Ink thickness={0.02} />
        </RoundedBox>
        <mesh position={[0.05, 0.3, -0.7]} castShadow>
          <cylinderGeometry args={[0.18, 0.14, 0.36, 16]} />
          <ToonMat color={p.accentA} />
          <Ink thickness={0.012} />
        </mesh>
        <mesh position={[0.05, 0.68, -0.7]} scale={[0.14, 0.32, 0.14]} castShadow>
          <sphereGeometry args={[1, 14, 10]} />
          <ToonMat color={p.leaf} />
          <Ink thickness={0.012} />
        </mesh>
        {[0.1, 0.35, 0.6].map((z, i) => (
          <mesh key={z} position={[0, 0.52, z]} rotation={[0.08 * (i - 1), 0, 0]} castShadow>
            <boxGeometry args={[0.8, 0.8, 0.04]} />
            <ToonMat color={p.sleeves[i + 2]} />
            <Ink thickness={0.008} />
          </mesh>
        ))}
      </group>

      <Cassettes position={[-1.25, 0, 2.2]} />
    </group>
  );
};

export default Room;
