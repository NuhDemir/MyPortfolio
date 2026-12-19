import { useRef, useState } from "react";
import { Link } from "react-router-dom";
import { motion, useScroll, useSpring, useTransform } from "framer-motion";
import { EASE_OUT } from "@shared/editorial/motionTokens.js";
import { SplitTitle } from "./parts.jsx";
import { SwingPolaroid } from "./Polaroid.jsx";

/** Hairline reading progress pinned to the top edge, in the cover's accent. */
export const ReadingLine = () => {
  const { scrollYProgress } = useScroll();
  const scaleX = useSpring(scrollYProgress, { stiffness: 140, damping: 30, mass: 0.4 });
  return <motion.div className="bx-progress" style={{ scaleX }} aria-hidden="true" />;
};

/**
 * CoverReveal — the cover opens from a small print into the full frame as it
 * scrolls in, and develops like an instant photo (washed-out → true colour).
 */
export const CoverReveal = ({ src, alt, reduced }) => {
  const ref = useRef(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start end", "center center"] });
  const p = useSpring(scrollYProgress, { stiffness: 90, damping: 24, mass: 0.5 });
  const clip = useTransform(p, [0, 1], reduced ? ["inset(0% 0% 0% 0%)", "inset(0% 0% 0% 0%)"] : ["inset(22% 34% 22% 34%)", "inset(0% 0% 0% 0%)"]);
  const scale = useTransform(p, [0, 1], reduced ? [1, 1] : [1.3, 1]);
  const radius = useTransform(p, [0, 1], ["4px", "18px"]);
  const filter = useTransform(p, [0, 0.85], reduced
    ? ["none", "none"]
    : ["brightness(1.6) sepia(0.5) saturate(0.3) contrast(0.75)", "brightness(1) sepia(0) saturate(1) contrast(1)"]);
  return (
    <figure className="bx-cover" ref={ref}>
      <motion.div className="bx-cover__frame" style={{ clipPath: clip, borderRadius: radius }}>
        <motion.img src={src} alt={alt} style={{ scale, filter }} loading="eager" decoding="async" />
      </motion.div>
      <i className="bx-cover__mark bx-cover__mark--l" aria-hidden="true" />
      <i className="bx-cover__mark bx-cover__mark--r" aria-hidden="true" />
    </figure>
  );
};

/** Numbered table of contents; the active heading draws its rule. */
export const EditorialTOC = ({ headings, activeId }) => {
  const [open, setOpen] = useState(false);
  if (!headings?.length) return <nav className="bx-toc is-empty" aria-hidden="true" />;
  const go = (id) => {
    const el = document.getElementById(id);
    if (!el) return;
    setOpen(false);
    window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - 110, behavior: "smooth" });
  };
  const sections = headings.filter((h) => h.level === 2).length || headings.length;
  let n = 0;
  return (
    <nav className={`bx-toc ${open ? "is-open" : ""}`} aria-label="İçindekiler">
      <span className="ed-eyebrow bx-toc__label">İçindekiler <em>{sections} bölüm</em></span>
      <button type="button" className="bx-toc__toggle" onClick={() => setOpen((o) => !o)} aria-expanded={open}>
        <span>İçindekiler · {sections} bölüm</span>
        <span aria-hidden="true" className="bx-toc__chev">+</span>
      </button>
      <ol>
        {headings.map((h) => {
          if (h.level === 2) n += 1;
          const on = h.id === activeId;
          return (
            <li key={h.id} className={`lv-${h.level} ${on ? "is-on" : ""}`}>
              <button type="button" onClick={() => go(h.id)} aria-current={on ? "location" : undefined}>
                <span className="bx-toc__num">{h.level === 2 ? String(n).padStart(2, "0") : "—"}</span>
                <span className="bx-toc__text">{h.text}</span>
              </button>
            </li>
          );
        })}
      </ol>
    </nav>
  );
};

/** "Sıradaki yazı": a full-bleed teaser with the next post as a taped polaroid. */
export const NextRead = ({ post, reduced }) => {
  if (!post) return null;
  return (
    <section className="bx-next" aria-label="Sıradaki yazı">
      <motion.span className="bx-hr" initial={{ scaleX: 0 }} whileInView={{ scaleX: 1 }} viewport={{ once: true }} transition={{ duration: 1.3, ease: EASE_OUT }} />
      <span className="ed-eyebrow">Sıradaki yazı</span>
      <Link to={`/blog/${post.slug}`} className="bx-next__link">
        <SplitTitle as="h2" text={post.title} className="bx-next__title" reduced={reduced} inView />
        <span className="bx-next__meta">{post.category} · {post.readingTime ? `${post.readingTime} dk · ` : ""}{post.dateLabel}</span>
        <SwingPolaroid post={post} reduced={reduced} className="bx-next__photo" />
        <span className="bx-cta bx-next__cta">Okumaya devam et</span>
      </Link>
    </section>
  );
};
