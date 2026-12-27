import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useMotionValue, useScroll, useSpring, useTransform } from "motion/react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { PrismAsyncLight as SyntaxHighlighter } from "react-syntax-highlighter";
import { EASE_IN_OUT, EASE_OUT } from "@shared/editorial/motionTokens.js";
import { useCodeStyle } from "@shared/editorial/useCodeStyle.js";
import { SplitTitle } from "@features/blog/editorial/parts.jsx";
import DeviceFrame from "./DeviceFrame.jsx";
import { Credits, Figure, Hair, MagneticLink, Marquee, ScrollWords, SectionHead } from "./parts.jsx";
import { ROADMAP_LABEL, fmtPartialDate } from "./project.js";
import { hostFor } from "./hooks.js";

const LinkOut = ({ href, title, children }) => <a href={href} title={title} target="_blank" rel="noopener noreferrer">{children}</a>;
const Md = ({ children }) => (
  <ReactMarkdown remarkPlugins={[remarkGfm]} components={{ a: LinkOut }}>
    {String(children || "")}
  </ReactMarkdown>
);

const Reveal = ({ children, reduced, delay = 0, y = 34, className = "", as = "div" }) => {
  const Tag = motion[as];
  return (
    <Tag
      className={className}
      initial={{ opacity: 0, y: reduced ? 0 : y }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.25 }}
      transition={{ duration: 1, ease: EASE_OUT, delay }}
    >
      {children}
    </Tag>
  );
};

/* ═══ 1. Stage — full-bleed cover that settles into the project's device ═══ */

/**
 * The curtain from the list ends on a full-screen cover; this picks it up at
 * the same framing. Scrolling 1 screen shrinks the cover into its device
 * (clip-path inset + rounded corners), the chrome fades in, the title lifts.
 */
export const Stage = ({ project, total, reduced, onReady }) => {
  const ref = useRef(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start start", "end start"] });
  const p = useSpring(scrollYProgress, { stiffness: 120, damping: 26, mass: 0.4 });
  const narrow = typeof window !== "undefined" && window.innerWidth < 760;
  const sideX = narrow ? 5 : 15;
  const top = narrow ? 22 : 17;
  const clip = useTransform(p, [0, 0.55], [
    "inset(0% 0% 0% 0% round 0px)",
    `inset(${top}% ${sideX}% ${narrow ? 24 : 13}% ${sideX}% round 16px)`,
  ]);
  const chrome = useTransform(p, [0.38, 0.55], [0, 1]);
  const shade = useTransform(p, [0, 0.4], [0.55, 0.05]);
  const titleY = useTransform(p, [0, 0.5], ["0%", "-55%"]);
  const titleO = useTransform(p, [0.1, 0.42], [1, 0]);
  const imgScale = useTransform(p, [0, 0.55], [1.08, 1]);
  const [videoOk, setVideoOk] = useState(Boolean(project.video));

  useEffect(() => {
    if (!project.cover) onReady?.();
  }, [project.cover, onReady]);

  return (
    <section ref={ref} className={`px-stage ${reduced ? "is-static" : ""}`} aria-label={project.title}>
      <div className="px-stage__sticky">
        <motion.div className="px-stage__media" style={reduced ? undefined : { clipPath: clip }}>
          {project.cover && (
            <motion.img
              src={project.cover}
              alt=""
              style={{ objectPosition: project.coverFocus, scale: reduced ? 1 : imgScale }}
              onLoad={onReady}
              onError={onReady}
              decoding="async"
              fetchpriority="high"
            />
          )}
          {project.video && videoOk && !reduced && (
            <video src={project.video} poster={project.cover} autoPlay muted loop playsInline onError={() => setVideoOk(false)} aria-hidden="true" />
          )}
          <motion.span className="px-stage__shade" style={{ opacity: reduced ? 0.35 : shade }} />
        </motion.div>
        {!reduced && (
          <motion.div
            className={`px-stage__chrome px-stage__chrome--${project.frame}`}
            style={{ opacity: chrome, top: `calc(${top}% - 34px)`, left: `${sideX}%`, right: `${sideX}%` }}
            aria-hidden="true"
          >
            <span className="px-frame__dots"><i /><i /><i /></span>
            <span className="px-frame__url">{project.frame === "terminal" ? `~/${project.slug} — zsh` : hostFor(project)}</span>
          </motion.div>
        )}

        <motion.div className="px-stage__copy" style={reduced ? undefined : { y: titleY, opacity: titleO }}>
          <div className="px-stage__meta">
            <span>№ {project.number} / {String(total).padStart(2, "0")}</span>
            <span>{[project.kindLabel, project.year].filter(Boolean).join(" — ")}</span>
          </div>
          <SplitTitle text={project.title} className="px-stage__title" reduced={reduced} delay={0.35} />
          {project.hook && (
            <motion.p className="px-stage__hook" initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 1, duration: 0.9, ease: EASE_OUT }}>
              {project.intro || project.hook}
            </motion.p>
          )}
          <motion.span className="px-stage__cue" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 1.6 }} aria-hidden="true">
            Kaydır <i />
          </motion.span>
        </motion.div>
      </div>
    </section>
  );
};

