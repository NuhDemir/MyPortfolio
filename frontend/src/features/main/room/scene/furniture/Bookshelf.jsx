import { useMemo } from "react";
import { PLACEMENTS } from "../../domain/layout.js";
import { walnut } from "../materials.js";
import { Box, Cyl } from "./parts.jsx";

const SPINES = ["#7a3b2e", "#2f4a45", "#c9b28a", "#3f4a63", "#a9573b", "#566b4f", "#d6cbb5", "#6b5a7a", "#8c7a5b", "#2e2e33"];

const hash = (s) => {
  let h = 2166136261;
  for (let i = 0; i < s.length; i += 1) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return Math.abs(h);
};

/** Book list: real posts first (deterministic colour/height from slug), then filler. */
const useBooks = (posts) =>
  useMemo(() => {
    const real = posts.slice(0, 18).map((p) => ({ key: p.slug, seed: hash(String(p.slug)) }));
    const filler = Array.from({ length: Math.max(0, 30 - real.length) }, (_, i) => ({ key: `f${i}`, seed: hash(`filler-${i}`) }));
    return [...real, ...filler].map((b) => ({
      ...b,
      color: SPINES[b.seed % SPINES.length],
      h: 0.2 + (b.seed % 7) * 0.012,
      t: 0.025 + (b.seed % 4) * 0.006,
      lean: b.seed % 11 === 0 ? 0.18 : 0,
    }));
  }, [posts]);

const Bookshelf = ({ posts }) => {
  const wood = useMemo(() => walnut(true), []);
  const books = useBooks(posts);
  const { pos, size } = PLACEMENTS.bookshelf;
  const [depth, height, width] = size;
  const shelves = [0.08, 0.5, 0.92, 1.34, 1.76];

  // Fill shelves left→right
  const placed = [];
  let shelf = 0;
  let z = -width / 2 + 0.06;
  books.forEach((b) => {
    if (shelf >= shelves.length - 1) return;
    if (z + b.t > width / 2 - (shelf === 1 ? 0.35 : 0.06)) { shelf += 1; z = -width / 2 + 0.06; }
    if (shelf >= shelves.length - 1) return;
    placed.push({ ...b, y: shelves[shelf] + 0.02 + b.h / 2, z: z + b.t / 2 });
    z += b.t + 0.004;
  });

  return (
    <group position={pos} rotation={[0, -Math.PI / 2, 0]}>
      {/* Carcass (local: x = width, z = depth, facing +z) */}
      {[-1, 1].map((s) => (
        <mesh key={s} position={[s * (width / 2 - 0.01), height / 2, 0]} castShadow receiveShadow>
          <boxGeometry args={[0.02, height, depth]} />
          <meshStandardMaterial map={wood} roughness={0.5} />
        </mesh>
      ))}
      <Box size={[width, height, 0.01]} position={[0, height / 2, -depth / 2 + 0.005]} color="#8f6b4c" roughness={0.6} />
      {shelves.concat([height - 0.01]).map((y) => (
        <mesh key={y} position={[0, y, 0]} castShadow receiveShadow>
          <boxGeometry args={[width, 0.025, depth]} />
          <meshStandardMaterial map={wood} roughness={0.5} />
        </mesh>
      ))}
      {placed.map((b) => (
        <Box
          key={b.key}
          size={[b.t, b.h, depth * 0.78]}
          position={[b.z, b.y, 0.02]}
          rotation={[0, 0, b.lean]}
          color={b.color}
          roughness={0.75}
        />
      ))}
      {/* Little objects: vase + record player cartridge box */}
      <Cyl r={0.05} rb={0.04} h={0.16} position={[width / 2 - 0.18, shelves[1] + 0.09, 0]} color="#e6e1d6" roughness={0.3} />
      <Box size={[0.12, 0.08, 0.12]} position={[width / 2 - 0.2, shelves[3] + 0.05, 0]} color="#c46a4a" roughness={0.6} />
    </group>
  );
};

export default Bookshelf;
