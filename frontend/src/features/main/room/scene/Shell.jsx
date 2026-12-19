import { useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { useSvgTexture } from "../../v3/scene/svgTextures.js";
import { ROOM, HALF_W, HALF_D, WINDOW, DOOR } from "../domain/layout.js";
import { woodFloor, plaster, walnut } from "./materials.js";
import { roomActions } from "../application/roomStore.js";

/**
 * Diorama shell: a floor slab and 20 cm thick walls, so the room reads as a
 * solid object. Each wall fades out smoothly when it stands between the camera
 * and the room (dot(wallNormal, cameraDir) < 0) — an animated cutaway.
 */
const T = 0.2; // wall thickness
const SLAB = 0.28;

const skySVG = (night) => night
  ? `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="360" viewBox="0 0 512 360">
      <defs><linearGradient id="s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0d1630"/><stop offset="1" stop-color="#2b3a5c"/></linearGradient>
      <radialGradient id="m"><stop offset="0" stop-color="#fffbe8"/><stop offset=".55" stop-color="#f3eccf"/><stop offset="1" stop-color="#f3eccf" stop-opacity="0"/></radialGradient></defs>
      <rect width="512" height="360" fill="url(#s)"/>
      ${Array.from({ length: 50 }, (_, i) => `<circle cx="${(i * 97) % 512}" cy="${(i * 53) % 190}" r="${(i % 3) * 0.5 + 0.6}" fill="#fff" opacity="${0.3 + (i % 5) * 0.12}"/>`).join("")}
      <circle cx="380" cy="80" r="46" fill="url(#m)"/><circle cx="380" cy="80" r="22" fill="#fbf6df"/>
      <path d="M0 270h40v-40h30v20h40v-60h50v80h30v-30h40v50h60v-90h45v70h35v-40h50v60h52v120H0z" fill="#121a2c"/>
      ${Array.from({ length: 22 }, (_, i) => `<rect x="${12 + ((i * 41) % 480)}" y="${235 + ((i * 17) % 60)}" width="6" height="8" fill="#f7c873" opacity="${0.5 + (i % 3) * 0.2}"/>`).join("")}
    </svg>`
  : `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="360" viewBox="0 0 512 360">
      <defs><linearGradient id="s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8fbbe6"/><stop offset=".7" stop-color="#d8e8f3"/><stop offset="1" stop-color="#f1efe6"/></linearGradient>
      <filter id="b"><feGaussianBlur stdDeviation="6"/></filter></defs>
      <rect width="512" height="360" fill="url(#s)"/>
      <g fill="#fff" opacity=".85" filter="url(#b)"><ellipse cx="120" cy="90" rx="80" ry="22"/><ellipse cx="170" cy="78" rx="50" ry="20"/><ellipse cx="390" cy="130" rx="90" ry="18"/></g>
      <path d="M0 280c40-30 70-34 110-20s70-36 120-30 80 40 130 26 100-30 152-8v112H0z" fill="#9db08f"/>
      <path d="M0 300c60-20 120-10 180 4s140 0 200-12 90 6 132 16v52H0z" fill="#7f9874"/>
      <path d="M300 300v-60h70v60z" fill="#d9cdb8"/><path d="M292 244l43-30 43 30z" fill="#a46a4f"/>
    </svg>`;

/** A wall = several boxes sharing one fade-able material. */
const Wall = ({ normal, children, baseColor, map }) => {
  const mat = useMemo(
    () => new THREE.MeshStandardMaterial({ map, color: baseColor, roughness: 0.95, transparent: true }),
    [map, baseColor],
  );
  const group = useRef();
  const n = useMemo(() => new THREE.Vector3(...normal), [normal]);
  const dir = useMemo(() => new THREE.Vector3(), []);

  useFrame(({ camera }, dt) => {
    dir.set(camera.position.x, 0, camera.position.z).normalize();
    const facing = n.dot(dir); // < 0 → wall is between camera and room
    const target = THREE.MathUtils.smoothstep(facing, -0.55, -0.15);
    mat.opacity += (target - mat.opacity) * (1 - Math.exp(-6 * dt));
    mat.depthWrite = mat.opacity > 0.98;
    group.current.visible = mat.opacity > 0.02;
  });

  return <group ref={group}>{children(mat)}</group>;
};

const Slab = ({ size, position, material }) => (
  <mesh position={position} material={material} castShadow receiveShadow>
    <boxGeometry args={size} />
  </mesh>
);

const Shell = ({ night }) => {
  const floorMap = useMemo(woodFloor, []);
  const wallMap = useMemo(plaster, []);
  const trimMap = useMemo(() => walnut(true), []);
  const sky = useSvgTexture(skySVG(night), 512, 360);

  const floorMat = useMemo(() => new THREE.MeshStandardMaterial({ map: floorMap, roughness: 0.55 }), [floorMap]);
  const slabMat = useMemo(() => new THREE.MeshStandardMaterial({ map: trimMap, roughness: 0.7 }), [trimMap]);
  const trimMat = useMemo(() => new THREE.MeshStandardMaterial({ color: "#f3efe7", roughness: 0.6 }), []);
  const frameMat = useMemo(() => new THREE.MeshStandardMaterial({ map: trimMap, roughness: 0.5 }), [trimMap]);
  const wallColor = night ? "#cfc6d6" : "#f4efe6";

  const { x: wx, y: wy, w: ww, h: wh } = WINDOW;
  const H = ROOM.h;
  const W = ROOM.w + T * 2;
  const D = ROOM.d + T * 2;

  return (
    <group>
      {/* Floor slab (diorama base) + walkable floor surface */}
      <Slab size={[W, SLAB, D]} position={[0, -SLAB / 2 - 0.001, 0]} material={slabMat} />
      <mesh
        rotation={[-Math.PI / 2, 0, 0]}
        position={[0, 0.0005, 0]}
        receiveShadow
        material={floorMat}
        onClick={(e) => {
          if (e.delta > 6) return;
          e.stopPropagation();
          roomActions.moveTo(e.point.x, e.point.z);
        }}
      >
        <planeGeometry args={[ROOM.w, ROOM.d]} />
      </mesh>

      {/* Back wall with window opening */}
      <Wall normal={[0, 0, 1]} baseColor={wallColor} map={wallMap}>
        {(m) => {
          const z = -HALF_D - T / 2;
          const leftW = wx - ww / 2 + HALF_W + T;
          const rightW = HALF_W + T - (wx + ww / 2);
          return (
            <>
              <Slab size={[W, wy - wh / 2, T]} position={[0, (wy - wh / 2) / 2, z]} material={m} />
              <Slab size={[W, H - (wy + wh / 2), T]} position={[0, (H + wy + wh / 2) / 2, z]} material={m} />
              <Slab size={[leftW, wh, T]} position={[-HALF_W - T + leftW / 2, wy, z]} material={m} />
              <Slab size={[rightW, wh, T]} position={[HALF_W + T - rightW / 2, wy, z]} material={m} />
            </>
          );
        }}
      </Wall>
      <Wall normal={[1, 0, 0]} baseColor={wallColor} map={wallMap}>
        {(m) => <Slab size={[T, H, D]} position={[-HALF_W - T / 2, H / 2, 0]} material={m} />}
      </Wall>
      <Wall normal={[-1, 0, 0]} baseColor={wallColor} map={wallMap}>
        {(m) => (
          <>
            {/* Right wall with a door opening */}
            <Slab size={[T, H, DOOR.z - DOOR.w / 2 + HALF_D + T]} position={[HALF_W + T / 2, H / 2, (-HALF_D - T + DOOR.z - DOOR.w / 2) / 2]} material={m} />
            <Slab size={[T, H, HALF_D + T - (DOOR.z + DOOR.w / 2)]} position={[HALF_W + T / 2, H / 2, (HALF_D + T + DOOR.z + DOOR.w / 2) / 2]} material={m} />
            <Slab size={[T, H - DOOR.h, DOOR.w]} position={[HALF_W + T / 2, (H + DOOR.h) / 2, DOOR.z]} material={m} />
          </>
        )}
      </Wall>
      <Wall normal={[0, 0, -1]} baseColor={wallColor} map={wallMap}>
        {(m) => <Slab size={[W, H, T]} position={[0, H / 2, HALF_D + T / 2]} material={m} />}
      </Wall>

      {/* Window: view, frame, sill, glass */}
      <group position={[0, 0, -HALF_D]}>
        <mesh position={[wx, wy, -T - 0.8]}>
          <planeGeometry args={[ww * 2.4, wh * 2.4]} />
          <meshBasicMaterial map={sky} toneMapped={false} />
        </mesh>
        {[
          [[ww + 0.12, 0.07, 0.12], [wx, wy + wh / 2, -0.04]],
          [[ww + 0.12, 0.07, 0.12], [wx, wy - wh / 2, -0.04]],
          [[0.07, wh, 0.12], [wx - ww / 2, wy, -0.04]],
          [[0.07, wh, 0.12], [wx + ww / 2, wy, -0.04]],
          [[0.04, wh, 0.05], [wx, wy, -0.08]],
          [[ww, 0.04, 0.05], [wx, wy + 0.12, -0.08]],
          [[ww + 0.3, 0.05, 0.26], [wx, wy - wh / 2 - 0.04, 0.06]],
        ].map(([args, pos], i) => (
          <mesh key={i} position={pos} castShadow receiveShadow material={frameMat}>
            <boxGeometry args={args} />
          </mesh>
        ))}
        <mesh position={[wx, wy, -0.1]} raycast={() => null}>
          <planeGeometry args={[ww, wh]} />
          <meshPhysicalMaterial color="#dfeaf2" transparent opacity={0.1} roughness={0.05} depthWrite={false} />
        </mesh>
      </group>

      {/* Door leaf sits in the right-wall opening, slightly ajar */}
      <group position={[HALF_W + 0.02, 0, DOOR.z - DOOR.w / 2]} rotation={[0, -0.35, 0]}>
        <mesh position={[0.02, DOOR.h / 2, DOOR.w / 2]} castShadow receiveShadow>
          <boxGeometry args={[0.04, DOOR.h - 0.02, DOOR.w - 0.02]} />
          <meshStandardMaterial color={night ? "#8f8577" : "#e9e2d5"} roughness={0.7} />
        </mesh>
        <mesh position={[-0.03, 1.0, DOOR.w - 0.12]}>
          <sphereGeometry args={[0.035, 16, 12]} />
          <meshStandardMaterial color="#c9a76a" metalness={0.9} roughness={0.25} />
        </mesh>
      </group>

      {/* Baseboards */}
      {[
        [[ROOM.w, 0.1, 0.02], [0, 0.05, -HALF_D + 0.011], 0],
        [[ROOM.d, 0.1, 0.02], [-HALF_W + 0.011, 0.05, 0], Math.PI / 2],
      ].map(([args, pos, ry], i) => (
        <mesh key={i} position={pos} rotation={[0, ry, 0]} material={trimMat} receiveShadow>
          <boxGeometry args={args} />
        </mesh>
      ))}
    </group>
  );
};

export default Shell;
