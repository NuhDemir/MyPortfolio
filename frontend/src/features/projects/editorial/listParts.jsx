import { useEffect, useLayoutEffect, useRef, useState } from "react";
import {
  AnimatePresence, motion, useMotionValue, useMotionValueEvent, useScroll, useSpring, useTransform, useVelocity,
} from "framer-motion";
import { EASE_OUT } from "@shared/editorial/motionTokens.js";
import DeviceFrame from "./DeviceFrame.jsx";
import { hostFor } from "./hooks.js";

/* ═══ Reel — featured projects, vertical scroll drives a horizontal film ═══ */

const ReelSlide = ({ project, i, count, progress, onOpen, reduced }) => {
  const ref = useRef(null);
  // 0 when this slide is centred, ±1 one slide away.
  const offset = useTransform(progress, (v) => v * (count - 1) - i);
  const scale = useTransform(offset, [-1, 0, 1], [0.86, 1, 0.86]);
  const opacity = useTransform(offset, [-1.2, 0, 1.2], [0.35, 1, 0.35]);
  const imgX = useTransform(offset, [-1, 1], ["-8%", "8%"]);
  const rotate = useTransform(offset, [-1, 0, 1], [-3, 0, 3]);
  return (
    <motion.article className="px-reel__slide" style={reduced ? undefined : { scale, opacity }}>
      <button type="button" ref={ref} className="px-reel__open" onClick={() => onOpen(project, ref.current)} aria-label={`${project.title} — projeyi aç`}>
        <motion.span className="px-reel__frame" style={reduced ? undefined : { rotate }}>
          <DeviceFrame frame={project.frame} src={project.cover} alt="" host={hostFor(project)} focus={project.coverFocus} video={project.video} playing={false}>
            {!reduced && <motion.span className="px-reel__parallax" style={{ x: imgX, backgroundImage: `url(${project.cover})` }} />}
          </DeviceFrame>
        </motion.span>
      </button>
      <div className="px-reel__copy">
        <span className="px-reel__num">{project.number}</span>
        <h3 className="px-reel__title">{project.title}</h3>
        <p className="px-reel__tag">{project.tagline}</p>
        <span className="ed-eyebrow">{[project.kindLabel, project.year].filter(Boolean).join(" — ")}</span>
      </div>
    </motion.article>
  );
};

/**
 * Reel — pinned for N screens; scrolling down slides the featured projects
 * across, the centred one sets the page palette. Touch / narrow screens get
 * a native scroll-snap strip instead of the pin.
 */