/* ═══ 2. Brief — pitch that reads itself + credits + calls ═══ */

export const Brief = ({ project, reduced }) => (
  <section className="px-brief" aria-label="Özet">
    <div className="px-brief__pitch">
      <span className="ed-eyebrow">Özet</span>
      <ScrollWords text={project.pitch || project.description || project.tagline} className="px-brief__words" reduced={reduced} />
      {(project.audience || project.scope) && (
        <Reveal reduced={reduced} className="px-brief__notes">
          {project.audience && <p><b>Kimin için</b>{project.audience}</p>}
          {project.scope && <p><b>Kapsam</b>{project.scope}</p>}
        </Reveal>
      )}
    </div>
    <aside className="px-brief__side">
      <Credits
        reduced={reduced}
        rows={[
          ["Rol", project.role],
          ["Platform", project.platform],
          ["Ekip", project.teamSize > 1 ? `${project.teamSize} kişi` : "Tek kişi"],
          ["Süre", project.period],
          ["Yıl", project.year],
          ["Mimari", project.architectureType],
          ["Seviye", project.difficulty],
          ["Durum", project.statusLabel],
        ]}
      />
      {project.links.length > 0 && (
        <div className="px-brief__links">
          {project.links.map((l, i) => (
            <MagneticLink key={l.key} href={l.url} reduced={reduced} className={i === 0 ? "is-primary" : ""}>
              {l.label}<span aria-hidden="true">↗</span>
            </MagneticLink>
          ))}
        </div>
      )}
    </aside>
  </section>
);

/* ═══ 3. Chapters — the story, one layout per chapter ═══ */

