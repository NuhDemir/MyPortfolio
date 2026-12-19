import { useLayoutEffect, useMemo, useRef, useState } from "react";
import { useArtworkTexture } from "./useArtworkTexture.js";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { RoundedBox, useCursor } from "@react-three/drei";
import { ToonMat, Ink, usePalette } from "./toon.jsx";
import { useScene, damp } from "./sceneContext.js";
import { useSvgTexture, vinylSVG, sheenSVG, labelSVG, plateSVG } from "./svgTextures.js";

/* ── Geometry constants (1 unit ≈ 10 cm) ────────────────────────────────── */
const TOP = 0.52;                        // plinth top surface
const PLATTER = new THREE.Vector2(-0.45, 0); // platter centre (x, z)
const VINYL_R = 1.12;
const LABEL_R = 0.42;
const PIVOT = new THREE.Vector2(1.15, -0.85); // tonearm pivot (x, z)
const ARM_LEN = 1.75;
const ARM_Y = 0.36;                      // arm height above TOP
const RPM_33 = (33.333 / 60) * Math.PI * 2;
const LID_OPEN = -1.22;

/** Distance from needle to platter centre for a given arm yaw θ. */
const needleRadius = (theta) => {
  const x = PIVOT.x - ARM_LEN * Math.sin(theta);
  const z = PIVOT.y + ARM_LEN * Math.cos(theta);
  return Math.hypot(x - PLATTER.x, z - PLATTER.y);
};

/** θ where the needle sits at radius r (radius shrinks monotonically with θ). */
const thetaForRadius = (r) => {
  let lo = 0;
  let hi = 1.3;
  for (let i = 0; i < 32; i += 1) {
    const mid = (lo + hi) / 2;
    if (needleRadius(mid) > r) lo = mid;
    else hi = mid;
  }
  return (lo + hi) / 2;
};

const THETA_OUTER = thetaForRadius(VINYL_R - 0.08);
const THETA_INNER = thetaForRadius(LABEL_R + 0.1);

/* ── Artwork → label texture, falls back to the hand-drawn label ───────── */
const useLabelTexture = (artworkUrl) => {
  const p = usePalette();
  const fallback = useSvgTexture(labelSVG(p.label, p.ink), 256);
  const art = useArtworkTexture(artworkUrl);
  return art || fallback;
};

/* ── Small push button with press animation ─────────────────────────────── */
const PushButton = ({ position, size, color, onPress, label, pressed = false }) => {
  const ref = useRef();
  const [hover, setHover] = useState(false);
  const bump = useRef(0);
  useCursor(hover);

  useFrame((_, dt) => {
    bump.current = Math.max(0, bump.current - dt * 4);
    const depth = (pressed ? 0.025 : 0) + Math.sin(bump.current * Math.PI) * 0.03;
    ref.current.position.y = position[1] + size[1] / 2 - depth;
  });

  return (
    <RoundedBox
      ref={ref}
      args={size}
      radius={0.025}
      smoothness={3}
      position={[position[0], position[1] + size[1] / 2, position[2]]}
      onPointerOver={(e) => { e.stopPropagation(); setHover(true); }}
      onPointerOut={() => setHover(false)}
      onClick={(e) => {
        e.stopPropagation();
        if (e.delta > 6) return;
        bump.current = 1;
        onPress();
      }}
      userData={{ label }}
    >
      <ToonMat color={hover ? new THREE.Color(color).offsetHSL(0, 0, 0.08) : color} />
      <Ink thickness={0.014} />
    </RoundedBox>
  );
};

