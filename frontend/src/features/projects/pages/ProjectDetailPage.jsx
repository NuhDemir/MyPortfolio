import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useReducedMotion } from "motion/react";
import { useTheme } from "@core";
import { usePalette } from "@shared/editorial/usePalette.js";
import { useLenis } from "@shared/editorial/useLenis.js";
import { useEditorialBody } from "@shared/editorial/useEditorialBody.js";
import { useMissingPage } from "@shared/hooks/useMissingPage.js";
import EditorialNav from "@shared/editorial/EditorialNav.jsx";
import "@shared/editorial/editorial.css";
import { useProjectEngagement, useProjects } from "../editorial/useProjects.js";
import { neighboursOf } from "../editorial/project.js";
import { ProjectAmbience } from "../editorial/parts.jsx";
import { useOpenProject } from "../editorial/hooks.js";
import { releaseCurtain } from "../editorial/curtain.js";
import {
  Architecture, Brief, Chapters, Code, Decisions, Dock, Features, Gallery, NextProject, Notes, Outcomes, Stack, Stage, Timeline,
} from "../editorial/detailParts.jsx";
import "../editorial/projects-editorial.css";

const SITE = "https://nuhdemir.me";

/** JSON-LD + Open Graph for one project. */
const ProjectMeta = ({ project }) => {
  const title = project.seo?.title || `${project.title} — Nuh Demir`;
  const description = project.seo?.description || project.tagline || project.description;
  const url = `${SITE}/projects/${project.slug}`;
  const schema = {
    "@context": "https://schema.org",
    "@type": project.kind === "mobile" ? "MobileApplication" : project.kind === "backend" ? "SoftwareSourceCode" : "WebApplication",
    name: project.title,
    description,
    url,
    ...(project.cover && { image: project.cover }),
    ...(project.year && { dateCreated: String(project.year) }),
    ...(project.source && { codeRepository: project.source }),
    applicationCategory: "DeveloperApplication",
    operatingSystem: project.platform || "Web",
    keywords: project.stack.join(", "),
    author: { "@type": "Person", name: "Nuh Demir", url: SITE },
  };
  return (
    <>
      <title>{title}</title>
      <meta name="description" content={description} />
      <link rel="canonical" href={url} />
      <meta property="og:title" content={title} />
      <meta property="og:description" content={description} />
      <meta property="og:type" content="article" />
      <meta property="og:url" content={url} />
      {project.cover && <meta property="og:image" content={project.cover} />}
      <meta name="twitter:card" content="summary_large_image" />
      {project.seo?.keywords?.length > 0 && <meta name="keywords" content={project.seo.keywords.join(", ")} />}
      <script type="application/ld+json">{JSON.stringify(schema)}</script>
    </>
  );
};

/**
 * ProjectDetailPage — a presentation, not a page of fields:
 *   Stage (cover → device) · Brief (pitch reads itself, credits, calls)
 *   · Story chapters with a following index · Features · Architecture
 *   · Decisions · Outcomes · Stack · Timeline · Screens · Code · Notes
 *   · Next project (same curtain). Sections without data are skipped and the
 *   numbering closes up. Keys: ← / → previous / next, Esc back to the index.
 */
