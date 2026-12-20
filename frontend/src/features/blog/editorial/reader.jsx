import { memo, useState } from "react";
// eslint-disable-next-line no-unused-vars
import { AnimatePresence, motion } from "framer-motion";
import {
  Bookmark,
  Headphones,
  Keyboard,
  List,
  NotebookPen,
  Search,
  Share2,
  SlidersHorizontal,
} from "lucide-react";
import { TypographyStudio } from "./ReaderStudio.jsx";

/**
 * ReaderControls — compact sidebar reading hub showing remaining time/words,
 * expandable Typography Studio, Audio TTS, Search, Notes, Bookmark & Shortcuts.
 */
export const ReaderControls = memo(({
  reader,
  left,
  wordsLeft,
  progress,
  speech,
  isBookmarked,
  notesCount,
  onToggleBookmark,
  onOpenSearch,
  onOpenNotes,
  onOpenShortcuts,
}) => {
  const [studioOpen, setStudioOpen] = useState(false);

  return (
    <div className="bx-reader" role="group" aria-label="Okuma ayarları">
      <div className="bx-reader__time" aria-live="polite">
        <svg viewBox="0 0 36 36" className="bx-reader__ring" aria-hidden="true">
          <circle cx="18" cy="18" r="15" />
          <circle cx="18" cy="18" r="15" style={{ strokeDashoffset: 94.25 * (1 - progress) }} />
        </svg>
        <div>
          <span>{progress >= 0.99 ? "Bitti" : left > 0 ? `${left} dk kaldı` : "Son satırlar"}</span>
          {wordsLeft > 0 && progress < 0.99 && (
            <small className="bx-reader__words">~{new Intl.NumberFormat("tr-TR").format(wordsLeft)} kelime</small>
          )}
        </div>
      </div>

      <div className="bx-reader__quick">
        <button
          type="button"
          className={studioOpen ? "is-on" : ""}
          onClick={() => setStudioOpen((v) => !v)}
          title="Tipografi & Kağıt Stüdyosu"
          aria-expanded={studioOpen}
        >
          <SlidersHorizontal size={14} />
        </button>
        {speech?.supported && (
          <button
            type="button"
            className={speech.speaking ? "is-on" : ""}
            onClick={speech.toggle}
            title="Sesli Dinle (S)"
          >
            <Headphones size={14} />
          </button>
        )}
        <button type="button" onClick={onOpenSearch} title="Yazıda Ara (/)">
          <Search size={14} />
        </button>
        <button
          type="button"
          className={isBookmarked ? "is-on" : ""}
          onClick={onToggleBookmark}
          title={isBookmarked ? "Kayıttan çıkar (B)" : "Yer imlerine kaydet (B)"}
        >
          <Bookmark size={14} fill={isBookmarked ? "currentColor" : "none"} />
        </button>
        <button type="button" onClick={onOpenNotes} title="Kenar Notları (N)">
          <NotebookPen size={14} />
          {notesCount > 0 && <em>{notesCount}</em>}
        </button>
        <button type="button" onClick={onOpenShortcuts} title="Kısayollar (?)">
          <Keyboard size={14} />
        </button>
      </div>

      <AnimatePresence>
        {studioOpen && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            style={{ overflow: "hidden" }}
          >
            <TypographyStudio reader={reader} />
          </motion.div>
        )}
      </AnimatePresence>

      <button
        type="button"
        className={`bx-reader__focus ${reader.focus ? "is-on" : ""}`}
        onClick={reader.toggleFocus}
        aria-pressed={reader.focus}
        title="Zen Odak Modu (F / Z)"
      >
        {reader.focus ? "Odaktan çık" : "Zen Odak"}
      </button>
    </div>
  );
});
ReaderControls.displayName = "ReaderControls";

/* ── End-of-read stamp ──────────────────────────────────────────────────── */
export const FinishStamp = memo(({ reduced }) => (
  <motion.div
    className="bx-stamp"
    aria-hidden="true"
    initial={reduced ? { opacity: 0 } : { opacity: 0, scale: 2.2, rotate: -24 }}
    whileInView={{ opacity: 1, scale: 1, rotate: -9 }}
    viewport={{ once: true, amount: 0.8 }}
    transition={reduced ? { duration: 0.3 } : { type: "spring", stiffness: 420, damping: 18, mass: 0.8 }}
  >
    <span>Okundu</span>
    <small>Teşekkürler ✳</small>
  </motion.div>
));
FinishStamp.displayName = "FinishStamp";

/* ── Unified Reader Dock (Desktop + Mobile Sheet Trigger, Zero Scroll Listener) */
export const ReaderDock = memo(({
  show,
  likes,
  isLiked,
  isLiking,
  isBookmarked,
  onLike,
  onComments,
  onShare,
  onToggleBookmark,
  onOpenMobileSheet,
  progress,
}) => {
  const top = () => window.scrollTo({ top: 0, behavior: "smooth" });
  return (
    <motion.div
      className="bx-dock"
      role="toolbar"
      aria-label="Yazı eylemleri"
      initial={false}
      animate={show ? { y: 0, opacity: 1 } : { y: 90, opacity: 0 }}
      transition={{ type: "spring", stiffness: 380, damping: 34 }}
      style={{ pointerEvents: show ? "auto" : "none" }}
    >
      <button
        type="button"
        className={`bx-dock__btn ${isLiked ? "is-on" : ""}`}
        onClick={onLike}
        disabled={isLiked || isLiking}
        aria-pressed={isLiked}
        aria-label="Beğen"
      >
        <motion.span
          key={isLiked ? "on" : "off"}
          initial={{ scale: 0.4 }}
          animate={{ scale: 1 }}
          transition={{ type: "spring", stiffness: 600, damping: 14 }}
          aria-hidden="true"
        >
          {isLiked ? "♥" : "♡"}
        </motion.span>
        <sup>{likes}</sup>
      </button>

      <button
        type="button"
        className={`bx-dock__btn bx-dock__ico ${isBookmarked ? "is-on" : ""}`}
        onClick={onToggleBookmark}
        aria-label={isBookmarked ? "Kayıttan çıkar" : "Kaydet"}
      >
        <Bookmark size={14} fill={isBookmarked ? "currentColor" : "none"} />
      </button>

      <button type="button" className="bx-dock__btn bx-dock__mobile-only" onClick={() => onOpenMobileSheet("toc")} aria-label="İçindekiler">
        <List size={14} /> <span>Bölüm</span>
      </button>

      <button type="button" className="bx-dock__btn bx-dock__mobile-only" onClick={() => onOpenMobileSheet("type")} aria-label="Okuma ayarları">
        <SlidersHorizontal size={14} />
      </button>

      <button type="button" className="bx-dock__btn bx-dock__desktop-only" onClick={onComments}>Yorumlar</button>

      <button type="button" className="bx-dock__btn bx-dock__ico" onClick={onShare} aria-label="Paylaş ve alıntıla">
        <Share2 size={14} />
      </button>

      <button type="button" className="bx-dock__btn bx-dock__top" onClick={top} aria-label="Başa dön">
        <svg viewBox="0 0 36 36" aria-hidden="true">
          <circle cx="18" cy="18" r="15" />
          <circle cx="18" cy="18" r="15" style={{ strokeDashoffset: 94.25 * (1 - progress) }} />
        </svg>
        <span aria-hidden="true">↑</span>
      </button>
    </motion.div>
  );
});
ReaderDock.displayName = "ReaderDock";
