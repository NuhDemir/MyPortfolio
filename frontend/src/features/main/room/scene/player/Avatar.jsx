import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { playerState } from "./cameraState.js";
import { sfx } from "../../application/sfx.js";

/**
 * Procedural avatar (~1.75 m) modelled on the illustration reference:
 * messy curly hair, full beard, warm nose, charcoal hoodie, lanyard badge.
 * Walk cycle follows real ground speed; idle breathing; nods on the beat.
 */
const SKIN = "#e7a985";
const NOSE = "#e08068";
const HAIR = "#3a2619";
const HOODIE = "#2e2e33";
const PANTS = "#2b3448";
const SHOES = "#ece7dd";
const LANYARD = "#2f4f7a";

const rng = (seed) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;

/** Clump of curls over the top/back of the head. */
const useCurls = () =>
  useMemo(() => {
    const r = rng(42);
    return Array.from({ length: 46 }, () => {
      const theta = r() * Math.PI * 2;
      const phi = r() * 1.25; // 0 = crown, ~1.25 = just above ears
      const back = Math.cos(theta) < 0 ? 1 : 0.9;
      const rad = 0.142 + r() * 0.03;
      return {
        p: [Math.sin(phi) * Math.sin(theta) * rad, 0.15 + Math.cos(phi) * rad * 0.95, Math.sin(phi) * Math.cos(theta) * rad * back - 0.012],
        s: 0.04 + r() * 0.03,
      };
    }).filter(({ p }) => !(p[2] > 0.085 && p[1] < 0.24)); // keep the forehead/face clear
  }, []);

const Limb = ({ len, r, color }) => (
  <mesh position={[0, -len / 2, 0]} castShadow>
    <capsuleGeometry args={[r, len - r * 2, 6, 12]} />
    <meshStandardMaterial color={color} roughness={0.9} />
  </mesh>
);

