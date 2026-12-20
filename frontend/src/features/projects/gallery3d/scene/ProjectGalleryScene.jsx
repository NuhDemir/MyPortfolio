import { memo, useEffect, useMemo, useRef, useState } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Environment, Lightformer, PerformanceMonitor } from "@react-three/drei";
import * as THREE from "three";
import { CAMERA, FLOOR_Y, responsiveK } from "../domain/galleryLayout.js";
import { getGalleryKit } from "./galleryKit.js";
import ProjectMonolith from "./ProjectMonolith.jsx";

/**
 * GalleryFloorAtmosphere — physical museum floor spotlight pool & delicate
 * drifting architectural dust motes so monoliths feel grounded in a real room.
 */
const GalleryFloorAtmosphere = memo(({ stage, accent, night }) => {
  const kit = useMemo(() => getGalleryKit(), []);
  const poolMatRef = useRef(null);
  const pointsRef = useRef(null);
  const targetColor = useRef(new THREE.Color(accent));

  useEffect(() => { targetColor.current.set(accent); }, [accent]);

  const motesGeo = useMemo(() => {
    const count = 42;
    const pos = new Float32Array(count * 3);
    for (let i = 0; i < count; i += 1) {
      pos[i * 3] = (Math.sin(i * 12.9898) * 0.5) * 14;
      pos[i * 3 + 1] = FLOOR_Y + 0.2 + ((i * 0.137) % 1) * 3.4;
      pos[i * 3 + 2] = -4.2 + ((i * 0.293) % 1) * 7.2;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    return g;
  }, []);

  useEffect(() => () => motesGeo.dispose(), [motesGeo]);

  useFrame((state, rawDt) => {
    const dt = Math.min(rawDt, 1 / 20);
    const s = stage.current;

    if (poolMatRef.current) {
      poolMatRef.current.color.lerp(targetColor.current, Math.min(1, dt * 3.5));
      const targetOp = s.mode === "arc" && !s.portalId ? (night ? 0.32 : 0.18) : 0.04;
      poolMatRef.current.opacity = THREE.MathUtils.damp(poolMatRef.current.opacity, targetOp, 4, dt);
    }

    if (pointsRef.current && !s.reduced) {
      pointsRef.current.rotation.y = Math.sin(state.clock.elapsedTime * 0.06) * 0.12;
      pointsRef.current.position.y = Math.sin(state.clock.elapsedTime * 0.28) * 0.08;
    }
  });

  return (
    <>
      <mesh geometry={kit.spotPoolGeo} position={[0, FLOOR_Y - 0.008, 0.35]}>
        <meshBasicMaterial
          ref={poolMatRef}
          map={kit.spotPoolMap}
          color={accent}
          transparent
          opacity={night ? 0.3 : 0.16}
          depthWrite={false}
          blending={THREE.AdditiveBlending}
        />
      </mesh>
      <points ref={pointsRef} geometry={motesGeo}>
        <pointsMaterial
          color={night ? "#e8ecf4" : "#3a3936"}
          size={0.022}
          transparent
          opacity={night ? 0.28 : 0.16}
          sizeAttenuation
          depthWrite={false}
        />
      </points>
    </>
  );
});
GalleryFloorAtmosphere.displayName = "GalleryFloorAtmosphere";

/**
 * ExhibitionRig — manages camera choreography across 4 states + responsive Z
 * framing on narrow viewports so monoliths never clip horizontally.
 */
const ExhibitionRig = ({ stage, accent, night }) => {
  const { viewport, camera, size } = useThree();
  const accentLightRef = useRef(null);
  const rimLightRef = useRef(null);
  const targetColor = useRef(new THREE.Color(accent));
  const lookAtVec = useRef(new THREE.Vector3(0, 0, 0));

  useEffect(() => {
    stage.current.k = responsiveK(viewport.width);
  }, [viewport.width, stage]);

  useEffect(() => {
    targetColor.current.set(accent);
  }, [accent]);

  useFrame((_, rawDt) => {
    const dt = Math.min(rawDt, 1 / 20);
    const s = stage.current;
    const ptr = s.pointer || { x: 0, y: 0 };

    // Extra camera breathing distance on narrow mobile aspect ratios
    const aspect = size.width / Math.max(1, size.height);
    const mobileZBoost = aspect < 0.85 ? 2.1 : aspect < 1.15 ? 0.9 : 0;

    let goalPos;
    let goalLook;
    let parallaxAmt = 0.2;

    if (s.portalId) {
      goalPos = CAMERA.portal.pos;
      goalLook = CAMERA.portal.look;
      parallaxAmt = 0;
    } else if (s.focusedId) {
      goalPos = [CAMERA.focus.pos[0], CAMERA.focus.pos[1], CAMERA.focus.pos[2] + mobileZBoost * 0.75];
      goalLook = CAMERA.focus.look;
      parallaxAmt = 0.12;
    } else if (s.mode === "table") {
      goalPos = [CAMERA.table.pos[0], CAMERA.table.pos[1], CAMERA.table.pos[2] + mobileZBoost * 0.9];
      goalLook = CAMERA.table.look;
      parallaxAmt = 0.28;
    } else {
      goalPos = [CAMERA.arc.pos[0], CAMERA.arc.pos[1], CAMERA.arc.pos[2] + mobileZBoost];
      goalLook = CAMERA.arc.look;
      parallaxAmt = 0.2;
    }

    const px = s.reduced ? 0 : ptr.x * parallaxAmt;
    const py = s.reduced ? 0 : ptr.y * parallaxAmt * 0.6;
    const speed = s.portalId ? 8.5 : 4.4;

    camera.position.x = THREE.MathUtils.damp(camera.position.x, goalPos[0] + px, speed, dt);
    camera.position.y = THREE.MathUtils.damp(camera.position.y, goalPos[1] + py, speed, dt);
    camera.position.z = THREE.MathUtils.damp(camera.position.z, goalPos[2], speed, dt);

    lookAtVec.current.x = THREE.MathUtils.damp(lookAtVec.current.x, goalLook[0], speed, dt);
    lookAtVec.current.y = THREE.MathUtils.damp(lookAtVec.current.y, goalLook[1], speed, dt);
    lookAtVec.current.z = THREE.MathUtils.damp(lookAtVec.current.z, goalLook[2], speed, dt);
    camera.lookAt(lookAtVec.current);

    const lerpStep = Math.min(1, dt * 4);
    accentLightRef.current?.color.lerp(targetColor.current, lerpStep);
    rimLightRef.current?.color.lerp(targetColor.current, lerpStep);
  });

  return (
    <>
      <ambientLight intensity={night ? 0.45 : 0.68} />
      <directionalLight position={[3.2, 6.5, 7.2]} intensity={night ? 1.55 : 1.75} color="#fffdf9" />
      <directionalLight ref={accentLightRef} position={[-5.5, -1.8, 3.8]} intensity={0.62} color={accent} />
      <pointLight ref={rimLightRef} position={[4.8, 2.8, 3.2]} intensity={2.4} distance={18} decay={2} color={accent} />
    </>
  );
};

/** Fixed Museum Studio PMREM Environment baked ONCE at mount. */
const GalleryStudio = memo(() => (
  <Environment resolution={256} frames={1}>
    <Lightformer form="rect" intensity={2.9} position={[0, 5.5, 3.8]} scale={[13, 2, 1]} color="#ffffff" />
    <Lightformer form="rect" intensity={1.4} position={[-6.5, 1.2, 2.5]} rotation-y={Math.PI / 2} scale={[10, 3, 1]} color="#edf2ff" />
    <Lightformer form="rect" intensity={1.55} position={[6.5, 1.6, 1.8]} rotation-y={-Math.PI / 2} scale={[10, 2.5, 1]} color="#fff5ec" />
    <Lightformer form="ring" intensity={1.15} position={[0, -3.5, 4]} scale={4.2} color="#ffffff" />
    <Lightformer form="rect" intensity={0.55} position={[0, 0, -7.5]} scale={[16, 9, 1]} color="#e6e9f0" />
  </Environment>
));
GalleryStudio.displayName = "GalleryStudio";

/**
 * ProjectGalleryScene — WebGL exhibition canvas.
 * Renders all projects with live 3D filter transitions (excluded monoliths
 * glide smoothly into depth instead of popping out), adaptive DPR, automatic
 * tab-hidden pause, and WebGL context-lost recovery.
 */
const ProjectGalleryScene = ({
  projects,
  visibleIds,
  stage,
  accent,
  night,
  active = true,
  onSelect,
  onOpenPortal,
  onHoverChange,
  onBgClick,
  onContextLost,
}) => {
  const [compact, setCompact] = useState(() => (typeof window !== "undefined" ? window.innerWidth < 720 : false));
  const [dpr, setDpr] = useState(() => (compact ? 1.15 : 1.6));
  const [pageVisible, setPageVisible] = useState(() => (typeof document !== "undefined" ? !document.hidden : true));

  useEffect(() => {
    const onVis = () => setPageVisible(!document.hidden);
    const onResize = () => setCompact(window.innerWidth < 720);
    document.addEventListener("visibilitychange", onVis);
    window.addEventListener("resize", onResize, { passive: true });
    return () => {
      document.removeEventListener("visibilitychange", onVis);
      window.removeEventListener("resize", onResize);
    };
  }, []);

  const visibleIndexMap = useMemo(() => {
    const map = new Map();
    visibleIds.forEach((id, i) => map.set(id, i));
    return map;
  }, [visibleIds]);

  const shouldRender = active && pageVisible;

  return (
    <Canvas
      className="pg-canvas"
      camera={{ position: CAMERA.arc.pos, fov: CAMERA.arc.fov, near: 0.1, far: 65 }}
      dpr={dpr}
      frameloop={shouldRender ? "always" : "never"}
      gl={{ antialias: !compact, alpha: true, powerPreference: "high-performance" }}
      onPointerMissed={() => onBgClick?.()}
      onCreated={({ gl }) => {
        gl.toneMapping = THREE.ACESFilmicToneMapping;
        gl.toneMappingExposure = 0.98;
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
      <ExhibitionRig stage={stage} accent={accent} night={night} />
      <GalleryStudio />
      <GalleryFloorAtmosphere stage={stage} accent={accent} night={night} />
      {projects.map((p, i) => {
        const visIdx = visibleIndexMap.has(p.id) ? visibleIndexMap.get(p.id) : -1;
        return (
          <ProjectMonolith
            key={p.id}
            project={p}
            index={i}
            visibleIndex={visIdx}
            visibleCount={visibleIds.length}
            stage={stage}
            accent={accent}
            onSelect={onSelect}
            onOpenPortal={onOpenPortal}
            onHoverChange={onHoverChange}
          />
        );
      })}
    </Canvas>
  );
};

export default memo(ProjectGalleryScene);
