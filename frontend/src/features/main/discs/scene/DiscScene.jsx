import { memo, useCallback, useEffect, useRef, useState } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Environment, Lightformer, PerformanceMonitor } from "@react-three/drei";
import * as THREE from "three";
import { LAYOUT, responsiveK } from "../domain/layout.js";
import Disc from "./Disc.jsx";

/** Keeps responsive factor + subtle camera pointer parallax in sync with zero re-renders. */
const StageRig = ({ stage, accent }) => {
  const { viewport, camera } = useThree();
  const accentLightRef = useRef(null);
  const rimLightRef = useRef(null);
  const targetColor = useRef(new THREE.Color(accent));

  useEffect(() => { stage.current.k = responsiveK(viewport.width); }, [viewport.width, stage]);
  useEffect(() => { targetColor.current.set(accent); }, [accent]);

  useFrame((_, rawDt) => {
    const dt = Math.min(rawDt, 1 / 20);
    const s = stage.current;
    const ptr = s.pointer || { x: 0, y: 0 };
    const tx = s.reduced ? 0 : ptr.x * 0.22;
    const ty = s.reduced ? 0 : ptr.y * 0.14;
    camera.position.x = THREE.MathUtils.damp(camera.position.x, tx, 4.5, dt);
    camera.position.y = THREE.MathUtils.damp(camera.position.y, ty, 4.5, dt);
    camera.lookAt(0, 0, 0);

    const step = Math.min(1, dt * 4);
    accentLightRef.current?.color.lerp(targetColor.current, step);
    rimLightRef.current?.color.lerp(targetColor.current, step);
  });

  return (
    <>
      <ambientLight intensity={0.38} />
      <directionalLight position={[3, 5, 6]} intensity={1.38} />
      <directionalLight ref={accentLightRef} position={[-4, -2, 3]} intensity={0.55} color={accent} />
      <pointLight ref={rimLightRef} position={[4.2, 1.8, 2.2]} intensity={2.2} distance={14} decay={2} color={accent} />
    </>
  );
};

/**
 * Gölgelendiricileri arka planda derletir, bitince döngüyü başlatır. İlk karede
 * eşzamanlı derleme ana iş parçacığını yaklaşık bir saniye kilitliyordu.
 */
const Warmup = ({ onReady }) => {
  const { gl, scene, camera } = useThree();
  useEffect(() => {
    let alive = true;
    const done = () => alive && onReady();
    gl.compileAsync(scene, camera).then(done, done);
    return () => {
      alive = false;
    };
  }, [gl, scene, camera, onReady]);
  return null;
};

/**
 * Fixed Studio PMREM Environment — baked ONCE at mount (never remounted on
 * track change), eliminating 256px cubemap regeneration frame drops.
 */
const Studio = memo(() => (
  <Environment resolution={256} frames={1}>
    <Lightformer form="rect" intensity={2.4} position={[0, 4, 3]} scale={[10, 2, 1]} color="#ffffff" />
    <Lightformer form="rect" intensity={1.25} position={[-5, 0, 2]} rotation-y={Math.PI / 2} scale={[8, 3, 1]} color="#f2f4ff" />
    <Lightformer form="rect" intensity={1.45} position={[5, 1, 1]} rotation-y={-Math.PI / 2} scale={[8, 2, 1]} color="#fff5ee" />
    <Lightformer form="ring" intensity={1.35} position={[0, -3, 4]} scale={3} color="#ffffff" />
    <Lightformer form="rect" intensity={0.55} position={[0, 0, -6]} scale={[14, 8, 1]} color="#e8eaef" />
  </Environment>
));
Studio.displayName = "Studio";

/**
 * DiscScene — the WebGL layer. Features:
 *   - Windowed wrapping render of visible discs only
 *   - Automatic render pause when tab is hidden (`visibilitychange`)
 *   - Adaptive DPR via PerformanceMonitor
 *   - WebGL context-lost / restored recovery
 */
const DiscScene = ({ tracks, centered, stage, accent, deep, onSelect, onHoverChange, onContextLost, onReady, active }) => {
  const [warm, setWarm] = useState(false);
  const handleWarm = useCallback(() => setWarm(true), []);
  // Afiş ancak sahne ilk karesini çizdikten sonra kalkar
  useEffect(() => {
    if (!warm) return undefined;
    let second = 0;
    const first = requestAnimationFrame(() => {
      second = requestAnimationFrame(() => {
        stage.current.warm = true;
        onReady?.(true);
      });
    });
    return () => {
      cancelAnimationFrame(first);
      cancelAnimationFrame(second);
    };
  }, [warm, stage, onReady]);
  const [compact, setCompact] = useState(() => (typeof window !== "undefined" ? window.innerWidth < 680 : false));
  const [dpr, setDpr] = useState(() => (compact ? 1.15 : 1.6));
  const [pageVisible, setPageVisible] = useState(() => (typeof document !== "undefined" ? !document.hidden : true));

  useEffect(() => {
    const onVis = () => setPageVisible(!document.hidden);
    const onResize = () => setCompact(window.innerWidth < 680);
    document.addEventListener("visibilitychange", onVis);
    window.addEventListener("resize", onResize, { passive: true });
    return () => {
      document.removeEventListener("visibilitychange", onVis);
      window.removeEventListener("resize", onResize);
    };
  }, []);

  const r = Math.ceil(compact ? 2.4 : LAYOUT.windowRadius);
  const n = tracks.length;
  const half = Math.min(r, n > 1 ? Math.floor((n - 1) / 2) : 0);
  const visible = [];
  for (let o = -half; o <= half; o += 1) visible.push(((centered + o) % n + n) % n);

  const shouldRender = active && pageVisible && warm;

  return (
    <Canvas
      className="dh-canvas"
      camera={{ position: [0, 0, 9], fov: 30, near: 0.1, far: 60 }}
      dpr={dpr}
      frameloop={shouldRender ? "always" : "never"}
      gl={{ antialias: !compact, alpha: true, powerPreference: "high-performance" }}
      onCreated={({ gl }) => {
        gl.debug.checkShaderErrors = import.meta.env.DEV; // durum sorgusu derlemeyi bekletir
        gl.toneMapping = THREE.ACESFilmicToneMapping;
        gl.toneMappingExposure = 0.94;
        const canvas = gl.domElement;
        const handleLost = (e) => {
          e.preventDefault();
          onContextLost?.(true);
        };
        const handleRestored = () => onContextLost?.(false);
        canvas.addEventListener("webglcontextlost", handleLost, false);
        canvas.addEventListener("webglcontextrestored", handleRestored, false);
      }}
    >
      <PerformanceMonitor
        onDecline={() => setDpr((d) => Math.max(0.85, Number((d - 0.25).toFixed(2))))}
        onIncline={() => setDpr((d) => Math.min(compact ? 1.25 : 1.75, Number((d + 0.15).toFixed(2))))}
      />
      <StageRig stage={stage} accent={accent} />
      <Studio />
      {visible.map((i) => (
        <Disc
          key={tracks[i].key}
          track={tracks[i]}
          index={i}
          stage={stage}
          accent={accent}
          deep={deep}
          compact={compact}
          onSelect={onSelect}
          onHoverChange={onHoverChange}
        />
      ))}
      <Warmup onReady={handleWarm} />
    </Canvas>
  );
};

export default memo(DiscScene);