const ChapterMedia = ({ media, project, reduced }) => {
  const ref = useRef(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start end", "end start"] });
  const y = useTransform(scrollYProgress, [0, 1], ["-7%", "7%"]);
  const clip = useTransform(scrollYProgress, [0, 0.35], ["inset(12% 10% 12% 10% round 18px)", "inset(0% 0% 0% 0% round 18px)"]);
  const src = media?.url || project.cover;
  if (!src) return null;
  return (
    <figure ref={ref} className="px-chapter__media">
      <motion.div className="px-chapter__clip" style={reduced ? undefined : { clipPath: clip }}>
        {media?.type === "video" ? (
          <video src={src} poster={media.poster} muted loop playsInline autoPlay preload="metadata" />
        ) : (
          <motion.img src={src} alt={media?.alt || ""} loading="lazy" style={reduced ? undefined : { y, scale: 1.16 }} />
        )}
      </motion.div>
      {media?.caption && <figcaption>{media.caption}</figcaption>}
    </figure>
  );
};

const Chapter = ({ chapter, index, project, reduced }) => {
  const layout = chapter.layout || "text";
  const id = `bolum-${index + 1}`;
  const head = <SectionHead number={String(index + 1).padStart(2, "0")} kicker={chapter.kicker || "Bölüm"} title={chapter.title} reduced={reduced} />;

  if (layout === "quote") {
    return (
      <section id={id} className="px-chapter px-chapter--quote" data-chapter={index}>
        <span className="ed-eyebrow">{chapter.kicker || "Not"}</span>
        <blockquote>
          <motion.span className="px-quote__mark" initial={{ scale: 0, rotate: -20 }} whileInView={{ scale: 1, rotate: 0 }} viewport={{ once: true }} transition={{ type: "spring", stiffness: 160, damping: 14 }} aria-hidden="true">“</motion.span>
          <ScrollWords text={chapter.quote || chapter.body || chapter.title} reduced={reduced} />
        </blockquote>
      </section>
    );
  }
  if (layout === "stat") {
    return (
      <section id={id} className="px-chapter px-chapter--stat" data-chapter={index}>
        <span className="ed-eyebrow">{chapter.kicker || "Rakam"}</span>
        <p className="px-stat__value"><Figure value={`${chapter.stat?.value ?? ""}`} figure={parseStat(chapter.stat?.value)} reduced={reduced} /><small>{chapter.stat?.unit}</small></p>
        <p className="px-stat__label">{chapter.stat?.label || chapter.title}</p>
        {chapter.body && <div className="px-prose px-prose--center"><Md>{chapter.body}</Md></div>}
      </section>
    );
  }
  return (
    <section id={id} className={`px-chapter px-chapter--${layout}`} data-chapter={index}>
      {head}
      <div className="px-chapter__body">
        <Reveal reduced={reduced} className="px-prose"><Md>{chapter.body}</Md></Reveal>
        {(layout === "split" || layout === "full") && <ChapterMedia media={chapter.media} project={project} reduced={reduced} />}
        {layout === "text" && chapter.media?.url && <ChapterMedia media={chapter.media} project={project} reduced={reduced} />}
      </div>
    </section>
  );
};

const parseStat = (v) => {
  const m = String(v ?? "").match(/^(-?\d+(?:[.,]\d+)?)$/);
  if (!m) return null;
  return { prefix: "", number: Number(m[1].replace(",", ".")), decimals: (m[1].split(/[.,]/)[1] || "").length, suffix: "", comma: m[1].includes(",") };
};

/** Sticky chapter index that follows the reader. */
export const Chapters = ({ project, reduced }) => {
  const [active, setActive] = useState(0);
  const wrap = useRef(null);
  useEffect(() => {
    const nodes = wrap.current?.querySelectorAll("[data-chapter]") ?? [];
    const io = new IntersectionObserver((entries) => {
      entries.forEach((e) => { if (e.isIntersecting) setActive(Number(e.target.dataset.chapter)); });
    }, { rootMargin: "-45% 0px -50% 0px" });
    nodes.forEach((n) => io.observe(n));
    return () => io.disconnect();
  }, [project.chapters.length]);

  if (!project.chapters.length) return null;
  return (
    <div className="px-story" ref={wrap}>
      <nav className="px-story__rail" aria-label="Bölümler">
        <span className="ed-eyebrow">Anlatım</span>
        <ol>
          {project.chapters.map((c, i) => (
            <li key={c.key || i} className={i === active ? "is-on" : i < active ? "is-done" : ""}>
              <a href={`#bolum-${i + 1}`}>
                <span>{String(i + 1).padStart(2, "0")}</span>
                {c.kicker || c.title}
                {i === active && <motion.i layoutId="px-rail-dot" transition={{ type: "spring", stiffness: 400, damping: 34 }} />}
              </a>
            </li>
          ))}
        </ol>
      </nav>
      <div className="px-story__chapters">
        {project.chapters.map((c, i) => <Chapter key={c.key || i} chapter={c} index={i} project={project} reduced={reduced} />)}
      </div>
    </div>
  );
};

/* ═══ 4. Features ═══ */

export const Features = ({ project, number, reduced }) => {
  const [open, setOpen] = useState(0);
  if (!project.features.length) return null;
  const media = project.features[open]?.mediaUrl;
  return (
    <section className="px-sec px-features" aria-labelledby="px-features">
      <SectionHead id="px-features" number={number} kicker="Özellikler" title="Neler yapıyor?" reduced={reduced} />
      <div className={`px-features__grid ${media ? "has-media" : ""}`}>
        <ol className="px-features__list">
          {project.features.map((f, i) => (
            <motion.li
              key={f.title}
              className={i === open ? "is-on" : ""}
              initial={{ opacity: 0, x: reduced ? 0 : -24 }}
              whileInView={{ opacity: 1, x: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.8, ease: EASE_OUT, delay: i * 0.05 }}
            >
              <button type="button" onClick={() => setOpen(i)} onPointerEnter={() => setOpen(i)} aria-expanded={i === open}>
                <span className="px-features__num">{String(i + 1).padStart(2, "0")}</span>
                <span className="px-features__title">{f.title}</span>
              </button>
              <AnimatePresence initial={false}>
                {i === open && f.description && (
                  <motion.p initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.45, ease: EASE_OUT }}>
                    {f.description}
                  </motion.p>
                )}
              </AnimatePresence>
            </motion.li>
          ))}
        </ol>
        {media && (
          <div className="px-features__media">
            <AnimatePresence mode="wait">
              <motion.img key={media} src={media} alt="" initial={{ opacity: 0, scale: 1.04 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.5, ease: EASE_OUT }} />
            </AnimatePresence>
          </div>
        )}
      </div>
    </section>
  );
};