const ProjectDetailPage = () => {
  useLenis();
  const { slugOrId } = useParams();
  const navigate = useNavigate();
  const { theme, toggleTheme } = useTheme();
  const reduced = !!useReducedMotion();
  const { projects, status } = useProjects();
  const open = useOpenProject(reduced);
  const [copied, setCopied] = useState(false);

  const project = useMemo(() => projects.find((p) => p.slug === slugOrId || p.id === slugOrId) || null, [projects, slugOrId]);
  useMissingPage(!project && (status === "ready" || status === "empty"));
  const { prev, next } = useMemo(() => neighboursOf(projects, project?.slug), [projects, project]);
  const engagement = useProjectEngagement(project);

  const palette = usePalette(project?.thumb);
  useEditorialBody({ ...palette, dark: theme === "dark" });
  const vars = { "--px-accent": project?.color || palette.accent, "--px-deep": palette.deep, "--px-soft": palette.soft };

  // A new project in the same component: start at the top.
  useEffect(() => { window.scrollTo(0, 0); }, [slugOrId]);
  useEffect(() => {
    if (status !== "loading" && !project) releaseCurtain();
  }, [status, project]);
  const ready = useCallback(() => requestAnimationFrame(() => releaseCurtain()), []);

  const go = useCallback((target) => {
    if (!target) { navigate("/projects"); return; }
    // Keyboard / dock: the next cover fills the whole screen, then fades in place.
    const fullScreen = { getBoundingClientRect: () => ({ top: 0, left: 0, right: window.innerWidth, bottom: window.innerHeight }) };
    open(target, fullScreen);
  }, [navigate, open]);

  useEffect(() => {
    const key = (e) => {
      if (e.target.closest?.("input, textarea, [contenteditable], [role='dialog']") || e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === "ArrowRight" && next) go(next);
      if (e.key === "ArrowLeft" && prev) go(prev);
      if (e.key === "Escape") go(null);
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [prev, next, go]);

  const share = useCallback(async () => {
    const url = window.location.href;
    try {
      if (navigator.share) await navigator.share({ title: project?.title, text: project?.tagline, url });
      else { await navigator.clipboard.writeText(url); setCopied(true); setTimeout(() => setCopied(false), 1800); }
    } catch { /* cancelled */ }
  }, [project]);

  if (status === "loading" && !project) {
    return (
      <main className="px px-detail px-detail--loading" style={vars}>
        <ProjectAmbience />
        <div className="px-loading" role="status"><span className="px-loading__frames"><i /><i /><i /></span>Sahne hazırlanıyor…</div>
      </main>
    );
  }

  if (!project) {
    return (
      <main className="px px-detail px-detail--missing" style={vars}>
        <ProjectAmbience />
        <EditorialNav night={theme === "dark"} onToggleTheme={toggleTheme} reduced={reduced} variant="page" />
        <div className="px-missing">
          <span className="ed-eyebrow">{status === "error" ? "Bağlantı kurulamadı" : "404 — Sergide yok"}</span>
          <h1>{status === "error" ? "Projeye şu an ulaşılamıyor." : "Bu proje kaldırılmış ya da bağlantı hatalı."}</h1>
          {status === "error" && <button type="button" className="px-pill" onClick={() => window.location.reload()}>Tekrar dene</button>}
          <Link to="/projects" className="px-pill is-primary">Tüm projeler</Link>
        </div>
      </main>
    );
  }

  // Number only the sections that have content.
  let n = project.chapters.length;
  const num = () => String(++n).padStart(2, "0");
  const has = {
    features: project.features.length > 0,
    arch: Boolean(project.architecture),
    adr: project.decisions.length > 0,
    out: project.outcomes.length > 0,
    stack: project.stackGroups.length > 0,
    time: project.timeline.length > 0,
    gal: project.gallery.length > 0 || Boolean(project.beforeAfter),
    code: Boolean(project.code),
    notes: project.learnings.length + project.roadmap.length + project.team.length + project.testimonials.length > 0,
  };

  return (
    <main className={`px px-detail px-frame-${project.frame}`} style={vars} key={project.slug}>
      <ProjectMeta project={project} />
      <ProjectAmbience artUrl={project.thumb} dim />
      <EditorialNav night={theme === "dark"} onToggleTheme={toggleTheme} reduced={reduced} variant="page" />

      <Stage project={project} total={projects.length} reduced={reduced} onReady={ready} />
      <div className="px-detail__body">
        <Brief project={project} reduced={reduced} />
        <Chapters project={project} reduced={reduced} />
        {has.features && <Features project={project} number={num()} reduced={reduced} />}
        {has.arch && <Architecture project={project} number={num()} reduced={reduced} />}
        {has.adr && <Decisions project={project} number={num()} reduced={reduced} />}
        {has.out && <Outcomes project={project} number={num()} reduced={reduced} />}
        {has.stack && <Stack project={project} number={num()} reduced={reduced} />}
        {has.time && <Timeline project={project} number={num()} reduced={reduced} />}
        {has.gal && <Gallery project={project} number={num()} reduced={reduced} />}
        {has.code && <Code project={project} number={num()} reduced={reduced} />}
        {has.notes && <Notes project={project} number={num()} reduced={reduced} />}
      </div>
      <NextProject next={next} onOpen={open} reduced={reduced} />
      <Dock project={project} prev={prev} next={next} engagement={engagement} onOpen={go} onShare={share} copied={copied} />
    </main>
  );
};

export default ProjectDetailPage;
