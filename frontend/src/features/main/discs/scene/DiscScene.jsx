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
const DiscScene = ({ tracks, centered, stage, accent, onSelect, active }) => {
  const r = Math.ceil(LAYOUT.windowRadius);
  const from = Math.max(0, centered - r);
  const to = Math.min(tracks.length - 1, centered + r);
  const visible = [];
  for (let i = from; i <= to; i += 1) visible.push(i);

  return (
    <Canvas
      className="dh-canvas"
      camera={{ position: [0, 0, 9], fov: 30, near: 0.1, far: 60 }}
      dpr={[1, 1.8]}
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
        <Disc key={tracks[i].key} track={tracks[i]} index={i} stage={stage} onSelect={onSelect} />
      ))}
    </Canvas>
  );
};

export default DiscScene;
