import { memo, useEffect, useMemo, useRef, useState } from "react";
// eslint-disable-next-line no-unused-vars
import { AnimatePresence, motion } from "framer-motion";
import { fmtClock, fmtCount } from "../domain/trackInfo.js";
import { CloseIcon, SearchIcon } from "./icons.jsx";
import { EASE_IN_OUT, EASE_OUT } from "@shared/editorial/motionTokens.js";

const SORT_OPTIONS = [
  { id: "default", label: "Sıra" },
  { id: "plays", label: "En Çok Dinlenen" },
  { id: "duration", label: "Süre" },
  { id: "year", label: "Yıl" },
  { id: "title", label: "A–Z" },
];

/**
 * DiscIndex — searchable, filterable, sortable editorial discography catalogue.
 * Features WCAG modal focus trapping, focus restoration on close, auto-scroll
 * to the currently playing track, total runtime summary, and roll-in CD cover
 * previews on hover (plus persistent thumbnails on touch screens).
 */
const DiscIndex = memo(({ open, tracks, playingIndex, isPlaying, onSelect, onClose, reduced }) => {
  const panelRef = useRef(null);
  const searchRef = useRef(null);
  const openerRef = useRef(null);

  const [query, setQuery] = useState("");
  const [genre, setGenre] = useState("all");
  const [sortBy, setSortBy] = useState("default");

  const genres = useMemo(() => {
    const set = new Set();
    tracks.forEach((t) => { if (t.genre) set.add(t.genre); });
    return [...set];
  }, [tracks]);

  const totalMinutes = useMemo(() => {
    const ms = tracks.reduce((sum, t) => sum + (t.durationMs || 0), 0);
    return Math.max(1, Math.round(ms / 60000));
  }, [tracks]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = tracks
      .map((t, origIndex) => ({ t, origIndex }))
      .filter(({ t }) => {
        if (genre !== "all" && t.genre !== genre) return false;
        if (!q) return true;
        return (
          t.title.toLowerCase().includes(q)
          || t.artist.toLowerCase().includes(q)
          || t.genre.toLowerCase().includes(q)
          || (t.tags || []).some((tag) => tag.toLowerCase().includes(q))
        );
      });

    if (sortBy === "plays") list.sort((a, b) => (b.t.plays || 0) - (a.t.plays || 0));
    else if (sortBy === "duration") list.sort((a, b) => (b.t.durationMs || 0) - (a.t.durationMs || 0));
    else if (sortBy === "year") list.sort((a, b) => Number(b.t.year || 0) - Number(a.t.year || 0));
    else if (sortBy === "title") list.sort((a, b) => a.t.title.localeCompare(b.t.title, "tr"));

    return list;
  }, [tracks, query, genre, sortBy]);

  // Save opener focus, trap Tab inside modal, and scroll active track into view.
  useEffect(() => {
    if (!open) return undefined;
    openerRef.current = document.activeElement;
    const raf = requestAnimationFrame(() => {
      searchRef.current?.focus();
      const activeRow = panelRef.current?.querySelector(".dh-index__row.is-current");
      activeRow?.scrollIntoView({ block: "center", behavior: reduced ? "auto" : "smooth" });
    });

    const onKeyDown = (e) => {
      if (e.key !== "Tab" || !panelRef.current) return;
      const focusables = panelRef.current.querySelectorAll(
        'button:not([disabled]), input:not([disabled]), select:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])',
      );
      if (!focusables.length) return;
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("keydown", onKeyDown);
      if (openerRef.current && typeof openerRef.current.focus === "function") {
        openerRef.current.focus();
      }
    };
  }, [open, reduced]);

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
          exit={{ opacity: 0, transition: { duration: 0.35, delay: 0.1 } }}
          onClick={onClose}
        >
          <motion.div
            className="dh-index__panel"
            ref={panelRef}
            onClick={(e) => e.stopPropagation()}
            initial={reduced ? { opacity: 0 } : { clipPath: "inset(0 0 100% 0)" }}
            animate={reduced ? { opacity: 1 } : { clipPath: "inset(0 0 0% 0)" }}
            exit={reduced ? { opacity: 0 } : { clipPath: "inset(0 0 100% 0)" }}
            transition={{ duration: 0.72, ease: EASE_IN_OUT }}
          >
            <header className="dh-index__head">
              <div>
                <span className="dh-eyebrow">Diskografi · {tracks.length} parça · ~{totalMinutes} dk</span>
              </div>
              <button type="button" className="dh-ibtn" onClick={onClose} aria-label="Listeyi kapat (Esc)">
                <CloseIcon size={18} />
              </button>
            </header>

            <div className="dh-index__controls">
              <label className="dh-index__search">
                <SearchIcon size={15} />
                <input
                  ref={searchRef}
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Parça, tür veya etiket ara…"
                  aria-label="Diskografide ara"
                />
              </label>

              <div className="dh-index__sort-wrap">
                <span className="dh-index__sort-label">Sırala</span>
                <select
                  className="dh-index__sort"
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value)}
                  aria-label="Parçaları sırala"
                >
                  {SORT_OPTIONS.map((opt) => (
                    <option key={opt.id} value={opt.id}>{opt.label}</option>
                  ))}
                </select>
              </div>
            </div>

            {genres.length > 0 && (
              <div className="dh-index__genres" role="tablist" aria-label="Tür filtresi">
                <button
                  type="button"
                  role="tab"
                  aria-selected={genre === "all"}
                  className={`dh-index__pill ${genre === "all" ? "is-on" : ""}`}
                  onClick={() => setGenre("all")}
                >
                  Tümü ({tracks.length})
                </button>
                {genres.map((g) => (
                  <button
                    key={g}
                    type="button"
                    role="tab"
                    aria-selected={genre === g}
                    className={`dh-index__pill ${genre === g ? "is-on" : ""}`}
                    onClick={() => setGenre(g)}
                  >
                    {g}
                  </button>
                ))}
              </div>
            )}

            <ol className="dh-index__list">
              {filtered.length === 0 ? (
                <li className="dh-index__empty">Aramanla eşleşen parça bulunamadı.</li>
              ) : filtered.map(({ t, origIndex }, i) => (
                <motion.li
                  key={t.key}
                  initial={reduced ? { opacity: 0 } : { opacity: 0, y: 18 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.55, ease: EASE_OUT, delay: reduced ? 0 : 0.12 + Math.min(i, 12) * 0.028 }}
                >
                  <button
                    type="button"
                    className={`dh-index__row ${origIndex === playingIndex ? "is-current" : ""}`}
                    onClick={() => onSelect(origIndex)}
                  >
                    <span className="dh-index__num">{String(origIndex + 1).padStart(2, "0")}</span>
                    <span
                      className={`dh-index__art ${origIndex === playingIndex && isPlaying ? "is-spinning" : ""}`}
                      aria-hidden="true"
                      style={t.art ? { backgroundImage: `url(${t.art})` } : undefined}
                    />
                    <span className="dh-index__title">{t.title}</span>
                    <span className="dh-index__info">
                      {origIndex === playingIndex && isPlaying ? <span className="dh-eq" aria-label="Çalıyor"><i /><i /><i /></span> : null}
                      {[
                        t.genre,
                        t.plays != null ? `${fmtCount(t.plays)} dinlenme` : "",
                        t.durationMs ? fmtClock(t.durationMs) : "",
                      ].filter(Boolean).join(" · ")}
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
});

DiscIndex.displayName = "DiscIndex";
export default DiscIndex;
