import { memo, useEffect, useRef } from "react";
 
import { AnimatePresence, motion } from "motion/react";
import { ArrowUpRight, X } from "lucide-react";
import { EASE_OUT } from "@shared/editorial/motionTokens.js";

/** Smooth vertical-rolling odometer counter ("01 / 08"). */
export const GalleryOdometer = memo(({ current, total }) => {
  const curStr = String(current).padStart(2, "0");
  const totStr = String(total).padStart(2, "0");
  return (
    <span className="pg-odo" aria-label={`${curStr} / ${totStr}`}>
      <span className="pg-odo__win">
        <AnimatePresence mode="popLayout" initial={false}>
          <motion.b
            key={curStr}
            initial={{ y: "90%", opacity: 0 }}
            animate={{ y: "0%", opacity: 1 }}
            exit={{ y: "-90%", opacity: 0 }}
            transition={{ duration: 0.38, ease: EASE_OUT }}
          >
            {curStr}
          </motion.b>
        </AnimatePresence>
      </span>
      <span className="pg-odo__sep">/</span>
      <span className="pg-odo__tot">{totStr}</span>
    </span>
  );
});
GalleryOdometer.displayName = "GalleryOdometer";

/** Custom magnetic editorial cursor — zero React state on mousemove. */
export const GalleryCursor = memo(({ label, visible }) => {
  const ref = useRef(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    let x = -200;
    let y = -200;
    let tx = -200;
    let ty = -200;
    let raf = 0;

    const onMove = (e) => {
      tx = e.clientX;
      ty = e.clientY;
    };
    const tick = () => {
      x += (tx - x) * 0.22;
      y += (ty - y) * 0.22;
      el.style.transform = `translate3d(${x}px, ${y}px, 0)`;
      raf = requestAnimationFrame(tick);
    };
    window.addEventListener("pointermove", onMove, { passive: true });
    raf = requestAnimationFrame(tick);
    return () => {
      window.removeEventListener("pointermove", onMove);
      cancelAnimationFrame(raf);
    };
  }, []);

  return (
    <div ref={ref} className={`pg-cursor ${visible && label ? "is-on" : ""}`} aria-hidden="true">
      <span>{label}</span>
    </div>
  );
});
GalleryCursor.displayName = "GalleryCursor";

/** One-time quiet gesture onboarding banner. */
export const GalleryOnboardHint = memo(({ show, onDismiss }) => (
  <AnimatePresence>
    {show && (
      <motion.button
        type="button"
        className="pg-onboard"
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: 8 }}
        transition={{ duration: 0.55, ease: EASE_OUT }}
        onClick={onDismiss}
      >
        <span>Kaydır veya sürükle · Kartı çevirmek için <b>Space</b> · Masa görünümü <b>V</b></span>
      </motion.button>
    )}
  </AnimatePresence>
));
GalleryOnboardHint.displayName = "GalleryOnboardHint";

/** Keyboard shortcuts reference modal ("?"). */
const SHORTCUT_ITEMS = [
  ["← / →", "Önceki / Sonraki proje"],
  ["Space", "Odakla / 180° arka yüz künyesini çevir"],
  ["Enter", "Proje detay sayfasına portal geçişi"],
  ["V", "Yay Galerisi ↔ 3D İzometrik Masa"],
  ["I", "Sergi Dizinini aç / kapat"],
  ["F veya /", "Projelerde hızlı arama"],
  ["Esc", "Geri dön / Kapat"],
];

export const GalleryShortcutsModal = memo(({ open, onClose }) => (
  <AnimatePresence>
    {open && (
      <motion.div
        className="pg-modal-backdrop"
        data-lenis-prevent
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onClick={onClose}
      >
        <motion.div
          className="pg-modal"
          role="dialog"
          aria-modal="true"
          aria-label="Klavye kısayolları"
          initial={{ opacity: 0, y: 18, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 12, scale: 0.98 }}
          transition={{ duration: 0.35, ease: EASE_OUT }}
          onClick={(e) => e.stopPropagation()}
        >
          <div className="pg-modal__head">
            <span className="ed-eyebrow">Sergi Kontrolleri</span>
            <button type="button" onClick={onClose} aria-label="Kapat"><X size={16} /></button>
          </div>
          <h3>Klavye Kısayolları</h3>
          <ul className="pg-modal__list">
            {SHORTCUT_ITEMS.map(([k, desc]) => (
              <li key={k}>
                <span>{desc}</span>
                <kbd>{k}</kbd>
              </li>
            ))}
          </ul>
        </motion.div>
      </motion.div>
    )}
  </AnimatePresence>
));
GalleryShortcutsModal.displayName = "GalleryShortcutsModal";

/** Architectural wireframe skeleton shown while WebGL canvas chunk loads. */
export const GalleryStageSkeleton = memo(() => (
  <div className="pg-skeleton" role="status" aria-label="3D sergi sahnesi hazırlanıyor">
    <div className="pg-skeleton__plate pg-skeleton__plate--l" />
    <div className="pg-skeleton__plate pg-skeleton__plate--c">
      <span className="ed-eyebrow">Sergi Kuruluyor…</span>
    </div>
    <div className="pg-skeleton__plate pg-skeleton__plate--r" />
  </div>
));
GalleryStageSkeleton.displayName = "GalleryStageSkeleton";

const PosterPlate = ({ project, side }) => (
  <div className={`pg-skeleton__plate pg-skeleton__plate--${side}`}>
    {project?.thumb
      ? <img src={project.thumb} alt="" decoding="async" fetchPriority={side === "c" ? "high" : "auto"} />
      : <span>{project?.title}</span>}
  </div>
);

/** 3D sahnenin durağan ön görünümü: ağır sahne ilk harekete kadar yüklenmez. */
export const GalleryPoster = memo(({ projects }) => (
  <div className="pg-skeleton pg-skeleton--poster" aria-hidden="true">
    <PosterPlate side="l" project={projects.at(-1)} />
    <PosterPlate side="c" project={projects[0]} />
    <PosterPlate side="r" project={projects[1] ?? projects[0]} />
  </div>
));
GalleryPoster.displayName = "GalleryPoster";

/** Accessible 2D editorial gallery fallback (no WebGL / context lost / reduced motion). */
export const GalleryFallback2D = memo(({ projects, onOpen }) => (
  <div className="pg-fallback" data-lenis-prevent>
    <div className="pg-fallback__grid">
      {projects.map((p) => (
        <article key={p.id} className="pg-fallback__card">
          <button type="button" onClick={(e) => onOpen(p, e.currentTarget)}>
            <div className="pg-fallback__media">
              {p.thumb ? <img src={p.thumb} alt={p.title} loading="lazy" /> : <div className="pg-fallback__blank" />}
            </div>
            <div className="pg-fallback__meta">
              <span className="pg-fallback__num">{p.number}</span>
              <div>
                <span className="ed-eyebrow">{[p.kindLabel, p.year].filter(Boolean).join(" · ")}</span>
                <h3>{p.title}</h3>
                {p.tagline && <p>{p.tagline}</p>}
              </div>
              <ArrowUpRight size={16} className="pg-fallback__arrow" />
            </div>
          </button>
        </article>
      ))}
    </div>
  </div>
));
GalleryFallback2D.displayName = "GalleryFallback2D";