/* ═══ 5. Architecture — layers and a request travelling through them ═══ */

export const Architecture = ({ project, number, reduced }) => {
  const a = project.architecture;
  if (!a) return null;
  return (
    <section className="px-sec px-arch" aria-labelledby="px-arch">
      <SectionHead id="px-arch" number={number} kicker="Mimari" title="Nasıl kurulu?" reduced={reduced} />
      {a.summary && <Reveal reduced={reduced} className="px-prose"><Md>{a.summary}</Md></Reveal>}
      {a.layers.length > 0 && (
        <ol className="px-arch__layers">
          {a.layers.map((l, i) => (
            <motion.li
              key={`${l.name}-${i}`}
              initial={{ opacity: 0, y: reduced ? 0 : 40, rotateX: reduced ? 0 : -25 }}
              whileInView={{ opacity: 1, y: 0, rotateX: 0 }}
              viewport={{ once: true, amount: 0.4 }}
              transition={{ duration: 0.9, ease: EASE_OUT, delay: i * 0.12 }}
            >
              <span className="px-arch__idx">L{i + 1}</span>
              <strong>{l.name}</strong>
              {l.description && <p>{l.description}</p>}
              {l.items?.length > 0 && <ul>{l.items.map((it) => <li key={it}>{it}</li>)}</ul>}
              {i < a.layers.length - 1 && <span className="px-arch__wire" aria-hidden="true"><i /></span>}
            </motion.li>
          ))}
        </ol>
      )}
      {a.flow.length > 0 && (
        <div className="px-flow" aria-label="Akış">
          <motion.span className="px-flow__line" initial={{ scaleX: reduced ? 1 : 0 }} whileInView={{ scaleX: 1 }} viewport={{ once: true }} transition={{ duration: 1.6, ease: EASE_IN_OUT }} aria-hidden="true" />
          {!reduced && <span className="px-flow__packet" aria-hidden="true" />}
          <ol>
            {a.flow.map((step, i) => (
              <motion.li key={step} initial={{ opacity: 0, y: 12 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ delay: 0.3 + i * 0.15, duration: 0.6, ease: EASE_OUT }}>
                <i aria-hidden="true" />{step}
              </motion.li>
            ))}
          </ol>
        </div>
      )}
      {a.diagramUrl && (
        <Reveal reduced={reduced} as="figure" className="px-arch__diagram">
          <img src={a.diagramUrl} alt={`${project.title} mimari diyagramı`} loading="lazy" />
        </Reveal>
      )}
    </section>
  );
};

/* ═══ 6. Decisions (ADR) ═══ */

