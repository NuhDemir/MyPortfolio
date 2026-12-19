import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { PLACEMENTS } from "../../domain/layout.js";
import { PIANO_KEYS } from "../../application/pianoSynth.js";
import { roomStore } from "../../application/roomStore.js";
import { walnut } from "../materials.js";
import { Box } from "./parts.jsx";
import { BRASS } from "./finishes.js";

const LACQUER = { color: "#1c1916", roughness: 0.22, metalness: 0.1 };

/** Upright piano. The 17 playable keys sit centred on the keybed and dip when pressed. */
const Keys = () => {
  const refs = useRef({});
  const whites = PIANO_KEYS.filter((k) => !k.black);
  const kw = 0.046;
  const span = whites.length * kw;
  const layout = useMemo(() => {
    let wi = 0;
    return PIANO_KEYS.map((k) => {
      if (!k.black) { const x = -span / 2 + kw / 2 + wi * kw; wi += 1; return { ...k, x }; }
      return { ...k, x: -span / 2 + wi * kw };
    });
  }, [span]);

  useFrame((_, dt) => {
    const notes = roomStore.getState().pianoNotes;
    layout.forEach((k) => {
      const m = refs.current[k.midi];
      if (!m) return;
      const target = notes[k.midi] ? -0.08 : 0;
      m.rotation.x += (target - m.rotation.x) * (1 - Math.exp(-30 * dt));
    });
  });

  return (
    <group>
      {/* Decorative keys outside the playable range */}
      <Box size={[1.3, 0.022, 0.15]} position={[0, -0.002, 0]} color="#f3efe6" roughness={0.35} cast={false} />
      {layout.map((k) => (
        <group key={k.midi} ref={(n) => { refs.current[k.midi] = n; }} position={[k.x, k.black ? 0.022 : 0.012, -0.07]}>
          <Box
            size={k.black ? [0.026, 0.022, 0.09] : [kw - 0.003, 0.02, 0.15]}
            position={[0, 0, k.black ? 0.045 : 0.075]}
            color={k.black ? "#121110" : "#fbf8f1"}
            roughness={k.black ? 0.3 : 0.25}
            cast={false}
          />
        </group>
      ))}
    </group>
  );
};

const Piano = () => {
  const { pos, size } = PLACEMENTS.piano;
  const [depth, height, width] = size;
  const benchWood = useMemo(() => walnut(false), []);

  return (
    <group>
      <group position={pos} rotation={[0, Math.PI / 2, 0]}>
        {/* Case (local: x = width, z = depth, keys face +z) */}
        <Box size={[width, height, depth * 0.55]} position={[0, height / 2, -depth * 0.22]} {...LACQUER} />
        <Box size={[width, 0.08, depth]} position={[0, 0.68, 0]} {...LACQUER} />
        <Box size={[0.06, 0.7, depth]} position={[-width / 2 + 0.03, 0.35, 0]} {...LACQUER} />
        <Box size={[0.06, 0.7, depth]} position={[width / 2 - 0.03, 0.35, 0]} {...LACQUER} />
        <Box size={[width + 0.04, 0.03, depth * 0.6]} position={[0, height + 0.015, -depth * 0.2]} {...LACQUER} />
        {/* Keyboard */}
        <group position={[0, 0.735, depth / 2 - 0.13]}>
          <Keys />
        </group>
        {/* Fallboard + music stand with a sheet */}
        <Box size={[width - 0.14, 0.12, 0.02]} position={[0, 0.83, depth / 2 - 0.27]} rotation={[-0.25, 0, 0]} {...LACQUER} />
        <Box size={[0.34, 0.24, 0.005]} position={[0, 0.98, depth / 2 - 0.29]} rotation={[-0.25, 0, 0]} color="#f4f0e6" roughness={0.9} />
        {/* Pedals + candle holders */}
        {[-0.08, 0, 0.08].map((x) => <Box key={x} size={[0.03, 0.015, 0.07]} position={[x, 0.05, depth / 2 - 0.06]} {...BRASS} />)}
        {[-1, 1].map((s) => <Box key={s} size={[0.05, 0.02, 0.05]} position={[s * (width / 2 - 0.12), 0.98, -0.02]} {...BRASS} />)}
      </group>
      {/* Bench */}
      <group position={PLACEMENTS.bench.pos} rotation={[0, Math.PI / 2, 0]}>
        <mesh position={[0, 0.47, 0]} castShadow receiveShadow>
          <boxGeometry args={[0.62, 0.06, 0.34]} />
          <meshStandardMaterial map={benchWood} roughness={0.4} />
        </mesh>
        {[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([sx, sz]) => (
          <Box key={`${sx}${sz}`} size={[0.04, 0.44, 0.04]} position={[sx * 0.27, 0.22, sz * 0.13]} {...LACQUER} />
        ))}
      </group>
    </group>
  );
};

export default Piano;
