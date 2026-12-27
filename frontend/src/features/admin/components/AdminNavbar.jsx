import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, NavLink, useLocation, useNavigate } from "react-router-dom";
import {
  AnimatePresence,
   
  motion,
  useMotionValueEvent,
  useReducedMotion,
  useScroll,
  useSpring,
} from "motion/react";
import {
  ArrowUpRight,
  Bell,
  Command,
  Keyboard,
  LogOut,
  Moon,
  Search,
  Sparkles,
  Sun,
} from "lucide-react";
import { useTheme } from "@core";
import { EASE_OUT } from "@shared/editorial/motionTokens.js";
import { getCurrentUser, logout } from "../services/authService.js";
import {
  ADMIN_NAV_LINKS,
  ADMIN_TOOL_LINKS,
  ALL_ADMIN_LINKS,
  getAdminPageMeta,
} from "../utils/adminNav.js";
import { adminPath } from "../../../core/routing/adminPaths.js";
import MagneticWrap from "./nav/MagneticWrap.jsx";
import { confirmLeave } from "../utils/dirtyState.js";
import "../styles/navbar.css";

const SPRING_PILL = { type: "spring", stiffness: 380, damping: 32, mass: 0.78 };
const SPRING_HOVER = { type: "spring", stiffness: 460, damping: 34, mass: 0.6 };

const isEditableTarget = (target) => {
  if (!target) return false;
  const tag = target.tagName;
  if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return true;
  return Boolean(target.isContentEditable);
};

const isMacPlatform = () =>
  typeof navigator !== "undefined" && /Mac|iPhone|iPad|iPod/i.test(navigator.platform || "");

/**
 * AdminNavbar — Soft Editorial Atelier Masthead (Awwwards-grade micro-interactions).
 *
 * Architecture:
 *  - Left  : Magnetic brand mark + live status dot + masked Instrument Serif italic page title
 *  - Center: Recessed silk tray with dual Framer Motion layoutId layers (gliding hover veil +
 *            porcelain active capsule), magnetic pull, and vertical kinetic text roll
 *  - Right : Soft ⌘K spotlight trigger, dual-arrow live preview, morphing theme orb,
 *            and a spring-animated Session Popover
 *  - Edge  : 1.5px spring-smoothed scroll progress silk hairline (GPU scaleX, zero re-renders)
 */
