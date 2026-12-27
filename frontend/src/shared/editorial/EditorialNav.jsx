import { useEffect, useState } from "react";
import { Link, NavLink } from "react-router-dom";
import { AnimatePresence, motion, useMotionValueEvent, useScroll } from "motion/react";
import { EASE_OUT } from "./motionTokens.js";

// eslint-disable-next-line react-refresh/only-export-components
export const EDITORIAL_LINKS = [
  { to: "/projects", label: "Projeler" },
  { to: "/blog", label: "Blog" },
  { to: "/kaynaklar", label: "Kaynaklar" },
  { to: "/hakkimda", label: "Hakkımda" },
  { to: "/iletisim", label: "İletişim" },
];

const Sun = () => (
  <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
    <path d="M12 4V2M12 22v-2M4.9 4.9L3.5 3.5M20.5 20.5l-1.4-1.4M4 12H2M22 12h-2M4.9 19.1l-1.4 1.4M20.5 3.5l-1.4 1.4M12 7a5 5 0 1 0 0 10 5 5 0 0 0 0-10z" />
  </svg>
);
const Moon = () => (
  <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z" />
  </svg>
);

/**
 * EditorialNav — the site's editorial navigation (homepage, blog): logo,
 * plain text links with a dot under the current one, theme toggle.
 *   variant="overlay" : sits on a full-screen stage (homepage)
 *   variant="page"    : fixed on a scrolling page; tucks away while reading
 *                       down, returns on the way up, gains paper when scrolled
 * `children` are extra items appended to the links (e.g. the homepage's list).
 */
const EditorialNav = ({ night, onToggleTheme, reduced, variant = "overlay", children }) => {
  const { scrollY } = useScroll();
  const [hidden, setHidden] = useState(false);
  const [solid, setSolid] = useState(false);

  useMotionValueEvent(scrollY, "change", (y) => {
    if (variant !== "page") return;
    const prev = scrollY.getPrevious() ?? 0;
    setSolid(y > 24);
    setHidden(y > 240 && y > prev + 2);
    if (y < prev - 2) setHidden(false);
  });
  useEffect(() => { if (variant !== "page") { setHidden(false); setSolid(false); } }, [variant]);
  // Expose nav visibility so sticky page chrome (filters, TOC) can follow it.
  useEffect(() => {
    const root = document.documentElement;
    root.dataset.edNav = hidden ? "hidden" : "shown";
    return () => { delete root.dataset.edNav; };
  }, [hidden]);

  return (
    <motion.nav
      className={`ed-nav ed-nav--${variant} ${solid ? "is-solid" : ""}`}
      aria-label="Ana gezinme"
      initial={reduced ? { opacity: 0 } : { opacity: 0, y: -16 }}
      animate={{ opacity: 1, y: hidden ? -90 : 0 }}
      transition={{ duration: hidden ? 0.4 : 0.8, ease: EASE_OUT, delay: 0 }}
    >
      <Link to="/" className="ed-nav__logo" aria-label="Nuh Demir — ana sayfa">
        <img width="96" height="96" src={night ? "/logo/logo-portfolio-dark-96.webp" : "/logo/logo-portfolio-96.webp"} alt="" draggable={false} />
      </Link>
      <ul className="ed-nav__links">
        {EDITORIAL_LINKS.map((l) => (
          <li key={l.to}>
            <NavLink to={l.to} className={({ isActive }) => `ed-nav__link ${isActive ? "is-on" : ""}`}>{l.label}</NavLink>
          </li>
        ))}
        {children}
      </ul>
      <button type="button" className="ed-nav__theme" onClick={(e) => onToggleTheme(e.currentTarget)} aria-label={night ? "Açık temaya geç" : "Koyu temaya geç"}>
        <AnimatePresence mode="wait" initial={false}>
          <motion.span
            key={night ? "sun" : "moon"}
            initial={{ opacity: 0, rotate: -50, scale: 0.6 }}
            animate={{ opacity: 1, rotate: 0, scale: 1 }}
            exit={{ opacity: 0, rotate: 50, scale: 0.6 }}
            transition={{ duration: 0.2 }}
            style={{ display: "inline-flex" }}
          >
            {night ? <Sun /> : <Moon />}
          </motion.span>
        </AnimatePresence>
      </button>
    </motion.nav>
  );
};

export default EditorialNav;
