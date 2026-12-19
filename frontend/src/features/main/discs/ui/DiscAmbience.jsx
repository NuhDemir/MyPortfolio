import { forwardRef, memo, useEffect, useState } from "react";
// eslint-disable-next-line no-unused-vars
import { AnimatePresence, motion } from "framer-motion";
import { loadArtwork } from "@shared/editorial/imageStore.js";

/**
 * DiscAmbience — the editorial room behind the 3D discs.
 * Shares the decoded imageStore pool (zero duplicate network requests) and
 * animates only GPU-composited opacity/transform properties.
 */
const DiscAmbience = memo(forwardRef(({ artUrl, focused, reduced }, ref) => {
  const [readyUrl, setReadyUrl] = useState(null);

  useEffect(() => {
    if (!artUrl) return undefined;
    let alive = true;
    loadArtwork(artUrl).then(({ img }) => {
      if (alive && img) setReadyUrl(artUrl);
    });
    return () => { alive = false; };
  }, [artUrl]);

  const activeUrl = readyUrl || artUrl;

  return (
    <div className={`dh-amb ${focused ? "is-focused" : "is-browse"}`} ref={ref} aria-hidden="true">
      <div className="dh-amb__paper" />
      <AnimatePresence mode="sync">
        {activeUrl && (
          <motion.div
            key={activeUrl}
            className={`dh-amb__art${reduced ? " is-static" : ""}`}
            initial={{ opacity: 0, scale: reduced ? 1.03 : 1.08 }}
            animate={{ opacity: 1, scale: 1.03 }}
            exit={{ opacity: 0, scale: 1.01, transition: { duration: reduced ? 0.2 : 0.75, ease: [0.16, 1, 0.3, 1] } }}
            transition={{ duration: reduced ? 0.25 : 1.05, ease: [0.16, 1, 0.3, 1] }}
          >
            <img
              className="dh-amb__img"
              src={activeUrl}
              alt=""
              decoding="async"
              referrerPolicy="no-referrer"
              draggable={false}
            />
          </motion.div>
        )}
      </AnimatePresence>
      <div className="dh-amb__wash" />
      <div className="dh-amb__pattern" />
      <div className="dh-amb__grain" />
      <div className="dh-amb__vignette" />
    </div>
  );
}));

DiscAmbience.displayName = "DiscAmbience";
export default DiscAmbience;
