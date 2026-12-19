import { memo, useEffect, useState } from "react";
import { Link } from "react-router-dom";
// eslint-disable-next-line no-unused-vars
import { AnimatePresence, motion } from "framer-motion";
import EditorialNav, { EDITORIAL_LINKS } from "@shared/editorial/EditorialNav.jsx";
import { ChevronDown, CloseIcon, MenuIcon } from "./icons.jsx";
import { EASE_OUT } from "@shared/editorial/motionTokens.js";

/**
 * DiscNav — shared editorial nav + "Liste" toggle + full mobile navigation
 * sheet so Blog, Kaynaklar, and Hakkımda are always reachable on small screens.
 */
const DiscNav = memo(({ night, onToggleTheme, onOpenIndex, onOpenShortcuts, indexOpen, reduced }) => {
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    if (!menuOpen) return undefined;
    const onKey = (e) => { if (e.key === "Escape") setMenuOpen(false); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [menuOpen]);

  return (
    <>
      <EditorialNav night={night} onToggleTheme={onToggleTheme} reduced={reduced} variant="overlay">
        <li>
          <button
            type="button"
            className={`ed-nav__link ${indexOpen ? "is-on" : ""}`}
            onClick={onOpenIndex}
            aria-expanded={indexOpen}
          >
            Liste <ChevronDown size={14} />
          </button>
        </li>
        <li className="dh-nav-mobile-trigger">
          <button
            type="button"
            className={`ed-nav__link ${menuOpen ? "is-on" : ""}`}
            onClick={() => setMenuOpen((v) => !v)}
            aria-expanded={menuOpen}
            aria-label="Tüm sayfalar menüsü"
          >
            <MenuIcon size={17} />
          </button>
        </li>
      </EditorialNav>

      <AnimatePresence>
        {menuOpen && (
          <motion.div
            className="dh-mnav"
            role="dialog"
            aria-modal="true"
            aria-label="Site navigasyonu"
            data-lenis-prevent
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.25 }}
            onClick={() => setMenuOpen(false)}
          >
            <motion.div
              className="dh-mnav__sheet"
              onClick={(e) => e.stopPropagation()}
              initial={reduced ? { opacity: 0 } : { y: -24, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={reduced ? { opacity: 0 } : { y: -18, opacity: 0 }}
              transition={{ duration: 0.38, ease: EASE_OUT }}
            >
              <div className="dh-mnav__head">
                <span className="dh-eyebrow">Gezinme · Nuh Demir</span>
                <button type="button" className="dh-ibtn" onClick={() => setMenuOpen(false)} aria-label="Menüyü kapat">
                  <CloseIcon size={18} />
                </button>
              </div>
              <ul className="dh-mnav__links">
                {EDITORIAL_LINKS.map((l, i) => (
                  <li key={l.to}>
                    <Link to={l.to} className="dh-mnav__link" onClick={() => setMenuOpen(false)}>
                      <span className="dh-mnav__num">{String(i + 1).padStart(2, "0")}</span>
                      <span>{l.label}</span>
                    </Link>
                  </li>
                ))}
              </ul>
              <div className="dh-mnav__foot">
                <button
                  type="button"
                  className="dh-mnav__action"
                  onClick={() => { setMenuOpen(false); onOpenIndex(); }}
                >
                  Diskografi Listesi
                </button>
                <button
                  type="button"
                  className="dh-mnav__action"
                  onClick={() => { setMenuOpen(false); onOpenShortcuts?.(); }}
                >
                  Kısayollar
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
});

DiscNav.displayName = "DiscNav";
export default DiscNav;