export const Decisions = ({ project, number, reduced }) => {
  const [open, setOpen] = useState(0);
  if (!project.decisions.length) return null;
  return (
    <section className="px-sec px-adr" aria-labelledby="px-adr">
      <SectionHead id="px-adr" number={number} kicker="Kararlar" title="Neyi neden seçtim?" reduced={reduced} />
      <ol className="px-adr__list">
        {project.decisions.map((d, i) => {
          const on = open === i;
          return (
            <li key={d.title || i} className={on ? "is-on" : ""}>
              <Hair reduced={reduced} />
              <button type="button" onClick={() => setOpen(on ? -1 : i)} aria-expanded={on}>
                <span className="px-adr__num">ADR-{String(i + 1).padStart(2, "0")}</span>
                <span className="px-adr__title">{d.title || d.decision}</span>
                <motion.span className="px-adr__plus" animate={{ rotate: on ? 45 : 0 }} aria-hidden="true">+</motion.span>
              </button>
              <AnimatePresence initial={false}>
                {on && (
                  <motion.div className="px-adr__body" initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.5, ease: EASE_OUT }}>
                    <dl>
                      {d.context && <><dt>Bağlam</dt><dd>{d.context}</dd></>}
                      {d.decision && <><dt>Karar</dt><dd>{d.decision}</dd></>}
                      {d.consequence && <><dt>Sonuç</dt><dd>{d.consequence}</dd></>}
                      {d.alternatives?.length > 0 && <><dt>Alternatifler</dt><dd>{d.alternatives.map((x) => <s key={x}>{x}</s>)}</dd></>}
                    </dl>
                  </motion.div>
                )}
              </AnimatePresence>
            </li>
          );
        })}
      </ol>
    </section>
  );
};

/* ═══ 7. Outcomes — numbers that count up, before → after ═══ */

export const Outcomes = ({ project, number, reduced }) => {
  if (!project.outcomes.length) return null;
  return (
    <section className="px-sec px-out" aria-labelledby="px-out">
      <SectionHead id="px-out" number={number} kicker="Sonuçlar" title="Ne değişti?" reduced={reduced} />
      <ul className={`px-out__grid ${project.outcomes.some((o) => o.figure) ? "" : "is-text"}`}>
        {project.outcomes.map((o, i) => (
          <motion.li key={o.label} initial={{ opacity: 0, y: reduced ? 0 : 40 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, amount: 0.5 }} transition={{ duration: 0.9, ease: EASE_OUT, delay: i * 0.08 }}>
            {o.before && <span className="px-out__before"><s>{o.before}{o.unit}</s> →</span>}
            <span className={`px-out__value ${o.figure ? "" : "is-text"}`}><Figure value={o.value} figure={o.figure} reduced={reduced} /><small>{o.unit}</small></span>
            <span className="px-out__label">{o.label}</span>
            {o.note && <span className="px-out__note">{o.note}</span>}
          </motion.li>
        ))}
      </ul>
    </section>
  );
};

/* ═══ 8. Stack ═══ */

export const Stack = ({ project, number, reduced }) => {
  if (!project.stackGroups.length) return null;
  return (
    <section className="px-sec px-stack" aria-labelledby="px-stack">
      <SectionHead id="px-stack" number={number} kicker="Teknolojiler" title="Alet çantası" reduced={reduced} />
      <Marquee className="px-stack__marquee" items={project.stack} reduced={reduced} base={30} render={(t) => <>{t}<i aria-hidden="true">/</i></>} />
      <div className="px-stack__groups">
        {project.stackGroups.map((g, gi) => (
          <Reveal key={g.name} reduced={reduced} delay={gi * 0.06} className="px-stack__group">
            <span className="ed-eyebrow">{g.name}</span>
            <ul>
              {g.items.map((t) => (
                <li key={t.name} title={t.why || undefined}>
                  {t.name}{t.why && <small>{t.why}</small>}
                </li>
              ))}
            </ul>
          </Reveal>
        ))}
      </div>
    </section>
  );
};

/* ═══ 9. Timeline — a line that draws with the scroll ═══ */

