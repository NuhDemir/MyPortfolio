import { useEffect, useMemo, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
// eslint-disable-next-line no-unused-vars
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowUpRight,
  CornerDownLeft,
  LogOut,
  Moon,
  Search,
  Sun,
} from "lucide-react";
import { EASE_OUT } from "@shared/editorial/motionTokens.js";
import {
  ADMIN_ANALYTICS_QUICK_JUMPS,
  ADMIN_NAV_LINKS,
  getPublicPreviewPath,
} from "../utils/adminNav.js";
import "../styles/command-palette.css";

const normalizeTr = (str = "") => String(str).toLocaleLowerCase("tr").trim();

/**
 * AdminCommandPalette — Zero-friction keyboard-first command center (⌘K / Ctrl+K).
 * Follows the site's editorial aesthetic: warm paper, crisp hairlines,
 * Instrument Serif eyebrow accents, instant Turkish-aware filtering.
 */
const AdminCommandPalette = ({
  open,
  onClose,
  theme,
  onToggleTheme,
  onLogout,
  pendingComments = 0,
}) => {
  const navigate = useNavigate();
  const location = useLocation();
  const inputRef = useRef(null);
  const [query, setQuery] = useState("");
  const [activeIdx, setActiveIdx] = useState(0);

  const preview = useMemo(
    () => getPublicPreviewPath(location.pathname),
    [location.pathname],
  );

  const commands = useMemo(() => {
    const navItems = ADMIN_NAV_LINKS.map((item) => ({
      id: `nav-${item.key}`,
      group: "Gezinme",
      label: item.label,
      description:
        item.key === "comments" && pendingComments > 0
          ? `${pendingComments} bekleyen yorum · ${item.description}`
          : item.description,
      Icon: item.Icon,
      kbd: `G ${item.shortcut}`,
      keywords: `${item.label} ${item.description} ${item.eyebrow} ${item.key}`,
      run: () => navigate(item.to),
    }));

    const analyticsItems = ADMIN_ANALYTICS_QUICK_JUMPS.map((item) => ({
      id: `anx-${item.key}`,
      group: item.group,
      label: item.label,
      description: item.description,
      Icon: item.Icon,
      keywords: `${item.label} ${item.description} prometheus cron csv log`,
      run: () => navigate(item.to),
    }));

    const utilityItems = [
      {
        id: "act-preview",
        group: "Hızlı İşlemler",
        label: preview.publicLabel,
        description: `Yeni sekmede aç (${preview.publicTo})`,
        Icon: ArrowUpRight,
        keywords: `canli site onizleme goruntule ${preview.publicLabel} ${preview.publicTo}`,
        run: () => window.open(preview.publicTo, "_blank", "noopener,noreferrer"),
      },
      {
        id: "act-theme",
        group: "Hızlı İşlemler",
        label: theme === "dark" ? "Açık Temaya Geç" : "Koyu Temaya Geç",
        description: "Stüdyo ve önizleme renk tonunu değiştir",
        Icon: theme === "dark" ? Sun : Moon,
        keywords: "tema dark light gece gunduz gorunum",
        run: () => onToggleTheme?.(),
      },
      {
        id: "act-logout",
        group: "Hızlı İşlemler",
        label: "Oturumu Kapat",
        description: "Güvenli çıkış yap ve giriş ekranına dön",
        Icon: LogOut,
        tone: "danger",
        keywords: "cikis logout oturum kapat",
        run: () => onLogout?.(),
      },
    ];

    return [...navItems, ...analyticsItems, ...utilityItems];
  }, [navigate, preview, theme, onToggleTheme, onLogout, pendingComments]);

  const filtered = useMemo(() => {
    const q = normalizeTr(query);
    if (!q) return commands;
    return commands.filter((cmd) => normalizeTr(`${cmd.label} ${cmd.keywords}`).includes(q));
  }, [commands, query]);

  const grouped = useMemo(() => {
    const map = new Map();
    filtered.forEach((cmd, flatIndex) => {
      if (!map.has(cmd.group)) map.set(cmd.group, []);
      map.get(cmd.group).push({ ...cmd, flatIndex });
    });
    return [...map.entries()];
  }, [filtered]);

  useEffect(() => {
    if (!open) return;
    setQuery("");
    setActiveIdx(0);
    const id = window.requestAnimationFrame(() => inputRef.current?.focus());
    return () => window.cancelAnimationFrame(id);
  }, [open]);

  useEffect(() => {
    setActiveIdx(0);
  }, [query]);

  useEffect(() => {
    if (!open) return undefined;
    const onKeyDown = (e) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
        return;
      }
      if (e.key === "ArrowDown") {
        e.preventDefault();
        setActiveIdx((i) => (filtered.length ? (i + 1) % filtered.length : 0));
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        setActiveIdx((i) => (filtered.length ? (i - 1 + filtered.length) % filtered.length : 0));
      } else if (e.key === "Enter" && filtered[activeIdx]) {
        e.preventDefault();
        const chosen = filtered[activeIdx];
        onClose();
        chosen.run();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, filtered, activeIdx, onClose]);

  const execute = (cmd) => {
    onClose();
    cmd.run();
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="acp-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="Hızlı komut paleti"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
          onClick={onClose}
        >
          <motion.div
            className="acp-sheet"
            initial={{ opacity: 0, y: -14, scale: 0.985 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -10, scale: 0.985 }}
            transition={{ duration: 0.24, ease: EASE_OUT }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="acp-search">
              <Search size={16} className="acp-search__ico" aria-hidden="true" />
              <input
                ref={inputRef}
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Sayfa, metrik veya işlem ara..."
                aria-label="Komut ara"
              />
              <kbd className="acp-kbd">ESC</kbd>
            </div>

            <div className="acp-list" role="listbox">
              {grouped.length === 0 ? (
                <p className="acp-empty">“{query}” için eşleşen bir komut bulunamadı.</p>
              ) : (
                grouped.map(([groupName, items]) => (
                  <div key={groupName} className="acp-group">
                    <span className="acp-group__title">{groupName}</span>
                    <ul>
                      {items.map((cmd) => {
                        const Icon = cmd.Icon;
                        const selected = cmd.flatIndex === activeIdx;
                        return (
                          <li key={cmd.id}>
                            <button
                              type="button"
                              role="option"
                              aria-selected={selected}
                              className={`acp-item ${selected ? "is-selected" : ""} ${
                                cmd.tone === "danger" ? "is-danger" : ""
                              }`}
                              onMouseEnter={() => setActiveIdx(cmd.flatIndex)}
                              onClick={() => execute(cmd)}
                            >
                              <span className="acp-item__ico">
                                {Icon && <Icon size={15} />}
                              </span>
                              <span className="acp-item__copy">
                                <strong>{cmd.label}</strong>
                                <small>{cmd.description}</small>
                              </span>
                              {cmd.kbd ? (
                                <kbd className="acp-kbd">{cmd.kbd}</kbd>
                              ) : selected ? (
                                <CornerDownLeft size={13} className="acp-enter" />
                              ) : null}
                            </button>
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                ))
              )}
            </div>

            <footer className="acp-foot">
              <span>
                <kbd className="acp-kbd">↑</kbd> <kbd className="acp-kbd">↓</kbd> gezin ·{" "}
                <kbd className="acp-kbd">↵</kbd> aç
              </span>
              <span>
                Hızlı geçiş: <kbd className="acp-kbd">G</kbd> + harf
              </span>
            </footer>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

export default AdminCommandPalette;
