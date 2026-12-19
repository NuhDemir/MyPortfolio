import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { AnimatePresence, motion, useMotionTemplate, useMotionValue, useSpring, useTransform } from "framer-motion";
import { EASE_OUT } from "@shared/editorial/motionTokens.js";
import { ProofMarks, SplitTitle } from "@features/blog/editorial/parts.jsx";
import { AVAILABILITY } from "./aboutModel.js";

/* ── Signature: the press-pass ID card ──────────────────────────────────── */
const Barcode = ({ seed = "NUHDEMIR" }) => {
  const bars = [...seed.repeat(4)].map((c, i) => ((c.charCodeAt(0) * (i + 3)) % 4) + 1);
  let x = 0;
  return (
    <svg className="ax-card__barcode" viewBox="0 0 120 22" preserveAspectRatio="none" aria-hidden="true">
      {bars.map((w, i) => {
        const r = <rect key={i} x={x} y="0" width={w * 0.7} height="22" />;
        x += w * 0.7 + 1;
        return i % 2 ? null : r;
      })}
    </svg>
  );
};

/**
 * Tilts toward the pointer with a moving glare; click / Enter / Space flips
 * it to the credits on the back. Reduced motion: no tilt, crossfade flip.
 */
export const IdCard = ({ view, clock, reduced }) => {
  const [flipped, setFlipped] = useState(false);
  const mx = useMotionValue(0.5);
  const my = useMotionValue(0.5);
  const tiltX = useSpring(useTransform(my, [0, 1], [9, -9]), { stiffness: 160, damping: 18 });
  const tiltY = useSpring(useTransform(mx, [0, 1], [-12, 12]), { stiffness: 160, damping: 18 });
  const flip = useSpring(0, { stiffness: 120, damping: 17, mass: 0.9 });
  useEffect(() => { flip.set(flipped ? 180 : 0); }, [flipped, flip]);
  const rotateY = useTransform([tiltY, flip], ([t, f]) => (reduced ? 0 : t + f));
  const rotateX = useTransform(tiltX, (t) => (reduced ? 0 : t));
  const glareX = useTransform(mx, (v) => `${v * 100}%`);
  const glareY = useTransform(my, (v) => `${v * 100}%`);
  const glare = useMotionTemplate`radial-gradient(circle at ${glareX} ${glareY}, rgba(255,255,255,0.38), transparent 55%)`;

  const onMove = (e) => {
    if (reduced || e.pointerType === "touch") return;
    const r = e.currentTarget.getBoundingClientRect();
    mx.set((e.clientX - r.left) / r.width);
    my.set((e.clientY - r.top) / r.height);
  };
  const reset = () => { mx.set(0.5); my.set(0.5); };
  const toggle = () => setFlipped((f) => !f);
  const p = view.profile;
  const avail = AVAILABILITY[p.availability.status] || AVAILABILITY.open;
  const since = view.experiences.map((e) => e.startDate).filter(Boolean).sort()[0];

  return (
    <div className="ax-card-wrap">
      <motion.button
        type="button"
        className={`ax-card ${flipped ? "is-flipped" : ""} ${reduced ? "is-reduced" : ""}`}
        style={{ rotateX, rotateY }}
        onPointerMove={onMove}
        onPointerLeave={reset}
        onClick={toggle}
        aria-pressed={flipped}
        aria-label={flipped ? "Kartın ön yüzünü göster" : "Kartı çevir, künyeyi gör"}
        initial={reduced ? { opacity: 0 } : { opacity: 0, y: 60, rotateZ: 6 }}
        animate={{ opacity: 1, y: 0, rotateZ: 0 }}
        transition={{ duration: 1.2, ease: EASE_OUT, delay: 0.35 }}
      >
        {/* front */}
        <span className="ax-card__face ax-card__front" aria-hidden={flipped}>
          <span className="ax-card__top">
            <span>Liner notes</span>
            <span>No. 001</span>
          </span>
          <span className="ax-card__photo">
            {p.avatarUrl ? (
              <motion.img
                src={p.avatarUrl}
                alt={p.avatarAlt || view.name}
                initial={reduced ? false : { filter: "sepia(0.9) contrast(0.6) brightness(1.6) blur(6px)" }}
                animate={{ filter: "sepia(0) contrast(1) brightness(1) blur(0px)" }}
                transition={{ duration: 2.6, ease: EASE_OUT, delay: 0.6 }}
                draggable={false}
              />
            ) : <span className="ax-card__initials">{view.name.split(" ").map((w) => w[0]).join("")}</span>}
          </span>
          <span className="ax-card__name">{view.name}</span>
          <span className="ax-card__role">{p.role}</span>
          <span className="ax-card__foot">
            <Barcode seed={view.name.replace(/\s/g, "").toUpperCase() || "NUHDEMIR"} />
            <span className="ax-card__hint">Çevir ↻</span>
          </span>
        </span>

        {/* back */}
        <span className="ax-card__face ax-card__back" aria-hidden={!flipped}>
          <span className="ax-card__top"><span>Künye</span><span>{new Date().getFullYear()}</span></span>
          <dl className="ax-card__credits">
            {[
              ["Ad", p.fullName || view.name],
              ["Rol", p.role],
              ["Konum", p.location],
              ["Yerel saat", clock?.time],
              ["Diller", view.languages.map((l) => l.name).join(", ")],
              ["Başlangıç", since?.slice(0, 4)],
              ["Durum", p.availability.label || avail.label],
            ].filter(([, v]) => v).map(([k, v]) => (
              <span key={k} className="ax-card__row"><dt>{k}</dt><dd>{v}</dd></span>
            ))}
          </dl>
          <span className="ax-card__foot"><span className="ax-card__sign">{view.name}</span><span className="ax-card__hint">Geri ↺</span></span>
        </span>

        {!reduced && <motion.span className="ax-card__glare" style={{ background: glare }} aria-hidden="true" />}
      </motion.button>
      <span className="ax-card__lanyard" aria-hidden="true" />
    </div>
  );
};

