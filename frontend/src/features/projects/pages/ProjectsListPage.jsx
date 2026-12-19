import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { AnimatePresence, LayoutGroup, motion, useReducedMotion } from "framer-motion";
import { useTheme } from "@core";
import { usePalette } from "@shared/editorial/usePalette.js";
import { useLenis } from "@shared/editorial/useLenis.js";
import { useEditorialBody } from "@shared/editorial/useEditorialBody.js";
import { EASE_OUT } from "@shared/editorial/motionTokens.js";
import EditorialNav from "@shared/editorial/EditorialNav.jsx";
import { SplitTitle } from "@features/blog/editorial/parts.jsx";
import "@shared/editorial/editorial.css";
import { useProjects } from "../editorial/useProjects.js";
import { facetsOf, filterProjects, totalsOf } from "../editorial/project.js";
import { Marquee, ProjectAmbience } from "../editorial/parts.jsx";
import { CursorScreen, GridCard, IndexRow, Reel } from "../editorial/listParts.jsx";
import { useFinePointer, useOpenProject } from "../editorial/hooks.js";
import { releaseCurtain } from "../editorial/curtain.js";
import "../editorial/projects-editorial.css";

const VIEW_KEY = "px-view";

const useWide = () => {
  const q = "(min-width: 900px) and (hover: hover)";
  const [wide, setWide] = useState(() => typeof window !== "undefined" && window.matchMedia(q).matches);
  useEffect(() => {
    const mq = window.matchMedia(q);
    const on = () => setWide(mq.matches);
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, []);
  return wide;
};

/**
 * ProjectsListPage — "İşler": an exhibition in the site's editorial language.
 *   Masthead (giant serif, live totals, velocity ticker)
 *   → Reel: featured work pinned and scrolled sideways, centred one tints the page
 *   → Index: filterable list (cursor screen preview) or tilting grid
 *   → Contact call.
 * Opening a project grows its cover to full screen and hands over to the detail page.
 */
const ProjectsListPage = () => {
  useLenis();
  const { theme, toggleTheme } = useTheme();
  const reduced = !!useReducedMotion();
  const fine = useFinePointer();
  const wide = useWide();
  const { projects, status } = useProjects();
  const open = useOpenProject(reduced);

  const [kind, setKind] = useState("all");
  const [tech, setTech] = useState("");
  const [term, setTerm] = useState("");
  const [view, setView] = useState(() => {
    try { return localStorage.getItem(VIEW_KEY) || "list"; } catch { return "list"; }
  });
  const [reelActive, setReelActive] = useState(null);
  const [hovered, setHovered] = useState(null);

  // Leaving a row clears only after a beat, so gliding row → row never blinks.
  const release = useRef(0);
  const hover = useCallback((p) => {
    clearTimeout(release.current);
    if (p) { setHovered(p); return; }
    release.current = setTimeout(() => setHovered(null), 160);
  }, []);
  useEffect(() => () => clearTimeout(release.current), []);

  useEffect(() => { document.title = "İşler — Nuh Demir"; releaseCurtain(); }, []);
  useEffect(() => { try { localStorage.setItem(VIEW_KEY, view); } catch { /* ignore */ } }, [view]);

  const featured = useMemo(() => {
    const f = projects.filter((p) => p.featured);
    return (f.length >= 3 ? f : projects).slice(0, 6);
  }, [projects]);
  const facets = useMemo(() => facetsOf(projects), [projects]);
  const totals = useMemo(() => totalsOf(projects), [projects]);
  const visible = useMemo(() => filterProjects(projects, { kind, tech, term }), [projects, kind, tech, term]);

  const focus = hovered || reelActive || projects[0];
  const palette = usePalette(focus?.thumb);
  useEditorialBody({ ...palette, dark: theme === "dark" });
  const vars = { "--px-accent": palette.accent, "--px-deep": palette.deep, "--px-soft": palette.soft };

  const kinds = [{ id: "all", label: "Tümü", count: projects.length }, ...facets.kinds];

  return (
    <main className="px px-list" style={vars} id="projects">
      <ProjectAmbience artUrl={focus?.thumb} />
      <EditorialNav night={theme === "dark"} onToggleTheme={toggleTheme} reduced={reduced} variant="page" />
      {fine && view === "list" && <CursorScreen project={hovered} reduced={reduced} />}

      {/* ── Masthead ─────────────────────────────────────────────────── */}
      <header className="px-mast">
        <div className="px-mast__top">
          <span className="ed-eyebrow">Nuh Demir — Sergi</span>
          <span className="ed-eyebrow">Web · Mobil · Backend</span>
        </div>
        <motion.span className="px-rule" initial={{ scaleX: 0 }} animate={{ scaleX: 1 }} transition={{ duration: 1.3, ease: EASE_OUT }} />
        <div className="px-mast__titlewrap">
          <SplitTitle text="İşler" className="px-mast__title" reduced={reduced} delay={0.15} />
          <motion.sup className="px-mast__count" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.9, duration: 0.8, ease: EASE_OUT }}>
            ({String(totals.count).padStart(2, "0")})
          </motion.sup>
        </div>
        <motion.span className="px-rule" initial={{ scaleX: 0 }} animate={{ scaleX: 1 }} transition={{ duration: 1.3, ease: EASE_OUT, delay: 0.2 }} />
        <motion.dl className="px-mast__facts" initial="hide" animate="show" transition={{ staggerChildren: 0.08, delayChildren: 0.6 }}>
          {[
            ["Proje", totals.count],
            ["Yayında", totals.live],
            ["Teknoloji", totals.tech],
            ["Yıllar", totals.span],
          ].map(([k, v]) => (
            <motion.div key={k} variants={{ hide: { opacity: 0, y: 14 }, show: { opacity: 1, y: 0 } }} transition={{ duration: 0.8, ease: EASE_OUT }}>
              <dt className="ed-eyebrow">{k}</dt>
              <dd>{v || "—"}</dd>
            </motion.div>
          ))}
        </motion.dl>
        <motion.p className="px-mast__lede" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 1, duration: 1 }}>
          Fikirden yayına kadar tasarlayıp geliştirdiğim işler. Her biri bir problemle başlıyor; nasıl düşündüğümü, neyi neden seçtiğimi ve sonunda ne değiştiğini anlatıyor.
        </motion.p>
      </header>

      {projects.length > 0 && (
        <Marquee
          className="px-ticker"
          items={projects.map((p) => p.title)}
          reduced={reduced}
          render={(t) => <>{t}<i aria-hidden="true">✳</i></>}
        />
      )}

      {status === "loading" && (
        <div className="px-loading" role="status">
          <span className="px-loading__frames"><i /><i /><i /></span>
          Sergi kuruluyor…
        </div>
      )}
      {status === "empty" && <p className="px-empty">Henüz yayınlanmış proje yok.</p>}

      {/* ── Reel ──────────────────────────────────────────────────────── */}
      {featured.length > 0 && (
        <Reel projects={featured} onActive={setReelActive} onOpen={open} reduced={reduced} pinned={wide && !reduced} />
      )}

      {/* ── Index ─────────────────────────────────────────────────────── */}
      {projects.length > 0 && (
        <section className="px-index" aria-label="Tüm projeler">
          <div className="px-index__head">
            <SplitTitle as="h2" text="Dizin" className="px-index__title" reduced={reduced} inView />
            <span className="px-index__count">{String(visible.length).padStart(2, "0")} / {String(projects.length).padStart(2, "0")}</span>
          </div>

          <div className="px-filter">
            <LayoutGroup id="px-kinds">
              <div className="px-filter__kinds" role="tablist" aria-label="Platform">
                {kinds.map((k) => (
                  <button key={k.id} type="button" role="tab" aria-selected={kind === k.id} className={`px-kind ${kind === k.id ? "is-on" : ""}`} onClick={() => setKind(k.id)}>
                    {k.label}<sup>{k.count}</sup>
                    {kind === k.id && <motion.span layoutId="px-kind-line" className="px-kind__line" transition={{ type: "spring", stiffness: 380, damping: 32 }} />}
                  </button>
                ))}
              </div>
            </LayoutGroup>
            <label className="px-search">
              <span className="ed-eyebrow">Ara</span>
              <input type="search" value={term} onChange={(e) => setTerm(e.target.value)} placeholder="proje, teknoloji, rol…" />
            </label>
            <div className="px-view" role="radiogroup" aria-label="Görünüm">
              {[["list", "Liste"], ["grid", "Izgara"]].map(([id, label]) => (
                <button key={id} type="button" role="radio" aria-checked={view === id} className={view === id ? "is-on" : ""} onClick={() => setView(id)}>{label}</button>
              ))}
            </div>
          </div>

          {facets.tech.length > 0 && (
            <div className="px-chips" aria-label="Teknoloji">
              {facets.tech.map((t) => (
                <button key={t.id} type="button" className={`px-chip ${tech === t.id ? "is-on" : ""}`} aria-pressed={tech === t.id} onClick={() => setTech((cur) => (cur === t.id ? "" : t.id))}>
                  {t.label}<sup>{t.count}</sup>
                </button>
              ))}
            </div>
          )}

          <AnimatePresence mode="wait" initial={false}>
            {view === "list" ? (
              <motion.ol key="list" className={`px-rows ${hovered ? "has-hover" : ""}`} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.3 }}>
                <AnimatePresence mode="popLayout" initial={false}>
                  {visible.map((p, i) => <IndexRow key={p.id} project={p} index={i} onHover={hover} onOpen={open} reduced={reduced} />)}
                </AnimatePresence>
              </motion.ol>
            ) : (
              <motion.ol key="grid" className="px-grid" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.3 }}>
                <AnimatePresence mode="popLayout" initial={false}>
                  {visible.map((p, i) => <GridCard key={p.id} project={p} index={i} onHover={hover} onOpen={open} reduced={reduced} />)}
                </AnimatePresence>
              </motion.ol>
            )}
          </AnimatePresence>

          {visible.length === 0 && (
            <p className="px-empty">
              Bu filtreyle proje yok.{" "}
              <button type="button" className="px-link" onClick={() => { setKind("all"); setTech(""); setTerm(""); }}>Filtreleri temizle</button>
            </p>
          )}
        </section>
      )}

      {/* ── Call ──────────────────────────────────────────────────────── */}
      <section className="px-call" aria-label="İletişim">
        <span className="px-rule" />
        <span className="ed-eyebrow">Sıradaki proje seninki olabilir</span>
        <Link to="/iletisim?konu=proje" className="px-call__link">
          <SplitTitle as="span" text="Birlikte yapalım" className="px-call__title" reduced={reduced} inView />
          <span className="px-call__arrow" aria-hidden="true">→</span>
        </Link>
      </section>
    </main>
  );
};

export default ProjectsListPage;
