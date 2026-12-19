import { useRef, useState } from "react";
import { useFrame } from "@react-three/fiber";
import { Html, useCursor } from "@react-three/drei";
import { getInteractable } from "../domain/interactables.js";
import { roomActions, useRoomStore } from "../application/roomStore.js";

/**
 * Wraps any furniture group and gives it interactable behaviour, driven only
 * by the registry entry (Liskov: every interactable behaves the same way).
 * Feedback: hover lift + click squash via a damped spring (scale.y / pos.y).
 */
const STIFF = 260;
const DAMP = 18;

const Interactable = ({ id, children }) => {
  const def = getInteractable(id);
  const [hover, setHover] = useState(false);
  const nearby = useRoomStore((s) => s.nearbyId === id && s.phase === "explore");
  const showMarker = useRoomStore((s) => s.phase === "explore" || s.phase === "intro");
  const spring = useRef({ y: 0, v: 0, sq: 0, sv: 0 });
  const root = useRef();
  useCursor(hover);

  useFrame((_, rawDt) => {
    const dt = Math.min(rawDt, 1 / 30);
    const s = spring.current;
    const lift = hover || nearby ? 0.02 : 0;
    s.v += (-STIFF * (s.y - lift) - DAMP * s.v) * dt;
    s.y += s.v * dt;
    s.sv += (-STIFF * s.sq - DAMP * 0.8 * s.sv) * dt;
    s.sq += s.sv * dt;
    root.current.position.y = s.y;
    root.current.scale.set(1 + s.sq * 0.5, 1 - s.sq, 1 + s.sq * 0.5);
  });

  // Squash pivots around the object's own footprint, not the world origin.
  const [px, , pz] = def.anchor;

  return (
    <group position={[px, 0, pz]}>
    <group
      ref={root}
      onPointerOver={(e) => { e.stopPropagation(); setHover(true); roomActions.setHover(id); }}
      onPointerOut={() => { setHover(false); roomActions.setHover(null); }}
      onClick={(e) => {
        if (e.delta > 6) return;
        e.stopPropagation();
        spring.current.sv = 0.6; // squash impulse
        roomActions.goTo(id);
      }}
    >
      <group position={[-px, 0, -pz]}>{children}</group>
      {showMarker && (
        <Html position={[0, def.anchor[1], 0]} center zIndexRange={[20, 0]} wrapperClass="rm-marker-wrap">
          <button
            type="button"
            className={`rm-marker ${hover || nearby ? "is-active" : ""}`}
            onClick={() => (nearby ? roomActions.open(id) : roomActions.goTo(id))}
            aria-label={`${def.label}: ${def.verb}`}
          >
            <span className="rm-marker__dot" aria-hidden="true" />
            <span className="rm-marker__label">{def.label}</span>
          </button>
        </Html>
      )}
    </group>
    </group>
  );
};

export default Interactable;
