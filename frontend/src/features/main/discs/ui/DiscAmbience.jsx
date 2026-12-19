import { forwardRef } from "react";
import { AnimatePresence, motion } from "framer-motion";

/**
 * DiscAmbience — the room around the discs, all driven by the palette CSS
 * variables set on the root:
 *   paper   → base tone (theme + a breath of the cover's tint)
 *   art     → the focused cover, blurred and saturated, filling the page
 *   wash    → palette gradient that keeps text legible over the art
 *   pattern → the blueprint grid shared with the projects page, tinted by
 *             the accent and drifting with the scroll position (--dh-shift)
 *   grain   → paper grain
 */
const DiscAmbience = forwardRef(({ artUrl, reduced }, ref) => (
  <div className="dh-amb" ref={ref} aria-hidden="true">
    <div className="dh-amb__paper" />
    <AnimatePresence>
      {artUrl && (
        <motion.div
          key={artUrl}
          className="dh-amb__art"
          style={{ backgroundImage: `url(${artUrl})` }}
          initial={{ opacity: 0, scale: reduced ? 1.12 : 1.3 }}
          animate={{ opacity: 1, scale: 1.12 }}
          exit={{ opacity: 0, transition: { duration: 0.9 } }}
          transition={{ duration: reduced ? 0.3 : 1.6, ease: [0.16, 1, 0.3, 1] }}
        />
      )}
    </AnimatePresence>
    <div className="dh-amb__wash" />
    <div className="dh-amb__pattern" />
    <div className="dh-amb__grain" />
    <div className="dh-amb__vignette" />
  </div>
));

DiscAmbience.displayName = "DiscAmbience";
export default DiscAmbience;