export const Reel = ({ projects, onActive, onOpen, reduced, pinned }) => {
  const wrap = useRef(null);
  const track = useRef(null);
  const [distance, setDistance] = useState(0);
  const { scrollYProgress } = useScroll({ target: wrap, offset: ["start start", "end end"] });
  const smooth = useSpring(scrollYProgress, { stiffness: 140, damping: 30, mass: 0.4 });
  const x = useTransform(smooth, (v) => -v * distance);
  const bar = useTransform(smooth, [0, 1], [0, 1]);
  const [active, setActive] = useState(0);

  useLayoutEffect(() => {
    if (!pinned) return undefined;
    const measure = () => {
      const kids = track.current?.children;
      if (!kids?.length) return;
      setDistance(Math.max(0, kids[kids.length - 1].offsetLeft - kids[0].offsetLeft));
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(track.current);
    window.addEventListener("resize", measure);
    return () => { ro.disconnect(); window.removeEventListener("resize", measure); };
  }, [pinned, projects.length]);

  useMotionValueEvent(scrollYProgress, "change", (v) => {
    const i = Math.round(v * (projects.length - 1));
    if (i !== active) { setActive(i); onActive?.(projects[i]); }
  });
  useEffect(() => { onActive?.(projects[0]); }, [projects, onActive]);

  if (!pinned) {
    return (
      <section className="px-reel px-reel--strip" aria-label="Seçki">
        <div className="px-reel__head"><span className="ed-eyebrow">Seçki</span><span className="ed-eyebrow">kaydır →</span></div>
        <div className="px-reel__strip" data-lenis-prevent>
          {projects.map((p, i) => (
            <ReelSlide key={p.id} project={p} i={i} count={projects.length} progress={scrollYProgress} onOpen={onOpen} reduced />
          ))}
        </div>
      </section>
    );
  }

  return (
    <section ref={wrap} className="px-reel" style={{ height: `${Math.max(2, projects.length) * 85}vh` }} aria-label="Seçki">
      <div className="px-reel__sticky">
        <div className="px-reel__head">
          <span className="ed-eyebrow">Seçki</span>
          <span className="px-reel__counter" aria-live="polite">
            <AnimatePresence mode="popLayout" initial={false}>
              <motion.b key={active} initial={{ y: "100%" }} animate={{ y: 0 }} exit={{ y: "-100%" }} transition={{ duration: 0.5, ease: EASE_OUT }}>
                {String(active + 1).padStart(2, "0")}
              </motion.b>
            </AnimatePresence>
            <span>/ {String(projects.length).padStart(2, "0")}</span>
          </span>
        </div>
        <motion.div ref={track} className="px-reel__track" style={{ x }}>
          {projects.map((p, i) => (
            <ReelSlide key={p.id} project={p} i={i} count={projects.length} progress={smooth} onOpen={onOpen} reduced={reduced} />
          ))}
        </motion.div>
        <div className="px-reel__progress" aria-hidden="true"><motion.span style={{ scaleX: bar }} /></div>
      </div>
    </section>
  );
};

/* ═══ Cursor screen — a device window that follows the pointer over the index ═══ */

export const CursorScreen = ({ project, reduced }) => {
  const x = useMotionValue(-400);
  const y = useMotionValue(-400);
  const sx = useSpring(x, { stiffness: 260, damping: 28, mass: 0.6 });
  const sy = useSpring(y, { stiffness: 260, damping: 28, mass: 0.6 });
  const vx = useVelocity(sx);
  const rotate = useTransform(vx, [-1500, 0, 1500], [-9, 0, 9], { clamp: true });
  const skew = useTransform(vx, [-1500, 0, 1500], [4, 0, -4], { clamp: true });

  useEffect(() => {
    const move = (e) => { x.set(e.clientX); y.set(e.clientY); };
    window.addEventListener("pointermove", move, { passive: true });
    return () => window.removeEventListener("pointermove", move);
  }, [x, y]);

  return (
    <motion.div className="px-cursor" style={{ x: sx, y: sy, rotate: reduced ? 0 : rotate, skewX: reduced ? 0 : skew }} aria-hidden="true">
      <AnimatePresence>
        {project && (
          <motion.div
            key={project.id}
            className="px-cursor__in"
            initial={{ opacity: 0, scale: 0.6, clipPath: "inset(50% 50% 50% 50% round 12px)" }}
            animate={{ opacity: 1, scale: 1, clipPath: "inset(0% 0% 0% 0% round 12px)" }}
            exit={{ opacity: 0, scale: 0.85, transition: { duration: 0.25 } }}
            transition={{ duration: 0.55, ease: EASE_OUT }}
          >
            <DeviceFrame frame={project.frame === "phone" ? "phone" : "browser"} src={project.thumb} alt="" host={hostFor(project)} focus={project.coverFocus} eager />
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
};

/* ═══ Index row ═══ */

export const IndexRow = ({ project, index, onHover, onOpen, reduced }) => {
  const ref = useRef(null);
  return (
    <motion.li
      layout={!reduced}
      className="px-row__item"
      initial={{ opacity: 0, y: reduced ? 0 : 40 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, transition: { duration: 0.2 } }}
      transition={{ duration: 0.8, ease: EASE_OUT, delay: reduced ? 0 : Math.min(index, 10) * 0.045 }}
    >
      <a
        ref={ref}
        href={`/projects/${project.slug}`}
        className="px-row"
        onClick={(e) => { if (e.metaKey || e.ctrlKey || e.shiftKey || e.button === 1) return; e.preventDefault(); onOpen(project, document.querySelector(".px-cursor .px-frame") || ref.current); }}
        onPointerEnter={() => onHover(project)}
        onPointerLeave={() => onHover(null)}
        onFocus={() => onHover(project)}
        onBlur={() => onHover(null)}
      >
        <motion.span className="px-hair" aria-hidden="true" initial={{ scaleX: reduced ? 1 : 0 }} whileInView={{ scaleX: 1 }} viewport={{ once: true }} transition={{ duration: 1.2, ease: EASE_OUT }} />
        <span className="px-row__num">{project.number}</span>
        <span className="px-row__title"><span>{project.title}</span><em>{project.title}</em></span>
        <span className="px-row__kind">{project.kindLabel}</span>
        <span className="px-row__stack">{project.stack.slice(0, 3).map((s) => s.replace(/\s+\d.*$/, "")).join(", ")}</span>
        <span className="px-row__year">{project.year}</span>
        <span className="px-row__arrow" aria-hidden="true">→</span>
      </a>
    </motion.li>
  );
};

/* ═══ Grid card — tilts toward the pointer ═══ */

export const GridCard = ({ project, index, onOpen, onHover, reduced }) => {
  const ref = useRef(null);
  const rx = useSpring(0, { stiffness: 200, damping: 20 });
  const ry = useSpring(0, { stiffness: 200, damping: 20 });
  const glareX = useMotionValue(50);
  const glare = useTransform(glareX, (g) => `radial-gradient(circle at ${g}% 0%, rgba(255,255,255,0.28), transparent 55%)`);
  const move = (e) => {
    if (reduced) return;
    const r = ref.current.getBoundingClientRect();
    const px = (e.clientX - r.left) / r.width;
    const py = (e.clientY - r.top) / r.height;
    ry.set((px - 0.5) * 10);
    rx.set((0.5 - py) * 8);
    glareX.set(px * 100);
  };
  const leave = () => { rx.set(0); ry.set(0); onHover(null); };
  return (
    <motion.li
      layout={!reduced}
      className="px-card__item"
      initial={{ opacity: 0, y: reduced ? 0 : 60 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.96, transition: { duration: 0.2 } }}
      transition={{ duration: 0.9, ease: EASE_OUT, delay: reduced ? 0 : (index % 6) * 0.06 }}
    >
      <motion.a
        ref={ref}
        href={`/projects/${project.slug}`}
        className="px-card"
        style={{ rotateX: rx, rotateY: ry }}
        onPointerMove={move}
        onPointerEnter={() => onHover(project)}
        onPointerLeave={leave}
        onClick={(e) => { if (e.metaKey || e.ctrlKey || e.shiftKey) return; e.preventDefault(); onOpen(project, ref.current); }}
      >
        <DeviceFrame frame={project.frame} src={project.thumb} alt="" host={hostFor(project)} focus={project.coverFocus}>
          {!reduced && <motion.span className="px-card__glare" style={{ background: glare }} />}
        </DeviceFrame>
        <span className="px-card__meta">
          <span className="px-card__num">{project.number}</span>
          <span className="px-card__title">{project.title}</span>
          <span className="px-card__facts">{[project.kindLabel, project.year].filter(Boolean).join(" · ")}</span>
        </span>
        <span className="px-card__tag">{project.tagline}</span>
      </motion.a>
    </motion.li>
  );
};
