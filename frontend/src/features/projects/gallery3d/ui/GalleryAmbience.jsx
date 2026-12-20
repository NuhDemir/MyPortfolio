import { memo } from "react";
// eslint-disable-next-line no-unused-vars
import { AnimatePresence, motion } from "framer-motion";
import { EASE_OUT } from "@shared/editorial/motionTokens.js";

/**
 * GalleryAmbience — the atmospheric room behind the 3D Diasec monoliths.
 * Mirrors DiscAmbience's GPU-composited quality: tinted paper, shallow-DOF
 * cross-fading project cover artwork, blueprint engineering grid sliding
 * smoothly with scroll (--pg-shift), tactile film grain, and vignette.
 */
const GalleryAmbience = ({ artUrl, reduced, focused }) => (
  <div className={`pg-amb ${focused ? "is-focus" : ""}`} aria-hidden="true">
    <div className="pg-amb__paper" />
    <AnimatePresence initial={false}>
      {artUrl && (
        <motion.div
          key={artUrl}
          className={`pg-amb__art ${reduced ? "is-static" : ""}`}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0, transition: { duration: 0.9, ease: "easeOut" } }}
          transition={{ duration: 1.2, ease: EASE_OUT }}
        >
          <img
            src={artUrl}
            alt=""
            className="pg-amb__img"
            decoding="async"
            loading="eager"
            draggable={false}
          />
        </motion.div>
      )}
    </AnimatePresence>
    <div className="pg-amb__wash" />
    <div className="pg-amb__grid" />
    <div className="pg-amb__grain" />
    <div className="pg-amb__vignette" />
  </div>
);

export default memo(GalleryAmbience);
