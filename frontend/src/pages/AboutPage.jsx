import { useCallback, useEffect, useMemo } from "react";
import { motion, useReducedMotion, useScroll, useSpring } from "framer-motion";
import { useTheme } from "@core";
import { usePalette } from "@shared/editorial/usePalette.js";
import { useLenis } from "@shared/editorial/useLenis.js";
import { useEditorialBody } from "@shared/editorial/useEditorialBody.js";
import EditorialNav from "@shared/editorial/EditorialNav.jsx";
import { BlogAmbience } from "@features/blog/editorial/parts.jsx";
import { Polaroid } from "@features/blog/editorial/Polaroid.jsx";
import { SECTION_LABELS, buildPersonJsonLd, buildVCard, hasContent } from "@features/about/editorial/aboutModel.js";
import { useAboutPage, useActiveSection, useCopy, useLocalClock } from "@features/about/editorial/useAboutPage.js";
import { AboutHero } from "@features/about/editorial/AboutHero.jsx";
import {
  Chips, Contact, Credentials, Credits, Facts, Faq, Manifesto, Now, Numbers, Principles, Services, Testimonials, Toolbox, Tracklist,
} from "@features/about/editorial/AboutSections.jsx";
import "@shared/editorial/editorial.css";
import "@features/blog/editorial/blog-editorial.css";
import "@features/about/editorial/about-editorial.css";

/** Section key → renderer. Adding a section = one line here + one component. */
const RENDERERS = {
  manifesto: (p) => <Manifesto {...p} />,
  numbers: (p) => <Numbers {...p} />,
  principles: (p) => <Principles {...p} />,
  experience: (p) => <Tracklist {...p} />,
  skills: (p) => <Credits {...p} />,
  services: (p) => <Services {...p} />,
  toolbox: (p) => <Toolbox {...p} />,
  now: (p) => <Now {...p} />,
  certifications: (p) => <Credentials id="certifications" items={p.view.certifications} title="Sertifikalar" {...p} />,
  awards: (p) => <Credentials id="awards" items={p.view.awards} title="Ödüller" {...p} />,
  testimonials: (p) => <Testimonials {...p} />,
  languages: (p) => <Chips id="languages" items={p.view.languages} title="Diller" {...p} />,
  interests: (p) => <Chips id="interests" items={p.view.interests} title="İlgi alanları" {...p} />,
  facts: (p) => <Facts {...p} />,
  faq: (p) => <Faq {...p} />,
  contact: (p) => <Contact {...p} />,
};

const setMeta = (name, content) => {
  if (!content) return;
  let el = document.head.querySelector(`meta[name="${name}"]`);
  if (!el) { el = document.createElement("meta"); el.setAttribute("name", name); document.head.appendChild(el); }
  el.setAttribute("content", content);
};

/** Sticky index of sections with the current one marked. */
const SectionRail = ({ ids, active }) => (
  <nav className="ax-rail" aria-label="Sayfa bölümleri">
    <ol>
      {ids.map((id, i) => (
        <li key={id} className={active === id ? "is-on" : ""}>
          <a href={`#ax-${id}`} aria-current={active === id ? "true" : undefined}
            onClick={(e) => { e.preventDefault(); document.getElementById(`ax-${id}`)?.scrollIntoView({ behavior: "smooth", block: "start" }); }}>
            <span>{String(i + 1).padStart(2, "0")}</span>
            <em>{SECTION_LABELS[id]}</em>
          </a>
        </li>
      ))}
    </ol>
  </nav>
);

const Notice = ({ nav, loading, onRetry }) => (
  <main className="bx ax ax-notice">
    <BlogAmbience />
    {nav}
    <div className="bx-notice__inner">
      {loading ? <span className="bx-loading__photo"><Polaroid tilt={-6} /></span> : null}
      <h1 className="bx-notice__title">{loading ? "Künye hazırlanıyor…" : "Sayfa yüklenemedi"}</h1>
      {!loading && <p>Bağlantı kurulamadı ya da sayfa şu an yayında değil.</p>}
      {!loading && <button type="button" className="bx-cta" onClick={onRetry}>Tekrar dene</button>}
    </div>
  </main>
);

/**
 * AboutPage — "Liner notes": the about page read like the booklet of a
 * record. Hero with a press-pass ID card (tilt + flip), a manifesto that inks
 * in as you scroll, experience as a tracklist, skills as album credits.
 * Sections, their order and visibility come from the CMS.
 */
