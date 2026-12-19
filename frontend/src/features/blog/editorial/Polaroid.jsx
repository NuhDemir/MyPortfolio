import { useEffect, useRef } from "react";
import {
  AnimatePresence, motion, useMotionValue, useScroll, useSpring, useTransform, useVelocity,
} from "framer-motion";
import "@fontsource/caveat/500.css";

/**
 * Polaroid — the blog's object (the homepage has discs, the journal has
 * instant photos). A post's cover is the photo, its title is handwritten
 * in the margin. Photos "develop" the first time they are seen.
 */
const DEVELOP_FROM = "brightness(1.7) sepia(0.55) saturate(0.25) contrast(0.7) blur(1.5px)";
const DEVELOP_TO = "brightness(1) sepia(0) saturate(1) contrast(1) blur(0px)";

export const Polaroid = ({ src, caption, sub, tilt = 0, tape = false, develop = true, reduced, className = "", style }) => (
  <figure className={`pl ${className}`} style={{ "--tilt": `${tilt}deg`, ...style }}>
    {tape && <span className="pl__tape" aria-hidden="true" />}
    <div className="pl__photo">
      {src ? (
        <motion.img
          src={src}
          alt=""
          loading="lazy"
          draggable={false}
          initial={develop && !reduced ? { filter: DEVELOP_FROM } : false}
          whileInView={{ filter: DEVELOP_TO }}
          viewport={{ once: true, amount: 0.4 }}
          transition={{ duration: 2.4, ease: [0.3, 0, 0.2, 1] }}
        />
      ) : (
        <span className="pl__blank" />
      )}
      <span className="pl__gloss" aria-hidden="true" />
    </div>
    {(caption || sub) && (
      <figcaption className="pl__caption">
        {caption && <span className="pl__hand">{caption}</span>}
        {sub && <span className="pl__sub">{sub}</span>}
      </figcaption>
    )}
  </figure>
);

const CURSOR_W = 260; // matches .bx-cursor__frame width (px)
const CURSOR_GAP = 36; // distance between pointer and photo edge

/**
 * CursorPolaroid — the hovered post's photo, held beside the pointer (never
 * under it, so the title stays readable). It sits right of the pointer and
 * flips to the left near the right edge, is clamped vertically to the
 * viewport, leans into horizontal motion, and stays mounted while moving
 * between rows: only the photo inside cross-fades.
 */
export const CursorPolaroid = ({ post, reduced }) => {
  const x = useMotionValue(-1000);
  const y = useMotionValue(-1000);
  const spring = reduced ? { stiffness: 1000, damping: 100 } : { stiffness: 170, damping: 22, mass: 0.7 };
  const sx = useSpring(x, spring);
  const sy = useSpring(y, spring);
  const vx = useVelocity(sx);
  const lean = useSpring(useTransform(vx, [-1400, 0, 1400], reduced ? [0, 0, 0] : [-10, 0, 10]), { stiffness: 160, damping: 18 });
  const placed = useRef(false);

  useEffect(() => {
    const place = (cx, cy) => {
      const h = CURSOR_W * 1.2;
      const right = cx + CURSOR_GAP + CURSOR_W < window.innerWidth - 16;
      const tx = right ? cx + CURSOR_GAP : cx - CURSOR_GAP - CURSOR_W;
      const ty = Math.min(Math.max(cy - h * 0.5, 16), window.innerHeight - h - 16);
      if (!placed.current) { sx.jump(tx); sy.jump(ty); placed.current = true; } // first show: no fly-in from the corner
      x.set(tx);
      y.set(ty);
    };
    const move = (e) => place(e.clientX, e.clientY);
    window.addEventListener("pointermove", move, { passive: true });
    return () => window.removeEventListener("pointermove", move);
  }, [x, y, sx, sy]);

  return (
    <motion.div className="bx-cursor" style={{ x: sx, y: sy }} aria-hidden="true">
      <AnimatePresence>
        {post && (
          <motion.div
            key="frame"
            className="bx-cursor__frame"
            style={{ rotate: lean }}
            initial={{ opacity: 0, scale: 0.86, rotate: -6 }}
            animate={{ opacity: 1, scale: 1, rotate: 0 }}
            exit={{ opacity: 0, scale: 0.9, transition: { duration: 0.22, ease: [0.4, 0, 1, 1] } }}
            transition={{ type: "spring", stiffness: 260, damping: 26 }}
          >
            <figure className="pl" style={{ "--tilt": "-2deg" }}>
              <div className="pl__photo">
                <AnimatePresence initial={false}>
                  <motion.img
                    key={post.id}
                    src={post.cover}
                    alt=""
                    draggable={false}
                    className="pl__layer"
                    initial={{ opacity: 0, scale: 1.08 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
                  />
                </AnimatePresence>
                <span className="pl__gloss" aria-hidden="true" />
              </div>
              <figcaption className="pl__caption">
                <AnimatePresence mode="wait" initial={false}>
                  <motion.span
                    key={post.id}
                    className="pl__hand"
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -6 }}
                    transition={{ duration: 0.2 }}
                  >
                    {post.category}
                  </motion.span>
                </AnimatePresence>
                <span className="pl__sub">{post.dateLabel}</span>
              </figcaption>
            </figure>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
};

const FAN = [
  { x: 0, r: -2, s: 1 },
  { x: -34, r: -13, s: 0.94 },
  { x: 34, r: 11, s: 0.9 },
];

/**
 * PolaroidStack — the featured post on top of a small pile of photos; the
 * pile fans out as the section scrolls through the viewport.
 */
export const PolaroidStack = ({ posts, reduced }) => {
  const ref = useRef(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start end", "center center"] });
  const p = useSpring(scrollYProgress, { stiffness: 80, damping: 22, mass: 0.5 });
  const pile = posts.slice(0, 3);
  return (
    <div className="bx-stack" ref={ref}>
      {pile.map((post, i) => {
        const f = FAN[i];
        return (
          <StackItem key={post.id} post={post} index={i} fan={f} progress={p} reduced={reduced} />
        );
      }).reverse()}
    </div>
  );
};

const StackItem = ({ post, index, fan, progress, reduced }) => {
  const x = useTransform(progress, [0, 1], reduced ? [`${fan.x}%`, `${fan.x}%`] : ["0%", `${fan.x}%`]);
  const rotate = useTransform(progress, [0, 1], reduced ? [fan.r, fan.r] : [index * 3 - 3, fan.r]);
  return (
    <motion.div className={`bx-stack__item is-${index}`} style={{ x, rotate, scale: fan.s, zIndex: 3 - index }}>
      <Polaroid src={post.cover} caption={post.title} sub={`${post.category} · ${post.dateLabel}`} reduced={reduced} develop={index === 0} />
    </motion.div>
  );
};

/** A taped polaroid that swings gently as it scrolls past. */
export const SwingPolaroid = ({ post, reduced, className = "" }) => {
  const ref = useRef(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start end", "end start"] });
  const rotate = useSpring(useTransform(scrollYProgress, [0, 0.5, 1], reduced ? [0, 0, 0] : [-9, 2, 8]), { stiffness: 70, damping: 14 });
  return (
    <motion.div ref={ref} className={`bx-swing ${className}`} style={{ rotate, transformOrigin: "50% 0%" }}>
      <Polaroid src={post.cover} caption={post.title} sub={`${post.category} · ${post.dateLabel}`} tape reduced={reduced} />
    </motion.div>
  );
};
