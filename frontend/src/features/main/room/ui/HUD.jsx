import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import Title from "../../components/Main/Title.jsx";
import Subtitle from "../../components/Main/Subtitle.jsx";
import { INTERACTABLES, getInteractable } from "../domain/interactables.js";
import { roomActions, useRoomStore } from "../application/roomStore.js";
import { useDialog } from "../../shared/useDialog.js";
import Joystick from "./Joystick.jsx";
import {
  ArrowIcon, GithubIcon, YoutubeIcon, LinkedinIcon, InstagramIcon, DocIcon, ListIcon, CloseIcon,
} from "../../v3/icons/DoodleIcons.jsx";

const SOCIALS = [
  { Icon: GithubIcon, href: "https://github.com/NuhDemir", label: "GitHub" },
  { Icon: YoutubeIcon, href: "https://www.youtube.com/@Yaz%C4%B1l%C4%B1mK%C4%B1raathanesi", label: "YouTube" },
  { Icon: LinkedinIcon, href: "https://www.linkedin.com/in/nuh-demir-69b737261/", label: "LinkedIn" },
  { Icon: InstagramIcon, href: "https://www.instagram.com/yazilimkiraathanesi/", label: "Instagram" },
  { Icon: DocIcon, href: "/cv.pdf", label: "CV (PDF)" },
];

/* ── Intro card (phase: intro) ──────────────────────────────────────────── */
export const IntroCard = ({ status, delay = 0 }) => (
  <motion.section
    className="rm-intro"
    aria-labelledby="rm-heading"
    initial={{ opacity: 0, y: 24, rotate: -1.5 }}
    animate={{ opacity: 1, y: 0, rotate: 0 }}
    exit={{ opacity: 0, y: -12, scale: 0.98 }}
    transition={{ type: "spring", stiffness: 220, damping: 24, delay }}
  >
    <p className="rm-eyebrow" role="status"><span className="rm-dot" aria-hidden="true" />{status}</p>
    <div id="rm-heading" className="rm-title-wrap"><Title /></div>
    <Subtitle />
    <p className="rm-lede">Kod yazarım, müzik yaparım. Odamda dolaş, objelere dokun.</p>
    <div className="rm-ctas">
      <button type="button" className="rm-btn rm-btn--primary" onClick={roomActions.enter}>
        Odaya gir <ArrowIcon size={16} />
      </button>
      <button type="button" className="rm-btn" onClick={roomActions.startTour}>Rehberli tur</button>
    </div>
    <nav className="rm-quick" aria-label="Hızlı bağlantılar">
      <Link to="/projects">Projeler</Link><Link to="/blog">Blog</Link><Link to="/hakkimda">Hakkımda</Link><Link to="/iletisim">İletişim</Link>
    </nav>
    <nav className="rm-social" aria-label="Sosyal medya">
      {SOCIALS.map(({ Icon, href, label }) => (
        <a key={label} href={href} target="_blank" rel="noopener noreferrer" aria-label={label} title={label}><Icon size={19} /></a>
      ))}
    </nav>
  </motion.section>
);

/* ── Room menu: every interactable reachable without walking (a11y) ─────── */
const RoomMenu = ({ onClose }) => {
  const first = useRef(null);
  const ref = useDialog(true, onClose, first);
  return (
    <motion.div
      ref={ref}
      className="rm-menu"
      role="dialog"
      aria-label="Oda menüsü"
      initial={{ opacity: 0, y: -8, scale: 0.97 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: -8, scale: 0.97 }}
      transition={{ type: "spring", stiffness: 420, damping: 32 }}
    >
      <ul>
        {INTERACTABLES.map((it, i) => (
          <li key={it.id}>
            <button ref={i === 0 ? first : undefined} type="button" onClick={() => { onClose(); roomActions.open(it.id); }}>
              <strong>{it.label}</strong><span>{it.verb}</span>
            </button>
          </li>
        ))}
        <li><button type="button" onClick={() => { onClose(); roomActions.startTour(); }}><strong>Rehberli tur</strong><span>Durak durak gez</span></button></li>
      </ul>
    </motion.div>
  );
};

