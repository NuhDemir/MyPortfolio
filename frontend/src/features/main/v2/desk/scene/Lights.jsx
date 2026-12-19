import { useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { Environment, Lightformer } from "@react-three/drei";
import { RectAreaLightUniformsLib } from "three/examples/jsm/lights/RectAreaLightUniformsLib.js";
import { DESK, HALF, PLACE, displayLift } from "../layout.js";
import { useScreenTune } from "../screenTune.js";

RectAreaLightUniformsLib.init();

const damp = (k, dt) => 1 - Math.exp(-k * dt);
const WALL_Z = -HALF + 0.01;

/* ── Base light: warm key + sky fill (day) / lamp + moon (night) ────────── */
export const BaseLights = ({ night }) => {
  const lampTarget = useMemo(() => {
    const o = new THREE.Object3D();
    o.position.set(-0.2, DESK.top, -1.2);
    return o;
  }, []);
  return (
    <>
      <Environment resolution={128} frames={1}>
        <Lightformer form="rect" intensity={night ? 0.15 : 1.6} color={night ? "#8ea2d8" : "#fff2e0"} position={[4, 4, 3]} scale={[4, 3, 1]} target={[0, 0, 0]} />
        <Lightformer form="rect" intensity={night ? 0.05 : 0.5} color="#ffffff" position={[0, 6, 0]} rotation-x={Math.PI / 2} scale={[6, 6, 1]} />
      </Environment>
      <hemisphereLight args={["#f5efe6", "#5a4535", night ? 0.12 : 0.55]} />
      <directionalLight
        position={[4.5, 6.5, 3.5]}
        intensity={night ? 0.15 : 2.4}
        color={night ? "#9fb0e0" : "#ffe7c7"}
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-bias={-0.0002}
        shadow-normalBias={0.02}
        shadow-radius={8}
        shadow-camera-left={-3}
        shadow-camera-right={3}
        shadow-camera-top={3}
        shadow-camera-bottom={-3}
        shadow-camera-near={1}
        shadow-camera-far={18}
      />
      {/* Desk lamp practical (head of the Poly Haven arm lamp) */}
      <primitive object={lampTarget} />
      <spotLight
        position={[PLACE.lamp.pos[0] + 0.2, 1.32, PLACE.lamp.pos[2] + 0.25]}
        target={lampTarget}
        angle={0.75}
        penumbra={0.85}
        intensity={night ? 9 : 1.2}
        distance={3.2}
        decay={1.8}
        color="#ffc98a"
        castShadow
        shadow-mapSize={[1024, 1024]}
        shadow-bias={-0.0004}
      />
    </>
  );
};

/* ── Accent lights driven by the cover-art colour ───────────────────────── */
export const AccentLights = ({ accent, night, live }) => {
  const lift = displayLift(useScreenTune());
  const color = useRef(new THREE.Color(accent));
  const target = useMemo(() => new THREE.Color(), []);
  const led = useRef();
  const ledMat = useRef();
  const bias = useRef();
  const neonMat = useRef();
  const neonLight = useRef();
  const hemi = useRef();
  const base = useMemo(() => new THREE.Color("#2b2a33"), []);
  const level = useRef(0.4);

  const neonGeo = useMemo(() => {
    // A sound-wave signature line on the back wall
    const pts = [];
    for (let i = 0; i <= 40; i += 1) {
      const x = -0.4 + (i / 40) * 1.2;
      const env = Math.sin((i / 40) * Math.PI);
      pts.push(new THREE.Vector3(x, Math.sin(i * 0.9) * 0.07 * env + Math.sin(i * 2.3) * 0.025 * env, 0));
    }
    return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 160, 0.005, 8);
  }, []);

  useFrame((_, dt) => {
    target.set(accent);
    color.current.lerp(target, damp(2.5, dt));
    const { isPlaying, beat, reduced } = live.current;
    const want = isPlaying ? 1 : 0.35;
    level.current += (want - level.current) * damp(2, dt);
    const pulse = isPlaying && !reduced ? beat * 0.25 : 0;
    const nightBoost = night ? 1.6 : 0.8;
    const c = color.current;

    led.current.color.copy(c);
    led.current.intensity = (3 + pulse * 4) * level.current * nightBoost;
    ledMat.current.emissive.copy(c);
    ledMat.current.emissiveIntensity = 2.5 * level.current;

    bias.current.color.copy(c);
    bias.current.intensity = 3.2 * level.current * nightBoost;

    neonMat.current.color.copy(c).multiplyScalar(1.25 + pulse);
    neonLight.current.color.copy(c);
    neonLight.current.intensity = 0.45 * level.current * nightBoost;

    // Night: the whole room leans towards the cover colour
    hemi.current.color.copy(base).lerp(c, night ? 0.45 : 0.12);
    hemi.current.intensity = night ? 0.35 * (0.5 + level.current * 0.5) : 0.08;
  });

  return (
    <>
      <hemisphereLight ref={hemi} args={["#2b2a33", "#000000", 0.1]} />

      {/* 1. LED strip under the desk's back edge, washing the wall */}
      <mesh position={[DESK.pos[0], DESK.top - 0.012, WALL_Z + 0.03]}>
        <boxGeometry args={[1.9, 0.008, 0.008]} />
        <meshStandardMaterial ref={ledMat} color="#111" emissive={accent} emissiveIntensity={2} toneMapped={false} />
      </mesh>
      <rectAreaLight
        ref={(l) => { if (l) { led.current = l; l.lookAt(DESK.pos[0], DESK.top + 0.4, WALL_Z - 1); } }}
        position={[DESK.pos[0], DESK.top - 0.02, WALL_Z + 0.06]}
        width={1.9}
        height={0.08}
        intensity={5}
        color={accent}
      />

      {/* 2. Monitor bias light behind the display */}
      <rectAreaLight
        ref={(l) => { if (l) { bias.current = l; l.lookAt(PLACE.imac.pos[0], 1.1 + lift, WALL_Z - 1); } }}
        position={[PLACE.imac.pos[0], 1.1 + lift, PLACE.imac.pos[2] - 0.03]}
        width={0.5}
        height={0.32}
        intensity={3}
        color={accent}
      />

      {/* 3. Neon sound-wave line on the wall */}
      <mesh geometry={neonGeo} position={[0.2, 1.9, WALL_Z + 0.012]}>
        <meshBasicMaterial ref={neonMat} color={accent} toneMapped={false} />
      </mesh>
      <pointLight ref={neonLight} position={[0.2, 1.75, WALL_Z + 0.9]} distance={3} decay={2} intensity={0.4} color={accent} />
    </>
  );
};
