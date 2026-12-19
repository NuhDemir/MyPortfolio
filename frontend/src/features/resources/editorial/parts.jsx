import { useRef } from "react";
import {
  AnimatePresence,
  motion,
  useMotionValue,
  useScroll,
  useSpring,
  useTransform,
} from "framer-motion";
import { BookOpen, Ellipsis, FileText, GraduationCap, Play, Wrench } from "lucide-react";
import { EASE_OUT } from "@shared/editorial/motionTokens.js";

const TYPE_ICON = {
  kitap: BookOpen,
  video: Play,
  makale: FileText,
  kurs: GraduationCap,
  arac: Wrench,
  diger: Ellipsis,
};

export const ResourceTypeIcon = ({ type, size = 14, strokeWidth = 1.8 }) => {
  const Icon = TYPE_ICON[type] || Ellipsis;
  return <Icon size={size} strokeWidth={strokeWidth} aria-hidden="true" />;
};

/**
 * ResourceAmbience — Dot-matrix archival catalog paper ("Noktalı Katalog Kağıdı"):
 * soft cover-tinted radial light, subtle blurred cover halo, fine dot matrix
 * with 120px archival cross-marks, and warm paper grain.
 */
export const ResourceAmbience = ({ artUrl, dim = false }) => (
  <div className={`rx-amb ${dim ? "is-dim" : ""}`} aria-hidden="true">
    <div className="rx-amb__paper" />
    <AnimatePresence>
      {artUrl && (
        <motion.div
          key={artUrl}
          className="rx-amb__art"
          style={{ backgroundImage: `url(${artUrl})` }}
          initial={{ opacity: 0, scale: 1.25 }}
          animate={{ opacity: 1, scale: 1.1 }}
          exit={{ opacity: 0, transition: { duration: 0.9 } }}
          transition={{ duration: 1.5, ease: EASE_OUT }}
        />
      )}
    </AnimatePresence>
    <div className="rx-amb__wash" />
    <div className="rx-amb__dots" />
    <div className="rx-amb__grain" />
  </div>
);

/** Hairline that draws from the left when scrolled into view. */
export const Hair = ({ reduced, delay = 0, className = "" }) => (
  <motion.span
    className={`rx-hair ${className}`}
    aria-hidden="true"
    initial={{ scaleX: reduced ? 1 : 0 }}
    whileInView={{ scaleX: 1 }}
    viewport={{ once: true, amount: 1 }}
    transition={{ duration: 1.2, ease: EASE_OUT, delay }}
  />
);

/** Label / value rows separated by hairlines that draw in on view. */
export const Credits = ({ rows, reduced, className = "" }) => (
  <dl className={`rx-credits ${className}`}>
    {rows
      .filter(([, v]) => v !== "" && v != null && v !== false)
      .map(([label, value], i) => (
        <motion.div
          className="rx-credits__row"
          key={label}
          initial="hide"
          whileInView="show"
          viewport={{ once: true, amount: 0.6 }}
          transition={{ delayChildren: reduced ? 0 : i * 0.06 }}
        >
          <motion.span
            className="rx-hair"
            aria-hidden="true"
            variants={{ hide: { scaleX: reduced ? 1 : 0 }, show: { scaleX: 1 } }}
            transition={{ duration: 1.1, ease: EASE_OUT }}
          />
          <dt>{label}</dt>
          <motion.dd
            variants={{ hide: { opacity: 0, y: reduced ? 0 : 10 }, show: { opacity: 1, y: 0 } }}
            transition={{ duration: 0.8, ease: EASE_OUT, delay: 0.1 }}
          >
            {value}
          </motion.dd>
        </motion.div>
      ))}
  </dl>
);

/** "01 — Kicker" section heading with a drawn rule. */
export const SectionHead = ({ number, kicker, title, reduced, id }) => (
  <header className="rx-shead">
    <Hair reduced={reduced} />
    {number && <span className="rx-shead__num">{number}</span>}
    <span className="ed-eyebrow rx-shead__kicker">{kicker}</span>
    {title && (
      <motion.h2
        id={id}
        className="rx-shead__title"
        initial={{ opacity: 0, y: reduced ? 0 : 30 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, amount: 0.5 }}
        transition={{ duration: 1, ease: EASE_OUT }}
      >
        {title}
      </motion.h2>
    )}
  </header>
);

