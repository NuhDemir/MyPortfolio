import { useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { AnimatePresence, LayoutGroup, motion, useScroll, useTransform } from "motion/react";
import { EASE_OUT } from "@shared/editorial/motionTokens.js";
import { SplitTitle } from "@features/blog/editorial/parts.jsx";
import { CATEGORY_LABELS, KIND_LABELS, SECTION_LABELS, formatDuration, formatPartialDate } from "./aboutModel.js";
import { useCountUp } from "./useAboutPage.js";

const rise = (reduced, delay = 0) => ({
  initial: reduced ? { opacity: 0 } : { opacity: 0, y: 26 },
  whileInView: { opacity: 1, y: 0 },
  viewport: { once: true, amount: 0.25 },
  transition: { duration: 0.8, ease: EASE_OUT, delay },
});

/** Shared section frame: anchor id, side number, big title. */
export const Section = ({ id, index, title, kicker, reduced, className = "", children }) => (
  <section id={`ax-${id}`} className={`ax-sec ax-sec--${id} ${className}`} aria-labelledby={`ax-${id}-t`}>
    <header className="ax-sec__head">
      <span className="ax-sec__num">{String(index).padStart(2, "0")}</span>
      <span className="ed-eyebrow">{kicker || SECTION_LABELS[id]}</span>
      <motion.span className="bx-hr" initial={{ scaleX: 0 }} whileInView={{ scaleX: 1 }} viewport={{ once: true }} transition={{ duration: 1.2, ease: EASE_OUT }} />
    </header>
    {title && <SplitTitle as="h2" text={title} className="ax-sec__title" reduced={reduced} inView />}
    <span id={`ax-${id}-t`} className="sr-only">{SECTION_LABELS[id]}</span>
    {children}
  </section>
);

/* ── Manifesto: words ink in as you scroll ──────────────────────────────── */
const Word = ({ children, progress, range }) => {
  const opacity = useTransform(progress, range, [0.62, 1]);
  return <motion.span style={{ opacity }} className="ax-word">{children} </motion.span>;
};

export const Manifesto = ({ view, reduced, index }) => {
  const ref = useRef(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start 0.85", "end 0.45"] });
  const words = (view.bio.manifesto || "").split(/\s+/).filter(Boolean);
  return (
    <Section id="manifesto" index={index} reduced={reduced}>
      {words.length > 0 && (
        <p ref={ref} className="ax-manifesto">
          <span>
            {reduced
              ? view.bio.manifesto
              : words.map((w, i) => <Word key={i} progress={scrollYProgress} range={[i / words.length, (i + 1) / words.length]}>{w}</Word>)}
          </span>
        </p>
      )}
      <div className="ax-bio">
        {view.bio.paragraphs.map((p, i) => <motion.p key={i} {...rise(reduced, i * 0.08)}>{p}</motion.p>)}
      </div>
    </Section>
  );
};

/* ── Numbers ────────────────────────────────────────────────────────────── */
const Tile = ({ tile, reduced, i }) => {
  const [ref, shown] = useCountUp(tile.value, { reduced });
  const body = (
    <>
      <span ref={ref} className="ax-num__value">{shown}{tile.suffix || ""}</span>
      <span className="ax-num__label">{tile.label}</span>
      {tile.href && <span className="ax-num__hint">{tile.hint || "Gör"} ↗</span>}
    </>
  );
  return (
    <motion.li {...rise(reduced, i * 0.06)} className="ax-num">
      {tile.href ? <a href={tile.href} target="_blank" rel="noopener noreferrer">{body}</a> : <div>{body}</div>}
    </motion.li>
  );
};

export const Numbers = ({ view, reduced, index }) => (
  <Section id="numbers" index={index} reduced={reduced}>
    <ul className="ax-nums">{view.numbers.map((t, i) => <Tile key={t.key} tile={t} reduced={reduced} i={i} />)}</ul>
    {view.githubLanguages.length > 0 && (
      <div className="ax-langbar" aria-label="GitHub'da en çok kullandığım diller">
        <span className="ed-eyebrow">GitHub dilleri</span>
        <div className="ax-langbar__track">
          {(() => {
            const total = view.githubLanguages.reduce((s, l) => s + l.count, 0) || 1;
            return view.githubLanguages.map((l, i) => (
              <motion.span key={l.name} className="ax-langbar__seg" style={{ "--i": i }}
                initial={{ flexGrow: 0 }} whileInView={{ flexGrow: l.count / total }} viewport={{ once: true }}
                transition={{ duration: 1.2, ease: EASE_OUT, delay: i * 0.08 }} title={`${l.name} · ${l.count} repo`}>
                <em>{l.name}</em>
              </motion.span>
            ));
          })()}
        </div>
      </div>
    )}
  </Section>
);

/* ── Principles ─────────────────────────────────────────────────────────── */
export const Principles = ({ view, reduced, index }) => (
  <Section id="principles" index={index} title="Nasıl çalışırım" reduced={reduced}>
    <ol className="ax-principles">
      {view.principles.map((p, i) => (
        <motion.li key={p.title} {...rise(reduced, i * 0.07)}>
          <span className="ax-principles__n">{String(i + 1).padStart(2, "0")}</span>
          <h3>{p.title}</h3>
          {p.body && <p>{p.body}</p>}
        </motion.li>
      ))}
    </ol>
  </Section>
);

/* ── Experience as a tracklist ──────────────────────────────────────────── */
const Track = ({ exp, n, open, onToggle, reduced }) => (
  <li className={`ax-track ${open ? "is-open" : ""} ${exp.current ? "is-current" : ""}`}>
    <button type="button" className="ax-track__row" onClick={onToggle} aria-expanded={open}>
      <span className="ax-track__n">{String(n).padStart(2, "0")}</span>
      <span className="ax-track__main">
        <span className="ax-track__title">{exp.title}</span>
        <span className="ax-track__org">{exp.organization}{exp.location ? ` · ${exp.location}` : ""}</span>
      </span>
      <span className="ax-track__kind">{exp.kindLabel}</span>
      <span className="ax-track__time">
        <span>{exp.period}</span>
        <span className="ax-track__bar" aria-hidden="true">
          <motion.i initial={{ scaleX: 0 }} whileInView={{ scaleX: exp.share }} viewport={{ once: true }} transition={{ duration: 1.1, ease: EASE_OUT }} />
        </span>
        <small>{formatDuration(exp.months)}</small>
      </span>
      <span className="ax-track__toggle" aria-hidden="true">+</span>
    </button>
    <AnimatePresence initial={false}>
      {open && (
        <motion.div
          className="ax-track__detail"
          initial={reduced ? { opacity: 0 } : { height: 0, opacity: 0 }}
          animate={reduced ? { opacity: 1 } : { height: "auto", opacity: 1 }}
          exit={reduced ? { opacity: 0 } : { height: 0, opacity: 0 }}
          transition={{ duration: 0.5, ease: EASE_OUT }}
        >
          <div className="ax-track__inner">
            {exp.summary && <p>{exp.summary}</p>}
            {exp.highlights?.length > 0 && <ul>{exp.highlights.map((h) => <li key={h}>{h}</li>)}</ul>}
            {exp.tech?.length > 0 && <p className="ax-chips">{exp.tech.map((t) => <span key={t}>{t}</span>)}</p>}
            {exp.organizationUrl && <a href={exp.organizationUrl} target="_blank" rel="noopener noreferrer" className="ax-link">{exp.organization} ↗</a>}
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  </li>
);

export const Tracklist = ({ view, reduced, index }) => {
  const [kind, setKind] = useState("all");
  const [open, setOpen] = useState(() => view.experiences.find((e) => e.current)?.id ?? view.experiences[0]?.id);
  const items = kind === "all" ? view.experiences : view.experiences.filter((e) => e.kind === kind);
  const total = items.reduce((s, e) => s + e.months, 0);
  return (
    <Section id="experience" index={index} title="Parça listesi" reduced={reduced}>
      <div className="ax-tabs">
        <div className="ax-tabs__list" role="tablist" aria-label="Deneyim türü">
        <LayoutGroup id="ax-kinds">
          {["all", ...view.kinds].map((k) => (
            <button key={k} type="button" role="tab" aria-selected={kind === k} className={kind === k ? "is-on" : ""} onClick={() => setKind(k)}>
              {kind === k && <motion.span layoutId="ax-kind-pill" className="ax-tabs__pill" transition={{ type: "spring", stiffness: 420, damping: 34 }} />}
              <span>{k === "all" ? "Tümü" : KIND_LABELS[k] || k}</span>
            </button>
          ))}
        </LayoutGroup>
        </div>
        <span className="ax-tabs__total">Toplam ≈ {formatDuration(total)}</span>
      </div>
      <motion.ol layout className="ax-tracks">
        {items.map((e, i) => (
          <Track key={e.id || e.title} exp={e} n={i + 1} reduced={reduced} open={open === e.id} onToggle={() => setOpen(open === e.id ? null : e.id)} />
        ))}
      </motion.ol>
    </Section>
  );
};

/* ── Skills as album credits ────────────────────────────────────────────── */
export const Credits = ({ view, reduced, index }) => {
  const [cat, setCat] = useState("all");
  const [sort, setSort] = useState("order");
  const featured = useMemo(() => view.skills.filter((s) => s.featured), [view.skills]);
  const items = useMemo(() => {
    const base = cat === "all" ? view.skills : view.skills.filter((s) => (s.category || "other") === cat);
    if (sort === "featured") return [...base].sort((a, b) => Number(!!b.featured) - Number(!!a.featured));
    if (sort === "az") return [...base].sort((a, b) => a.name.localeCompare(b.name, "tr"));
    return base;
  }, [view.skills, cat, sort]);

  return (
    <Section id="skills" index={index} title="Krediler" reduced={reduced}>
      {featured.length > 0 && (
        <motion.div className="ax-credits__lead" {...rise(reduced, 0.05)} aria-label="Ana yığın">
          <span className="ed-eyebrow">Ana yığın · Günlük üretim</span>
          <ul className="ax-credits__core">
            {featured.map((s) => (
              <li key={s.name}>
                <strong>{s.name}</strong>
                <span>{s.note || s.categoryLabel}</span>
              </li>
            ))}
          </ul>
        </motion.div>
      )}

      <div className="ax-tabs">
        <div className="ax-tabs__list" role="tablist" aria-label="Yetenek kategorisi">
        <LayoutGroup id="ax-cats">
          {["all", ...view.categories].map((c) => (
            <button key={c} type="button" role="tab" aria-selected={cat === c} className={cat === c ? "is-on" : ""} onClick={() => setCat(c)}>
              {cat === c && <motion.span layoutId="ax-cat-pill" className="ax-tabs__pill" transition={{ type: "spring", stiffness: 420, damping: 34 }} />}
              <span>{c === "all" ? "Tümü" : CATEGORY_LABELS[c] || c}</span>
            </button>
          ))}
        </LayoutGroup>
        </div>
        <label className="ax-sort">
          <span className="sr-only">Sırala</span>
          <select value={sort} onChange={(e) => setSort(e.target.value)}>
            <option value="order">Kürasyon</option>
            <option value="featured">Ana yığın önce</option>
            <option value="az">A → Z</option>
          </select>
        </label>
      </div>

      <motion.ul layout className="ax-credits">
        <AnimatePresence mode="popLayout" initial={false}>
          {items.map((s) => {
            const contextText = s.note || (s.usedIn?.length ? s.usedIn.join(" · ") : s.roleNote);
            const badgeText = s.cadenceLabel || (s.featured ? "Ana yığın" : s.years ? `${s.years} yıl` : "");
            return (
              <motion.li
                layout
                key={s.name}
                className={`ax-credit ${s.featured ? "is-featured" : ""}`}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.96 }}
                transition={{ duration: 0.4, ease: EASE_OUT }}
              >
                <span className="ax-credit__main">
                  <span className="ax-credit__name">
                    {s.name}
                    {s.featured && <sup aria-label="Ana yığın">✳</sup>}
                  </span>
                  {contextText && <span className="ax-credit__role">{contextText}</span>}
                </span>
                <span className="ax-credit__dots" aria-hidden="true" />
                <span className="ax-credit__meta">
                  {badgeText && <span className="ax-credit__badge">{badgeText}</span>}
                  <span className="ax-credit__cat">{CATEGORY_LABELS[s.category] || ""}</span>
                </span>
              </motion.li>
            );
          })}
        </AnimatePresence>
      </motion.ul>
    </Section>
  );
};

/* ── Services (from the existing CMS data) ─────────────────────────────── */
export const Services = ({ view, reduced, index }) => {
  const [open, setOpen] = useState(null);
  return (
    <Section id="services" index={index} title="Neler yapıyorum" reduced={reduced}>
      <ul className="ax-services">
        {view.services.map((s, i) => {
          const on = open === s.id;
          return (
            <motion.li key={s.id} {...rise(reduced, i * 0.06)} className={on ? "is-open" : ""}>
              <button type="button" onClick={() => setOpen(on ? null : s.id)} aria-expanded={on}>
                <span className="ax-services__n">{String(i + 1).padStart(2, "0")}</span>
                <span className="ax-services__title">{s.title}</span>
                <span className="ax-services__desc">{s.description}</span>
                <span className="ax-track__toggle" aria-hidden="true">+</span>
              </button>
              <AnimatePresence initial={false}>
                {on && s.modal && (
                  <motion.div className="ax-track__detail" initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.5, ease: EASE_OUT }}>
                    <div className="ax-track__inner">
                      {s.modal.lead && <p className="ax-services__lead">{s.modal.lead}</p>}
                      {(s.modal.sections || []).map((sec) => (
                        <div key={sec.title} className="ax-services__group">
                          <span className="ed-eyebrow">{sec.title}</span>
                          <dl>
                            {(sec.items || []).map((it) => (
                              <div key={it.title}>
                                <dt>{it.linkUrl ? <a href={it.linkUrl} target="_blank" rel="noopener noreferrer" className="ax-link">{it.title} ↗</a> : it.title}</dt>
                                <dd>{it.body}</dd>
                              </div>
                            ))}
                          </dl>
                        </div>
                      ))}
                      {s.modal.footnote && <p className="ax-services__foot">{s.modal.footnote}</p>}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </motion.li>
          );
        })}
      </ul>
    </Section>
  );
};

/* ── Toolbox ────────────────────────────────────────────────────────────── */
export const Toolbox = ({ view, reduced, index }) => (
  <Section id="toolbox" index={index} title="Araç kutusu" reduced={reduced}>
    <div className="ax-toolbox">
      {view.toolbox.map((g, i) => (
        <motion.div key={g.category} {...rise(reduced, i * 0.06)} className="ax-toolbox__col">
          <span className="ed-eyebrow">{g.category}</span>
          <ul>
            {(g.items || []).map((t) => (
              <li key={t.name}>
                {t.url ? <a href={t.url} target="_blank" rel="noopener noreferrer" className="ax-link">{t.name} ↗</a> : <strong>{t.name}</strong>}
                {t.note && <span>{t.note}</span>}
              </li>
            ))}
          </ul>
        </motion.div>
      ))}
    </div>
  </Section>
);

/* ── Now ────────────────────────────────────────────────────────────────── */
export const Now = ({ view, reduced, index }) => {
  const updated = view.now.updatedAt || view.updatedAt;
  return (
    <Section id="now" index={index} reduced={reduced}>
      <motion.div className="ax-now" {...rise(reduced)}>
        <span className="ax-now__stamp">Şu sıralar</span>
        <dl>
          {(view.now.items || []).map((it) => (
            <div key={it.label}><dt>{it.label}</dt><dd>{it.value}</dd></div>
          ))}
        </dl>
        {updated && <small>Son güncelleme · {new Date(updated).toLocaleDateString("tr-TR", { day: "numeric", month: "long", year: "numeric" })}</small>}
      </motion.div>
    </Section>
  );
};

/* ── Certifications & awards ────────────────────────────────────────────── */
export const Credentials = ({ id, items, title, reduced, index }) => (
  <Section id={id} index={index} title={title} reduced={reduced}>
    <ul className="ax-creds">
      {items.map((c, i) => (
        <motion.li key={`${c.title}-${i}`} {...rise(reduced, i * 0.05)}>
          <span className="ax-creds__date">{formatPartialDate(c.date)}</span>
          <span className="ax-creds__title">{c.url ? <a href={c.url} target="_blank" rel="noopener noreferrer" className="ax-link">{c.title} ↗</a> : c.title}</span>
          <span className="ax-creds__issuer">{c.issuer}{c.credentialId ? ` · ${c.credentialId}` : ""}</span>
          {c.description && <p>{c.description}</p>}
        </motion.li>
      ))}
    </ul>
  </Section>
);

/* ── Testimonials: drag / arrow keys ────────────────────────────────────── */
export const Testimonials = ({ view, reduced, index }) => {
  const [i, setI] = useState(0);
  const n = view.testimonials.length;
  const go = (d) => setI((x) => (x + d + n) % n);
  const t = view.testimonials[i];
  return (
    <Section id="testimonials" index={index} title="Söyledikleri" reduced={reduced}>
      <div className="ax-quote" role="region" aria-roledescription="karusel" aria-label="Referanslar" tabIndex={0}
        onKeyDown={(e) => { if (e.key === "ArrowRight") go(1); if (e.key === "ArrowLeft") go(-1); }}>
        <AnimatePresence mode="wait" initial={false}>
          <motion.figure
            key={i}
            drag={n > 1 && !reduced ? "x" : false}
            dragConstraints={{ left: 0, right: 0 }}
            dragElastic={0.35}
            onDragEnd={(_, info) => { if (info.offset.x < -80) go(1); else if (info.offset.x > 80) go(-1); }}
            initial={reduced ? { opacity: 0 } : { opacity: 0, x: 40, rotate: 1 }}
            animate={{ opacity: 1, x: 0, rotate: 0 }}
            exit={reduced ? { opacity: 0 } : { opacity: 0, x: -40, rotate: -1 }}
            transition={{ duration: 0.55, ease: EASE_OUT }}
          >
            <blockquote>{t.quote}</blockquote>
            <figcaption>
              {t.avatarUrl && <img src={t.avatarUrl} alt="" loading="lazy" />}
              <span><strong>{t.url ? <a href={t.url} target="_blank" rel="noopener noreferrer">{t.author}</a> : t.author}</strong>{[t.role, t.company].filter(Boolean).join(" · ")}</span>
            </figcaption>
          </motion.figure>
        </AnimatePresence>
        {n > 1 && (
          <div className="ax-quote__nav">
            <button type="button" onClick={() => go(-1)} aria-label="Önceki">←</button>
            <span>{String(i + 1).padStart(2, "0")} / {String(n).padStart(2, "0")}</span>
            <button type="button" onClick={() => go(1)} aria-label="Sonraki">→</button>
          </div>
        )}
      </div>
    </Section>
  );
};

/* ── Languages + interests + facts ─────────────────────────────────────── */
export const Chips = ({ id, items, reduced, index, title }) => (
  <Section id={id} index={index} title={title} reduced={reduced}>
    <ul className="ax-tags">
      {items.map((it, i) => (
        <motion.li key={it.name} {...rise(reduced, i * 0.04)} title={it.note || it.level || undefined}>
          <span>{it.name}</span>
          {(it.level || it.note) && <small>{it.level || it.note}</small>}
        </motion.li>
      ))}
    </ul>
  </Section>
);

export const Facts = ({ view, reduced, index }) => (
  <Section id="facts" index={index} title="Künye" reduced={reduced}>
    <dl className="ax-facts">
      {view.facts.map((f, i) => (
        <motion.div key={f.label} {...rise(reduced, i * 0.04)}><dt>{f.label}</dt><dd>{f.value}</dd></motion.div>
      ))}
    </dl>
  </Section>
);

/* ── FAQ ────────────────────────────────────────────────────────────────── */
export const Faq = ({ view, reduced, index }) => (
  <Section id="faq" index={index} title="Sorular" reduced={reduced}>
    <div className="ax-faq">
      {view.faq.map((q, i) => (
        <motion.details key={q.question} {...rise(reduced, i * 0.05)}>
          <summary><span>{q.question}</span><i aria-hidden="true">+</i></summary>
          <p>{q.answer}</p>
        </motion.details>
      ))}
    </div>
  </Section>
);

/* ── Contact / CTA ──────────────────────────────────────────────────────── */
const isInternal = (url = "") => url.startsWith("/");
const CtaLink = ({ link, className }) => {
  if (!link?.url) return null;
  return isInternal(link.url)
    ? <Link to={link.url} className={className}>{link.label}</Link>
    : <a href={link.url} className={className} target="_blank" rel="noopener noreferrer">{link.label}</a>;
};

export const Contact = ({ view, reduced, index, onCopyEmail, copied, onPrint }) => (
  <Section id="contact" index={index} reduced={reduced} className="ax-contact">
    <SplitTitle as="h2" text={view.cta.title || "Birlikte bir şey yapalım."} className="ax-contact__title" reduced={reduced} inView />
    {view.cta.body && <motion.p className="ax-contact__body" {...rise(reduced, 0.1)}>{view.cta.body}</motion.p>}
    <motion.div className="ax-contact__actions" {...rise(reduced, 0.2)}>
      <CtaLink link={view.cta.primary || { label: "İletişime geç", url: "/iletisim" }} className="bx-cta is-on" />
      <CtaLink link={view.cta.secondary} className="bx-cta" />
      {view.profile.email && <button type="button" className="bx-cta" onClick={onCopyEmail}>{copied === "email" ? "Kopyalandı" : view.profile.email}</button>}
      <button type="button" className="bx-cta" onClick={onPrint}>Yazdır / PDF</button>
    </motion.div>
    {view.socials.length > 0 && (
      <ul className="ax-socials">
        {view.socials.map((s, i) => (
          <motion.li key={s.url} {...rise(reduced, 0.25 + i * 0.05)}>
            <a href={s.url} target="_blank" rel="noopener noreferrer me">
              <span className="ax-socials__label">{s.label || s.platform}</span>
              {s.handle && <span className="ax-socials__handle">@{s.handle}</span>}
              <span aria-hidden="true">↗</span>
            </a>
          </motion.li>
        ))}
      </ul>
    )}
  </Section>
);
