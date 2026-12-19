import { useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { useSvgTexture, vinylSVG, sheenSVG, labelSVG } from "../../../v3/scene/svgTextures.js";
import { useArtworkTexture } from "../../../v3/scene/useArtworkTexture.js";
import { PLACEMENTS } from "../../domain/layout.js";
import { walnut } from "../materials.js";
import { Box, Cyl } from "./parts.jsx";
import { METAL_BRUSHED, METAL_DARK } from "./finishes.js";

const RPM = (33.333 / 60) * Math.PI * 2;
const damp = (k, dt) => 1 - Math.exp(-k * dt);

/** Real-world proportions: plinth 45×35 cm, platter Ø30 cm. */
export const Turntable = ({ live, commands, artworkUrl, trackCount }) => {
  const spin = useRef();
  const arm = useRef();
  const speed = useRef(0);
  const armState = useRef({ yaw: 0, lift: 0.08 });

  const plinth = useMemo(() => walnut(true), []);
  const vinyl = useSvgTexture(vinylSVG(trackCount), 512);
  const sheen = useSvgTexture(sheenSVG(), 512);
  const fallback = useSvgTexture(labelSVG("#efe9dd", "#2a2622"), 256);
  const art = useArtworkTexture(artworkUrl);

  useFrame((_, dt) => {
    const { isPlaying, progress, reduced } = live.current;
    speed.current += ((isPlaying ? RPM : 0) - speed.current) * damp(isPlaying ? 1.5 : 2.2, dt);
    spin.current.rotation.y -= speed.current * dt;

    const a = armState.current;
    // 0.55 rad = outer groove (r≈13 cm), 0.85 rad = run-out next to the label (r≈6 cm)
    const target = isPlaying ? 0.55 + Math.min(1, progress) * 0.3 : 0;
    a.yaw += (target - a.yaw) * damp(reduced ? 12 : 2.6, dt);
    const seated = isPlaying && Math.abs(a.yaw - target) < 0.02;
    a.lift += ((seated ? 0 : 0.07) - a.lift) * damp(5, dt);
    arm.current.rotation.set(-a.lift, -a.yaw, 0, "YXZ");
  });

  return (
    <group>
      <mesh position={[0, 0.035, 0]} castShadow receiveShadow>
        <boxGeometry args={[0.45, 0.07, 0.35]} />
        <meshStandardMaterial map={plinth} roughness={0.45} />
      </mesh>
      {/* Platter + record (click toggles playback) */}
      <group position={[-0.06, 0.07, 0]} onClick={(e) => { e.stopPropagation(); if (e.delta <= 6) commands.toggle(); }}>
        <Cyl r={0.152} h={0.022} position={[0, 0.011, 0]} {...METAL_BRUSHED} seg={64} />
        <group ref={spin} position={[0, 0.024, 0]}>
          <Cyl r={0.15} h={0.003} position={[0, 0.0015, 0]} color="#111113" roughness={0.35} seg={64} />
          <mesh position={[0, 0.0032, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <circleGeometry args={[0.15, 64]} />
            <meshStandardMaterial map={vinyl} roughness={0.3} metalness={0.1} />
          </mesh>
          <mesh position={[0, 0.0034, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <circleGeometry args={[0.052, 48]} />
            <meshStandardMaterial map={art || fallback} roughness={0.7} />
          </mesh>
        </group>
        <mesh position={[0, 0.0285, 0]} rotation={[-Math.PI / 2, 0, 0.5]} raycast={() => null}>
          <circleGeometry args={[0.15, 48]} />
          <meshBasicMaterial map={sheen} transparent opacity={0.14} depthWrite={false} blending={THREE.AdditiveBlending} />
        </mesh>
        <Cyl r={0.004} h={0.02} position={[0, 0.035, 0]} {...METAL_BRUSHED} />
      </group>
      {/* Tonearm */}
      <group position={[0.16, 0.07, -0.11]}>
        <Cyl r={0.022} h={0.03} position={[0, 0.015, 0]} {...METAL_BRUSHED} />
        <group ref={arm} position={[0, 0.045, 0]}>
          <Cyl r={0.004} h={0.23} position={[0, 0, 0.115]} rotation={[Math.PI / 2, 0, 0]} {...METAL_BRUSHED} />
          <Cyl r={0.014} h={0.04} position={[0, 0, -0.03]} rotation={[Math.PI / 2, 0, 0]} {...METAL_DARK} />
          <Box size={[0.018, 0.012, 0.035]} position={[0, -0.01, 0.235]} {...METAL_DARK} />
        </group>
      </group>
      {/* Start button + LED */}
      <Cyl r={0.012} h={0.006} position={[-0.19, 0.073, 0.14]} color="#d8d5cf" roughness={0.4} />
      <mesh position={[0.19, 0.072, 0.14]}>
        <sphereGeometry args={[0.005, 10, 8]} />
        <meshStandardMaterial color="#ff6a3d" emissive="#ff6a3d" emissiveIntensity={2} />
      </mesh>
    </group>
  );
};

/** Bookshelf speaker with a woofer that breathes with the (synthetic) beat. */
const Speaker = ({ position, live }) => {
  const cone = useRef();
  const veneer = useMemo(() => walnut(false), []);
  useFrame(() => {
    const { isPlaying, beat, reduced } = live.current;
    cone.current.position.z = 0.101 + (isPlaying && !reduced ? beat * 0.004 : 0);
  });
  return (
    <group position={position}>
      <mesh position={[0, 0.16, 0]} castShadow receiveShadow>
        <boxGeometry args={[0.2, 0.32, 0.2]} />
        <meshStandardMaterial map={veneer} roughness={0.5} />
      </mesh>
      <Box size={[0.18, 0.3, 0.004]} position={[0, 0.16, 0.1]} color="#2b2a29" roughness={0.95} cast={false} />
      <group ref={cone} position={[0, 0.11, 0.101]}>
        <mesh rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.06, 0.06, 0.004, 32]} />
          <meshStandardMaterial color="#1a1a1a" roughness={0.6} />
        </mesh>
      </group>
      <Cyl r={0.022} h={0.004} position={[0, 0.25, 0.102]} rotation={[Math.PI / 2, 0, 0]} {...METAL_BRUSHED} />
    </group>
  );
};

const Console = ({ live, commands, artworkUrl, trackCount }) => {
  const veneer = useMemo(() => walnut(false), []);
  const { pos, size } = PLACEMENTS.console;
  const [w, h, d] = size;
  const body = h - 0.14;

  return (
    <group position={pos}>
      <mesh position={[0, 0.14 + body / 2, 0]} castShadow receiveShadow>
        <boxGeometry args={[w, body, d]} />
        <meshStandardMaterial map={veneer} roughness={0.45} />
      </mesh>
      {/* Slatted doors */}
      {Array.from({ length: 14 }, (_, i) => (
        <Box key={i} size={[0.012, body - 0.06, 0.012]} position={[-w / 2 + 0.12 + i * ((w - 0.24) / 13), 0.14 + body / 2, d / 2 + 0.006]} color="#4b3424" roughness={0.6} cast={false} />
      ))}
      {[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([sx, sz]) => (
        <Cyl key={`${sx}${sz}`} r={0.018} rb={0.012} h={0.14} position={[sx * (w / 2 - 0.08), 0.07, sz * (d / 2 - 0.06)]} color="#3a2a1d" roughness={0.5} />
      ))}
      <group position={[0, h, 0]}>
        <Turntable live={live} commands={commands} artworkUrl={artworkUrl} trackCount={trackCount} />
        <Speaker position={[-0.68, 0, 0]} live={live} />
        <Speaker position={[0.68, 0, 0]} live={live} />
        {/* A few records leaning against the speaker */}
        {[0, 1, 2].map((i) => (
          <Box key={i} size={[0.31, 0.31, 0.006]} position={[0.42 + i * 0.012, 0.155, -0.12 + i * 0.01]} rotation={[-0.08 - i * 0.04, 0, 0]} color={["#c46a4a", "#4f6b6a", "#d9c7a5"][i]} roughness={0.8} />
        ))}
      </group>
    </group>
  );
};

export default Console;
