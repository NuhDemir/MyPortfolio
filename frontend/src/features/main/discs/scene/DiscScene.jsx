import { useEffect } from "react";
import { Canvas, useThree } from "@react-three/fiber";
import { Environment, Lightformer } from "@react-three/drei";
import * as THREE from "three";
import { LAYOUT, responsiveK } from "../domain/layout.js";
import Disc from "./Disc.jsx";

/** Keeps the responsive factor in the stage ref (viewport = world units at z = 0). */
const Responsive = ({ stage }) => {
  const width = useThree((s) => s.viewport.width);
  useEffect(() => { stage.current.k = responsiveK(width); }, [width, stage]);
  return null;
};

/**
 * Studio lighting built from Lightformers (no HDR download). One strip takes
 * the palette accent so the clear-coat reflections carry the cover's colour.
 */
const Studio = ({ accent }) => (
  <Environment resolution={256} frames={1} key={accent}>
    <Lightformer form="rect" intensity={2.4} position={[0, 4, 3]} scale={[10, 2, 1]} color="#ffffff" />
    <Lightformer form="rect" intensity={1.2} position={[-5, 0, 2]} rotation-y={Math.PI / 2} scale={[8, 3, 1]} color="#f2f4ff" />
    <Lightformer form="rect" intensity={1.6} position={[5, 1, 1]} rotation-y={-Math.PI / 2} scale={[8, 2, 1]} color={accent} />
    <Lightformer form="ring" intensity={1.4} position={[0, -3, 4]} scale={3} color="#ffffff" />
    <Lightformer form="rect" intensity={0.6} position={[0, 0, -6]} scale={[14, 8, 1]} color={accent} />
  </Environment>
);

/**
 * DiscScene — the WebGL layer. Renders only the discs near the scroll
 * position (windowed), everything else is pure layout math in each disc.
 */
const DiscScene = ({ tracks, centered, stage, accent, deep, onSelect, active }) => {
  // Light mode on narrow screens: fewer discs rendered, lower pixel ratio.
  const compact = typeof window !== "undefined" && window.innerWidth < 640;
  const r = Math.ceil(compact ? 2.4 : LAYOUT.windowRadius);
  const n = tracks.length;
  // Windowed render that wraps: offsets around the apex, taken mod count,
  // so the wheel is seamless across the first ↔ last disc join.
  const half = Math.min(r, n > 1 ? Math.floor((n - 1) / 2) : 0);
  const visible = [];
  for (let o = -half; o <= half; o += 1) visible.push(((centered + o) % n + n) % n);

  return (
    <Canvas
      className="dh-canvas"
      camera={{ position: [0, 0, 9], fov: 30, near: 0.1, far: 60 }}
      dpr={compact ? [1, 1.25] : [1, 1.8]}
      frameloop={active ? "always" : "never"}
      gl={{ antialias: true, alpha: true, powerPreference: "high-performance" }}
      onCreated={({ gl }) => {
        gl.toneMapping = THREE.ACESFilmicToneMapping;
        gl.toneMappingExposure = 0.92;
      }}
    >
      <Responsive stage={stage} />
      <ambientLight intensity={0.35} />
      <directionalLight position={[3, 5, 6]} intensity={1.4} />
      <directionalLight position={[-4, -2, 3]} intensity={0.35} color={accent} />
      <Studio accent={accent} />
      {visible.map((i) => (
        <Disc key={tracks[i].key} track={tracks[i]} index={i} stage={stage} accent={accent} deep={deep} onSelect={onSelect} />
      ))}
    </Canvas>
  );
};

export default DiscScene;