/* ── Rotating role line ─────────────────────────────────────────────────── */
const RoleTicker = ({ roles, reduced }) => {
  const [i, setI] = useState(0);
  useEffect(() => {
    if (roles.length < 2 || reduced) return undefined;
    const id = setInterval(() => setI((n) => (n + 1) % roles.length), 2600);
    return () => clearInterval(id);
  }, [roles.length, reduced]);
  if (!roles.length) return null;
  return (
    <span className="ax-hero__roles" aria-live="polite">
      <span className="ax-hero__dash" aria-hidden="true">—</span>
      <span className="ax-hero__role-mask">
        <AnimatePresence mode="wait" initial={false}>
          <motion.span
            key={roles[i]}
            className="ax-hero__role"
            initial={{ y: "110%", rotate: 3 }}
            animate={{ y: "0%", rotate: 0 }}
            exit={{ y: "-110%", rotate: -2 }}
            transition={{ duration: 0.55, ease: EASE_OUT }}
          >
            {roles[i]}
          </motion.span>
        </AnimatePresence>
      </span>
    </span>
  );
};

export const AboutHero = ({ view, clock, reduced, onVCard, onCopyEmail, copied }) => {
  const p = view.profile;
  const avail = AVAILABILITY[p.availability.status] || AVAILABILITY.open;
  return (
    <header className="ax-hero" id="ax-hero">
      <ProofMarks />
      <motion.div className="ax-hero__top" initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.7, ease: EASE_OUT }}>
        <span className="ed-eyebrow">{view.header.badge || "Hakkımda"}</span>
        <span className="ed-eyebrow ax-hero__place">
          {p.location}
          {clock && (
            <>
              {" · "}
              <span className={`ax-clock ${clock.awake ? "is-awake" : "is-asleep"}`} title={clock.awake ? "Muhtemelen uyanık" : "Muhtemelen uyuyor"}>
                {clock.time}
              </span>
              {clock.diff !== 0 && <span className="ax-hero__diff"> ({clock.diff > 0 ? "+" : ""}{clock.diff} sa)</span>}
            </>
          )}
        </span>
      </motion.div>

      <div className="ax-hero__grid">
        <div className="ax-hero__text">
          <SplitTitle text={view.name} className="ax-hero__title" reduced={reduced} delay={0.1} />
          <RoleTicker roles={p.roles} reduced={reduced} />
          <motion.p className="ax-hero__lede" initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 1, ease: EASE_OUT, delay: 0.55 }}>
            {view.bio.short || view.header.subtitle}
          </motion.p>

          <motion.div className="ax-hero__meta" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.8, delay: 0.8 }}>
            <span className={`ax-avail ax-avail--${avail.tone}`}>
              <i aria-hidden="true" />
              {p.availability.label || avail.label}
            </span>
            {p.availability.note && <span className="ax-hero__note">{p.availability.note}</span>}
          </motion.div>

          <motion.div className="ax-hero__actions" initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.9, ease: EASE_OUT, delay: 0.9 }}>
            <Link to={view.cta.primary?.url || "/iletisim"} className="bx-cta is-on">{view.cta.primary?.label || "İletişime geç"}</Link>
            {p.resumeUrl && <a href={p.resumeUrl} className="bx-cta" target="_blank" rel="noopener noreferrer" download>CV indir</a>}
            <button type="button" className="bx-cta" onClick={onVCard}>Rehbere ekle</button>
            {p.email && <button type="button" className="bx-cta" onClick={onCopyEmail}>{copied === "email" ? "Kopyalandı" : "E-postayı kopyala"}</button>}
          </motion.div>
        </div>

        <IdCard view={view} clock={clock} reduced={reduced} />
      </div>

      <motion.a href="#ax-manifesto" className="ax-scrollcue" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 1.6 }} aria-label="Aşağı kaydır">
        <span>Kaydır</span>
        <i aria-hidden="true" />
      </motion.a>
    </header>
  );
};
