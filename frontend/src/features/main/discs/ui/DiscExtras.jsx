import { memo, useEffect, useRef } from "react";
// eslint-disable-next-line no-unused-vars
import { AnimatePresence, motion } from "framer-motion";
import { CloseIcon } from "./icons.jsx";
import { EASE_OUT } from "@shared/editorial/motionTokens.js";

/**
 * OdometerCounter — top-right editorial track counter with vertical slot
 * digit transition plus an interactive dot/tick scrubber rail for jumping
 * directly to any disc in the catalogue.
 */
export const OdometerCounter = memo(({ current, total, playingIndex, isPlaying, tracks, onJump, reduced }) => {
  const num = String(Math.min(current, Math.max(total - 1, 0)) + 1).padStart(2, "0");
  const tot = String(total).padStart(2, "0");

  return (
    <div className="dh-counter-wrap">
      <div className="dh-counter" aria-hidden="true">
        <span className="dh-counter__slot">
          <AnimatePresence mode="popLayout" initial={false}>
            <motion.span
              key={num}
              className="dh-counter__num"
              initial={reduced ? { opacity: 0 } : { y: "75%", opacity: 0 }}
              animate={{ y: "0%", opacity: 1 }}
              exit={reduced ? { opacity: 0 } : { y: "-75%", opacity: 0 }}
              transition={{ duration: reduced ? 0.15 : 0.42, ease: EASE_OUT }}
            >
              {num}
            </motion.span>
          </AnimatePresence>
        </span>
        <span className="dh-counter__sep">/</span>
        <span className="dh-counter__tot">{tot}</span>
      </div>

      {total > 1 && (
        <div className="dh-rail" role="tablist" aria-label="Plak konumu">
          {tracks.map((t, i) => {
            const active = i === current;
            const playing = i === playingIndex && isPlaying;
            return (
              <button
                key={t.key}
                type="button"
                role="tab"
                aria-selected={active}
                aria-label={`${String(i + 1).padStart(2, "0")} — ${t.title}`}
                title={`${String(i + 1).padStart(2, "0")} · ${t.title}`}
                className={`dh-rail__tick ${active ? "is-active" : ""} ${playing ? "is-playing" : ""}`}
                onClick={() => onJump(i)}
              />
            );
          })}
        </div>
      )}
    </div>
  );
});
OdometerCounter.displayName = "OdometerCounter";

const SHORTCUT_ROWS = [
  [["←", "→"], "Önceki / sonraki plak veya parça"],
  [["Enter"], "Ortadaki plağı odakla ve çal"],
  [["Space"], "Çal / duraklat"],
  [["F"], "Şu an çalan plağa dön"],
  [["L"], "Diskografi listesini aç / kapat"],
  [["M"], "Sesi kapat / aç"],
  [["S"], "Karıştır (Shuffle)"],
  [["R"], "Tekrar modu (Kapalı / Liste / Tek)"],
  [["?"], "Kısayol rehberini aç / kapat"],
  [["Esc"], "Odaktan çık / pencereyi kapat"],
];

/** Keyboard shortcuts guide dialog (toggled via `?` or player button). */
export const ShortcutsModal = memo(({ open, onClose, reduced }) => (
  <AnimatePresence>
    {open && (
      <motion.div
        className="dh-shortcuts"
        role="dialog"
        aria-modal="true"
        aria-label="Klavye kısayolları"
        data-lenis-prevent
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.22 }}
        onClick={onClose}
      >
        <motion.div
          className="dh-shortcuts__card"
          onClick={(e) => e.stopPropagation()}
          initial={reduced ? { opacity: 0 } : { opacity: 0, y: 16, scale: 0.97 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={reduced ? { opacity: 0 } : { opacity: 0, y: 12, scale: 0.98 }}
          transition={{ duration: 0.32, ease: EASE_OUT }}
        >
          <div className="dh-shortcuts__head">
            <div>
              <span className="dh-eyebrow">Stüdyo Kısayolları</span>
              <h2 className="dh-shortcuts__title">Klavye Kontrolleri</h2>
            </div>
            <button type="button" className="dh-ibtn" onClick={onClose} aria-label="Kapat (Esc)">
              <CloseIcon size={18} />
            </button>
          </div>
          <ul className="dh-shortcuts__list">
            {SHORTCUT_ROWS.map(([keys, desc]) => (
              <li key={desc} className="dh-shortcuts__row">
                <span className="dh-shortcuts__desc">{desc}</span>
                <span className="dh-shortcuts__keys">
                  {keys.map((k) => <kbd key={k}>{k}</kbd>)}
                </span>
              </li>
            ))}
          </ul>
        </motion.div>
      </motion.div>
    )}
  </AnimatePresence>
));
ShortcutsModal.displayName = "ShortcutsModal";

