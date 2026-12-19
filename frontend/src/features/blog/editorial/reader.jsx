import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { SIZES } from "./useReader.js";

/**
 * Reader tools for the article: progressive reveal, heading permalinks,
 * text size + focus mode (persisted), time left, and the end-of-read stamp.
 */

export const ReaderControls = ({ size, setSize, focus, toggleFocus, left, progress }) => (
  <div className="bx-reader" role="group" aria-label="Okuma ayarları">
    <div className="bx-reader__time" aria-live="polite">
      <svg viewBox="0 0 36 36" className="bx-reader__ring" aria-hidden="true">
        <circle cx="18" cy="18" r="15" />
        <circle cx="18" cy="18" r="15" style={{ strokeDashoffset: 94.25 * (1 - progress) }} />
      </svg>
      <span>{progress >= 0.99 ? "Bitti" : left > 0 ? `${left} dk kaldı` : "Son satırlar"}</span>
    </div>
    <div className="bx-reader__sizes" role="radiogroup" aria-label="Yazı boyutu">
      {SIZES.map((s) => (
        <button key={s} type="button" role="radio" aria-checked={size === s} className={`is-${s} ${size === s ? "is-on" : ""}`} onClick={() => setSize(s)} title={{ s: "Küçük", m: "Orta", l: "Büyük" }[s]}>
          A
        </button>
      ))}
    </div>
    <button type="button" className={`bx-reader__focus ${focus ? "is-on" : ""}`} onClick={toggleFocus} aria-pressed={focus} title="Odak modu (F)">
      {focus ? "Odaktan çık" : "Odak modu"}
    </button>
  </div>
);

/* ── End-of-read stamp ──────────────────────────────────────────────────── */
export const FinishStamp = ({ reduced }) => (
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
);


/* ── Reader dock (replaces the legacy floating pill) ────────────────────── */
export const ReaderDock = ({ likes, isLiked, isLiking, onLike, onComments, onShare, copied, progress }) => {
  const [show, setShow] = useState(false);
  useEffect(() => {
    const onScroll = () => {
      const comments = document.getElementById("comments-section");
      const nearEnd = comments ? comments.getBoundingClientRect().top < window.innerHeight * 0.6 : false;
      setShow(window.scrollY > 520 && !nearEnd);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);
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
      <button type="button" className={`bx-dock__btn ${isLiked ? "is-on" : ""}`} onClick={onLike} disabled={isLiked || isLiking} aria-pressed={isLiked} aria-label="Beğen">
        <motion.span key={isLiked ? "on" : "off"} initial={{ scale: 0.4 }} animate={{ scale: 1 }} transition={{ type: "spring", stiffness: 600, damping: 14 }} aria-hidden="true">
          {isLiked ? "♥" : "♡"}
        </motion.span>
        <sup>{likes}</sup>
      </button>
      <button type="button" className="bx-dock__btn" onClick={onComments}>Yorumlar</button>
      <button type="button" className="bx-dock__btn" onClick={onShare}>{copied ? "Kopyalandı" : "Paylaş"}</button>
      <button type="button" className="bx-dock__btn bx-dock__top" onClick={top} aria-label="Başa dön">
        <svg viewBox="0 0 36 36" aria-hidden="true">
          <circle cx="18" cy="18" r="15" />
          <circle cx="18" cy="18" r="15" style={{ strokeDashoffset: 94.25 * (1 - progress) }} />
        </svg>
        <span aria-hidden="true">↑</span>
      </button>
    </motion.div>
  );
};
