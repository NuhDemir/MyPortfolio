import { useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { RoundedBox, useCursor } from "@react-three/drei";
import { ToonMat, Ink, usePalette } from "./toon.jsx";
import { useScene, damp } from "./sceneContext.js";
import { useSvgTexture, sleeveSVG, noteSVG } from "./svgTextures.js";
import { useArtworkTexture } from "./useArtworkTexture.js";

/* ── Desk ───────────────────────────────────────────────────────────────── */
export const Desk = () => {
  const p = usePalette();
  return (
    <group>
      <RoundedBox args={[11, 0.3, 5.4]} radius={0.08} smoothness={3} position={[0, -0.15, 0]} receiveShadow>
        <ToonMat color={p.desk} />
        <Ink thickness={0.035} />
      </RoundedBox>
      {[[-5.1, -2.3], [5.1, -2.3], [-5.1, 2.3], [5.1, 2.3]].map(([x, z]) => (
        <mesh key={`${x}${z}`} position={[x, -1.85, z]} castShadow>
          <cylinderGeometry args={[0.15, 0.12, 3.1, 14]} />
          <ToonMat color={p.deskLeg} />
          <Ink thickness={0.025} />
        </mesh>
      ))}
    </group>
  );
};

/* ── Speaker with pumping woofer ────────────────────────────────────────── */
export const Speaker = ({ position, rotationY = 0, phase = 0 }) => {
  const p = usePalette();
  const { live } = useScene();
  const woofer = useRef();
  const tweeter = useRef();
  const body = useRef();

  useFrame((_, dt) => {
    const { isPlaying, beat, reduced } = live.current;
    const b = isPlaying && !reduced ? beat : 0;
    const target = 1 + b * 0.22;
    woofer.current.scale.z += (target - woofer.current.scale.z) * damp(30, dt);
    woofer.current.position.z = 0.5 + b * 0.04;
    tweeter.current.scale.setScalar(1 + (isPlaying && !reduced ? Math.max(0, Math.sin(phase + performance.now() / 90)) * 0.06 : 0));
    body.current.scale.y = 1 - b * 0.012;
  });

  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      <group ref={body}>
        <RoundedBox args={[1.1, 1.7, 1.0]} radius={0.08} smoothness={3} position={[0, 0.85, 0]} castShadow receiveShadow>
          <ToonMat color={p.speaker} />
          <Ink thickness={0.03} />
        </RoundedBox>
      </group>
      {/* Woofer */}
      <group ref={woofer} position={[0, 0.62, 0.5]}>
        <mesh rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.4, 0.4, 0.04, 40]} />
          <ToonMat color={p.rubber} />
          <Ink thickness={0.012} />
        </mesh>
        <mesh position={[0, 0, -0.02]} rotation={[-Math.PI / 2, 0, 0]}>
          <coneGeometry args={[0.33, 0.14, 40, 1, true]} />
          <ToonMat color={p.cone} side={THREE.DoubleSide} />
        </mesh>
        <mesh position={[0, 0, 0.03]}>
          <sphereGeometry args={[0.1, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2]} />
          <ToonMat color={p.rubber} />
        </mesh>
      </group>
      {/* Tweeter */}
      <group ref={tweeter} position={[0, 1.32, 0.51]}>
        <mesh rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.17, 0.17, 0.04, 28]} />
          <ToonMat color={p.rubber} />
          <Ink thickness={0.01} />
        </mesh>
        <mesh position={[0, 0, 0.03]}>
          <sphereGeometry args={[0.08, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2]} />
          <ToonMat color={p.metal} />
        </mesh>
      </group>
      {/* Bass port */}
      <mesh position={[0, 0.17, 0.505]}>
        <circleGeometry args={[0.07, 20]} />
        <meshBasicMaterial color={p.ink} />
      </mesh>
    </group>
  );
};

/* ── Record crate = playlist ────────────────────────────────────────────── */
const SLEEVE_ART = 4;

