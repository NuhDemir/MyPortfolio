import { useCallback, useEffect, useMemo, useState } from "react";
import { NavLink, useLocation, useNavigate } from "react-router-dom";
import {
  AnimatePresence,
  // eslint-disable-next-line no-unused-vars
  motion,
  useMotionValueEvent,
  useReducedMotion,
  useScroll,
} from "framer-motion";
import {
  ArrowUpRight,
  LogOut,
  Moon,
  Plus,
  Search,
  Sun,
} from "lucide-react";
import { useTheme } from "@core";
import { EASE_OUT } from "@shared/editorial/motionTokens.js";
import { logout } from "../services/authService.js";
import {
  ADMIN_ANALYTICS_QUICK_JUMPS,
  ADMIN_NAV_LINKS,
  getAdminPageMeta,
} from "../utils/adminNav.js";
import { adminPath } from "../../../core/routing/adminPaths.js";
import "../styles/bottomnav.css";

const PRIMARY_KEYS = new Set(["dashboard", "analytics", "projects", "blog"]);
const SPRING_DOCK = { type: "spring", stiffness: 400, damping: 32, mass: 0.75 };

/**
 * AdminBottomNav — Floating Tactile Mobile Dock + Expandable Editorial Studio Sheet.
 * Gives mobile users effortless one-handed thumb access to all 7 admin modules,
 * analytics sub-tabs, ⌘K command search, live preview, theme toggle, and logout.
 */
