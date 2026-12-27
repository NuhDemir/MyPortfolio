import { memo, useEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import gsap from "gsap";
import { discPose } from "../domain/layout.js";
import { loadArtwork } from "@shared/editorial/imageStore.js";
import { buildDiscTexture, platterShadowTexture } from "./discTexture.js";
import { getDiscKit, makeFrontMaterial, makeProgressArcMaterial, makeSheenMaterial } from "./discKit.js";

const RPM_33 = (33.3 * Math.PI * 2) / 60; // rad/s of a 33⅓ record

/**
 * Disc — one pressed CD/record. Reads shared refs every frame (zero React
 * re-renders while animating):
 *   - zero-leak materials (created once, colors lerped in-place)
 *   - 3D pointer parallax & scroll velocity momentum tilt
 *   - magnetic neighbor spread & shadow bloom on hover
 *   - anisotropic specular sheen sweep
 *   - 360° platter playback progress arc + audio-synced subtle pulse
 *   - authentic turntable spin-up / spin-down inertia
 */
const Disc = ({ track, index, stage, accent, deep, compact, onSelect, onHoverChange }) => {
  const kit = getDiscKit(compact);
  const gl = useThree((s) => s.gl);
  const group = useRef(null);
  const spinner = useRef(null);
  const platter = useRef(null);
  const rim = useRef(null);
  const progressMesh = useRef(null);
  const shadow = useRef(null);
  const anim = useRef({ hover: 0, hoverTarget: 0, press: 1, spinVel: 0, enter: stage.current.warm ? 0 : 1, velTilt: 0, spread: 0, clock: 0 });
  const targetColors = useRef({ accent: new THREE.Color(accent), deep: new THREE.Color(deep) });

  useEffect(() => {
    targetColors.current.accent.set(accent);
    targetColors.current.deep.set(deep);
  }, [accent, deep]);

  // Materials created ONCE per disc mount — never destroyed on track scroll (zero GPU stall).
  const front = useMemo(makeFrontMaterial, []);
  const sheenMat = useMemo(makeSheenMaterial, []);
  const progressMat = useMemo(makeProgressArcMaterial, []);
  const platterMat = useMemo(
    () => new THREE.MeshStandardMaterial({ color: "#1c1a19", roughness: 0.9, metalness: 0, transparent: true, opacity: 0 }),
    [],
  );
  const rimMat = useMemo(
    () => new THREE.MeshBasicMaterial({ color: "#ff7a45", transparent: true, opacity: 0, depthWrite: false }),
    [],
  );
  const shadowMat = useMemo(
    () => new THREE.MeshBasicMaterial({ map: platterShadowTexture(), transparent: true, opacity: 0, depthWrite: false }),
    [],
  );
  useEffect(() => () => {
    front.dispose();
    sheenMat.dispose();
    progressMat.dispose();
    platterMat.dispose();
    rimMat.dispose();
    shadowMat.dispose();
  }, [front, sheenMat, progressMat, platterMat, rimMat, shadowMat]);

  // Printed face: placeholder first, decoded cover art immediately when ready.
  useEffect(() => {
    let alive = true;
    const aniso = Math.min(8, gl.capabilities.getMaxAnisotropy());
    front.map = buildDiscTexture(null, track, aniso);
    front.needsUpdate = true;
    if (track.art) {
      loadArtwork(track.art).then(({ img }) => {
        if (!alive || !img) return;
        front.map = buildDiscTexture(img, track, aniso);
        front.needsUpdate = true;
      });
    }
    return () => { alive = false; };
  }, [track, front, gl]);

  // Keep cover artwork upright with a tiny organic variance so covers stay legible & proportional.
  const baseAngle = useMemo(() => ((index % 3) - 1) * 0.04, [index]);
  useEffect(() => { if (spinner.current) spinner.current.rotation.z = baseAngle; }, [baseAngle]);

  // Opening entrance: discs rise onto the wheel, staggered outward from the apex.
  useEffect(() => {
    const a = anim.current;
    const s = stage.current;
    const n = Math.max(1, s.count || 0);
    let off = index - (s.position?.current ?? 0);
    off = ((off % n) + n) % n;
    if (off > n / 2) off -= n;
    const tween = gsap.to(a, {
      enter: 1,
      duration: s.reduced ? 0.01 : 1.15,
      delay: 0.12 + Math.min(3, Math.abs(off)) * 0.075,
      ease: "power3.out",
    });
    return () => { tween.kill(); };
  }, [index, stage]);

  useFrame((_, rawDt) => {
    const g = group.current;
    if (!g) return;
    const dt = Math.min(rawDt, 1 / 20);
    const s = stage.current;
    const a = anim.current;
    a.clock += dt;

    const focused = s.focusedIndex === index;
    const f = s.focus.value;
    const n = Math.max(1, s.count || 0);
    let d = index - s.position.current;
    d = ((d % n) + n) % n;
    if (d > n / 2) d -= n;
    const p = discPose(d, f, focused, s.k);

    // Magnetic neighbor spread: when an adjacent disc is hovered in browse mode, step gently aside.
    let spreadTarget = 0;
    if (f < 0.1 && s.hoveredIndex != null && s.hoveredIndex !== index) {
      let hd = index - s.hoveredIndex;
      hd = ((hd % n) + n) % n;
      if (hd > n / 2) hd -= n;
      if (Math.abs(hd) <= 1.5) spreadTarget = Math.sign(hd) * 0.16;
    }
    a.spread = THREE.MathUtils.damp(a.spread, spreadTarget, 7, dt);

    // Scroll velocity momentum tilt (spring damped).
    const rawVel = s.velocity?.current ?? 0;
    const clampedVel = THREE.MathUtils.clamp(rawVel, -3.5, 3.5);
    a.velTilt = THREE.MathUtils.damp(a.velTilt, s.reduced ? 0 : clampedVel * 0.11 * (1 - f), 8, dt);

    // Smooth pointer parallax on the prominent/focused disc.
    const ptr = s.pointer || { x: 0, y: 0 };
    const parallaxStrength = s.reduced ? 0 : focused ? 0.14 : Math.max(0, 1 - Math.abs(d)) * 0.11;
    const px = ptr.x * parallaxStrength;
    const py = ptr.y * parallaxStrength;

    a.hover = THREE.MathUtils.damp(a.hover, a.hoverTarget, 9, dt);
    const lift = a.hover * (focused ? 0.05 : 0.24);
    const e = a.enter;

    // Rack focus depth: non-focused discs recede smoothly when focus deepens.
    const rackZ = !focused && f > 0.01 ? -0.45 * f : 0;
    const rackScale = !focused && f > 0.01 ? 1 - 0.12 * f : 1;

    g.position.set(
      p.x + a.spread + px * 0.28,
      p.y + a.hover * 0.05 + py * 0.18 - (1 - e) * (1.1 + 0.45 * Math.abs(d)),
      p.z + lift + rackZ - (1 - e) * 0.6,
    );
    g.rotation.set(
      p.rx + a.hover * 0.09 - py * 0.9 - Math.abs(a.velTilt) * 0.28 - (1 - e) * 0.5,
      p.ry + px * 1.15 - a.velTilt,
      p.rz - a.velTilt * 0.22,
    );
    g.scale.setScalar(p.s * rackScale * a.press * (1 + a.hover * 0.032) * (0.35 + 0.65 * e));

    // Authentic turntable inertia: quick torque on play, silky friction coast-down on pause.
    const isActivelyPlaying = focused && s.playing;
    const target = isActivelyPlaying ? -RPM_33 * (s.reduced ? 0.25 : 0.62) : 0;
    const spinLambda = isActivelyPlaying ? 2.4 : 0.95;
    a.spinVel = THREE.MathUtils.damp(a.spinVel, target, spinLambda, dt);
    if (spinner.current) {
      if (Math.abs(a.spinVel) > 0.001) {
        spinner.current.rotation.z += a.spinVel * dt;
      } else if (!focused) {
        const cur = spinner.current.rotation.z;
        const delta = Math.atan2(Math.sin(baseAngle - cur), Math.cos(baseAngle - cur));
        spinner.current.rotation.z += delta * Math.min(1, dt * 2.5);
      }
    }

    // Smoothly interpolate palette colors in-place (zero material allocation).
    const colorStep = Math.min(1, dt * 4.5);
    platterMat.color.lerp(targetColors.current.deep, colorStep);
    rimMat.color.lerp(targetColors.current.accent, colorStep);
    sheenMat.uniforms.uAccent.value.lerp(targetColors.current.accent, colorStep);
    progressMat.uniforms.uColor.value.lerp(targetColors.current.accent, colorStep);

    // Anisotropic sheen angle follows pointer & spin.
    sheenMat.uniforms.uAngle.value = a.clock * 0.35 + ptr.x * 1.1 + (spinner.current?.rotation.z || 0) * 0.25;
    sheenMat.uniforms.uIntensity.value = s.reduced ? 0.04 : 0.075 + a.hover * 0.14 + (isActivelyPlaying ? 0.04 : 0);

    // Focus platter + 360° playback progress arc + subtle audio-synced pulse.
    const pf = focused ? f : 0;
    const pulse = isActivelyPlaying && !s.reduced ? (Math.sin(a.clock * 4.4) * 0.5 + 0.5) : 0;
    const dur = s.durationRef?.current || 0;
    const curTime = s.timeRef?.current || 0;
    const progress = dur > 0 ? Math.min(1, Math.max(0, curTime / dur)) : 0;

    platterMat.opacity = pf * 0.68;
    rimMat.opacity = pf * (0.36 + pulse * 0.24);
    progressMat.uniforms.uProgress.value = progress;
    progressMat.uniforms.uOpacity.value = pf;
    progressMat.uniforms.uPulse.value = pulse;

    // Shadow blooms gently on hover even in browse mode, and deepens under the focused platter.
    const shadowVis = Math.max(pf * 0.72, a.hover * 0.36 * (1 - f));
    shadowMat.opacity = shadowVis;
    if (shadow.current) {
      shadow.current.visible = shadowVis > 0.01;
      const shScale = 1 + a.hover * 0.12 + pf * 0.06;
      shadow.current.scale.setScalar(shScale);
    }
    if (platter.current) platter.current.visible = pf > 0.01;
    if (rim.current) rim.current.visible = pf > 0.01;
    if (progressMesh.current) progressMesh.current.visible = pf > 0.01;
  });

  const handleClick = (e) => {
    e.stopPropagation();
    const a = anim.current;
    gsap.timeline()
      .to(a, { press: 0.94, duration: 0.11, ease: "power2.out" })
      .to(a, { press: 1.018, duration: 0.24, ease: "power2.out" })
      .to(a, { press: 1, duration: 0.48, ease: "elastic.out(1, 0.5)" });
    onSelect(index);
  };
  const over = (e) => {
    e.stopPropagation();
    anim.current.hoverTarget = 1;
    stage.current.hoveredIndex = index;
    document.body.style.cursor = "pointer";
    onHoverChange?.(index);
  };
  const out = () => {
    anim.current.hoverTarget = 0;
    if (stage.current.hoveredIndex === index) stage.current.hoveredIndex = null;
    document.body.style.cursor = "";
    onHoverChange?.(null);
  };
  useEffect(() => () => { document.body.style.cursor = ""; }, []);

  return (
    <group ref={group}>
      <mesh ref={shadow} geometry={kit.geo.shadow} material={shadowMat} visible={false} renderOrder={-3} />
      <mesh ref={platter} geometry={kit.geo.platter} material={platterMat} visible={false} renderOrder={-2} />
      <mesh ref={rim} geometry={kit.geo.rim} material={rimMat} visible={false} renderOrder={-1} />
      <mesh ref={progressMesh} geometry={kit.geo.progressArc} material={progressMat} visible={false} renderOrder={-1} />
      <group ref={spinner}>
        <mesh geometry={kit.geo.front} material={front} />
        <mesh geometry={kit.geo.back} material={kit.mat.back} />
        <mesh geometry={kit.geo.edge} material={kit.mat.edge} />
        <mesh geometry={kit.geo.inner} material={kit.mat.edge} />
        <mesh geometry={kit.geo.matrixRing} material={kit.mat.matrix} />
        <mesh geometry={kit.geo.hubRing} material={kit.mat.hub} />
        <mesh geometry={kit.geo.sheen} material={sheenMat} renderOrder={2} />
      </group>
      <mesh
        geometry={kit.geo.hit}
        material={kit.mat.hit}
        onClick={handleClick}
        onPointerOver={over}
        onPointerOut={out}
      />
    </group>
  );
};

export default memo(Disc);
