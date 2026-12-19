import { useEffect, useRef } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { fmtClock } from "../domain/trackInfo.js";
import { CloseIcon } from "./icons.jsx";
import { EASE_IN_OUT, EASE_OUT } from "@shared/editorial/motionTokens.js";

/**
 * DiscIndex — the whole catalogue as an editorial list (the "Index" of the
 * reference). Hovering a row previews its cover; choosing one flies to it.
 */
const DiscIndex = ({ open, tracks, playingIndex, isPlaying, onSelect, onClose, reduced }) => {
  const panelRef = useRef(null);
  useEffect(() => {
    if (open) panelRef.current?.querySelector("button")?.focus();
  }, [open]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="dh-index"
          role="dialog"
          aria-modal="true"
          aria-label="Şarkı listesi"
          data-lenis-prevent
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0, transition: { duration: 0.35, delay: 0.15 } }}
          onClick={onClose}
        >
          <motion.div
            className="dh-index__panel"
            ref={panelRef}
            onClick={(e) => e.stopPropagation()}
            initial={reduced ? { opacity: 0 } : { clipPath: "inset(0 0 100% 0)" }}
            animate={reduced ? { opacity: 1 } : { clipPath: "inset(0 0 0% 0)" }}
            exit={reduced ? { opacity: 0 } : { clipPath: "inset(0 0 100% 0)" }}
            transition={{ duration: 0.8, ease: EASE_IN_OUT }}
          >
            <header className="dh-index__head">
              <span className="dh-eyebrow">Diskografi · {tracks.length} parça</span>
              <button type="button" className="dh-ibtn" onClick={onClose} aria-label="Listeyi kapat"><CloseIcon size={18} /></button>
            </header>
            <ol className="dh-index__list">
              {tracks.map((t, i) => (
                <motion.li
                  key={t.key}
                  initial={reduced ? { opacity: 0 } : { opacity: 0, y: 24 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.7, ease: EASE_OUT, delay: reduced ? 0 : 0.25 + Math.min(i, 14) * 0.035 }}
                >
                  <button
                    type="button"
                    className={`dh-index__row ${i === playingIndex ? "is-current" : ""}`}
                    onClick={() => onSelect(i)}
                  >
                    <span className="dh-index__num">{String(i + 1).padStart(2, "0")}</span>
                    <span className="dh-index__art" aria-hidden="true" style={t.art ? { backgroundImage: `url(${t.art})` } : undefined} />
                    <span className="dh-index__title">{t.title}</span>
                    <span className="dh-index__info">
                      {i === playingIndex && isPlaying ? <span className="dh-eq" aria-label="Çalıyor"><i /><i /><i /></span> : null}
                      {[t.genre, t.durationMs ? fmtClock(t.durationMs) : ""].filter(Boolean).join(" · ")}
                    </span>
                  </button>
                </motion.li>
              ))}
            </ol>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

export default DiscIndex;
