import { useEffect, useRef, useState } from "react";
import {
  AnimatePresence, animate, motion, useInView, useMotionValue, useScroll, useSpring,
  useTransform, useVelocity, useAnimationFrame,
} from "framer-motion";
import { EASE_OUT } from "@shared/editorial/motionTokens.js";

/**
 * Small, single-purpose presentational pieces of the editorial projects
 * pages. Each takes data + flags and owns only its own motion.
 */

/** Room around the page: tinted paper, blurred cover that cross-fades, drifting pattern, grain. */
export const ProjectAmbience = ({ artUrl, dim = false }) => (
  <div className={`px-amb ${dim ? "is-dim" : ""}`} aria-hidden="true">
    <div className="px-amb__paper" />
    <AnimatePresence>
      {artUrl && (
        <motion.div
          key={artUrl}
          className="px-amb__art"
          style={{ backgroundImage: `url(${artUrl})` }}
          initial={{ opacity: 0, scale: 1.3 }}
          animate={{ opacity: 1, scale: 1.12 }}
          exit={{ opacity: 0, transition: { duration: 0.9 } }}
          transition={{ duration: 1.6, ease: EASE_OUT }}
        />
      )}
    </AnimatePresence>
    <div className="px-amb__wash" />
    <div className="px-amb__grid" />
    <div className="px-amb__grain" />
  </div>
);

/** A hairline that draws from the left when it scrolls into view. */
export const Hair = ({ reduced, delay = 0, className = "" }) => (
  <motion.span
    className={`px-hair ${className}`}
    aria-hidden="true"
    initial={{ scaleX: reduced ? 1 : 0 }}
    whileInView={{ scaleX: 1 }}
    viewport={{ once: true, amount: 1 }}
    transition={{ duration: 1.2, ease: EASE_OUT, delay }}
  />
);

/** Label / value rows separated by hairlines that draw in on view. */
export const Credits = ({ rows, reduced, className = "" }) => (
  <dl className={`px-credits ${className}`}>
    {rows.filter(([, v]) => v !== "" && v != null && v !== false).map(([label, value], i) => (
      <motion.div
        className="px-credits__row"
        key={label}
        initial="hide"
        whileInView="show"
        viewport={{ once: true, amount: 0.6 }}
        transition={{ delayChildren: reduced ? 0 : i * 0.06 }}
      >
        <motion.span className="px-hair" aria-hidden="true" variants={{ hide: { scaleX: reduced ? 1 : 0 }, show: { scaleX: 1 } }} transition={{ duration: 1.1, ease: EASE_OUT }} />
        <dt>{label}</dt>
        <motion.dd variants={{ hide: { opacity: 0, y: reduced ? 0 : 10 }, show: { opacity: 1, y: 0 } }} transition={{ duration: 0.8, ease: EASE_OUT, delay: 0.1 }}>
          {value}
        </motion.dd>
      </motion.div>
    ))}
  </dl>
);

/** "№ 03 — Problem" section heading with a drawn rule. */
export const SectionHead = ({ number, kicker, title, reduced, id }) => (
  <header className="px-shead">
    <Hair reduced={reduced} />
    <span className="px-shead__num">{number}</span>
    <span className="ed-eyebrow px-shead__kicker">{kicker}</span>
    {title && (
      <motion.h2
        id={id}
        className="px-shead__title"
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

/**
 * Words that light up one by one as the paragraph crosses the viewport
 * (scrubbed by scroll, not timed): the pitch reads itself to you.
 */
export const ScrollWords = ({ text, className = "", reduced }) => {
  const ref = useRef(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start 85%", "end 45%"] });
  const words = String(text || "").split(/\s+/).filter(Boolean);
  if (reduced) return <p className={className}>{text}</p>;
  return (
    <p ref={ref} className={`px-words ${className}`} aria-label={text}>
      {words.map((w, i) => (
        <Word key={`${w}-${i}`} progress={scrollYProgress} range={[i / words.length, (i + 1) / words.length]}>{w}</Word>
      ))}
    </p>
  );
};
const Word = ({ children, progress, range }) => {
  const opacity = useTransform(progress, range, [0.16, 1]);
  const y = useTransform(progress, range, [6, 0]);
  return <motion.span aria-hidden="true" style={{ opacity, y }}>{children} </motion.span>;
};

/** Counts up to a parsed figure ("98", "2.4x", "%35") once in view; plain text otherwise. */
export const Figure = ({ value, figure, reduced }) => {
  const ref = useRef(null);
  const inView = useInView(ref, { once: true, amount: 0.8 });
  const [shown, setShown] = useState(figure && !reduced ? 0 : null);
  useEffect(() => {
    if (!figure || reduced || !inView) return undefined;
    const controls = animate(0, figure.number, { duration: 1.6, ease: [0.16, 1, 0.3, 1], onUpdate: setShown });
    return () => controls.stop();
  }, [figure, inView, reduced]);
  if (!figure || shown === null) return <span ref={ref}>{value}</span>;
  const n = shown.toFixed(figure.decimals);
  return (
    <span ref={ref} aria-label={value}>
      {figure.prefix}{figure.comma ? n.replace(".", ",") : n}{figure.suffix}
    </span>
  );
};

/**
 * Endless ticker whose speed and direction follow the scroll velocity
 * (reverses when you scroll up). Two copies so the loop is seamless.
 */
export const Marquee = ({ items, reduced, base = 40, className = "", render }) => {
  const x = useMotionValue(0);
  const { scrollY } = useScroll();
  const velocity = useSpring(useVelocity(scrollY), { damping: 50, stiffness: 300 });
  const factor = useTransform(velocity, [-2000, 0, 2000], [-4, 1, 4], { clamp: false });
  const dir = useRef(1);
  const track = useRef(null);
  useAnimationFrame((_, delta) => {
    if (reduced || !track.current) return;
    const f = factor.get();
    if (f < 0) dir.current = -1; else if (f > 0) dir.current = 1;
    const width = track.current.scrollWidth / 2 || 1;
    let next = x.get() - dir.current * (base / 1000) * delta * Math.max(1, Math.abs(f));
    if (next <= -width) next += width;
    if (next > 0) next -= width;
    x.set(next);
  });
  const list = [...items, ...items];
  return (
    <div className={`px-marquee ${className}`} aria-hidden="true">
      <motion.div ref={track} className="px-marquee__track" style={{ x }}>
        {list.map((item, i) => <span className="px-marquee__item" key={i}>{render ? render(item) : item}</span>)}
      </motion.div>
    </div>
  );
};

/** Pill link that leans toward the cursor (magnetic) — used for live / source CTAs. */
export const MagneticLink = ({ href, children, className = "", reduced, ...rest }) => {
  const ref = useRef(null);
  const mx = useSpring(0, { stiffness: 220, damping: 18 });
  const my = useSpring(0, { stiffness: 220, damping: 18 });
  const move = (e) => {
    if (reduced) return;
    const r = ref.current.getBoundingClientRect();
    mx.set((e.clientX - (r.left + r.width / 2)) * 0.28);
    my.set((e.clientY - (r.top + r.height / 2)) * 0.4);
  };
  const leave = () => { mx.set(0); my.set(0); };
  const external = /^https?:/.test(href);
  return (
    <motion.a
      ref={ref}
      href={href}
      className={`px-pill ${className}`}
      style={{ x: mx, y: my }}
      onPointerMove={move}
      onPointerLeave={leave}
      {...(external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
      {...rest}
    >
      {children}
    </motion.a>
  );
};