const AdminBottomNav = ({ onOpenPalette, pendingComments = 0 }) => {
  const { theme, toggleTheme } = useTheme();
  const night = theme === "dark";
  const reduced = Boolean(useReducedMotion());
  const location = useLocation();
  const navigate = useNavigate();

  const { scrollY } = useScroll();
  const [sheetOpen, setSheetOpen] = useState(false);
  const [tucked, setTucked] = useState(false);

  const primaryLinks = useMemo(
    () => ADMIN_NAV_LINKS.filter((item) => PRIMARY_KEYS.has(item.key)),
    [],
  );
  const sheetLinks = useMemo(
    () => ADMIN_NAV_LINKS.filter((item) => !PRIMARY_KEYS.has(item.key)),
    [],
  );

  const pageMeta = useMemo(
    () => getAdminPageMeta(location.pathname),
    [location.pathname],
  );

  const isRouteActive = useCallback(
    (to) => {
      if (to === adminPath("dashboard")) {
        return location.pathname === adminPath("dashboard");
      }
      return location.pathname.startsWith(to);
    },
    [location.pathname],
  );

  const secondaryActive = useMemo(
    () => sheetLinks.some((item) => isRouteActive(item.to)),
    [sheetLinks, isRouteActive],
  );

  // Close sheet on navigation
  useEffect(() => {
    setSheetOpen(false);
  }, [location.pathname, location.search]);

  // Close sheet on Escape & lock scroll while open
  useEffect(() => {
    if (!sheetOpen) return undefined;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onEsc = (e) => {
      if (e.key === "Escape") setSheetOpen(false);
    };
    window.addEventListener("keydown", onEsc);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onEsc);
    };
  }, [sheetOpen]);

  // Subtle auto-tuck on deep downward scroll, immediately returns on upward scroll
  useMotionValueEvent(scrollY, "change", (y) => {
    if (sheetOpen) {
      setTucked(false);
      return;
    }
    const prev = scrollY.getPrevious() ?? 0;
    if (y > 320 && y > prev + 6) {
      setTucked(true);
    } else if (y < prev - 4 || y <= 80) {
      setTucked(false);
    }
  });

  const handleLogout = () => {
    setSheetOpen(false);
    logout();
    navigate(adminPath("login"));
  };

  const handleDragEnd = (_event, info) => {
    if (info.offset.y > 55 || info.velocity.y > 320) {
      setSheetOpen(false);
    }
  };

  return (
    <div className="abn-root">
      {/* Expandable Floating Editorial Studio Sheet */}
      <AnimatePresence>
        {sheetOpen && (
          <>
            <motion.div
              className="abn-scrim"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.22 }}
              onClick={() => setSheetOpen(false)}
              aria-hidden="true"
            />

            <motion.section
              className="abn-sheet"
              role="dialog"
              aria-modal="true"
              aria-label="Stüdyo hızlı menüsü"
              drag={reduced ? false : "y"}
              dragConstraints={{ top: 0, bottom: 180 }}
              dragElastic={{ top: 0.06, bottom: 0.45 }}
              onDragEnd={handleDragEnd}
              initial={
                reduced ? { opacity: 0 } : { opacity: 0, y: 28, scale: 0.96 }
              }
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={
                reduced ? { opacity: 0 } : { opacity: 0, y: 22, scale: 0.97 }
              }
              transition={{ duration: 0.28, ease: EASE_OUT }}
            >
              <div className="abn-sheet__grab" aria-hidden="true" />

              <header className="abn-sheet__head">
                <div>
                  <span className="abn-sheet__eyebrow">Yönetim Stüdyosu</span>
                  <h3>Diğer Bölümler &amp; Araçlar</h3>
                </div>
                <a
                  href={pageMeta.publicTo}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="abn-sheet__live"
                >
                  <span>Canlı Site</span>
                  <ArrowUpRight size={13} />
                </a>
              </header>

              {/* Secondary Studio Pages (Kaynaklar, Yorumlar, Hakkımda) */}
              <div className="abn-sheet__cards">
                {sheetLinks.map(({ key, to, label, description, Icon }) => {
                  const active = isRouteActive(to);
                  const showBadge = key === "comments" && pendingComments > 0;
                  return (
                    <NavLink
                      key={key}
                      to={to}
                      className={`abn-sheet__card ${active ? "is-active" : ""}`}
                      onClick={() => setSheetOpen(false)}
                    >
                      <span className="abn-sheet__card-ico">
                        {Icon && <Icon size={17} strokeWidth={1.75} />}
                      </span>
                      <span className="abn-sheet__card-copy">
                        <strong>
                          {label}
                          {showBadge && (
                            <span className="abn-badge">{pendingComments}</span>
                          )}
                        </strong>
                        <small>{description}</small>
                      </span>
                    </NavLink>
                  );
                })}
              </div>

              {/* Analytics Deep-Links */}
              <div className="abn-sheet__chips">
                {ADMIN_ANALYTICS_QUICK_JUMPS.map(({ key, to, label, Icon }) => (
                  <button
                    key={key}
                    type="button"
                    className="abn-chip"
                    onClick={() => {
                      setSheetOpen(false);
                      navigate(to);
                    }}
                  >
                    {Icon && <Icon size={13} />}
                    <span>{label.split(" ")[0]}</span>
                  </button>
                ))}
              </div>

              {/* Thumb-Friendly Quick Actions */}
              <footer className="abn-sheet__actions">
                <button
                  type="button"
                  className="abn-act"
                  onClick={() => {
                    setSheetOpen(false);
                    onOpenPalette?.();
                  }}
                >
                  <Search size={14} />
                  <span>Hızlı Ara</span>
                </button>

                <button
                  type="button"
                  className="abn-act"
                  onClick={(e) => toggleTheme(e.currentTarget)}
                >
                  {night ? <Sun size={14} /> : <Moon size={14} />}
                  <span>{night ? "Açık" : "Koyu"}</span>
                </button>

                <button
                  type="button"
                  className="abn-act is-danger"
                  onClick={handleLogout}
                >
                  <LogOut size={14} />
                  <span>Çıkış</span>
                </button>
              </footer>
            </motion.section>
          </>
        )}
      </AnimatePresence>

      {/* Floating Tactile Bottom Dock */}
      <motion.nav
        className="abn-dock"
        aria-label="Mobil stüdyo gezinmesi"
        initial={false}
        animate={{ y: tucked ? 92 : 0, opacity: tucked ? 0.2 : 1 }}
        transition={{ duration: 0.34, ease: EASE_OUT }}
      >
        <div className="abn-dock__grid">
          {primaryLinks.map(({ key, to, label, shortLabel, Icon }) => {
            const active = isRouteActive(to) && !sheetOpen;
            return (
              <NavLink
                key={key}
                to={to}
                className={`abn-item ${active ? "is-active" : ""}`}
                aria-current={active ? "page" : undefined}
              >
                {active && (
                  <motion.span
                    layoutId="abn-active-pill"
                    className="abn-item__pill"
                    transition={SPRING_DOCK}
                  />
                )}
                <motion.span
                  className="abn-item__ico"
                  whileTap={reduced ? undefined : { scale: 0.86 }}
                >
                  {Icon && <Icon size={18} strokeWidth={active ? 2.1 : 1.7} />}
                </motion.span>
                <span className="abn-item__label">{shortLabel || label}</span>
                {active && (
                  <motion.span
                    layoutId="abn-active-dot"
                    className="abn-item__dot"
                    transition={SPRING_DOCK}
                  />
                )}
              </NavLink>
            );
          })}

          {/* 5th Expandable Studio Orb */}
          <motion.button
            type="button"
            className={`abn-item abn-item--more ${
              sheetOpen || secondaryActive ? "is-active" : ""
            }`}
            onClick={() => setSheetOpen((v) => !v)}
            whileTap={reduced ? undefined : { scale: 0.9 }}
            aria-expanded={sheetOpen}
            aria-label={sheetOpen ? "Stüdyo menüsünü kapat" : "Diğer bölümleri aç"}
          >
            {(sheetOpen || secondaryActive) && (
              <motion.span
                layoutId="abn-active-pill"
                className="abn-item__pill"
                transition={SPRING_DOCK}
              />
            )}
            <motion.span
              className="abn-item__orb"
              animate={{ rotate: sheetOpen ? 45 : 0 }}
              transition={{ type: "spring", stiffness: 420, damping: 28 }}
            >
              <Plus size={18} strokeWidth={2.1} />
            </motion.span>
            <span className="abn-item__label">{sheetOpen ? "Kapat" : "Stüdyo"}</span>
            {pendingComments > 0 && !sheetOpen && (
              <span
                className="abn-item__ping"
                aria-label={`${pendingComments} bekleyen yorum`}
              />
            )}
          </motion.button>
        </div>
      </motion.nav>
    </div>
  );
};

export default AdminBottomNav;
