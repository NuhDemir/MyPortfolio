import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { PLAYER, OBSTACLES, WALKABLE } from "../../domain/layout.js";
import { INTERACTABLES, INTERACT_RADIUS, getInteractable } from "../../domain/interactables.js";
import { resolveCircle, findNearby } from "../../domain/collision.js";
import { roomStore, roomActions } from "../../application/roomStore.js";
import { moveInput } from "../../application/moveInput.js";
import { cameraState, playerState } from "./cameraState.js";
import Avatar from "./Avatar.jsx";

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const angleLerp = (a, b, t) => {
  let d = ((b - a + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (d < -Math.PI) d += Math.PI * 2;
  return a + d * t;
};

const Player = ({ live }) => {
  const root = useRef();
  const lastNearby = useRef(null);

  useFrame((_, rawDt) => {
    const dt = Math.min(rawDt, 1 / 30);
    const s = roomStore.getState();
    const p = playerState;
    const canMove = s.phase === "explore" || s.phase === "intro";

    let vx = 0;
    let vz = 0;
    const input = moveInput.read();

    if (canMove && input.active) {
      if (s.moveTarget) roomActions.clearMove();
      if (s.phase === "intro") roomActions.enter();
      // Camera-relative: forward is away from the camera on the floor plane.
      const yaw = cameraState.yaw;
      const fx = -Math.sin(yaw);
      const fz = -Math.cos(yaw);
      const rx = -fz;
      const rz = fx;
      vx = (fx * input.y + rx * input.x) * PLAYER.speed;
      vz = (fz * input.y + rz * input.x) * PLAYER.speed;
    } else if (canMove && s.moveTarget) {
      const tx = clamp(s.moveTarget.x, WALKABLE.minX, WALKABLE.maxX);
      const tz = clamp(s.moveTarget.z, WALKABLE.minZ, WALKABLE.maxZ);
      const dx = tx - p.x;
      const dz = tz - p.z;
      const dist = Math.hypot(dx, dz);
      if (dist < 0.06) {
        const id = s.moveTarget.id;
        roomActions.clearMove();
        if (id) {
          const it = getInteractable(id);
          p.yaw = Math.atan2(it.anchor[0] - p.x, it.anchor[2] - p.z);
          roomActions.open(id);
        }
      } else {
        const sp = Math.min(PLAYER.speed, dist * 4);
        vx = (dx / dist) * sp;
        vz = (dz / dist) * sp;
      }
    }

    // Integrate + collide (slide along furniture and walls).
    const [nx, nz] = resolveCircle(p.x + vx * dt, p.z + vz * dt, PLAYER.radius, OBSTACLES);
    const moved = Math.hypot(nx - p.x, nz - p.z) / dt;
    // Stuck against something while auto-walking → give up instead of jittering.
    if (s.moveTarget && !input.active && moved < 0.05 && Math.hypot(vx, vz) > 0.5) roomActions.clearMove();
    p.x = nx;
    p.z = nz;
    p.speed += (moved - p.speed) * (1 - Math.exp(-12 * dt));
    if (Math.hypot(vx, vz) > 0.1) p.yaw = angleLerp(p.yaw, Math.atan2(vx, vz), 1 - Math.exp(-12 * dt));

    root.current.position.set(p.x, 0, p.z);
    root.current.rotation.y = p.yaw;

    // Proximity → prompt
    const near = canMove ? findNearby(p.x, p.z, INTERACTABLES, INTERACT_RADIUS) : null;
    const id = near?.id ?? null;
    if (id !== lastNearby.current) {
      lastNearby.current = id;
      roomActions.setNearby(id);
    }
  });

  return (
    <group ref={root} position={PLAYER.spawn} rotation={[0, playerState.yaw, 0]}>
      <Avatar live={live} />
    </group>
  );
};

export default Player;