const Avatar = ({ live }) => {
  const legL = useRef();
  const legR = useRef();
  const armL = useRef();
  const armR = useRef();
  const torso = useRef();
  const head = useRef();
  const badge = useRef();
  const phase = useRef(0);
  const lastSide = useRef(true);
  const curls = useCurls();

  useFrame((state, dt) => {
    const t = state.clock.elapsedTime;
    const { isPlaying, beat, reduced } = live.current;
    const sp = Math.min(1, playerState.speed / 2);
    phase.current += dt * (4 + sp * 6) * (sp > 0.05 ? 1 : 0);
    const swing = reduced ? 0 : Math.sin(phase.current) * 0.62 * sp;
    // Footstep on every zero-crossing of the gait cycle
    const side = Math.sin(phase.current) >= 0;
    if (sp > 0.15 && side !== lastSide.current) sfx.step();
    lastSide.current = side;

    legL.current.rotation.x = swing;
    legR.current.rotation.x = -swing;
    armL.current.rotation.x = -swing * 0.8;
    armR.current.rotation.x = swing * 0.8;

    const breathe = reduced ? 0 : Math.sin(t * 2) * 0.006;
    const bob = reduced ? 0 : Math.abs(Math.sin(phase.current)) * 0.03 * sp;
    torso.current.position.y = 0.84 + breathe + bob;
    head.current.rotation.x = isPlaying && !reduced && sp < 0.1 ? -beat * 0.12 : 0;
    badge.current.rotation.x = reduced ? 0 : Math.sin(phase.current) * 0.15 * sp;
  });

  return (
    <group>
      {/* Legs (pivot at hip) */}
      {[[-0.1, legL], [0.1, legR]].map(([x, ref]) => (
        <group key={x} ref={ref} position={[x, 0.84, 0]}>
          <Limb len={0.8} r={0.078} color={PANTS} />
          <mesh position={[0, -0.8, 0.05]} castShadow>
            <boxGeometry args={[0.12, 0.08, 0.27]} />
            <meshStandardMaterial color={SHOES} roughness={0.7} />
          </mesh>
        </group>
      ))}

      <group ref={torso} position={[0, 0.84, 0]}>
        {/* Hoodie: body, kangaroo pocket, hood resting on the back */}
        <mesh position={[0, 0.3, 0]} scale={[1.08, 1, 0.92]} castShadow>
          <capsuleGeometry args={[0.21, 0.3, 8, 16]} />
          <meshStandardMaterial color={HOODIE} roughness={0.95} />
        </mesh>
        <mesh position={[0, 0.16, 0.17]} rotation={[0.12, 0, 0]}>
          <boxGeometry args={[0.24, 0.12, 0.03]} />
          <meshStandardMaterial color="#26262a" roughness={0.95} />
        </mesh>
        <mesh position={[0, 0.54, -0.11]} rotation={[0.35, 0, 0]} castShadow>
          <torusGeometry args={[0.14, 0.065, 10, 18, Math.PI]} />
          <meshStandardMaterial color={HOODIE} roughness={0.95} />
        </mesh>

        {/* Lanyard + badge */}
        <group position={[0, 0.58, 0.1]}>
          {[-1, 1].map((s) => (
            <mesh key={s} position={[s * 0.05, -0.12, 0.06]} rotation={[0.25, 0, s * 0.32]}>
              <boxGeometry args={[0.014, 0.26, 0.004]} />
              <meshStandardMaterial color={LANYARD} roughness={0.7} />
            </mesh>
          ))}
          <group ref={badge} position={[0, -0.26, 0.1]}>
            <mesh>
              <boxGeometry args={[0.07, 0.095, 0.006]} />
              <meshStandardMaterial color="#d9d6cf" roughness={0.4} metalness={0.2} />
            </mesh>
            <mesh position={[0, 0.02, 0.004]}>
              <boxGeometry args={[0.04, 0.03, 0.002]} />
              <meshStandardMaterial color="#8b8a86" roughness={0.6} />
            </mesh>
          </group>
        </group>

        {/* Arms (pivot at shoulder) */}
        {[[-0.27, armL, 0.08], [0.27, armR, -0.08]].map(([x, ref, rz]) => (
          <group key={x} ref={ref} position={[x, 0.52, 0]} rotation={[0, 0, rz]}>
            <Limb len={0.6} r={0.068} color={HOODIE} />
            <mesh position={[0, -0.63, 0.01]} scale={[1, 1.15, 0.8]}>
              <sphereGeometry args={[0.058, 14, 10]} />
              <meshStandardMaterial color={SKIN} roughness={0.75} />
            </mesh>
          </group>
        ))}

        {/* Head */}
        <group ref={head} position={[0, 0.66, 0]}>
          <mesh position={[0, 0.13, 0]} scale={[1, 1.08, 1]} castShadow>
            <sphereGeometry args={[0.128, 28, 20]} />
            <meshStandardMaterial color={SKIN} roughness={0.75} />
          </mesh>
          {/* Ears */}
          {[-1, 1].map((s) => (
            <mesh key={s} position={[s * 0.128, 0.125, -0.005]} scale={[0.5, 1, 0.8]}>
              <sphereGeometry args={[0.032, 12, 10]} />
              <meshStandardMaterial color={SKIN} roughness={0.75} />
            </mesh>
          ))}
          {/* Messy curls */}
          {curls.map(({ p, s }, i) => (
            <mesh key={i} position={p} castShadow>
              <icosahedronGeometry args={[s, 0]} />
              <meshStandardMaterial color={i % 5 ? HAIR : "#4a3222"} roughness={1} flatShading />
            </mesh>
          ))}
          {/* Full beard + moustache */}
          <mesh position={[0, 0.055, 0.035]} scale={[1.08, 0.92, 1]} castShadow>
            <sphereGeometry args={[0.122, 22, 16, 0, Math.PI * 2, Math.PI * 0.42, Math.PI * 0.58]} />
            <meshStandardMaterial color={HAIR} roughness={1} />
          </mesh>
          <mesh position={[0, 0.094, 0.118]} rotation={[0, 0, Math.PI / 2]} scale={[0.5, 1, 0.7]}>
            <capsuleGeometry args={[0.018, 0.06, 4, 8]} />
            <meshStandardMaterial color={HAIR} roughness={1} />
          </mesh>
          {/* Nose, eyes, frowning brows */}
          <mesh position={[0, 0.122, 0.132]}>
            <sphereGeometry args={[0.026, 14, 12]} />
            <meshStandardMaterial color={NOSE} roughness={0.6} />
          </mesh>
          {[-1, 1].map((s) => (
            <group key={s}>
              <mesh position={[s * 0.045, 0.152, 0.116]} scale={[0.8, 1.15, 0.6]}>
                <sphereGeometry args={[0.014, 10, 8]} />
                <meshStandardMaterial color="#1b1512" roughness={0.3} />
              </mesh>
              <mesh position={[s * 0.047, 0.188, 0.118]} rotation={[0, 0, s * -0.32]}>
                <boxGeometry args={[0.05, 0.012, 0.012]} />
                <meshStandardMaterial color={HAIR} roughness={1} />
              </mesh>
            </group>
          ))}
          {/* Headphones resting around the neck */}
          <mesh position={[0, -0.02, -0.01]} rotation={[Math.PI / 2 - 0.2, 0, 0]}>
            <torusGeometry args={[0.12, 0.012, 8, 24, Math.PI]} />
            <meshStandardMaterial color="#18181a" roughness={0.4} metalness={0.3} />
          </mesh>
          {[-1, 1].map((s) => (
            <mesh key={s} position={[s * 0.115, -0.02, 0.02]} rotation={[0.3, 0, Math.PI / 2]}>
              <cylinderGeometry args={[0.045, 0.045, 0.035, 18]} />
              <meshStandardMaterial color="#18181a" roughness={0.4} metalness={0.3} />
            </mesh>
          ))}
        </group>
      </group>

      {/* Contact shadow */}
      <mesh position={[0, 0.003, 0]} rotation={[-Math.PI / 2, 0, 0]} raycast={() => null}>
        <circleGeometry args={[0.28, 24]} />
        <meshBasicMaterial color="#000" transparent opacity={0.18} depthWrite={false} />
      </mesh>
    </group>
  );
};

export default Avatar;
