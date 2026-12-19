import { useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { useCursor } from "@react-three/drei";
import { PLACEMENTS } from "../domain/layout.js";
import { sfx } from "../application/sfx.js";
import { useSvgTexture } from "../../v3/scene/svgTextures.js";

/**
 * Easter egg: a ginger cat curled up on the floor.
 * Sleeping → breathes + slow tail. Clicked → lifts head, opens eyes, meows,
 * purrs and emits rising hearts, then dozes off again.
 */
const FUR = "#d98a4e";
const FUR_DARK = "#b86a35";
const HEARTS = 6;

const heartSVG = `<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64" viewBox="0 0 64 64"><path d="M32 54C14 40 6 31 6 21c0-8 6-13 13-13 6 0 10 3 13 8 3-5 7-8 13-8 7 0 13 5 13 13 0 10-8 19-26 33z" fill="#e0525e" stroke="#231c17" stroke-width="4" stroke-linejoin="round"/></svg>`;

const Cat = ({ live }) => {
  const body = useRef();
  const head = useRef();
  const tail = useRef([]);
  const eyesOpen = useRef();
  const eyesShut = useRef();
  const hearts = useRef([]);
  const awake = useRef(0); // seconds of being awake left
  const heartState = useRef(Array.from({ length: HEARTS }, () => ({ life: 1, x: 0, z: 0 })));
  const [hover, setHover] = useState(false);
  useCursor(hover);
  const heartTex = useSvgTexture(heartSVG, 64);
  const segs = useMemo(() => Array.from({ length: 7 }, (_, i) => i), []);

  const poke = (e) => {
    e.stopPropagation();
    if (e.delta > 6) return;
    if (awake.current > 1) { sfx.purr(); return; }
    awake.current = 4.5;
    sfx.meow();
    setTimeout(() => sfx.purr(), 600);
    heartState.current.forEach((h, i) => { h.life = -i * 0.12; h.x = (Math.random() - 0.5) * 0.3; h.z = (Math.random() - 0.5) * 0.2; });
  };

  useFrame((state, dt) => {
    const t = state.clock.elapsedTime;
    const reduced = live.current.reduced;
    awake.current = Math.max(0, awake.current - dt);
    const a = awake.current > 0 ? 1 : 0;

    body.current.scale.y = 1 + (reduced ? 0 : Math.sin(t * (a ? 3 : 1.4)) * 0.035);
    const lift = THREE.MathUtils.damp(head.current.position.y, a ? 0.2 : 0.11, 6, dt);
    head.current.position.y = lift;
    head.current.rotation.z = a && !reduced ? Math.sin(t * 2) * 0.12 : 0;
    eyesOpen.current.visible = a > 0;
    eyesShut.current.visible = a === 0;

    tail.current.forEach((s, i) => {
      if (!s) return;
      const amp = (a ? 0.35 : 0.12) * (reduced ? 0 : 1);
      s.rotation.y = Math.sin(t * (a ? 4 : 1.2) - i * 0.6) * amp;
    });

    heartState.current.forEach((h, i) => {
      const sp = hearts.current[i];
      if (!sp) return;
      h.life += dt * 0.6;
      const l = h.life;
      sp.visible = l > 0 && l < 1;
      if (!sp.visible) return;
      sp.position.set(h.x + Math.sin(l * 6 + i) * 0.05, 0.35 + l * 0.8, h.z);
      const sc = 0.08 + Math.sin(l * Math.PI) * 0.06;
      sp.scale.set(sc, sc, 1);
      sp.material.opacity = Math.sin(l * Math.PI);
    });
  });

  const [x, , z] = PLACEMENTS.cat.pos;
  return (
    <group
      position={[x, 0, z]}
      rotation={[0, 0.6, 0]}
      onPointerOver={(e) => { e.stopPropagation(); setHover(true); }}
      onPointerOut={() => setHover(false)}
      onClick={poke}
    >
      {/* Curled body */}
      <mesh ref={body} position={[0, 0.09, 0]} scale={[1.6, 1, 1]} castShadow>
        <sphereGeometry args={[0.13, 24, 16]} />
        <meshStandardMaterial color={FUR} roughness={0.95} />
      </mesh>
      {/* Stripes */}
      {[-0.08, 0, 0.08].map((sx) => (
        <mesh key={sx} position={[sx, 0.2, 0]} rotation={[0, 0, sx * 2]} scale={[0.25, 0.08, 1.05]}>
          <sphereGeometry args={[0.13, 12, 8]} />
          <meshStandardMaterial color={FUR_DARK} roughness={1} />
        </mesh>
      ))}
      {/* Head */}
      <group ref={head} position={[0.2, 0.11, 0.04]}>
        <mesh castShadow>
          <sphereGeometry args={[0.085, 20, 14]} />
          <meshStandardMaterial color={FUR} roughness={0.95} />
        </mesh>
        {[-1, 1].map((s) => (
          <mesh key={s} position={[0.01, 0.075, s * 0.045]} rotation={[s * 0.35, 0, 0]} castShadow>
            <coneGeometry args={[0.03, 0.06, 4]} />
            <meshStandardMaterial color={FUR_DARK} roughness={1} />
          </mesh>
        ))}
        <group ref={eyesShut}>
          {[-1, 1].map((s) => (
            <mesh key={s} position={[0.075, 0.015, s * 0.03]}>
              <boxGeometry args={[0.004, 0.006, 0.024]} />
              <meshBasicMaterial color="#231c17" />
            </mesh>
          ))}
        </group>
        <group ref={eyesOpen} visible={false}>
          {[-1, 1].map((s) => (
            <mesh key={s} position={[0.07, 0.018, s * 0.03]}>
              <sphereGeometry args={[0.014, 10, 8]} />
              <meshStandardMaterial color="#6d8f3a" emissive="#33441a" />
            </mesh>
          ))}
        </group>
        <mesh position={[0.082, -0.01, 0]}>
          <sphereGeometry args={[0.01, 8, 6]} />
          <meshStandardMaterial color="#c9666a" />
        </mesh>
      </group>
      {/* Tail: chained segments, each offset in phase */}
      <group position={[-0.19, 0.04, 0.04]} rotation={[0, 2.2, 0]}>
        {(() => {
          const build = (i) => (
            <group key={i} ref={(n) => { tail.current[i] = n; }} position={i === 0 ? [0, 0, 0] : [0.05, 0, 0]}>
              <mesh position={[0.025, 0, 0]} castShadow>
                <sphereGeometry args={[0.028 - i * 0.002, 10, 8]} />
                <meshStandardMaterial color={i > 4 ? FUR_DARK : FUR} roughness={0.95} />
              </mesh>
              {i < segs.length - 1 && build(i + 1)}
            </group>
          );
          return build(0);
        })()}
      </group>
      {/* Hearts */}
      {Array.from({ length: HEARTS }, (_, i) => (
        <sprite key={i} ref={(n) => { hearts.current[i] = n; }} visible={false}>
          <spriteMaterial map={heartTex} transparent depthWrite={false} />
        </sprite>
      ))}
    </group>
  );
};

export default Cat;