const AboutPage = () => {
  useLenis();
  const { theme, toggleTheme } = useTheme();
  const reduced = !!useReducedMotion();
  const { status, view, retry } = useAboutPage();
  const palette = usePalette(view?.profile.avatarUrl);
  useEditorialBody({ ...palette, dark: theme === "dark" });
  const clock = useLocalClock(view?.profile.timezone);
  const [copied, copy] = useCopy();
  const { scrollYProgress } = useScroll();
  const progress = useSpring(scrollYProgress, { stiffness: 140, damping: 30, mass: 0.4 });

  const ids = useMemo(() => (view ? view.sections.filter((k) => k !== "hero" && hasContent(view, k) && RENDERERS[k]) : []), [view]);
  const active = useActiveSection(ids);

  // SEO: title, description, schema.org Person.
  useEffect(() => {
    if (!view) return undefined;
    document.title = view.seo.title || `Hakkımda | ${view.name}`;
    setMeta("description", view.seo.description || view.bio.short);
    if (view.seo.keywords?.length) setMeta("keywords", view.seo.keywords.join(", "));
    const script = document.createElement("script");
    script.type = "application/ld+json";
    script.dataset.about = "person";
    script.textContent = JSON.stringify(buildPersonJsonLd(view, window.location.href));
    document.head.appendChild(script);
    return () => script.remove();
  }, [view]);

  // Keyboard: "j" / "k" jump between sections (ignored while typing).
  useEffect(() => {
    const onKey = (e) => {
      if (e.metaKey || e.ctrlKey || e.altKey || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target?.tagName)) return;
      if (e.key !== "j" && e.key !== "k") return;
      const i = Math.max(0, ids.indexOf(active));
      const next = ids[e.key === "j" ? Math.min(ids.length - 1, i + 1) : Math.max(0, i - 1)];
      document.getElementById(`ax-${next}`)?.scrollIntoView({ behavior: reduced ? "auto" : "smooth", block: "start" });
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [ids, active, reduced]);

  const downloadVCard = useCallback(() => {
    if (!view) return;
    const blob = new Blob([buildVCard(view, window.location.origin)], { type: "text/vcard;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = Object.assign(document.createElement("a"), { href: url, download: `${view.name.replace(/\s+/g, "-").toLowerCase() || "kartvizit"}.vcf` });
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }, [view]);
  const copyEmail = useCallback(() => view?.profile.email && copy(view.profile.email, "email"), [view, copy]);

  const nav = <EditorialNav night={theme === "dark"} onToggleTheme={toggleTheme} reduced={reduced} variant="page" />;
  if (status === "loading" && !view) return <Notice nav={nav} loading />;
  if (!view) return <Notice nav={nav} onRetry={retry} />;

  const vars = { "--bx-accent": palette.accent, "--bx-deep": palette.deep, "--bx-soft": palette.soft };
  const shared = { view, reduced, onCopyEmail: copyEmail, copied, onPrint: () => window.print() };

  return (
    <main className="bx ax" style={vars}>
      <motion.div className="bx-progress" style={{ scaleX: progress }} aria-hidden="true" />
      <BlogAmbience artUrl={view.profile.avatarUrl} />
      {nav}
      <a href="#ax-contact" className="sr-only ax-skip">İletişime atla</a>

      <AboutHero view={view} clock={clock} reduced={reduced} onVCard={downloadVCard} onCopyEmail={copyEmail} copied={copied} />

      <div className="ax-body">
        <SectionRail ids={ids} active={active} />
        <div className="ax-flow">
          {ids.map((id, i) => <div key={id}>{RENDERERS[id]({ ...shared, index: i + 1 })}</div>)}
        </div>
      </div>

      <footer className="ax-colophon">
        <span className="ed-eyebrow">Kolofon</span>
        <p>
          Bu sayfa bir albüm kitapçığı gibi dizildi. Instrument Serif ve sistem sans ile yazıldı, renkleri portreden alındı.
          {view.updatedAt && <> Son düzenleme {new Date(view.updatedAt).toLocaleDateString("tr-TR", { day: "numeric", month: "long", year: "numeric" })}.</>}
        </p>
        <span className="ax-colophon__keys"><kbd>J</kbd>/<kbd>K</kbd> bölümler arasında gezin</span>
      </footer>
    </main>
  );
};

export default AboutPage;