/* ── Mini header (after entering) ───────────────────────────────────────── */
export const MiniHeader = () => {
  const [menu, setMenu] = useState(false);
  return (
    <div className="rm-mini">
      <span className="rm-mini__name">Nuh Demir<span aria-hidden="true">*</span></span>
      <button type="button" className="rm-pill" onClick={() => setMenu((m) => !m)} aria-expanded={menu} aria-haspopup="dialog">
        <ListIcon size={16} /> Oda
      </button>
      <AnimatePresence>{menu && <RoomMenu onClose={() => setMenu(false)} />}</AnimatePresence>
    </div>
  );
};

/* ── Context prompt: "E · Projelere bak" ────────────────────────────────── */
export const InteractPrompt = () => {
  const id = useRoomStore((s) => (s.phase === "explore" ? s.nearbyId : null));
  const it = id ? getInteractable(id) : null;
  return (
    <AnimatePresence>
      {it && (
        <motion.button
          key={it.id}
          type="button"
          className="rm-prompt"
          onClick={() => roomActions.open(it.id)}
          initial={{ opacity: 0, y: 10, scale: 0.96 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 6 }}
          transition={{ type: "spring", stiffness: 420, damping: 30 }}
        >
          <kbd>E</kbd><span>{it.verb}</span>
        </motion.button>
      )}
    </AnimatePresence>
  );
};

/* ── First-time controls hint ───────────────────────────────────────────── */
export const ControlsHint = ({ touch }) => {
  const phase = useRoomStore((s) => s.phase);
  const [show, setShow] = useState(false);
  const shown = useRef(false);
  useEffect(() => {
    if (phase !== "explore" || shown.current) return undefined;
    shown.current = true;
    setShow(true);
    const id = setTimeout(() => setShow(false), 6500);
    return () => clearTimeout(id);
  }, [phase]);
  return (
    <AnimatePresence>
      {show && (
        <motion.div className="rm-hint" role="note" initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
          {touch
            ? <>Sol alttaki kolla yürü · zemine dokun: oraya git · sürükle: kamerayı çevir</>
            : <><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> yürü · zemine tıkla: git · sürükle: kamera · <kbd>E</kbd> etkileşim · <kbd>?</kbd> kısayollar</>}
          <button type="button" className="rm-hint__x" onClick={() => setShow(false)} aria-label="İpucunu kapat"><CloseIcon size={14} /></button>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

/* ── Guided tour bar ────────────────────────────────────────────────────── */
export const TourBar = () => {
  const phase = useRoomStore((s) => s.phase);
  const index = useRoomStore((s) => s.tourIndex);
  if (phase !== "tour") return null;
  const it = INTERACTABLES[index];
  const last = index === INTERACTABLES.length - 1;
  return (
    <motion.div className="rm-tour" role="region" aria-label="Rehberli tur" aria-live="polite" initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }}>
      <div className="rm-tour__dots" aria-hidden="true">
        {INTERACTABLES.map((s, i) => <span key={s.id} className={i === index ? "is-on" : ""} />)}
      </div>
      <p className="rm-tour__step">{index + 1} / {INTERACTABLES.length}</p>
      <h2 className="rm-tour__title">{it.label}</h2>
      <p className="rm-tour__text">{it.tour}</p>
      <div className="rm-tour__actions">
        <button type="button" className="rm-btn" onClick={() => roomActions.tourStep(-1)} disabled={index === 0}>Geri</button>
        <button type="button" className="rm-btn" onClick={() => roomActions.open(it.id)}>Aç</button>
        <button type="button" className="rm-btn rm-btn--primary" onClick={() => roomActions.tourStep(1)}>{last ? "Bitir" : "İleri"}</button>
      </div>
      <button type="button" className="rm-tour__exit" onClick={roomActions.close} aria-label="Turdan çık (Esc)"><CloseIcon size={14} /></button>
    </motion.div>
  );
};

export { Joystick };
