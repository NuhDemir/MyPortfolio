import { useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { WINDOW, HALF_D, HALF_W } from "../domain/layout.js";
import { fabric } from "./materials.js";

/**
 * Ambient life: nothing in the room is ever fully still.
 *  SunShaft – volumetric-looking beam from the window to the floor (day)
 *  Dust     – motes drifting inside that beam
 *  Curtains – cloth waving in a light draft
 *  Clock    – wall clock showing the visitor's real local time
 */

const SUN_DIR = new THREE.Vector3(-3.5, -7, 6).normalize();
const WIN = new THREE.Vector3(WINDOW.x, WINDOW.y, -HALF_D);
const SHAFT_LEN = WINDOW.y / -SUN_DIR.y;

/* ── Sun shaft ──────────────────────────────────────────────────────────── */
const shaftMaterial = () =>
  new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    uniforms: { uTime: { value: 0 }, uColor: { value: new THREE.Color("#ffd9a0") }, uStrength: { value: 0.16 } },
    vertexShader: /* glsl */ `
      varying vec3 vPos;
      void main() { vPos = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */ `
      uniform float uTime; uniform vec3 uColor; uniform float uStrength;
      varying vec3 vPos;
      void main() {
        // local box is [-.5,.5]^3 ; z runs from window (-.5) to floor (+.5)
        float along = 1.0 - smoothstep(-0.5, 0.55, vPos.z) * 0.75;
        float edge = smoothstep(0.5, 0.32, abs(vPos.x)) * smoothstep(0.5, 0.3, abs(vPos.y));
        float shimmer = 0.85 + 0.15 * sin(uTime * 0.7 + vPos.z * 6.0);
        gl_FragColor = vec4(uColor, uStrength * along * edge * shimmer);
      }`,
  });

export const SunShaft = ({ night }) => {
  const mat = useMemo(shaftMaterial, []);
  const mid = useMemo(() => WIN.clone().addScaledVector(SUN_DIR, SHAFT_LEN / 2), []);

  useFrame((state, dt) => {
    mat.uniforms.uTime.value = state.clock.elapsedTime;
    const target = night ? 0.035 : 0.16;
    mat.uniforms.uStrength.value += (target - mat.uniforms.uStrength.value) * (1 - Math.exp(-2 * dt));
    mat.uniforms.uColor.value.set(night ? "#9fb4e6" : "#ffd9a0");
  });

  return (
    <mesh
      ref={(m) => { if (m) { m.position.copy(mid); m.lookAt(mid.clone().add(SUN_DIR)); } }}
      scale={[WINDOW.w * 0.95, WINDOW.h * 0.9, SHAFT_LEN]}
      material={mat}
      raycast={() => null}
      renderOrder={10}
    >
      <boxGeometry args={[1, 1, 1]} />
    </mesh>
  );
};

/* ── Dust motes ─────────────────────────────────────────────────────────── */
const DUST = 140;

export const Dust = ({ night, live }) => {
  const points = useRef();
  const seeds = useMemo(() => {
    const a = new Float32Array(DUST * 3);
    for (let i = 0; i < DUST; i += 1) {
      a[i * 3] = Math.random() - 0.5;
      a[i * 3 + 1] = Math.random() - 0.5;
      a[i * 3 + 2] = Math.random();
    }
    return a;
  }, []);
  const positions = useMemo(() => new Float32Array(DUST * 3), []);
  const right = useMemo(() => new THREE.Vector3().crossVectors(SUN_DIR, new THREE.Vector3(0, 1, 0)).normalize(), []);
  const up = useMemo(() => new THREE.Vector3().crossVectors(right, SUN_DIR).normalize(), [right]);
  const tmp = useMemo(() => new THREE.Vector3(), []);
  const sprite = useMemo(() => {
    const c = document.createElement("canvas");
    c.width = 32;
    c.height = 32;
    const g = c.getContext("2d");
    const grad = g.createRadialGradient(16, 16, 0, 16, 16, 16);
    grad.addColorStop(0, "rgba(255,255,255,1)");
    grad.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = grad;
    g.fillRect(0, 0, 32, 32);
    return new THREE.CanvasTexture(c);
  }, []);

  useFrame((state) => {
    const t = live.current.reduced ? 0 : state.clock.elapsedTime;
    for (let i = 0; i < DUST; i += 1) {
      const along = (seeds[i * 3 + 2] + t * 0.012) % 1;
      tmp.copy(WIN)
        .addScaledVector(SUN_DIR, along * SHAFT_LEN)
        .addScaledVector(right, seeds[i * 3] * WINDOW.w * 0.85 + Math.sin(t * 0.3 + i) * 0.05)
        .addScaledVector(up, seeds[i * 3 + 1] * WINDOW.h * 0.8 + Math.cos(t * 0.25 + i * 1.3) * 0.05);
      positions[i * 3] = tmp.x;
      positions[i * 3 + 1] = tmp.y;
      positions[i * 3 + 2] = tmp.z;
    }
    points.current.geometry.attributes.position.needsUpdate = true;
  });

  return (
    <points ref={points} raycast={() => null} renderOrder={11}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[positions, 3]} />
      </bufferGeometry>
      <pointsMaterial map={sprite} size={0.025} sizeAttenuation transparent depthWrite={false} opacity={night ? 0.25 : 0.8} color={night ? "#c9d6ff" : "#fff1d6"} blending={THREE.AdditiveBlending} />
    </points>
  );
};

/* ── Curtains ───────────────────────────────────────────────────────────── */
const Curtain = ({ x, live, material, phase }) => {
  const mesh = useRef();
  const base = useRef(null);
  useFrame((state) => {
    const g = mesh.current.geometry;
    const pos = g.attributes.position;
    if (!base.current) base.current = Float32Array.from(pos.array);
    const t = live.current.reduced ? 0 : state.clock.elapsedTime;
    for (let i = 0; i < pos.count; i += 1) {
      const bx = base.current[i * 3];
      const by = base.current[i * 3 + 1];
      const hang = 0.95 - by / 2.1; // more movement towards the hem
      const folds = Math.sin(bx * 22) * 0.035;
      const breeze = Math.sin(t * 1.1 + bx * 4 + phase) * 0.03 * hang + Math.sin(t * 2.3 + by * 3 + phase) * 0.008;
      pos.array[i * 3 + 2] = folds + breeze;
    }
    pos.needsUpdate = true;
    g.computeVertexNormals();
  });
  return (
    <mesh ref={mesh} position={[x, WINDOW.y + 0.15, -HALF_D + 0.14]} material={material} castShadow receiveShadow>
      <planeGeometry args={[0.55, 2.1, 18, 10]} />
    </mesh>
  );
};

export const Curtains = ({ live }) => {
  const map = useMemo(() => fabric("#d9c9a7", 21), []);
  const material = useMemo(() => new THREE.MeshStandardMaterial({ map, color: "#efe2c6", roughness: 1, side: THREE.DoubleSide }), [map]);
  return (
    <group>
      <mesh position={[WINDOW.x, WINDOW.y + 1.22, -HALF_D + 0.16]} rotation={[0, 0, Math.PI / 2]} castShadow>
        <cylinderGeometry args={[0.018, 0.018, WINDOW.w + 1.1, 12]} />
        <meshStandardMaterial color="#3a2a1d" roughness={0.5} />
      </mesh>
      <Curtain x={WINDOW.x - WINDOW.w / 2 - 0.22} live={live} material={material} phase={0} />
      <Curtain x={WINDOW.x + WINDOW.w / 2 + 0.22} live={live} material={material} phase={1.7} />
    </group>
  );
};

/* ── Wall clock (real local time) ───────────────────────────────────────── */
const Hand = ({ handRef, len, w, color, z }) => (
  <group ref={handRef}>
    <mesh position={[0, len / 2 - 0.02, z]}>
      <boxGeometry args={[w, len, 0.006]} />
      <meshStandardMaterial color={color} roughness={0.5} />
    </mesh>
  </group>
);

export const WallClock = () => {
  const h = useRef();
  const m = useRef();
  const s = useRef();
  useFrame(() => {
    const d = new Date();
    const sec = d.getSeconds() + d.getMilliseconds() / 1000;
    const min = d.getMinutes() + sec / 60;
    const hr = (d.getHours() % 12) + min / 60;
    s.current.rotation.z = -(sec / 60) * Math.PI * 2;
    m.current.rotation.z = -(min / 60) * Math.PI * 2;
    h.current.rotation.z = -(hr / 12) * Math.PI * 2;
  });
  return (
    <group position={[-HALF_W + 0.03, 2.05, -1.55]} rotation={[0, Math.PI / 2, 0]}>
      <mesh rotation={[Math.PI / 2, 0, 0]} castShadow>
        <cylinderGeometry args={[0.2, 0.2, 0.04, 40]} />
        <meshStandardMaterial color="#2c2622" roughness={0.5} />
      </mesh>
      <mesh position={[0, 0, 0.021]}>
        <circleGeometry args={[0.18, 40]} />
        <meshStandardMaterial color="#f6f1e7" roughness={0.8} />
      </mesh>
      {Array.from({ length: 12 }, (_, i) => (
        <mesh key={i} position={[Math.sin((i / 12) * Math.PI * 2) * 0.155, Math.cos((i / 12) * Math.PI * 2) * 0.155, 0.024]} rotation={[0, 0, -(i / 12) * Math.PI * 2]}>
          <boxGeometry args={[0.008, i % 3 ? 0.018 : 0.03, 0.002]} />
          <meshStandardMaterial color="#2c2622" />
        </mesh>
      ))}
      <Hand handRef={h} len={0.09} w={0.014} color="#2c2622" z={0.026} />
      <Hand handRef={m} len={0.135} w={0.009} color="#2c2622" z={0.029} />
      <Hand handRef={s} len={0.15} w={0.003} color="#b65c3c" z={0.032} />
    </group>
  );
};
