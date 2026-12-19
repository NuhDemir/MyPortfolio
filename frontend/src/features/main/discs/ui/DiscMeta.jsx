import { memo, useEffect, useState } from "react";
// eslint-disable-next-line no-unused-vars
import { AnimatePresence, motion } from "framer-motion";
import { fmtClock, fmtCount } from "../domain/trackInfo.js";
import { LineReveal, Rule } from "@shared/editorial/LineReveal.jsx";
import { CheckIcon, NotesIcon, ShareIcon } from "./icons.jsx";

/**
 * DiscMeta — credits block for the centred / focused disc (top-left).
 * Includes deep-link share copy button and collapsible editorial liner notes
 * (track description + tags) when available in focus mode.
 */
const DiscMeta = memo(({ track, reduced, focused, isTrackPlaying }) => {
  const [copied, setCopied] = useState(false);
  const [notesOpen, setNotesOpen] = useState(false);

  useEffect(() => {
    setCopied(false);
    setNotesOpen(false);
  }, [track.key]);

  const rows = [
    ["Sanatçı", track.artist],
    ["Tür", track.genre],
    ["Yıl", track.year],
    ["Süre", track.durationMs ? fmtClock(track.durationMs) : ""],
    ["Dinlenme", fmtCount(track.plays)],
  ].filter(([, v]) => v);

  const hasNotes = Boolean(track.description || (track.tags && track.tags.length > 0));

  const copyLink = async () => {
    try {
      const url = new URL(window.location.href);
      url.searchParams.set("track", track.slug);
      await navigator.clipboard?.writeText(url.toString());
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      /* ignore clipboard deny */
    }
  };

  return (
    <div className={`dh-meta ${focused ? "is-focused" : ""}`} aria-live="polite" aria-atomic="true">
      <AnimatePresence mode="wait" initial={false}>
        <motion.div key={track.key} className="dh-meta__inner" exit={{ transition: { staggerChildren: 0 } }}>
          <div className="dh-meta__head">
            <h1 className="dh-meta__title">
              <LineReveal reduced={reduced}>{track.title}</LineReveal>
            </h1>
            {!track.placeholder && (
              <div className="dh-meta__actions">
                {isTrackPlaying && (
                  <span className="dh-meta__live" title="Şu an çalıyor">
                    <span className="dh-eq" aria-hidden="true"><i /><i /><i /></span>
                    <span>Çalıyor</span>
                  </span>
                )}
                <button
                  type="button"
                  className={`dh-meta__chip ${copied ? "is-done" : ""}`}
                  onClick={copyLink}
                  aria-label="Parça bağlantısını kopyala"
                  title="Parça bağlantısını kopyala"
                >
                  {copied ? <CheckIcon size={13} /> : <ShareIcon size={13} />}
                  <span>{copied ? "Kopyalandı" : "Paylaş"}</span>
                </button>
                {focused && hasNotes && (
                  <button
                    type="button"
                    className={`dh-meta__chip ${notesOpen ? "is-active" : ""}`}
                    onClick={() => setNotesOpen((v) => !v)}
                    aria-expanded={notesOpen}
                    aria-label="Plak notlarını göster"
                  >
                    <NotesIcon size={13} />
                    <span>Plak Notu</span>
                  </button>
                )}
              </div>
            )}
          </div>
          <dl className="dh-meta__rows">
            {rows.map(([label, value], i) => (
              <div className="dh-meta__row" key={label}>
                <Rule reduced={reduced} delay={0.08 + i * 0.06} />
                <dt><LineReveal reduced={reduced} delay={0.12 + i * 0.06}>{label}</LineReveal></dt>
                <dd><LineReveal reduced={reduced} delay={0.16 + i * 0.06}>{value}</LineReveal></dd>
              </div>
            ))}
          </dl>

          <AnimatePresence>
            {focused && notesOpen && hasNotes && (
              <motion.div
                className="dh-meta__notes"
                data-lenis-prevent
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: "auto" }}
                exit={{ opacity: 0, height: 0 }}
                transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
              >
                {track.description && <p className="dh-meta__desc">{track.description}</p>}
                {track.tags?.length > 0 && (
                  <div className="dh-meta__tags">
                    {track.tags.map((tag) => <span key={tag} className="dh-meta__tag">#{tag}</span>)}
                  </div>
                )}
              </motion.div>
            )}
          </AnimatePresence>
        </motion.div>
      </AnimatePresence>
    </div>
  );
});

DiscMeta.displayName = "DiscMeta";
export default DiscMeta;