/**
 * EditorialCursor — zero-rerender pointer-following pill shown only on fine
 * pointers (desktop) while hovering a 3D disc.
 */
export const EditorialCursor = memo(({ label, reduced }) => {
  const pillRef = useRef(null);
  const pos = useRef({ x: -200, y: -200, tx: -200, ty: -200 });

  useEffect(() => {
    if (reduced || typeof window === "undefined") return undefined;
    if (!window.matchMedia?.("(pointer: fine)").matches) return undefined;

    let rafId = 0;
    const onMove = (e) => {
      pos.current.tx = e.clientX;
      pos.current.ty = e.clientY;
    };
    const tick = () => {
      const p = pos.current;
      p.x += (p.tx - p.x) * 0.22;
      p.y += (p.ty - p.y) * 0.22;
      if (pillRef.current) {
        pillRef.current.style.transform = `translate3d(${p.x}px, ${p.y}px, 0) translate3d(16px, -50%, 0)`;
      }
      rafId = requestAnimationFrame(tick);
    };
    window.addEventListener("pointermove", onMove, { passive: true });
    rafId = requestAnimationFrame(tick);
    return () => {
      window.removeEventListener("pointermove", onMove);
      cancelAnimationFrame(rafId);
    };
  }, [reduced]);

  if (reduced) return null;

  return (
    <div ref={pillRef} className={`dh-cursor ${label ? "is-visible" : ""}`} aria-hidden="true">
      <span className="dh-cursor__dot" />
      <span className="dh-cursor__label">{label || ""}</span>
    </div>
  );
});
EditorialCursor.displayName = "EditorialCursor";

/** One-time subtle onboarding micro-hint for first-time visitors. */
export const FirstVisitHint = memo(({ visible, onDismiss, reduced }) => (
  <AnimatePresence>
    {visible && (
      <motion.div
        className="dh-onboard"
        role="status"
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0, transition: { delay: reduced ? 0 : 1.1, duration: 0.5, ease: EASE_OUT } }}
        exit={{ opacity: 0, y: 6, transition: { duration: 0.25 } }}
      >
        <span className="dh-onboard__mouse" aria-hidden="true"><i /></span>
        <span>Plakları kaydır, sola/sağa çek veya bir plağa tıkla</span>
        <button type="button" className="dh-onboard__close" onClick={onDismiss} aria-label="İpucunu gizle">
          <CloseIcon size={12} />
        </button>
      </motion.div>
    )}
  </AnimatePresence>
));
FirstVisitHint.displayName = "FirstVisitHint";

/** GPU-only magnetic wrapper for the primary editorial CTA button. */
export const MagneticWrap = memo(({ children, strength = 0.22, disabled = false }) => {
  const ref = useRef(null);

  const onMove = (e) => {
    if (disabled || !ref.current) return;
    const r = ref.current.getBoundingClientRect();
    const dx = (e.clientX - (r.left + r.width / 2)) * strength;
    const dy = (e.clientY - (r.top + r.height / 2)) * strength;
    ref.current.style.transform = `translate3d(${dx.toFixed(1)}px, ${dy.toFixed(1)}px, 0)`;
  };
  const onLeave = () => {
    if (ref.current) ref.current.style.transform = "translate3d(0, 0, 0)";
  };

  return (
    <div className="dh-mag" ref={ref} onPointerMove={onMove} onPointerLeave={onLeave}>
      {children}
    </div>
  );
});
MagneticWrap.displayName = "MagneticWrap";

/** Immediate LCP disc silhouette while lazy WebGL chunk initializes. */
export const DiscStageSkeleton = () => (
  <div className="dh-skeleton" aria-hidden="true">
    <div className="dh-skeleton__disc" />
  </div>
);
