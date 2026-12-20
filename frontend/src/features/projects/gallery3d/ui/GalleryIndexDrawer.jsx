import { memo, useEffect, useRef, useState } from "react";
// eslint-disable-next-line no-unused-vars
import { AnimatePresence, motion } from "framer-motion";
import { ArrowUpRight, Search, X } from "lucide-react";
import { EASE_OUT } from "@shared/editorial/motionTokens.js";

/**
 * GalleryIndexDrawer — Swiss editorial exhibition catalogue drawer.
 * Allows searching by title/role/tech, filtering by platform or technology
 * chip, previewing covers on hover, jumping straight to any 3D monolith, or
 * opening the full case study directly.
 */
const GalleryIndexDrawer = ({
  open,
  focusSearch,
  projects,
  visible,
  activeId,
  kinds,
  kind,
  onKindChange,
  techChips,
  tech,
  onTechToggle,
  term,
  onTermChange,
  onJumpTo,
  onOpenProject,
  onClose,
}) => {
  const inputRef = useRef(null);
  const [preview, setPreview] = useState(null);

  useEffect(() => {
    if (open && focusSearch) {
      const id = setTimeout(() => inputRef.current?.focus(), 80);
      return () => clearTimeout(id);
    }
    return undefined;
  }, [open, focusSearch]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="pg-drawer-backdrop"
          data-lenis-prevent
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.3 }}
          onClick={onClose}
        >
          <motion.aside
            className="pg-drawer"
            data-lenis-prevent
            role="dialog"
            aria-modal="true"
            aria-label="Proje Dizini"
            initial={{ x: "100%" }}
            animate={{ x: 0 }}
            exit={{ x: "100%" }}
            transition={{ duration: 0.55, ease: EASE_OUT }}
            onClick={(e) => e.stopPropagation()}
          >
            <header className="pg-drawer__head">
              <div>
                <span className="ed-eyebrow">Sergi Kataloğu</span>
                <h2>Dizin <em>({String(visible.length).padStart(2, "0")} / {String(projects.length).padStart(2, "0")})</em></h2>
              </div>
              <button type="button" className="pg-drawer__close" onClick={onClose} aria-label="Kapat">
                <X size={18} />
              </button>
            </header>

            <div className="pg-drawer__controls">
              <label className="pg-drawer__search">
                <Search size={14} />
                <input
                  ref={inputRef}
                  type="search"
                  value={term}
                  onChange={(e) => onTermChange(e.target.value)}
                  placeholder="Proje, teknoloji, rol ara…"
                />
                {term && (
                  <button type="button" onClick={() => onTermChange("")} aria-label="Aramayı temizle">
                    <X size={13} />
                  </button>
                )}
              </label>

              <div className="pg-drawer__kinds">
                {kinds.map((k) => (
                  <button
                    key={k.id}
                    type="button"
                    className={kind === k.id ? "is-on" : ""}
                    onClick={() => onKindChange(k.id)}
                  >
                    {k.label} <sup>{k.count}</sup>
                  </button>
                ))}
              </div>

              {techChips.length > 0 && (
                <div className="pg-drawer__chips">
                  {techChips.map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      className={tech === t.id ? "is-on" : ""}
                      onClick={() => onTechToggle(t.id)}
                    >
                      {t.label} <sup>{t.count}</sup>
                    </button>
                  ))}
                </div>
              )}
            </div>

            {preview?.thumb && (
              <div className="pg-drawer__preview" aria-hidden="true">
                <img src={preview.thumb} alt="" />
                <span>{preview.title}</span>
              </div>
            )}

            <ol className="pg-drawer__list">
              {visible.map((p, idx) => {
                const isActive = p.id === activeId;
                return (
                  <li
                    key={p.id}
                    className={isActive ? "is-on" : ""}
                    onMouseEnter={() => setPreview(p)}
                    onMouseLeave={() => setPreview(null)}
                  >
                    <button
                      type="button"
                      className="pg-drawer__row"
                      onClick={() => { onJumpTo(p, idx); onClose(); }}
                    >
                      <span className="pg-drawer__num">{p.number}</span>
                      <span className="pg-drawer__main">
                        <strong>{p.title}</strong>
                        <small>{[p.kindLabel, p.year, p.stack?.slice(0, 3).join(" · ")].filter(Boolean).join(" — ")}</small>
                      </span>
                    </button>
                    <button
                      type="button"
                      className="pg-drawer__open"
                      onClick={() => { onClose(); onOpenProject(p); }}
                      aria-label={`${p.title} detay sayfasını aç`}
                      title="Detaya git"
                    >
                      <ArrowUpRight size={15} />
                    </button>
                  </li>
                );
              })}
              {visible.length === 0 && (
                <li className="pg-drawer__empty">
                  Eşleşen proje bulunamadı.
                </li>
              )}
            </ol>
          </motion.aside>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

export default memo(GalleryIndexDrawer);
