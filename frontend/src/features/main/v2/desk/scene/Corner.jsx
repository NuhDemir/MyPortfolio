import { useMemo } from "react";
import * as THREE from "three";
import { RoundedBox, useTexture } from "@react-three/drei";
import { woodFloor, rug as rugTexture } from "../../../room/scene/materials.js";
import { FLOOR, HALF, WALL, PLACE } from "../layout.js";

/**
 * Diorama corner: bevelled floor slab, two thick walls showing their section
 * (the "cutaway" look of isometric room renders), parquet, plaster and a rug.
 */
const Corner = ({ night }) => {
  const floorMap = useMemo(() => {
    const t = woodFloor().clone();
    t.repeat.set(1.4, 1.4);
    t.needsUpdate = true;
    return t;
  }, []);
  // Poly Haven CC0 "plaster_grey_04": clean micro-cement plaster (colour + normal + roughness)
  const wallTex = useTexture({
    map: "/textures/wall/plaster_grey_04_diff.jpg",
    normalMap: "/textures/wall/plaster_grey_04_nor.jpg",
    roughnessMap: "/textures/wall/plaster_grey_04_rough.jpg",
  }, (t) => {
    Object.values(t).forEach((tex) => {
      tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
      tex.repeat.set(2.2, 1.7);
      tex.anisotropy = 8;
    });
    t.map.colorSpace = THREE.SRGBColorSpace;
  });
  const rugMap = useMemo(rugTexture, []);
  const wallColor = night ? "#e2ddd6" : "#f4f1ec"; // warm off-white tint over the grey plaster
  const { size, slab } = FLOOR;
  const { h, t } = WALL;

  return (
    <group>
      {/* Slab with a visible section edge */}
      <RoundedBox args={[size + t, slab, size + t]} radius={0.035} smoothness={4} position={[-t / 2, -slab / 2, -t / 2]} receiveShadow castShadow>
        <meshStandardMaterial color={night ? "#5b4a3d" : "#cdb59a"} roughness={0.8} />
      </RoundedBox>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.002, 0]} receiveShadow>
        <planeGeometry args={[size, size]} />
        <meshStandardMaterial map={floorMap} roughness={0.5} />
      </mesh>

      {/* Back + left walls (thick, bevelled section) */}
      <RoundedBox args={[size + t, h, t]} radius={0.03} smoothness={4} position={[-t / 2, h / 2, -HALF - t / 2]} castShadow receiveShadow>
        <meshStandardMaterial color={wallColor} roughness={0.9} />
      </RoundedBox>
      <RoundedBox args={[t, h, size]} radius={0.03} smoothness={4} position={[-HALF - t / 2, h / 2, 0]} castShadow receiveShadow>
        <meshStandardMaterial color={wallColor} roughness={0.9} />
      </RoundedBox>
      {/* Interior faces: real plaster PBR */}
      <mesh position={[0, h / 2, -HALF + 0.001]} receiveShadow>
        <planeGeometry args={[size, h]} />
        <meshStandardMaterial {...wallTex} color={wallColor} normalScale={new THREE.Vector2(0.6, 0.6)} />
      </mesh>
      <mesh position={[-HALF + 0.001, h / 2, 0]} rotation={[0, Math.PI / 2, 0]} receiveShadow>
        <planeGeometry args={[size, h]} />
        <meshStandardMaterial {...wallTex} color={wallColor} normalScale={new THREE.Vector2(0.6, 0.6)} />
      </mesh>

      {/* Skirting boards */}
      <mesh position={[0, 0.045, -HALF + 0.008]} receiveShadow>
        <boxGeometry args={[size, 0.09, 0.016]} />
        <meshStandardMaterial color="#f7f4ee" roughness={0.6} />
      </mesh>
      <mesh position={[-HALF + 0.008, 0.045, 0]} receiveShadow>
        <boxGeometry args={[0.016, 0.09, size]} />
        <meshStandardMaterial color="#f7f4ee" roughness={0.6} />
      </mesh>

      {/* Rug */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[PLACE.rug.pos[0], 0.006, PLACE.rug.pos[2]]} receiveShadow>
        <planeGeometry args={PLACE.rug.size} />
        <meshStandardMaterial map={rugMap} roughness={1} />
      </mesh>
    </group>
  );
};

export default Corner;
