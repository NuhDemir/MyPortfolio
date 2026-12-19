import { memo, useEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import gsap from "gsap";
import { discPose } from "../domain/layout.js";
import { loadArtwork } from "@shared/editorial/imageStore.js";
import { buildDiscTexture, platterShadowTexture } from "./discTexture.js";
import { getDiscKit, makeFrontMaterial } from "./discKit.js";

const RPM_33 = (33.3 * Math.PI * 2) / 60; // rad/s of a 33⅓ record

/**
 * Disc — one pressed disc. Reads the shared `stage` ref every frame
 * (scroll position, focus progress, focused index, playback) and places
 * itself via the pure layout; never re-renders while animating.
 */
const Disc = ({ track, index, stage, onSelect }) => {
  const kit = getDiscKit();
  const gl = useThree((s) => s.gl);
  const group = useRef(null);
  const spinner = useRef(null);
  const platter = useRef(null);
  const shadow = useRef(null);
  const anim = useRef({ hover: 0, hoverTarget: 0, press: 1, spinVel: 0 });

  const front = useMemo(makeFrontMaterial, []);
  const platterMat = useMemo(() => new THREE.MeshStandardMaterial({ color: "#0d0d10", roughness: 0.85, metalness: 0.1, transparent: true, opacity: 0 }), []);
  const shadowMat = useMemo(() => new THREE.MeshBasicMaterial({ map: platterShadowTexture(), transparent: true, opacity: 0, depthWrite: false }), []);
  useEffect(() => () => { front.dispose(); platterMat.dispose(); shadowMat.dispose(); }, [front, platterMat, shadowMat]);

  // Printed face: placeholder first, cover art as soon as it is decoded.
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

  // Spread start angles so the row does not look cloned.
  const baseAngle = useMemo(() => (index * 2.399) % (Math.PI * 2), [index]);
  useEffect(() => { if (spinner.current) spinner.current.rotation.z = baseAngle; }, [baseAngle]);

  useFrame((_, rawDt) => {
    const g = group.current;
    if (!g) return;
    const dt = Math.min(rawDt, 1 / 20);
    const s = stage.current;
    const a = anim.current;
    const focused = s.focusedIndex === index;
    const f = s.focus.value;
    const d = index - s.position.current;
    const p = discPose(d, f, focused, s.k);

    a.hover = THREE.MathUtils.damp(a.hover, a.hoverTarget, 9, dt);
    const lift = a.hover * (focused ? 0.04 : 0.22);
    g.position.set(p.x, p.y + a.hover * 0.04, p.z + lift);
    g.rotation.set(p.rx + a.hover * 0.1, p.ry, p.rz);
    g.scale.setScalar(p.s * a.press * (1 + a.hover * 0.025));

    // Spin: 33⅓ while the focused disc plays, a lazy drift otherwise.
    const target = focused && s.playing ? -RPM_33 * (s.reduced ? 0.25 : 0.62) : focused ? 0 : -0.05;
    a.spinVel = THREE.MathUtils.damp(a.spinVel, target, focused && s.playing ? 1.6 : 3, dt);
    if (spinner.current) spinner.current.rotation.z += a.spinVel * dt;

    const pf = focused ? f : 0;
    platterMat.opacity = pf * 0.92;
    shadowMat.opacity = pf * 0.75;
    if (platter.current) platter.current.visible = pf > 0.01;
    if (shadow.current) shadow.current.visible = pf > 0.01;
  });

  const handleClick = (e) => {
    e.stopPropagation();
    const a = anim.current;
    gsap.timeline()
      .to(a, { press: 0.94, duration: 0.12, ease: "power2.out" })
      .to(a, { press: 1.015, duration: 0.26, ease: "power2.out" })
      .to(a, { press: 1, duration: 0.5, ease: "elastic.out(1, 0.5)" });
    onSelect(index);
  };
  const over = (e) => {
    e.stopPropagation();
    anim.current.hoverTarget = 1;
    document.body.style.cursor = "pointer";
  };
  const out = () => {
    anim.current.hoverTarget = 0;
    document.body.style.cursor = "";
  };
  useEffect(() => () => { document.body.style.cursor = ""; }, []);

  return (
    <group ref={group}>
      <mesh ref={shadow} geometry={kit.geo.shadow} material={shadowMat} visible={false} renderOrder={-2} />
      <mesh ref={platter} geometry={kit.geo.platter} material={platterMat} visible={false} renderOrder={-1} />
      <group ref={spinner}>
        <mesh geometry={kit.geo.front} material={front} />
        <mesh geometry={kit.geo.back} material={kit.mat.back} />
        <mesh geometry={kit.geo.edge} material={kit.mat.edge} />
        <mesh geometry={kit.geo.inner} material={kit.mat.edge} />
        <mesh geometry={kit.geo.matrixRing} material={kit.mat.matrix} />
        <mesh geometry={kit.geo.hubRing} material={kit.mat.hub} />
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