export const Crate = ({ position, rotationY = 0, trackCount, artworkUrl, index }) => {
  const p = usePalette();
  const { live, actions } = useScene();
  const [hover, setHover] = useState(false);
  useCursor(hover);

  const count = Math.max(3, Math.min(trackCount || 6, 9));
  const sleeves = useRef([]);
  const art = useArtworkTexture(artworkUrl);

  const svgs = useMemo(
    () => Array.from({ length: SLEEVE_ART }, (_, i) => sleeveSVG(i + 1, p.sleeves[i % p.sleeves.length], p.ink)),
    [p],
  );
  const tex = [
    useSvgTexture(svgs[0], 256), useSvgTexture(svgs[1], 256),
    useSvgTexture(svgs[2], 256), useSvgTexture(svgs[3], 256),
  ];

  useFrame((state, dt) => {
    const t = state.clock.elapsedTime;
    sleeves.current.forEach((s, i) => {
      if (!s) return;
      const fromFront = count - 1 - i;
      const lean = hover && !live.current.reduced ? 0.32 - fromFront * 0.035 + Math.sin(t * 3 + i) * 0.015 : -0.08 - (i % 3) * 0.03;
      s.rotation.x += (lean - s.rotation.x) * damp(hover ? 9 : 6, dt);
    });
  });

  const W = 1.5;
  const D = 1.2;
  const H = 0.7;

  return (
    <group
      position={position}
      rotation={[0, rotationY, 0]}
      onPointerOver={(e) => { e.stopPropagation(); setHover(true); }}
      onPointerOut={() => setHover(false)}
      onClick={(e) => {
        e.stopPropagation();
        if (e.delta > 6) return;
        actions.openPlaylist();
      }}
    >
      {/* Crate walls */}
      {[
        [[W, 0.06, D], [0, 0.03, 0]],
        [[W, H, 0.06], [0, H / 2, D / 2]],
        [[W, H, 0.06], [0, H / 2, -D / 2]],
        [[0.06, H, D], [W / 2, H / 2, 0]],
        [[0.06, H, D], [-W / 2, H / 2, 0]],
      ].map(([args, pos], i) => (
        <RoundedBox key={i} args={args} radius={0.02} smoothness={2} position={pos} castShadow receiveShadow>
          <ToonMat color={p.crate} />
          <Ink thickness={0.016} />
        </RoundedBox>
      ))}
      {/* Hand hole */}
      <mesh position={[0, H * 0.72, D / 2 + 0.032]}>
        <planeGeometry args={[0.4, 0.1]} />
        <meshBasicMaterial color={p.ink} />
      </mesh>

      {/* Sleeves — the front one wears the current track's artwork */}
      {Array.from({ length: count }, (_, i) => {
        const z = -D / 2 + 0.12 + (i / (count - 1)) * (D - 0.24);
        const isFront = i === count - 1;
        const map = isFront && art ? art : tex[(i + index) % SLEEVE_ART];
        return (
          <group key={i} ref={(n) => { sleeves.current[i] = n; }} position={[0, 0.08, z]}>
            <mesh position={[0, 0.62, 0]} castShadow>
              <boxGeometry args={[1.28, 1.24, 0.03]} />
              <ToonMat color={p.sleeves[i % p.sleeves.length]} />
              <Ink thickness={0.008} />
            </mesh>
            <mesh position={[0, 0.62, 0.0155]}>
              <planeGeometry args={[1.24, 1.2]} />
              <meshBasicMaterial map={map} toneMapped={false} />
            </mesh>
          </group>
        );
      })}
    </group>
  );
};

