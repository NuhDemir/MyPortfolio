import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame, useThree } from "@react-three/fiber";
import { roomStore, selectCameraSubject } from "../application/roomStore.js";
import { cameraState, playerState } from "./player/cameraState.js";

/**
 * Camera behaviours by phase:
 *  gate     – slow orbit around the diorama behind the loader
 *  intro    – cinematic fly-in (ease-out-expo), then a gentle drift
 *  explore  – third-person follow (drag = orbit) or "overview" mode
 *  focus    – glide to the interactable's authored pose
 *  tour     – same as focus, stepping through stops
 * Also publishes cameraState.focus (DOF target).
 */
const ELEVATION = 0.62;
const FLY_MS = 2600;
const easeOutExpo = (t) => (t >= 1 ? 1 : 1 - 2 ** (-10 * t));

const orbitPose = (out, look, yaw, dist, elev, center) => {
  look.copy(center);
  out.set(
    center.x + Math.sin(yaw) * Math.cos(elev) * dist,
    center.y + Math.sin(elev) * dist,
    center.z + Math.cos(yaw) * Math.cos(elev) * dist,
  );
};

const CameraRig = ({ live }) => {
  const { camera, size, gl } = useThree();
  const pos = useRef(new THREE.Vector3(12, 10, 14));
  const look = useRef(new THREE.Vector3(0, 1, 0));
  const tmpPos = useMemo(() => new THREE.Vector3(), []);
  const tmpLook = useMemo(() => new THREE.Vector3(), []);
  const gatePos = useMemo(() => new THREE.Vector3(), []);
  const gateLook = useMemo(() => new THREE.Vector3(), []);
  const center = useMemo(() => new THREE.Vector3(0, 0.9, -0.3), []);
  const offsetX = useRef(0);

  // Drag-to-orbit (horizontal drags only; short clicks stay click-to-move).
  useEffect(() => {
    const el = gl.domElement;
    let drag = null;
    const down = (e) => { if (e.button === 0) drag = { x: e.clientX, y: e.clientY, yaw: cameraState.yaw, axis: null }; };
    const move = (e) => {
      if (!drag) return;
      const dx = e.clientX - drag.x;
      const dy = e.clientY - drag.y;
      if (!drag.axis && Math.hypot(dx, dy) > 8) drag.axis = Math.abs(dx) > Math.abs(dy) || e.pointerType === "mouse" ? "x" : "y";
      if (drag.axis !== "x") return;
      cameraState.yaw = THREE.MathUtils.clamp(drag.yaw - dx * 0.006, -1.15, 1.15);
    };
    const up = () => { drag = null; };
    el.addEventListener("pointerdown", down);
    window.addEventListener("pointermove", move, { passive: true });
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", up);
    return () => {
      el.removeEventListener("pointerdown", down);
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", up);
    };
  }, [gl]);

  useFrame((state, rawDt) => {
    const dt = Math.min(rawDt, 1 / 20);
    const t = state.clock.elapsedTime;
    const s = roomStore.getState();
    const reduced = live.current.reduced;
    const aspect = size.width / Math.max(1, size.height);
    const portrait = aspect < 1;
    const subject = selectCameraSubject(s);
    const wide = portrait ? 1.45 : 1;
    let k = 3.2;
    let snap = false;

    // Gate pose: high, slowly orbiting (also the fly-in origin).
    orbitPose(gatePos, gateLook, 0.9 + (reduced ? 0 : t * 0.05), 15 * wide, 0.78, center);

    if (subject) {
      tmpPos.set(...subject.focus.position);
      tmpLook.set(...subject.focus.target);
      if (portrait) tmpPos.sub(tmpLook).multiplyScalar(1.45).add(tmpLook);
      k = 2.6;
    } else if (s.phase === "gate") {
      tmpPos.copy(gatePos);
      tmpLook.copy(gateLook);
      k = 1.2;
    } else if (s.phase === "intro" || s.camMode === "overview") {
      const drift = reduced ? 0 : Math.sin(t * 0.12) * 0.18;
      orbitPose(tmpPos, tmpLook, 0.32 + drift + (s.camMode === "overview" ? cameraState.yaw : 0), 8.4 * wide, 0.62, center);
      if (s.phase === "intro" && s.flyAt) {
        const p = reduced ? 1 : Math.min(1, (performance.now() - s.flyAt) / FLY_MS);
        if (p < 1) {
          const e = easeOutExpo(p);
          tmpPos.lerpVectors(gatePos, tmpPos, e);
          tmpLook.lerpVectors(gateLook, tmpLook, e);
          tmpPos.y += Math.sin(p * Math.PI) * 1.2; // slight arc
          snap = true;
        }
      }
      k = 1.8;
    } else {
      const d = (portrait ? 6.6 : 5.2);
      const c = tmpLook.set(playerState.x, 0.95, playerState.z);
      orbitPose(tmpPos, tmpLook, cameraState.yaw, d, ELEVATION, c);
      k = 4;
    }

    // Handheld "breathing" so the frame never feels frozen.
    if (!reduced && !snap) {
      tmpPos.x += Math.sin(t * 0.7) * 0.025;
      tmpPos.y += Math.sin(t * 0.9 + 1) * 0.02;
    }

    const f = reduced || snap ? 1 : 1 - Math.exp(-k * dt);
    pos.current.lerp(tmpPos, f);
    look.current.lerp(tmpLook, f);
    camera.position.copy(pos.current);
    camera.lookAt(look.current);
    cameraState.focus.copy(look.current);

    // Keep the subject clear of overlays: intro card (left) / side panel (right).
    const desktop = !portrait && size.width > 900;
    const wantOffset = !desktop ? 0 : s.phase === "intro" ? -size.width * 0.16 : s.phase === "focus" ? size.width * 0.17 : 0;
    offsetX.current += (wantOffset - offsetX.current) * (reduced ? 1 : 1 - Math.exp(-3 * dt));
    camera.setViewOffset(size.width, size.height, offsetX.current, 0, size.width, size.height);
  });

  return null;
};

export default CameraRig;