/** Scroll-scrubbed word-by-word text illumination. */
export const ScrollWords = ({ text, className = "", reduced }) => {
  const ref = useRef(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start 85%", "end 45%"] });
  const words = String(text || "").split(/\s+/).filter(Boolean);
  if (reduced) return <p className={className}>{text}</p>;
  return (
    <p ref={ref} className={`rx-words ${className}`} aria-label={text}>
      {words.map((w, i) => (
        <Word
          key={`${w}-${i}`}
          progress={scrollYProgress}
          range={[i / words.length, (i + 1) / words.length]}
        >
          {w}
        </Word>
      ))}
    </p>
  );
};

const Word = ({ children, progress, range }) => {
  const opacity = useTransform(progress, range, [0.16, 1]);
  const y = useTransform(progress, range, [6, 0]);
  return (
    <motion.span aria-hidden="true" style={{ opacity, y }}>
      {children}{" "}
    </motion.span>
  );
};

/** Pill link or button that gently leans toward the pointer. */
export const MagneticPill = ({
  href,
  children,
  className = "",
  reduced,
  onClick,
  ...rest
}) => {
  const ref = useRef(null);
  const mx = useSpring(0, { stiffness: 220, damping: 18 });
  const my = useSpring(0, { stiffness: 220, damping: 18 });
  const move = (e) => {
    if (reduced) return;
    const r = ref.current.getBoundingClientRect();
    mx.set((e.clientX - (r.left + r.width / 2)) * 0.26);
    my.set((e.clientY - (r.top + r.height / 2)) * 0.36);
  };
  const leave = () => {
    mx.set(0);
    my.set(0);
  };

  if (href) {
    const external = /^https?:/.test(href);
    return (
      <motion.a
        ref={ref}
        href={href}
        className={`rx-pill ${className}`}
        style={{ x: mx, y: my }}
        onPointerMove={move}
        onPointerLeave={leave}
        onClick={onClick}
        {...(external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
        {...rest}
      >
        {children}
      </motion.a>
    );
  }

  return (
    <motion.button
      ref={ref}
      type="button"
      className={`rx-pill ${className}`}
      style={{ x: mx, y: my }}
      onPointerMove={move}
      onPointerLeave={leave}
      onClick={onClick}
      {...rest}
    >
      {children}
    </motion.button>
  );
};

/** Typographic rating stars (5-point editorial scale). */
export const RatingStars = ({ rating = 0, showValue = false, className = "" }) => {
  const val = Math.min(5, Math.max(0, Math.round(Number(rating) || 0)));
  if (!val) return null;
  return (
    <span className={`rx-stars ${className}`} aria-label={`5 üzerinden ${val} puan`}>
      {Array.from({ length: 5 }, (_, i) => (
        <i key={i} className={i < val ? "is-on" : ""} aria-hidden="true">
          ★
        </i>
      ))}
      {showValue && <small>{val}/5</small>}
    </span>
  );
};

/** Circular archival ink stamp ("Nuh'un Damgası") showing rating & status. */
export const InkSeal = ({ rating, statusLabel, reduced, className = "" }) => {
  if (!rating && !statusLabel) return null;
  return (
    <motion.div
      className={`rx-seal ${className}`}
      aria-label={rating ? `Küratör puanı 5 üzerinden ${rating}` : statusLabel}
      initial={reduced ? { opacity: 0 } : { opacity: 0, scale: 1.45, rotate: -18 }}
      whileInView={{ opacity: 1, scale: 1, rotate: -7 }}
      viewport={{ once: true, amount: 0.4 }}
      transition={reduced ? { duration: 0.25 } : { type: "spring", stiffness: 320, damping: 20 }}
    >
      <span className="rx-seal__top">EX LIBRIS</span>
      {rating > 0 ? (
        <strong className="rx-seal__score">
          {rating}
          <small>/5</small>
        </strong>
      ) : (
        <strong className="rx-seal__score">✳</strong>
      )}
      <span className="rx-seal__sub">{statusLabel || "ÖNERİLEN"}</span>
    </motion.div>
  );
};

/**
 * BookObject3D — sculptural physical presentation of a resource.
 * - Books ("kitap") or portrait/contain covers render as a realistic 3D
 *   hardcover volume with cloth spine crease, recessed cream page-edge block,
 *   back board overhang, silk bookmark ribbon, and soft studio floor shadow.
 * - Videos, courses, articles, tools render as an archival media folio.
 * - Resting 3D tilt immediately reads as a tangible object even before hover.
 */
export const BookObject3D = ({
  resource,
  size = "md",
  interactive = true,
  reduced = false,
  eager = false,
  className = "",
}) => {
  const ref = useRef(null);
  const isVolume = resource.type === "kitap" || resource.coverFit === "contain" || resource.coverFit === "auto";
  const fit = resource.coverFit || "cover";
  const restY = !reduced && isVolume && size !== "xs" ? -12 : 0;
  const restX = !reduced && isVolume && size !== "xs" ? 3 : 0;

  const rx = useSpring(restX, { stiffness: 170, damping: 22 });
  const ry = useSpring(restY, { stiffness: 170, damping: 22 });
  const sheenX = useMotionValue(30);
  const sheen = useTransform(
    sheenX,
    (v) =>
      `linear-gradient(${108 + (v - 50) * 0.45}deg, rgba(255,255,255,0.22) 0%, rgba(255,255,255,0.04) 36%, transparent 56%)`,
  );

  const onMove = (e) => {
    if (!interactive || reduced || !ref.current) return;
    const rect = ref.current.getBoundingClientRect();
    const px = (e.clientX - rect.left) / rect.width;
    const py = (e.clientY - rect.top) / rect.height;
    ry.set((px - 0.5) * 22);
    rx.set((0.5 - py) * 12);
    sheenX.set(px * 100);
  };

  const onLeave = () => {
    rx.set(restX);
    ry.set(restY);
    sheenX.set(30);
  };

  const spineStyle = {
    "--spine-bg": resource.spine?.bg || "#252320",
    "--spine-fg": resource.spine?.fg || "#f4efe6",
    "--spine-accent": resource.spine?.accent || "var(--rx-accent)",
  };

  return (
    <div
      className={`rx-obj-stage rx-obj-stage--${size} ${isVolume ? "is-volume" : "is-folio"} ${className}`}
      style={spineStyle}
    >
      <motion.div
        ref={ref}
        className={`rx-obj ${isVolume ? "rx-obj--volume" : "rx-obj--folio"}`}
        style={interactive && !reduced ? { rotateX: rx, rotateY: ry } : undefined}
        onPointerMove={onMove}
        onPointerLeave={onLeave}
      >
        {isVolume && <span className="rx-obj__backboard" aria-hidden="true" />}
        {isVolume && <span className="rx-obj__pages" aria-hidden="true" />}
        {isVolume && size !== "xs" && <span className="rx-obj__ribbon" aria-hidden="true" />}

        <div className="rx-obj__cover">
          {isVolume && <span className="rx-obj__groove" aria-hidden="true" />}
          {isVolume && <span className="rx-obj__rim" aria-hidden="true" />}

          {resource.cover ? (
            <>
              {(fit === "contain" || fit === "auto") && (
                <span
                  className="rx-obj__mat"
                  style={{ backgroundImage: `url(${resource.cover})` }}
                  aria-hidden="true"
                />
              )}
              <img
                src={resource.cover}
                alt={resource.title}
                className={`rx-obj__img rx-obj__img--${fit}`}
                loading={eager ? "eager" : "lazy"}
                decoding="async"
                draggable={false}
              />
            </>
          ) : (
            <div className="rx-obj__plate">
              <span className="rx-obj__plate-code">{resource.catalogCode}</span>
              <strong className="rx-obj__plate-title">{resource.title}</strong>
              {resource.author && <span className="rx-obj__plate-author">{resource.author}</span>}
              <span className="rx-obj__plate-type">
                <ResourceTypeIcon type={resource.type} size={13} />
                {resource.typeLabel}
              </span>
            </div>
          )}

          {!reduced && <motion.span className="rx-obj__sheen" style={{ background: sheen }} aria-hidden="true" />}
        </div>
      </motion.div>
      {size !== "xs" && <span className="rx-obj__floor" aria-hidden="true" />}
    </div>
  );
};