/* ── Plant (sways to the beat) ──────────────────────────────────────────── */
export const Plant = ({ position }) => {
  const p = usePalette();
  const { live } = useScene();
  const leaves = useRef();

  const leafSet = useMemo(
    () => Array.from({ length: 7 }, (_, i) => {
      const a = (i / 7) * Math.PI * 2 + 0.3;
      const tilt = 0.35 + (i % 3) * 0.14;
      return { a, tilt, h: 0.5 + (i % 2) * 0.16 };
    }),
    [],
  );

  useFrame((state) => {
    const { isPlaying, beat, reduced } = live.current;
    if (reduced) return;
    const t = state.clock.elapsedTime;
    leaves.current.rotation.z = Math.sin(t * 1.1) * 0.03 + (isPlaying ? beat * 0.05 : 0);
    leaves.current.rotation.x = Math.cos(t * 0.9) * 0.02;
  });

  return (
    <group position={position}>
      <mesh position={[0, 0.3, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.42, 0.32, 0.6, 28]} />
        <ToonMat color={p.pot} />
        <Ink thickness={0.02} />
      </mesh>
      <mesh position={[0, 0.6, 0]}>
        <torusGeometry args={[0.42, 0.04, 8, 28]} />
        <ToonMat color={p.pot} />
      </mesh>
      <mesh position={[0, 0.58, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[0.39, 24]} />
        <ToonMat color={p.coffee} />
      </mesh>
      <group ref={leaves} position={[0, 0.58, 0]}>
        {leafSet.map(({ a, tilt, h }, i) => (
          <group key={i} rotation={[0, a, 0]}>
            <mesh position={[0, h, 0.16]} rotation={[tilt, 0, 0]} scale={[0.17, h, 0.05]} castShadow>
              <sphereGeometry args={[1, 14, 10]} />
              <ToonMat color={p.leaf} />
              <Ink thickness={0.012} />
            </mesh>
          </group>
        ))}
      </group>
    </group>
  );
};

/* ── Coffee mug with wobbly steam ───────────────────────────────────────── */
const steamCurve = (offset) =>
  new THREE.CatmullRomCurve3(
    Array.from({ length: 6 }, (_, i) =>
      new THREE.Vector3(Math.sin(i * 1.4 + offset) * 0.06, i * 0.12, Math.cos(i * 1.1 + offset) * 0.03)),
  );

export const Mug = ({ position }) => {
  const p = usePalette();
  const { live } = useScene();
  const steam = useRef([]);
  const geos = useMemo(() => [0, 2].map((o) => new THREE.TubeGeometry(steamCurve(o), 24, 0.012, 5)), []);

  useFrame((state) => {
    const t = state.clock.elapsedTime;
    steam.current.forEach((s, i) => {
      if (!s) return;
      if (live.current.reduced) { s.material.opacity = 0.3; return; }
      const cycle = (t * 0.45 + i * 0.5) % 1;
      s.position.y = 0.5 + cycle * 0.25;
      s.material.opacity = Math.sin(cycle * Math.PI) * 0.55;
      s.rotation.y = t * 0.4 + i;
    });
  });

  return (
    <group position={position}>
      <mesh position={[0, 0.23, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.26, 0.24, 0.46, 28]} />
        <ToonMat color={p.mug} />
        <Ink thickness={0.018} />
      </mesh>
      <mesh position={[0.29, 0.25, 0]}>
        <torusGeometry args={[0.12, 0.04, 10, 20]} />
        <ToonMat color={p.mug} />
        <Ink thickness={0.01} />
      </mesh>
      <mesh position={[0, 0.43, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[0.22, 24]} />
        <ToonMat color={p.coffee} />
      </mesh>
      {geos.map((g, i) => (
        <mesh key={i} ref={(n) => { steam.current[i] = n; }} geometry={g} position={[i ? 0.08 : -0.06, 0.5, 0]}>
          <meshBasicMaterial color={p.ink} transparent opacity={0.4} depthWrite={false} />
        </mesh>
      ))}
    </group>
  );
};

/* ── Headphones lying on the desk ───────────────────────────────────────── */
export const Headphones = ({ position, rotationY = 0 }) => {
  const p = usePalette();
  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      <mesh position={[0, 0.12, 0]} rotation={[-Math.PI / 2, 0, 0]} castShadow>
        <torusGeometry args={[0.46, 0.055, 10, 32, Math.PI]} />
        <ToonMat color={p.phones} />
        <Ink thickness={0.012} />
      </mesh>
      {[-0.46, 0.46].map((x) => (
        <group key={x} position={[x, 0.1, 0.02]}>
          <mesh castShadow>
            <cylinderGeometry args={[0.2, 0.2, 0.16, 24]} />
            <ToonMat color={p.phones} />
            <Ink thickness={0.012} />
          </mesh>
          <mesh position={[0, 0.085, 0]}>
            <torusGeometry args={[0.13, 0.05, 8, 20]} />
            <ToonMat color={p.rubber} />
          </mesh>
        </group>
      ))}
    </group>
  );
};

/* ── Desk lamp — click flips the theme, lit in dark mode ───────────────── */
export const Lamp = ({ position, rotationY = 0, lit }) => {
  const p = usePalette();
  const { actions } = useScene();
  const [hover, setHover] = useState(false);
  useCursor(hover);

  const J1 = [0.5, 1.7, 0];
  const J2 = [1.6, 1.95, 0];
  const lower = Math.hypot(J1[0], J1[1] - 0.1);
  const upper = Math.hypot(J2[0] - J1[0], J2[1] - J1[1]);

  return (
    <group
      position={position}
      rotation={[0, rotationY, 0]}
      onPointerOver={(e) => { e.stopPropagation(); setHover(true); }}
      onPointerOut={() => setHover(false)}
      onClick={(e) => {
        e.stopPropagation();
        if (e.delta > 6) return;
        actions.toggleTheme();
      }}
    >
      <mesh position={[0, 0.05, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.38, 0.42, 0.1, 28]} />
        <ToonMat color={p.lamp} />
        <Ink thickness={0.016} />
      </mesh>
      <mesh position={[J1[0] / 2, (J1[1] + 0.1) / 2, 0]} rotation={[0, 0, -Math.atan2(J1[0], J1[1] - 0.1)]} castShadow>
        <cylinderGeometry args={[0.045, 0.045, lower, 10]} />
        <ToonMat color={p.lamp} />
        <Ink thickness={0.01} />
      </mesh>
      <mesh position={J1}>
        <sphereGeometry args={[0.09, 14, 10]} />
        <ToonMat color={p.metal} />
        <Ink thickness={0.01} />
      </mesh>
      <mesh
        position={[(J1[0] + J2[0]) / 2, (J1[1] + J2[1]) / 2, 0]}
        rotation={[0, 0, -Math.atan2(J2[0] - J1[0], J2[1] - J1[1])]}
        castShadow
      >
        <cylinderGeometry args={[0.04, 0.04, upper, 10]} />
        <ToonMat color={p.lamp} />
        <Ink thickness={0.01} />
      </mesh>
      <group position={J2} rotation={[0, 0, 0.5]}>
        <mesh position={[0, -0.12, 0]} castShadow>
          <coneGeometry args={[0.34, 0.45, 28, 1, true]} />
          <ToonMat color={p.lamp} side={THREE.DoubleSide} />
          <Ink thickness={0.014} />
        </mesh>
        <mesh position={[0, -0.26, 0]}>
          <sphereGeometry args={[0.13, 16, 12]} />
          <meshBasicMaterial color={lit ? p.bulbOff : p.metal} toneMapped={false} />
        </mesh>
        {lit && (
          <>
            {/* Naive drawn light beam */}
            <mesh position={[0, -1.35, 0]} raycast={() => null}>
              <coneGeometry args={[1.25, 2.1, 32, 1, true]} />
              <meshBasicMaterial color="#ffe7a8" transparent opacity={0.07} depthWrite={false} side={THREE.DoubleSide} blending={THREE.AdditiveBlending} />
            </mesh>
            <pointLight position={[0, -0.4, 0]} color="#ffd98a" intensity={9} distance={7} decay={1.6} />
          </>
        )}
      </group>
    </group>
  );
};

/* ── Floating notes (sprite pool) ───────────────────────────────────────── */
const NOTE_COUNT = 7;

export const Notes = ({ origin }) => {
  const p = usePalette();
  const { live } = useScene();
  const refs = useRef([]);
  const state = useRef(
    Array.from({ length: NOTE_COUNT }, (_, i) => ({ life: -i * 0.35, seed: Math.random() * 10, side: i % 2 ? 1 : -1 })),
  );
  const tex = [
    useSvgTexture(noteSVG(0, p.ink), 128),
    useSvgTexture(noteSVG(1, p.ink), 128),
    useSvgTexture(noteSVG(2, p.ink), 128),
  ];

  useFrame((_, dt) => {
    const { isPlaying, reduced } = live.current;
    state.current.forEach((n, i) => {
      const s = refs.current[i];
      if (!s) return;
      const active = isPlaying && !reduced;
      // Paused: let in-flight notes finish, keep the rest staggered & hidden.
      if (!active && (n.life < 0 || n.life >= 1)) {
        n.life = -i * 0.35;
        s.visible = false;
        return;
      }
      n.life += dt * 0.42;
      if (n.life < 0) { s.visible = false; return; }
      if (n.life >= 1) {
        if (!active) { s.visible = false; return; }
        n.life = 0;
        n.seed = Math.random() * 10;
        n.side = Math.random() > 0.5 ? 1 : -1;
      }
      s.visible = true;
      const l = n.life;
      s.position.set(
        origin[0] + Math.sin(l * 4 + n.seed) * 0.35 + n.side * l * 1.1,
        origin[1] + l * 2.6,
        origin[2] + Math.cos(l * 3 + n.seed) * 0.2,
      );
      const sc = 0.22 + l * 0.22;
      s.scale.set(sc, sc, 1);
      s.material.opacity = Math.sin(l * Math.PI) * 0.95;
      s.material.rotation = Math.sin(l * 5 + n.seed) * 0.35;
    });
  });

  return Array.from({ length: NOTE_COUNT }, (_, i) => (
    <sprite key={i} ref={(n) => { refs.current[i] = n; }} visible={false}>
      <spriteMaterial map={tex[i % 3]} transparent depthWrite={false} toneMapped={false} />
    </sprite>
  ));
};