/* ── Tiny SVG text decal ─────────────────────────────────────────────────── */
const Decal = ({ text, position, width = 0.22, ink }) => {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="128" height="48" viewBox="0 0 128 48"><text x="64" y="34" text-anchor="middle" font-family="ui-monospace, Menlo, monospace" font-weight="700" font-size="28" fill="${ink}">${text}</text></svg>`;
  const tex = useSvgTexture(svg, 128, 48);
  return (
    <mesh position={position} rotation={[-Math.PI / 2, 0, 0]}>
      <planeGeometry args={[width, width * 0.375]} />
      <meshBasicMaterial map={tex} transparent depthWrite={false} toneMapped={false} />
    </mesh>
  );
};

/* ═══════════════════════════════════════════════════════════════════════ */
const Turntable = ({ artworkUrl, trackCount, isPlaying, ...props }) => {
  const p = usePalette();
  const { live, actions } = useScene();

  const rootRef = useRef();
  const spinRef = useRef();
  const armYawRef = useRef();
  const armLiftRef = useRef();
  const lidRef = useRef();
  const knobRef = useRef();
  const ledRef = useRef();

  const spin = useRef({ speed: 0 });
  const arm = useRef({ theta: 0, lift: 0.1, drag: null });
  const knobDrag = useRef(null);

  const [armHover, setArmHover] = useState(false);
  const [knobHover, setKnobHover] = useState(false);
  const [vinylHover, setVinylHover] = useState(false);
  useCursor(armHover || knobHover || vinylHover, arm.current.drag ? "grabbing" : "pointer");

  const vinylTex = useSvgTexture(vinylSVG(trackCount), 512);
  const sheenTex = useSvgTexture(sheenSVG(), 512);
  const plateTex = useSvgTexture(plateSVG(p.ink), 512, 64);
  const labelTex = useLabelTexture(artworkUrl);

  const dragPlane = useMemo(() => new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), []);
  const hit = useMemo(() => new THREE.Vector3(), []);

  // The acrylic lid must never swallow clicks meant for the record.
  useLayoutEffect(() => {
    const id = requestAnimationFrame(() => {
      lidRef.current?.traverse((o) => { o.raycast = () => null; });
    });
    return () => cancelAnimationFrame(id);
  }, []);

  const baseY = props.position?.[1] ?? 0;

  useFrame((_, dt) => {
    const { isPlaying, progress, volume, muted, beat, reduced } = live.current;
    const a = arm.current;

    // Platter: spin up / spin down like a real motor.
    const targetSpeed = isPlaying ? RPM_33 : 0;
    spin.current.speed += (targetSpeed - spin.current.speed) * damp(isPlaying ? 1.6 : 2.4, dt);
    spinRef.current.rotation.y -= spin.current.speed * dt;

    // Tonearm: swing → drop needle → track progress inward.
    const tracking = THETA_OUTER + (THETA_INNER - THETA_OUTER) * Math.min(1, Math.max(0, progress));
    const targetTheta = a.drag ? a.drag.theta : isPlaying ? tracking : 0;
    const k = reduced ? 14 : 3.2;
    a.theta += (targetTheta - a.theta) * damp(k, dt);
    const seated = isPlaying && !a.drag && Math.abs(a.theta - targetTheta) < 0.03;
    a.lift += ((seated ? 0 : 0.09) - a.lift) * damp(k * 1.4, dt);
    armYawRef.current.rotation.y = -a.theta;
    armLiftRef.current.rotation.x = -a.lift;

    // Lid opens while playing.
    const lidTarget = isPlaying ? LID_OPEN : 0;
    lidRef.current.rotation.x += (lidTarget - lidRef.current.rotation.x) * damp(reduced ? 20 : 2.6, dt);

    // Volume knob mirrors the real volume.
    const v = muted ? 0 : volume;
    knobRef.current.rotation.y += ((2.4 - v * 4.8) - knobRef.current.rotation.y) * damp(10, dt);

    // LED breathes with the beat.
    const led = ledRef.current.material;
    led.color.set(isPlaying ? p.led : p.rubber);
    ledRef.current.scale.setScalar(1 + (isPlaying && !reduced ? beat * 0.35 : 0));
    rootRef.current.position.y = baseY + (isPlaying && !reduced ? beat * 0.012 : 0);
  });

  /* ── Tonearm drag = seek ── */
  const armWorldY = () => {
    rootRef.current.updateWorldMatrix(true, false);
    return new THREE.Vector3(0, TOP + ARM_Y, 0).applyMatrix4(rootRef.current.matrixWorld).y;
  };

  const thetaFromRay = (ray) => {
    dragPlane.constant = -armWorldY();
    if (!ray.intersectPlane(dragPlane, hit)) return null;
    const local = rootRef.current.worldToLocal(hit.clone());
    const vx = local.x - PIVOT.x;
    const vz = local.z - PIVOT.y;
    const theta = Math.atan2(-vx, vz);
    return Math.min(THETA_INNER, Math.max(THETA_OUTER, theta));
  };

  const onArmDown = (e) => {
    e.stopPropagation();
    live.current.locked = true;
    e.target.setPointerCapture?.(e.pointerId);
    const theta = thetaFromRay(e.ray) ?? arm.current.theta;
    arm.current.drag = { theta };
  };
  const onArmMove = (e) => {
    if (!arm.current.drag) return;
    e.stopPropagation();
    const theta = thetaFromRay(e.ray);
    if (theta != null) arm.current.drag.theta = theta;
  };
  const onArmUp = (e) => {
    if (!arm.current.drag) return;
    e.stopPropagation();
    e.target.releasePointerCapture?.(e.pointerId);
    const f = (arm.current.drag.theta - THETA_OUTER) / (THETA_INNER - THETA_OUTER);
    arm.current.drag = null;
    live.current.locked = false;
    actions.seekFraction(f, { play: true });
  };

  /* ── Volume knob: vertical drag or wheel ── */
  const onKnobDown = (e) => {
    e.stopPropagation();
    live.current.locked = true;
    e.target.setPointerCapture?.(e.pointerId);
    knobDrag.current = { y: e.clientY, v: live.current.muted ? 0 : live.current.volume };
  };
  const onKnobMove = (e) => {
    if (!knobDrag.current) return;
    e.stopPropagation();
    const v = knobDrag.current.v + (knobDrag.current.y - e.clientY) / 160;
    actions.setVolume(Math.min(1, Math.max(0, Math.round(v * 20) / 20)));
  };
  const onKnobUp = (e) => {
    if (!knobDrag.current) return;
    e.target.releasePointerCapture?.(e.pointerId);
    knobDrag.current = null;
    live.current.locked = false;
  };
  const onKnobWheel = (e) => {
    e.stopPropagation();
    const v = (live.current.muted ? 0 : live.current.volume) - Math.sign(e.deltaY) * 0.05;
    actions.setVolume(Math.min(1, Math.max(0, v)));
  };

  const armHandlers = {
    onPointerDown: onArmDown,
    onPointerMove: onArmMove,
    onPointerUp: onArmUp,
    onPointerOver: (e) => { e.stopPropagation(); setArmHover(true); },
    onPointerOut: () => setArmHover(false),
  };

  return (
    <group ref={rootRef} {...props}>
      {/* Feet */}
      {[[-1.6, -1.2], [1.6, -1.2], [-1.6, 1.2], [1.6, 1.2]].map(([x, z]) => (
        <mesh key={`${x}${z}`} position={[x, 0.05, z]} castShadow>
          <cylinderGeometry args={[0.14, 0.16, 0.1, 16]} />
          <ToonMat color={p.rubber} />
        </mesh>
      ))}

      {/* Plinth */}
      <RoundedBox args={[3.6, 0.42, 2.8]} radius={0.1} smoothness={4} position={[0, 0.31, 0]} castShadow receiveShadow>
        <ToonMat color={p.plinth} />
        <Ink thickness={0.03} />
      </RoundedBox>
      {/* Front lettering plate */}
      <mesh position={[0, 0.3, 1.402]}>
        <planeGeometry args={[3.0, 0.375]} />
        <meshBasicMaterial map={plateTex} transparent depthWrite={false} toneMapped={false} />
      </mesh>

      {/* Platter */}
      <group position={[PLATTER.x, TOP, PLATTER.y]}>
        <mesh position={[0, 0.05, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[1.18, 1.18, 0.1, 64]} />
          <ToonMat color={p.platter} />
          <Ink thickness={0.02} />
        </mesh>

        {/* Spinning record */}
        <group
          ref={spinRef}
          position={[0, 0.1, 0]}
          onPointerOver={(e) => { e.stopPropagation(); setVinylHover(true); }}
          onPointerOut={() => setVinylHover(false)}
          onClick={(e) => {
            e.stopPropagation();
            if (e.delta > 6) return;
            actions.toggle();
          }}
        >
          <mesh position={[0, 0.0125, 0]} castShadow>
            <cylinderGeometry args={[VINYL_R, VINYL_R, 0.025, 72]} />
            <ToonMat color={p.rubber} />
            <Ink thickness={0.016} />
          </mesh>
          <mesh position={[0, 0.026, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
            <circleGeometry args={[VINYL_R, 72]} />
            <ToonMat color="#ffffff" map={vinylTex} />
          </mesh>
          <mesh position={[0, 0.028, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <circleGeometry args={[LABEL_R, 48]} />
            <meshBasicMaterial map={labelTex} toneMapped={false} />
          </mesh>
          <mesh position={[0, 0.029, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <ringGeometry args={[LABEL_R - 0.004, LABEL_R + 0.022, 48]} />
            <meshBasicMaterial color={p.ink} />
          </mesh>
        </group>

        {/* Static sheen — reflection stays put while the record turns */}
        <mesh position={[0, 0.132, 0]} rotation={[-Math.PI / 2, 0, 0.4]} raycast={() => null}>
          <circleGeometry args={[VINYL_R, 64]} />
          <meshBasicMaterial map={sheenTex} transparent opacity={0.28} depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} />
        </mesh>

        {/* Spindle */}
        <mesh position={[0, 0.18, 0]}>
          <cylinderGeometry args={[0.03, 0.03, 0.14, 12]} />
          <ToonMat color={p.metal} />
          <Ink thickness={0.008} />
        </mesh>
      </group>

      {/* Tonearm */}
      <group position={[PIVOT.x, TOP, PIVOT.y]}>
        <mesh position={[0, 0.04, 0]} castShadow>
          <cylinderGeometry args={[0.24, 0.26, 0.08, 32]} />
          <ToonMat color={p.metal} />
          <Ink thickness={0.014} />
        </mesh>
        <mesh position={[0, 0.2, 0]} castShadow>
          <cylinderGeometry args={[0.07, 0.08, 0.32, 16]} />
          <ToonMat color={p.metal} />
          <Ink thickness={0.012} />
        </mesh>

        <group ref={armYawRef} position={[0, ARM_Y, 0]}>
          <group ref={armLiftRef}>
            {/* Arm tube */}
            <mesh position={[0, 0, ARM_LEN / 2 - 0.08]} rotation={[Math.PI / 2, 0, 0]} castShadow {...armHandlers}>
              <cylinderGeometry args={[0.036, 0.036, ARM_LEN - 0.16, 12]} />
              <ToonMat color={p.metal} />
              <Ink thickness={0.012} />
            </mesh>
            {/* Counterweight */}
            <mesh position={[0, 0, -0.34]} rotation={[Math.PI / 2, 0, 0]} castShadow {...armHandlers}>
              <cylinderGeometry args={[0.11, 0.11, 0.22, 20]} />
              <ToonMat color={p.rubber} />
              <Ink thickness={0.014} />
            </mesh>
            {/* Headshell + cartridge + finger lift */}
            <group position={[0, -0.06, ARM_LEN - 0.06]}>
              <mesh position={[0, 0, 0]} castShadow {...armHandlers}>
                <boxGeometry args={[0.17, 0.05, 0.26]} />
                <ToonMat color={p.rubber} />
                <Ink thickness={0.012} />
              </mesh>
              <mesh position={[0, -0.06, 0.02]}>
                <boxGeometry args={[0.1, 0.07, 0.14]} />
                <ToonMat color={p.led} />
                <Ink thickness={0.01} />
              </mesh>
              <mesh position={[0.13, 0.02, 0.06]} rotation={[0, 0, -0.4]}>
                <boxGeometry args={[0.12, 0.02, 0.04]} />
                <ToonMat color={p.metal} />
              </mesh>
            </group>
            {/* Invisible fat hit-area so the thin arm is easy to grab (≥44px) */}
            <mesh position={[0, -0.04, ARM_LEN / 2]} {...armHandlers}>
              <boxGeometry args={[0.3, 0.24, ARM_LEN + 0.4]} />
              <meshBasicMaterial transparent opacity={0} depthWrite={false} />
            </mesh>
          </group>
        </group>
      </group>

      {/* Arm rest */}
      <mesh position={[PIVOT.x, TOP + 0.13, PIVOT.y + ARM_LEN - 0.12]}>
        <cylinderGeometry args={[0.04, 0.05, 0.26, 10]} />
        <ToonMat color={p.metal} />
        <Ink thickness={0.01} />
      </mesh>

      {/* Start / stop + 33 / 45 */}
      <PushButton position={[-1.45, TOP, 1.24]} size={[0.36, 0.08, 0.18]} color={p.plinthDark} onPress={actions.toggle} label="start-stop" pressed={isPlaying} />
      <Decal text="START" position={[-1.45, TOP + 0.002, 1.06]} ink={p.ink} width={0.3} />
      <PushButton position={[-0.95, TOP, 1.24]} size={[0.2, 0.06, 0.14]} color={p.plinthDark} onPress={actions.prev} label="33" />
      <PushButton position={[-0.68, TOP, 1.24]} size={[0.2, 0.06, 0.14]} color={p.plinthDark} onPress={actions.next} label="45" />
      <Decal text="33" position={[-0.95, TOP + 0.002, 1.08]} ink={p.ink} width={0.18} />
      <Decal text="45" position={[-0.68, TOP + 0.002, 1.08]} ink={p.ink} width={0.18} />

      {/* Volume knob */}
      <group position={[1.5, TOP, 1.1]}>
        <mesh position={[0, 0.002, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[0.2, 0.25, 32, 1, -0.84, 4.8 + 0.1]} />
          <meshBasicMaterial color={p.ink} transparent opacity={0.35} />
        </mesh>
        <group
          ref={knobRef}
          onPointerDown={onKnobDown}
          onPointerMove={onKnobMove}
          onPointerUp={onKnobUp}
          onWheel={onKnobWheel}
          onPointerOver={(e) => { e.stopPropagation(); setKnobHover(true); }}
          onPointerOut={() => setKnobHover(false)}
        >
          <mesh position={[0, 0.07, 0]} castShadow>
            <cylinderGeometry args={[0.16, 0.18, 0.14, 24]} />
            <ToonMat color={p.metal} />
            <Ink thickness={0.012} />
          </mesh>
          <mesh position={[0, 0.145, 0.09]}>
            <boxGeometry args={[0.03, 0.012, 0.09]} />
            <meshBasicMaterial color={p.ink} />
          </mesh>
        </group>
        <Decal text="VOL" position={[0, 0.002, 0.34]} ink={p.ink} width={0.22} />
      </group>

      {/* LED */}
      <mesh ref={ledRef} position={[1.5, TOP + 0.03, 0.66]}>
        <sphereGeometry args={[0.05, 16, 12]} />
        <meshBasicMaterial color={p.rubber} toneMapped={false} />
      </mesh>

      {/* Pitch fader (decor) */}
      <mesh position={[1.62, TOP + 0.004, -0.05]}>
        <boxGeometry args={[0.05, 0.01, 0.8]} />
        <meshBasicMaterial color={p.ink} />
      </mesh>
      <RoundedBox args={[0.2, 0.08, 0.1]} radius={0.02} position={[1.62, TOP + 0.04, 0.05]} castShadow>
        <ToonMat color={p.plinthDark} />
        <Ink thickness={0.01} />
      </RoundedBox>

      {/* Acrylic dust cover — hinged at the back edge */}
      <group ref={lidRef} position={[0, TOP, -1.42]}>
        <RoundedBox args={[3.64, 0.6, 2.86]} radius={0.06} smoothness={3} position={[0, 0.3, 1.43]}>
          <meshStandardMaterial color={p.acrylic} transparent opacity={0.12} roughness={0.1} depthWrite={false} />
          <Ink thickness={0.012} opacity={0.4} />
        </RoundedBox>
        {[-1.2, 1.2].map((x) => (
          <mesh key={x} position={[x, 0.04, 0.02]}>
            <boxGeometry args={[0.26, 0.08, 0.06]} />
            <ToonMat color={p.metal} />
          </mesh>
        ))}
      </group>
    </group>
  );
};

export default Turntable;