export const Timeline = ({ project, number, reduced }) => {
  const ref = useRef(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start 75%", "end 55%"] });
  const draw = useSpring(scrollYProgress, { stiffness: 120, damping: 30 });
  if (!project.timeline.length) return null;
  return (
    <section className="px-sec px-time" aria-labelledby="px-time">
      <SectionHead id="px-time" number={number} kicker="Zaman çizelgesi" title="Yol" reduced={reduced} />
      <ol ref={ref} className="px-time__list">
        <motion.span className="px-time__line" style={{ scaleY: reduced ? 1 : draw }} aria-hidden="true" />
        {project.timeline.map((t, i) => (
          <motion.li key={`${t.date}-${t.title}`} className={`is-${t.kind || "milestone"}`} initial={{ opacity: 0, x: reduced ? 0 : 30 }} whileInView={{ opacity: 1, x: 0 }} viewport={{ once: true, amount: 0.6 }} transition={{ duration: 0.8, ease: EASE_OUT, delay: i * 0.04 }}>
            <time>{fmtPartialDate(t.date)}</time>
            <strong>{t.title}</strong>
            {t.description && <p>{t.description}</p>}
          </motion.li>
        ))}
      </ol>
    </section>
  );
};

/* ═══ 10. Gallery — drag strip + lightbox, before/after slider ═══ */

export const Gallery = ({ project, number, reduced }) => {
  const [open, setOpen] = useState(-1);
  const strip = useRef(null);
  const [limit, setLimit] = useState(0);
  useEffect(() => {
    const measure = () => strip.current && setLimit(Math.max(0, strip.current.scrollWidth - strip.current.parentElement.clientWidth));
    measure();
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, [project.gallery.length]);
  useEffect(() => {
    if (open < 0) return undefined;
    const key = (e) => {
      if (e.key === "Escape") setOpen(-1);
      if (e.key === "ArrowRight") setOpen((o) => (o + 1) % project.gallery.length);
      if (e.key === "ArrowLeft") setOpen((o) => (o - 1 + project.gallery.length) % project.gallery.length);
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [open, project.gallery.length]);

  if (!project.gallery.length && !project.beforeAfter) return null;
  return (
    <section className="px-sec px-gal" aria-labelledby="px-gal">
      <SectionHead id="px-gal" number={number} kicker="Ekranlar" title="Yakından" reduced={reduced} />
      {project.gallery.length > 0 && (
        <div className="px-gal__viewport" data-lenis-prevent>
          <motion.ul ref={strip} className="px-gal__strip" drag={reduced ? false : "x"} dragConstraints={{ left: -limit, right: 0 }} dragElastic={0.08}>
            {project.gallery.map((g, i) => (
              <motion.li key={g.url} initial={{ opacity: 0, y: reduced ? 0 : 40 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ duration: 0.8, ease: EASE_OUT, delay: i * 0.06 }}>
                <button type="button" onClick={() => setOpen(i)} aria-label={`Büyüt: ${g.alt || g.caption || `görsel ${i + 1}`}`}>
                  <DeviceFrame frame={g.device === "phone" ? "phone" : g.device === "none" ? "none" : "browser"} src={g.url} alt={g.alt || ""} host={hostFor(project)} />
                </button>
                {g.caption && <span className="px-gal__cap">{String(i + 1).padStart(2, "0")} — {g.caption}</span>}
              </motion.li>
            ))}
          </motion.ul>
        </div>
      )}
      {project.beforeAfter && <BeforeAfter {...project.beforeAfter} reduced={reduced} />}
      <AnimatePresence>
        {open >= 0 && (
          <motion.div className="px-lightbox" role="dialog" aria-modal="true" aria-label="Görsel" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setOpen(-1)}>
            <motion.img key={open} src={project.gallery[open].url} alt={project.gallery[open].alt || ""} initial={{ scale: 0.92, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ duration: 0.5, ease: EASE_OUT }} onClick={(e) => e.stopPropagation()} />
            <p>{open + 1} / {project.gallery.length}{project.gallery[open].caption ? ` — ${project.gallery[open].caption}` : ""}</p>
            <button type="button" className="px-lightbox__close" onClick={() => setOpen(-1)} aria-label="Kapat">×</button>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
};

const BeforeAfter = ({ before, after }) => {
  const [pos, setPos] = useState(50);
  const ref = useRef(null);
  const drag = (e) => {
    const r = ref.current.getBoundingClientRect();
    setPos(Math.min(100, Math.max(0, ((e.clientX - r.left) / r.width) * 100)));
  };
  return (
    <div className="px-ba" ref={ref} onPointerMove={(e) => e.buttons === 1 && drag(e)} onPointerDown={drag}>
      <img src={after} alt="Sonra" draggable={false} />
      <div className="px-ba__before" style={{ clipPath: `inset(0 ${100 - pos}% 0 0)` }}><img src={before} alt="Önce" draggable={false} /></div>
      <input type="range" min="0" max="100" value={pos} onChange={(e) => setPos(Number(e.target.value))} aria-label="Önce / sonra karşılaştırması" />
      <span className="px-ba__handle" style={{ left: `${pos}%` }} aria-hidden="true" />
      <span className="px-ba__tag px-ba__tag--l">Önce</span><span className="px-ba__tag px-ba__tag--r">Sonra</span>
    </div>
  );
};

/* ═══ 11. Code ═══ */

export const Code = ({ project, number, reduced }) => {
  const style = useCodeStyle();
  const [copied, setCopied] = useState(false);
  const c = project.code;
  if (!c) return null;
  const copy = async () => {
    try { await navigator.clipboard.writeText(c.codeSnippet); setCopied(true); setTimeout(() => setCopied(false), 1600); } catch { /* ignore */ }
  };
  return (
    <section className="px-sec px-code" aria-labelledby="px-code">
      <SectionHead id="px-code" number={number} kicker="Koddan bir kesit" title={c.fileName || "Öne çıkan parça"} reduced={reduced} />
      <Reveal reduced={reduced} className="px-code__panel">
        <header>
          <span className="px-code__lang">{c.language || "code"}</span>
          <span className="px-code__file">{c.fileName}</span>
          {usable(c.gistUrl) && <a href={c.gistUrl} target="_blank" rel="noopener noreferrer">Gist ↗</a>}
          <button type="button" onClick={copy}>{copied ? "Kopyalandı" : "Kopyala"}</button>
        </header>
        <div className="px-code__body" data-lenis-prevent>
          <SyntaxHighlighter language={(c.language || "javascript").toLowerCase()} style={style} showLineNumbers customStyle={{ margin: 0, background: "transparent", padding: "18px 20px", fontSize: 13.5 }}>
            {c.codeSnippet}
          </SyntaxHighlighter>
        </div>
      </Reveal>
    </section>
  );
};
const usable = (u) => /^https?:\/\//.test(String(u || "")) && !/\.\.\.$/.test(u);

/* ═══ 12. Notes — learnings, roadmap, team, testimonials ═══ */

export const Notes = ({ project, number, reduced }) => {
  const { learnings, roadmap, team, testimonials } = project;
  if (!learnings.length && !roadmap.length && !team.length && !testimonials.length) return null;
  return (
    <section className="px-sec px-notes" aria-labelledby="px-notes">
      <SectionHead id="px-notes" number={number} kicker="Notlar" title="Geriye kalan" reduced={reduced} />
      <div className="px-notes__grid">
        {learnings.length > 0 && (
          <Reveal reduced={reduced} className="px-notes__col">
            <span className="ed-eyebrow">Öğrendiklerim</span>
            <ol className="px-notes__learn">{learnings.map((l) => <li key={l}>{l}</li>)}</ol>
          </Reveal>
        )}
        {roadmap.length > 0 && (
          <Reveal reduced={reduced} delay={0.08} className="px-notes__col">
            <span className="ed-eyebrow">Yol haritası</span>
            <ul className="px-notes__road">
              {roadmap.map((r) => (
                <li key={r.title} className={`is-${r.status || "planned"}`}>
                  <i aria-hidden="true" /><span>{r.title}{r.note && <small>{r.note}</small>}</span><em>{ROADMAP_LABEL[r.status] || ROADMAP_LABEL.planned}</em>
                </li>
              ))}
            </ul>
          </Reveal>
        )}
        {team.length > 0 && (
          <Reveal reduced={reduced} delay={0.12} className="px-notes__col">
            <span className="ed-eyebrow">Ekip</span>
            <ul className="px-notes__team">
              {team.map((m) => <li key={m.name}>{m.url ? <a href={m.url} target="_blank" rel="noopener noreferrer">{m.name}</a> : m.name}<small>{m.role}</small></li>)}
            </ul>
          </Reveal>
        )}
      </div>
      {testimonials.map((t, i) => (
        <Reveal key={i} reduced={reduced} as="figure" className="px-notes__quote">
          <blockquote><ScrollWords text={`“${t.quote}”`} reduced={reduced} /></blockquote>
          <figcaption>{t.author}{t.role ? ` — ${t.role}` : ""}</figcaption>
        </Reveal>
      ))}
    </section>
  );
};

/* ═══ 13. Next — the following project, opened with the same curtain ═══ */

export const NextProject = ({ next, onOpen, reduced }) => {
  const ref = useRef(null);
  const mx = useMotionValue(0.5);
  const img = useTransform(mx, [0, 1], ["-4%", "4%"]);
  if (!next) return null;
  return (
    <section className="px-next" aria-label="Sıradaki proje">
      <span className="ed-eyebrow">Sıradaki — № {next.number}</span>
      <a
        ref={ref}
        href={`/projects/${next.slug}`}
        className="px-next__link"
        onPointerMove={(e) => { const r = ref.current.getBoundingClientRect(); mx.set((e.clientX - r.left) / r.width); }}
        onClick={(e) => { if (e.metaKey || e.ctrlKey) return; e.preventDefault(); onOpen(next, ref.current.querySelector(".px-next__media")); }}
      >
        <span className="px-next__media">
          {next.cover && <motion.img src={next.cover} alt="" loading="lazy" style={reduced ? undefined : { x: img, scale: 1.1 }} />}
        </span>
        <SplitTitle as="span" text={next.title} className="px-next__title" reduced={reduced} inView />
        <span className="px-next__tag">{next.tagline}</span>
      </a>
    </section>
  );
};

/* ═══ Dock — progress, like, share, prev / next ═══ */

export const Dock = ({ project, prev, next, engagement, onOpen, onShare, copied }) => {
  const { scrollYProgress } = useScroll();
  const ring = useSpring(scrollYProgress, { stiffness: 140, damping: 30 });
  const dash = useTransform(ring, (v) => `${v * 100} 100`);
  return (
    <motion.nav className="px-dock" aria-label="Proje araçları" initial={{ y: 80, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: 1.2, duration: 0.8, ease: EASE_OUT }}>
      <a className="px-dock__btn" href="/projects" onClick={(e) => { e.preventDefault(); onOpen(null); }} title="Tüm projeler" aria-label="Tüm projeler">
        <svg viewBox="0 0 36 36" className="px-dock__ring" aria-hidden="true">
          <circle cx="18" cy="18" r="15.9" pathLength="100" />
          <motion.circle cx="18" cy="18" r="15.9" pathLength="100" style={{ strokeDasharray: dash }} />
        </svg>
        <span aria-hidden="true">⌘</span>
      </a>
      {prev && <button type="button" className="px-dock__btn" onClick={() => onOpen(prev)} title={`Önceki: ${prev.title}`} aria-label={`Önceki proje: ${prev.title}`}>←</button>}
      <button type="button" className={`px-dock__btn px-dock__like ${engagement.liked ? "is-on" : ""}`} onClick={engagement.toggleLike} aria-pressed={engagement.liked} aria-label="Beğen">
        <motion.span key={engagement.liked ? "on" : "off"} initial={{ scale: 0.4 }} animate={{ scale: 1 }} transition={{ type: "spring", stiffness: 500, damping: 14 }} aria-hidden="true">{engagement.liked ? "♥" : "♡"}</motion.span>
        <small>{engagement.likes}</small>
      </button>
      <button type="button" className="px-dock__btn" onClick={onShare} aria-label="Bağlantıyı paylaş">{copied ? "✓" : "↗"}</button>
      {next && <button type="button" className="px-dock__btn" onClick={() => onOpen(next)} title={`Sonraki: ${next.title}`} aria-label={`Sonraki proje: ${next.title}`}>→</button>}
      <span className="px-dock__views" title="Görüntülenme">{engagement.views} görüntülenme</span>
      <span className="px-dock__title">{project.title}</span>
    </motion.nav>
  );
};