const AdminNavbar = ({
  onOpenPalette,
  paletteOpen = false,
  pendingComments = 0,
  unread = 0,
  onOpenNotifications,
  onOpenHelp,
}) => {
  const { theme, toggleTheme } = useTheme();
  const night = theme === "dark";
  const reduced = Boolean(useReducedMotion());
  const location = useLocation();
  const navigate = useNavigate();

  const { scrollY, scrollYProgress } = useScroll();
  const smoothProgress = useSpring(scrollYProgress, {
    stiffness: 240,
    damping: 34,
    restDelta: 0.001,
  });

  const [condensed, setCondensed] = useState(false);
  const [tucked, setTucked] = useState(false);
  const [hoveredKey, setHoveredKey] = useState(null);
  const [profileOpen, setProfileOpen] = useState(false);
  const [userName, setUserName] = useState("");

  const profileRef = useRef(null);
  const chordRef = useRef({ active: false, timer: null });

  const isMac = useMemo(() => isMacPlatform(), []);
  const pageMeta = useMemo(
    () => getAdminPageMeta(location.pathname),
    [location.pathname],
  );

  useEffect(() => {
    const user = getCurrentUser();
    setUserName(user?.username || "Admin");
  }, []);

  // Close profile popover on route change
  useEffect(() => {
    setProfileOpen(false);
  }, [location.pathname]);

  // Close profile popover on outside pointerdown or Escape
  useEffect(() => {
    if (!profileOpen) return undefined;
    const onOutside = (e) => {
      if (profileRef.current && !profileRef.current.contains(e.target)) {
        setProfileOpen(false);
      }
    };
    const onEsc = (e) => {
      if (e.key === "Escape") setProfileOpen(false);
    };
    document.addEventListener("pointerdown", onOutside);
    window.addEventListener("keydown", onEsc);
    return () => {
      document.removeEventListener("pointerdown", onOutside);
      window.removeEventListener("keydown", onEsc);
    };
  }, [profileOpen]);

  // Smooth scroll state: condenses on slight scroll, tucks softly on deep downward read
  useMotionValueEvent(scrollY, "change", (y) => {
    const prev = scrollY.getPrevious() ?? 0;
    setCondensed(y > 18);
    if (y > 260 && y > prev + 3 && !profileOpen && !paletteOpen) {
      setTucked(true);
    } else if (y < prev - 3 || y <= 60) {
      setTucked(false);
    }
  });

  useEffect(() => {
    const root = document.documentElement;
    root.dataset.adminNav = tucked ? "hidden" : "shown";
    return () => {
      delete root.dataset.adminNav;
    };
  }, [tucked]);

  // Zero-friction keyboard chords: ⌘K / Ctrl+K + G <letter>
  useEffect(() => {
    const chord = chordRef.current;
    const onKeyDown = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setProfileOpen(false);
        onOpenPalette?.();
        return;
      }

      if (paletteOpen || profileOpen || isEditableTarget(e.target)) return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;

      const key = e.key.toUpperCase();
      if (chord.active) {
        window.clearTimeout(chord.timer);
        chord.active = false;
        const target = ALL_ADMIN_LINKS.find((item) => item.shortcut === key);
        if (target) {
          e.preventDefault();
          e.stopImmediatePropagation();
          if (confirmLeave()) navigate(target.to);
        }
        return;
      }

      if (key === "G") {
        chord.active = true;
        chord.timer = window.setTimeout(() => {
          chord.active = false;
        }, 850);
      }
    };

    // capture: "G, N" gibi dizilerde liste kısayolları (N) ayrıca tetiklenmesin
    window.addEventListener("keydown", onKeyDown, true);
    return () => {
      window.removeEventListener("keydown", onKeyDown, true);
      if (chord.timer) window.clearTimeout(chord.timer);
    };
  }, [navigate, onOpenPalette, paletteOpen, profileOpen]);

  const isActive = useCallback(
    (to) => {
      if (to === adminPath("dashboard")) {
        return location.pathname === adminPath("dashboard");
      }
      return location.pathname.startsWith(to);
    },
    [location.pathname],
  );

  const handleLogout = useCallback(() => {
    setProfileOpen(false);
    logout();
    navigate(adminPath("login"));
  }, [navigate]);

  const initials = useMemo(() => {
    const clean = String(userName || "AD").trim();
    const parts = clean.split(/\s+/);
    if (parts.length >= 2) return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
    return clean.slice(0, 2).toUpperCase();
  }, [userName]);

  return (
    <motion.header
      className={`anv-bar ${condensed ? "is-condensed" : ""}`}
      aria-label="Yönetim stüdyosu üst çubuğu"
      initial={reduced ? { opacity: 0 } : { opacity: 0, y: -18 }}
      animate={{ opacity: 1, y: tucked ? -86 : 0 }}
      transition={{ duration: tucked ? 0.36 : 0.72, ease: EASE_OUT }}
    >
      <div className="anv-bar__inner">
        {/* ── Left: Magnetic Brand + Animated Editorial Breadcrumb ─────── */}
        <div className="anv-left">
          <MagneticWrap strength={0.22} maxOffset={3.5}>
            <Link
              to={adminPath("dashboard")}
              className="anv-brand"
              aria-label="Nuh Demir Stüdyo — Genel Bakış"
            >
              <span className="anv-brand__halo" aria-hidden="true" />
              <img width="96" height="96"
                src={night ? "/logo/logo-portfolio-dark-96.webp" : "/logo/logo-portfolio-96.webp"}
                alt=""
                draggable={false}
              />
            </Link>
          </MagneticWrap>

          <span className="anv-hairline" aria-hidden="true" />

          <div className="anv-crumb" aria-live="polite">
            <span className="anv-crumb__meta">
              <span className="anv-pulse" aria-hidden="true" />
              <span>{pageMeta.eyebrow}</span>
            </span>
            <div className="anv-crumb__mask">
              <AnimatePresence mode="wait" initial={false}>
                <motion.span
                  key={pageMeta.title}
                  className="anv-crumb__title"
                  initial={reduced ? { opacity: 0 } : { y: 14, opacity: 0 }}
                  animate={{ y: 0, opacity: 1 }}
                  exit={reduced ? { opacity: 0 } : { y: -14, opacity: 0 }}
                  transition={{ duration: 0.34, ease: EASE_OUT }}
                >
                  {pageMeta.title}
                </motion.span>
              </AnimatePresence>
            </div>
          </div>
        </div>

        {/* ── Center: Soft Silk Capsule Dock with Dual layoutId Physics ── */}
        <nav
          className="anv-dock"
          aria-label="Stüdyo bölümleri"
          onMouseLeave={() => setHoveredKey(null)}
        >
          <ul className="anv-dock__list">
            {ADMIN_NAV_LINKS.map(({ key, to, label, shortcut }) => {
              const active = isActive(to);
              const hovered = hoveredKey === key;
              const showBadge = key === "comments" && pendingComments > 0;

              return (
                <li key={key} className="anv-dock__item">
                  <MagneticWrap strength={0.14} maxOffset={2.5}>
                    <NavLink
                      to={to}
                      className={`anv-dock__link ${active ? "is-active" : ""}`}
                      aria-current={active ? "page" : undefined}
                      title={`${label} (G ${shortcut})`}
                      onMouseEnter={() => setHoveredKey(key)}
                      onFocus={() => setHoveredKey(key)}
                      onBlur={() => setHoveredKey(null)}
                    >
                      {/* Soft gossamer hover spotlight */}
                      {hovered && !active && (
                        <motion.span
                          layoutId="anv-dock-hover"
                          className="anv-dock__hover"
                          transition={SPRING_HOVER}
                        />
                      )}

                      {/* Tactile porcelain active capsule */}
                      {active && (
                        <motion.span
                          layoutId="anv-dock-active"
                          className="anv-dock__active"
                          transition={SPRING_PILL}
                        />
                      )}

                      {/* Vertical kinetic rolling text */}
                      <span className="anv-dock__text" aria-label={label}>
                        <span className="anv-dock__slot" aria-hidden="true">
                          <span>{label}</span>
                          <span>{label}</span>
                        </span>
                      </span>

                      {showBadge && (
                        <span
                          className="anv-dock__badge"
                          aria-label={`${pendingComments} bekleyen yorum`}
                        >
                          {pendingComments > 9 ? "9+" : pendingComments}
                        </span>
                      )}

                      {active && (
                        <motion.span
                          layoutId="anv-dock-dot"
                          className="anv-dock__dot"
                          transition={SPRING_PILL}
                        />
                      )}
                    </NavLink>
                  </MagneticWrap>
                </li>
              );
            })}
          </ul>
        </nav>

        {/* ── Right: Soft Utility Cluster & Editorial Session Popover ──── */}
        <div className="anv-right">
          <MagneticWrap strength={0.15} maxOffset={2.5}>
            <motion.button
              type="button"
              className="anv-spotlight"
              onClick={onOpenPalette}
              whileTap={reduced ? undefined : { scale: 0.96 }}
              aria-label="Komut paletini aç"
              title={`Hızlı ara & geçiş (${isMac ? "⌘K" : "Ctrl+K"})`}
            >
              <Search size={13.5} aria-hidden="true" />
              <span className="anv-spotlight__label">Ara</span>
              <kbd>{isMac ? "⌘K" : "Ctrl K"}</kbd>
            </motion.button>
          </MagneticWrap>

          <MagneticWrap strength={0.18} maxOffset={3}>
            <a
              href={pageMeta.publicTo}
              target="_blank"
              rel="noopener noreferrer"
              className="anv-orb anv-orb--preview"
              aria-label={pageMeta.publicLabel}
              title={`${pageMeta.publicLabel} (${pageMeta.publicTo})`}
            >
              <span className="anv-arrow-slot" aria-hidden="true">
                <ArrowUpRight size={15.5} className="anv-arrow-a" />
                <ArrowUpRight size={15.5} className="anv-arrow-b" />
              </span>
            </a>
          </MagneticWrap>

          <MagneticWrap strength={0.18} maxOffset={3}>
            <motion.button
              type="button"
              className="anv-orb"
              onClick={(e) => toggleTheme(e.currentTarget)}
              whileTap={reduced ? undefined : { scale: 0.92 }}
              aria-label={night ? "Açık temaya geç" : "Koyu temaya geç"}
              title={night ? "Açık tema" : "Koyu tema"}
            >
              <AnimatePresence mode="wait" initial={false}>
                <motion.span
                  key={night ? "sun" : "moon"}
                  initial={reduced ? { opacity: 0 } : { opacity: 0, rotate: -65, scale: 0.55 }}
                  animate={{ opacity: 1, rotate: 0, scale: 1 }}
                  exit={reduced ? { opacity: 0 } : { opacity: 0, rotate: 65, scale: 0.55 }}
                  transition={{ duration: 0.24, ease: EASE_OUT }}
                  className="anv-orb__ico"
                >
                  {night ? <Sun size={15.5} /> : <Moon size={15.5} />}
                </motion.span>
              </AnimatePresence>
            </motion.button>
          </MagneticWrap>

          <button
            type="button"
            className="anv-orb"
            onClick={onOpenNotifications}
            aria-label={unread ? `Bildirimler, ${unread} okunmamış` : "Bildirimler"}
            title="Bildirimler"
          >
            <Bell size={15.5} />
            {unread > 0 && <span className="anv-dock__badge" style={{ position: "absolute", top: -4, right: -4 }} aria-hidden="true">{unread > 9 ? "9+" : unread}</span>}
          </button>

          {/* Session Popover Trigger */}
          <div className="anv-session" ref={profileRef}>
            <MagneticWrap strength={0.16} maxOffset={2.5}>
              <motion.button
                type="button"
                className={`anv-avatar ${profileOpen ? "is-open" : ""}`}
                onClick={() => setProfileOpen((v) => !v)}
                whileTap={reduced ? undefined : { scale: 0.94 }}
                aria-expanded={profileOpen}
                aria-haspopup="menu"
                aria-label="Hesap ve stüdyo menüsü"
              >
                <span>{initials}</span>
                <i className="anv-avatar__status" aria-hidden="true" />
              </motion.button>
            </MagneticWrap>

            <AnimatePresence>
              {profileOpen && (
                <motion.div
                  className="anv-popover"
                  role="menu"
                  initial={
                    reduced ? { opacity: 0 } : { opacity: 0, y: -8, scale: 0.96 }
                  }
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={
                    reduced ? { opacity: 0 } : { opacity: 0, y: -6, scale: 0.97 }
                  }
                  transition={{ duration: 0.22, ease: EASE_OUT }}
                >
                  <div className="anv-popover__head">
                    <span className="anv-popover__eyebrow">
                      <Sparkles size={11} /> Aktif Oturum
                    </span>
                    <strong className="anv-popover__name">{userName}</strong>
                    <small>Yönetici · Stüdyo Erişimi</small>
                  </div>

                  <div className="anv-popover__list">
                    {ADMIN_TOOL_LINKS.map(({ key, to, label, Icon, shortcut }) => (
                      <Link key={key} to={to} role="menuitem" className="anv-popover__item">
                        <Icon size={14} />
                        <span>{label}</span>
                        <kbd>G {shortcut}</kbd>
                      </Link>
                    ))}
                    <button
                      type="button"
                      role="menuitem"
                      className="anv-popover__item"
                      onClick={() => {
                        setProfileOpen(false);
                        onOpenHelp?.();
                      }}
                    >
                      <Keyboard size={14} />
                      <span>Kısayollar</span>
                      <kbd>?</kbd>
                    </button>
                    <button
                      type="button"
                      role="menuitem"
                      className="anv-popover__item"
                      onClick={() => {
                        setProfileOpen(false);
                        onOpenPalette?.();
                      }}
                    >
                      <Command size={14} />
                      <span>Komut Paleti</span>
                      <kbd>{isMac ? "⌘K" : "Ctrl K"}</kbd>
                    </button>

                    <a
                      href={pageMeta.publicTo}
                      target="_blank"
                      rel="noopener noreferrer"
                      role="menuitem"
                      className="anv-popover__item"
                      onClick={() => setProfileOpen(false)}
                    >
                      <ArrowUpRight size={14} />
                      <span>{pageMeta.publicLabel}</span>
                    </a>

                    <button
                      type="button"
                      role="menuitem"
                      className="anv-popover__item"
                      onClick={(e) => toggleTheme(e.currentTarget)}
                    >
                      {night ? <Sun size={14} /> : <Moon size={14} />}
                      <span>{night ? "Açık Görünüm" : "Koyu Görünüm"}</span>
                    </button>
                  </div>

                  <div className="anv-popover__foot">
                    <button
                      type="button"
                      role="menuitem"
                      className="anv-popover__item is-danger"
                      onClick={handleLogout}
                    >
                      <LogOut size={14} />
                      <span>Oturumu Kapat</span>
                    </button>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>
      </div>

      {/* Razor-thin spring-smoothed scroll progress silk hairline */}
      <motion.div
        className="anv-progress"
        style={{ scaleX: smoothProgress }}
        aria-hidden="true"
      />
    </motion.header>
  );
};

export default AdminNavbar;
