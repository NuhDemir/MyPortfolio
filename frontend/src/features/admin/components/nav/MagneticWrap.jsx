import { useRef } from "react";
// eslint-disable-next-line no-unused-vars
import { motion, useMotionValue, useReducedMotion, useSpring } from "framer-motion";

const SPRING = { stiffness: 320, damping: 24, mass: 0.35 };

/**
 * MagneticWrap — GPU-only subtle pointer attraction (zero React re-renders).
 * Automatically inert on touch devices or when prefers-reduced-motion is enabled.
 */
const MagneticWrap = ({
  children,
  strength = 0.18,
  maxOffset = 4,
  className = "",
}) => {
  const ref = useRef(null);
  const reduced = useReducedMotion();
  const rawX = useMotionValue(0);
  const rawY = useMotionValue(0);
  const x = useSpring(rawX, SPRING);
  const y = useSpring(rawY, SPRING);

  const handleMove = (e) => {
    if (reduced || e.pointerType === "touch" || !ref.current) return;
    const rect = ref.current.getBoundingClientRect();
    const dx = (e.clientX - (rect.left + rect.width / 2)) * strength;
    const dy = (e.clientY - (rect.top + rect.height / 2)) * strength;
    rawX.set(Math.max(-maxOffset, Math.min(maxOffset, dx)));
    rawY.set(Math.max(-maxOffset, Math.min(maxOffset, dy)));
  };

  const handleLeave = () => {
    rawX.set(0);
    rawY.set(0);
  };

  return (
    <motion.div
      ref={ref}
      className={className}
      style={reduced ? undefined : { x, y }}
      onPointerMove={handleMove}
      onPointerLeave={handleLeave}
    >
      {children}
    </motion.div>
  );
};

export default MagneticWrap;
