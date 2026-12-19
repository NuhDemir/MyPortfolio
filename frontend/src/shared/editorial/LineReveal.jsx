import { motion } from "framer-motion";
import { EASE_IN_OUT, EASE_OUT } from "./motionTokens.js";

/**
 * LineReveal — a line of text rising out of a mask (and sinking on exit).
 * The parent decides *when* via its key / AnimatePresence.
 */
export const LineReveal = ({ children, delay = 0, reduced = false, className = "" }) => (
  <span className={`ed-line ${className}`}>
    <motion.span
      className="ed-line__in"
      initial={reduced ? { opacity: 0 } : { y: "108%" }}
      animate={reduced ? { opacity: 1 } : { y: "0%" }}
      exit={reduced ? { opacity: 0 } : { y: "-108%", transition: { duration: 0.35, ease: EASE_IN_OUT } }}
      transition={{ duration: reduced ? 0.2 : 0.95, ease: EASE_OUT, delay: reduced ? 0 : delay }}
    >
      {children}
    </motion.span>
  </span>
);

/** A hairline that draws itself from the left. */
export const Rule = ({ delay = 0, reduced = false }) => (
  <motion.span
    className="ed-rule"
    aria-hidden="true"
    initial={{ scaleX: reduced ? 1 : 0, opacity: reduced ? 0 : 1 }}
    animate={{ scaleX: 1, opacity: 1 }}
    exit={{ opacity: 0, transition: { duration: 0.2 } }}
    transition={{ duration: reduced ? 0.2 : 1.1, ease: EASE_OUT, delay: reduced ? 0 : delay }}
  />
);
