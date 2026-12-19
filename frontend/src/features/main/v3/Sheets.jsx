import { useEffect, useRef } from "react";
import { useDialog } from "../shared/useDialog.js";
import { motion, AnimatePresence, useDragControls } from "framer-motion";
import { fmtTime } from "@shared/hooks/useSoundCloudPlayer.js";
import { CloseIcon, DiscIcon } from "./icons/DoodleIcons.jsx";

/* ── Playlist bottom sheet (Apple Music style) ──────────────────────────── */
export const PlaylistSheet = ({ open, onClose, playlist, index, isPlaying, onSelect, reduced, permalink }) => {
  const currentRef = useRef(null);
  const panelRef = useDialog(open, onClose, currentRef);
  const dragControls = useDragControls();

  useEffect(() => {
    if (open) currentRef.current?.scrollIntoView({ block: "center" });
  }, [open]);

  return (
    <AnimatePresence>
      {open && (
        <div className="mn3-sheet-root">
          <motion.div
            className="mn3-scrim"
            onClick={onClose}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
          />
          <motion.div
            ref={panelRef}
            className="mn3-sheet"
            role="dialog"
            aria-modal="true"
            aria-labelledby="mn3-sheet-title"
            tabIndex={-1}
            initial={reduced ? { opacity: 0 } : { y: "100%" }}
            animate={reduced ? { opacity: 1 } : { y: 0 }}
            exit={reduced ? { opacity: 0 } : { y: "100%" }}
            transition={{ type: "spring", stiffness: 340, damping: 34 }}
            drag={reduced ? false : "y"}
            dragListener={false}
            dragControls={dragControls}
            dragConstraints={{ top: 0, bottom: 0 }}
            dragElastic={{ top: 0, bottom: 0.6 }}
            onDragEnd={(_, info) => { if (info.offset.y > 110 || info.velocity.y > 600) onClose(); }}
          >
            <span className="mn3-sheet__grabber" aria-hidden="true" onPointerDown={(e) => dragControls.start(e)} />
            <header className="mn3-sheet__head" onPointerDown={(e) => { if (!e.target.closest("button")) dragControls.start(e); }}>
              <div>
                <h2 id="mn3-sheet-title" className="mn3-sheet__title">Plak kasası</h2>
                <p className="mn3-sheet__sub">{playlist.length} parça · SoundCloud</p>
              </div>
              <div className="mn3-sheet__actions">
                <a className="mn3-sheet__open" href={permalink} target="_blank" rel="noopener noreferrer">
                  SoundCloud'da aç ↗
                </a>
                <button type="button" className="mn3-btn mn3-btn--sm" onClick={onClose} aria-label="Kapat (Esc)">
                  <CloseIcon size={18} />
                </button>
              </div>
            </header>

            {playlist.length === 0 ? (
              <p className="mn3-sheet__empty">Parçalar yükleniyor… Plağa dokunarak başlatabilirsin.</p>
            ) : (
              <ol className="mn3-sheet__list">
                {playlist.map((t, i) => {
                  const active = i === index;
                  return (
                    <li key={t.id || i}>
                      <button
                        ref={active ? currentRef : undefined}
                        type="button"
                        className={`mn3-row ${active ? "is-active" : ""}`}
                        onClick={() => onSelect(i)}
                        aria-current={active ? "true" : undefined}
                      >
                        <span className="mn3-row__num">
                          {active && isPlaying ? (
                            <span className="mn3-eq" aria-label="Çalıyor"><span /><span /><span /></span>
                          ) : String(i + 1).padStart(2, "0")}
                        </span>
                        <span className="mn3-row__art">
                          {t.artwork_url ? <img src={t.artwork_url} alt="" loading="lazy" width="40" height="40" /> : <DiscIcon size={18} />}
                        </span>
                        <span className="mn3-row__text">
                          <span className="mn3-row__title">{t.title || "Yükleniyor…"}</span>
                          <span className="mn3-row__artist">{t.user?.username || "Nuh Demir"}</span>
                        </span>
                        <span className="mn3-row__dur">{t.duration ? fmtTime(t.duration / 1000) : "–"}</span>
                      </button>
                    </li>
                  );
                })}
              </ol>
            )}
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};

/* ── Keyboard shortcuts panel ───────────────────────────────────────────── */
const KEYS = [
  ["Space", "Oynat / duraklat"],
  ["← →", "5 sn geri / ileri sar"],
  ["N / P", "Sonraki / önceki parça"],
  ["M", "Sesi kapat / aç"],
  ["L", "Parça listesi"],
  ["?", "Bu panel"],
  ["Esc", "Kapat"],
];

const DEFAULT_TIP = "Sahnede: plağa dokun → çal, iğneyi sürükle → sar, düğmeyi çevir → ses, lambaya dokun → tema.";

export const ShortcutsPanel = ({ open, onClose, reduced, keys = KEYS, tip = DEFAULT_TIP }) => {
  const closeRef = useRef(null);
  const panelRef = useDialog(open, onClose, closeRef);

  return (
    <AnimatePresence>
      {open && (
        <div className="mn3-sheet-root mn3-sheet-root--center">
          <motion.div className="mn3-scrim" onClick={onClose} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} />
          <motion.div
            ref={panelRef}
            className="mn3-keys"
            role="dialog"
            aria-modal="true"
            aria-labelledby="mn3-keys-title"
            initial={reduced ? { opacity: 0 } : { opacity: 0, scale: 0.94, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={reduced ? { opacity: 0 } : { opacity: 0, scale: 0.96, y: 8 }}
            transition={{ type: "spring", stiffness: 380, damping: 30 }}
          >
            <header className="mn3-sheet__head">
              <h2 id="mn3-keys-title" className="mn3-sheet__title">Klavye kısayolları</h2>
              <button ref={closeRef} type="button" className="mn3-btn mn3-btn--sm" onClick={onClose} aria-label="Kapat (Esc)">
                <CloseIcon size={18} />
              </button>
            </header>
            <dl className="mn3-keys__list">
              {keys.map(([k, d]) => (
                <div key={k} className="mn3-keys__row">
                  <dt><kbd>{k}</kbd></dt>
                  <dd>{d}</dd>
                </div>
              ))}
            </dl>
            {tip && <p className="mn3-keys__tip">{tip}</p>}
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
