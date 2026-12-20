import { memo, useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { loadArtwork } from "@shared/editorial/imageStore.js";
import {
  CARD,
  FLOOR_Y,
  arcTransform,
  filteredOutTransform,
  focusTransform,
  retreatTransform,
  signedOffset,
  tableTransform,
} from "../domain/galleryLayout.js";
import { getGalleryKit } from "./galleryKit.js";
import { createMonolithMaterial } from "./monolithShader.js";
import { getBackTexture, getFrontTexture } from "./projectTextures.js";

const BOSS_OFFSETS = [
  [-CARD.width * 0.42, CARD.height * 0.4],
  [CARD.width * 0.42, CARD.height * 0.4],
  [-CARD.width * 0.42, -CARD.height * 0.4],
  [CARD.width * 0.42, -CARD.height * 0.4],
];

/**
 * ProjectMonolith — photorealistic 3D Diasec Architectural Glass Monolith.
 *
 * Authentic physical construction:
 *   1. Recessed CNC brushed anodized-aluminum sub-frame (set *behind* glass)
 *   2. Full-bleed edge-to-edge archival print (optical Fresnel + 2.5D parallax)
 *   3. Beveled 3D crystal-clear acrylic slab catching bright studio rim light
 *   4. Back laser-engraved anodized aluminum exhibition dossier + 4 CNC bosses
 *   5. Grounded dynamic contact shadow on `FLOOR_Y` tracking elevation & flip
 */
const ProjectMonolith = ({
  project,
  index,
  visibleIndex,
  visibleCount,
  stage,
  accent,
  onSelect,
  onOpenPortal,
  onHoverChange,
}) => {
  const groupRef = useRef(null);
  const shadowRef = useRef(null);
  const hoveredRef = useRef(false);
  const hoverSmooth = useRef(0);
  const dimSmooth = useRef(0);
  const initDone = useRef(false);
  const enterDelay = useRef(Math.min(0.55, index * 0.055));
  const enterClock = useRef(0);
  const lastClickAt = useRef(0);

  const kit = useMemo(() => getGalleryKit(), []);

  const frontMat = useMemo(
    () => createMonolithMaterial(getFrontTexture(project, null), accent, CARD.width / CARD.height),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [project.id],
  );

  const backMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        map: getBackTexture(project, accent),
        roughness: 0.34,
        metalness: 0.52,
        roughnessMap: kit.metalMap,
        envMapIntensity: 1.05,
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [project.id],
  );

  const shadowMat = useMemo(() => kit.shadowMat.clone(), [kit]);
  const accentTarget = useMemo(() => new THREE.Color(accent), [accent]);

  // Load high-res cover artwork asynchronously via shared CORS-safe store
  useEffect(() => {
    let alive = true;
    const url = project.cover || project.thumb;
    if (!url) return undefined;
    loadArtwork(url).then(({ img }) => {
      if (!alive || !img) return;
      frontMat.uniforms.uMap.value = getFrontTexture(project, img);
      frontMat.needsUpdate = true;
    });
    return () => { alive = false; };
  }, [project, frontMat]);

  useEffect(() => {
    const tex = getBackTexture(project, accent);
    if (backMat.map !== tex) {
      backMat.map = tex;
      backMat.needsUpdate = true;
    }
  }, [project, accent, backMat]);

  useEffect(() => () => {
    frontMat.dispose();
    backMat.dispose();
    shadowMat.dispose();
  }, [frontMat, backMat, shadowMat]);

  useFrame((state, rawDt) => {
    const g = groupRef.current;
    if (!g) return;
    const dt = Math.min(rawDt, 1 / 20);
    const s = stage.current;

    enterClock.current += dt;
    const enterT = s.reduced ? 1 : Math.max(0, Math.min(1, (enterClock.current - enterDelay.current) / 0.85));
    const enterEase = 1 - (1 - enterT) ** 3;

    const isFilteredOut = visibleIndex < 0;
    const isFocused = s.focusedId === project.id;
    const anyFocused = s.focusedId != null;
    const isPortal = s.portalId === project.id;
    const isActive = !isFilteredOut && visibleIndex === s.centeredIndex;

    const targetHover = hoveredRef.current && !isFilteredOut && !isPortal ? 1 : 0;
    hoverSmooth.current = THREE.MathUtils.damp(hoverSmooth.current, targetHover, 7.5, dt);

    let target;
    let offset = 0;

    if (isFilteredOut) {
      target = filteredOutTransform(index + 1);
    } else if (isFocused) {
      target = focusTransform({
        k: s.k,
        flipped: s.flipped,
        pointerX: s.pointer.x,
        pointerY: s.pointer.y,
        dragX: s.inspectDrag?.x || 0,
        dragY: s.inspectDrag?.y || 0,
        reduced: s.reduced,
        portal: isPortal,
      });
    } else if (anyFocused) {
      const focusedVisIdx = s.focusedVisibleIndex ?? 0;
      offset = signedOffset(visibleIndex, focusedVisIdx, visibleCount);
      target = retreatTransform(offset, { k: s.k });
    } else if (s.mode === "table") {
      target = tableTransform(visibleIndex, visibleCount, {
        k: s.k,
        scrollShift: s.tableScroll || 0,
        hover: hoverSmooth.current,
        active: isActive,
      });
    } else {
      offset = signedOffset(visibleIndex, s.position.current, visibleCount);
      target = arcTransform(offset, {
        k: s.k,
        velocity: s.velocity.current,
        hover: hoverSmooth.current,
        reduced: s.reduced,
      });
    }

    const floatY = !s.reduced && !isPortal && (isFocused || isActive)
      ? Math.sin(state.clock.elapsedTime * 1.35 + index * 0.85) * 0.024
      : 0;

    if (!initDone.current) {
      initDone.current = true;
      g.position.set(target.x, target.y - (s.reduced ? 0 : 1.35), target.z - (s.reduced ? 0 : 1.1));
      g.rotation.set(target.rx + (s.reduced ? 0 : 0.16), target.ry, target.rz);
      g.scale.setScalar(Math.max(0.001, target.scale * (s.reduced ? 1 : 0.72)));
    }

    const speed = isPortal ? 9.5 : isFocused ? 7.2 : 5.8;
    const liftOffsetY = (1 - enterEase) * -1.05;

    g.position.x = THREE.MathUtils.damp(g.position.x, target.x, speed, dt);
    g.position.y = THREE.MathUtils.damp(g.position.y, target.y + floatY + liftOffsetY, speed, dt);
    g.position.z = THREE.MathUtils.damp(g.position.z, target.z, speed, dt);

    g.rotation.x = THREE.MathUtils.damp(g.rotation.x, target.rx, speed, dt);
    g.rotation.y = THREE.MathUtils.damp(g.rotation.y, target.ry, isFocused ? 6.2 : speed, dt);
    g.rotation.z = THREE.MathUtils.damp(g.rotation.z, target.rz, speed, dt);

    const targetScale = Math.max(0.001, target.scale * (0.78 + 0.22 * enterEase));
    const nextScale = THREE.MathUtils.damp(g.scale.x, targetScale, speed, dt);
    g.scale.setScalar(nextScale);

    const visibleNow = nextScale > 0.02 && (!anyFocused || isFocused || Math.abs(offset) < 4.5);
    g.visible = visibleNow;

    // Grounded gallery contact shadow follows monolith X/Z & softens with height/angle
    const sh = shadowRef.current;
    if (sh) {
      const showShadow = visibleNow && s.mode === "arc" && !isPortal;
      sh.visible = showShadow;
      if (showShadow) {
        sh.position.set(g.position.x, FLOOR_Y, g.position.z);
        sh.rotation.y = g.rotation.y;
        const heightDelta = Math.max(0, g.position.y - FLOOR_Y - CARD.height * 0.45);
        const spread = nextScale * (1 + heightDelta * 0.16);
        sh.scale.set(spread, 1, spread * (0.85 + Math.abs(Math.sin(g.rotation.y)) * 0.2));
        const baseOp = isFocused ? 0.44 : Math.max(0.06, 0.52 - Math.abs(offset) * 0.12 - heightDelta * 0.15);
        shadowMat.opacity = baseOp * enterEase;
      }
    }

    // Update Diasec optical shader uniforms
    dimSmooth.current = THREE.MathUtils.damp(dimSmooth.current, target.dim, 6, dt);
    frontMat.uniforms.uDim.value = dimSmooth.current;
    frontMat.uniforms.uHover.value = hoverSmooth.current + (isFocused ? 0.3 : 0);
    frontMat.uniforms.uVelocity.value = s.velocity.current;
    frontMat.uniforms.uAccent.value.lerp(accentTarget, Math.min(1, dt * 5));

    const px = isFocused || isActive || hoverSmooth.current > 0.05 ? s.pointer.x : 0;
    const py = isFocused || isActive || hoverSmooth.current > 0.05 ? s.pointer.y : 0;
    frontMat.uniforms.uParallax.value.x = THREE.MathUtils.damp(frontMat.uniforms.uParallax.value.x, px + offset * 0.12, 6, dt);
    frontMat.uniforms.uParallax.value.y = THREE.MathUtils.damp(frontMat.uniforms.uParallax.value.y, py, 6, dt);
  });

  const handlePointerOver = (e) => {
    e.stopPropagation();
    if (visibleIndex < 0) return;
    hoveredRef.current = true;
    onHoverChange?.(project);
  };

  const handlePointerOut = (e) => {
    e.stopPropagation();
    hoveredRef.current = false;
    onHoverChange?.(null);
  };

  const handleClick = (e) => {
    e.stopPropagation();
    if (visibleIndex < 0) return;
    if (stage.current.justDragged) return;
    const now = performance.now();
    if (now - lastClickAt.current < 320 && stage.current.focusedId === project.id) {
      lastClickAt.current = 0;
      onOpenPortal?.(project);
      return;
    }
    lastClickAt.current = now;
    onSelect?.(project, visibleIndex);
  };

  return (
    <>
      <group
        ref={groupRef}
        onPointerOver={handlePointerOver}
        onPointerOut={handlePointerOut}
        onClick={handleClick}
      >
        {/* 1. Rear brushed anodized-aluminum sub-frame (spans z: -0.056 .. 0.000) */}
        <mesh geometry={kit.chassis} material={kit.chassisMat} position={[0, 0, -0.028]} />

        {/* 2. Full-bleed edge-to-edge archival print core (cleanly in front at z: +0.004) */}
        <mesh geometry={kit.frontArt} material={frontMat} position={[0, 0, 0.004]} renderOrder={1} />

        {/* 3. Physical 3D beveled crystal-clear Diasec acrylic slab (spans z: +0.007 .. +0.041) */}
        <mesh geometry={kit.acrylicSlab} material={kit.acrylicMat} position={[0, 0, 0.024]} renderOrder={2} />

        {/* 4. Rear laser-engraved architectural exhibition dossier plate (behind chassis at z: -0.060) */}
        <mesh geometry={kit.backPlate} material={backMat} position={[0, 0, -0.06]} />

        {/* 5. Four CNC machined aluminum gallery wall-mount bosses on the back */}
        {BOSS_OFFSETS.map(([bx, by], i) => (
          <mesh
            key={i}
            geometry={kit.bossGeo}
            material={kit.bossMat}
            position={[bx, by, -0.064]}
          />
        ))}
      </group>

      {/* 6. Soft grounded gallery contact shadow */}
      <mesh ref={shadowRef} geometry={kit.shadowGeo} material={shadowMat} />
    </>
  );
};

export default memo(ProjectMonolith);
