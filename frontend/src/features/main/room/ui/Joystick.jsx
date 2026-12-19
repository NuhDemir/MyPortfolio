import { useRef, useState } from "react";
import { moveInput } from "../application/moveInput.js";

/** Virtual thumbstick for touch devices; writes into the shared move intent. */
const RADIUS = 46;

const Joystick = () => {
  const base = useRef(null);
  const [knob, setKnob] = useState({ x: 0, y: 0, active: false });

  const update = (e) => {
    const r = base.current.getBoundingClientRect();
    let x = e.clientX - (r.left + r.width / 2);
    let y = e.clientY - (r.top + r.height / 2);
    const len = Math.hypot(x, y);
    if (len > RADIUS) { x = (x / len) * RADIUS; y = (y / len) * RADIUS; }
    moveInput.stick.x = x / RADIUS;
    moveInput.stick.y = -y / RADIUS;
    setKnob({ x, y, active: true });
  };
  const end = () => {
    moveInput.stick.x = 0;
    moveInput.stick.y = 0;
    setKnob({ x: 0, y: 0, active: false });
  };

  return (
    <div
      ref={base}
      className={`rm-stick ${knob.active ? "is-active" : ""}`}
      onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); update(e); }}
      onPointerMove={(e) => { if (knob.active) update(e); }}
      onPointerUp={end}
      onPointerCancel={end}
      role="application"
      aria-label="Hareket kolu: yürümek için sürükle"
    >
      <span className="rm-stick__knob" style={{ transform: `translate(${knob.x}px, ${knob.y}px)` }} />
    </div>
  );
};

export default Joystick;
