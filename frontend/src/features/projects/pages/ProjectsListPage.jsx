import { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useReducedMotion } from "motion/react";
import { useTheme } from "@core";
import { onFirstInteraction } from "@core/utils/whenIdle.js";
import { usePalette } from "@shared/editorial/usePalette.js";
import { useEditorialBody } from "@shared/editorial/useEditorialBody.js";
import { prefetchArtwork } from "@shared/editorial/imageStore.js";
import EditorialNav from "@shared/editorial/EditorialNav.jsx";
import { hasWebGL } from "@features/main/v3/hooks.js";
import "@shared/editorial/editorial.css";
import { useProjects } from "../editorial/useProjects.js";
import { facetsOf, filterProjects } from "../editorial/project.js";
import { openCurtain, releaseCurtain } from "../editorial/curtain.js";
import { useFinePointer } from "../editorial/hooks.js";
import { useGalleryScroll } from "../gallery3d/application/useGalleryScroll.js";
import { useGalleryKeyboard } from "../gallery3d/application/useGalleryKeyboard.js";
import { disposeAllProjectTextures } from "../gallery3d/scene/projectTextures.js";
import GalleryAmbience from "../gallery3d/ui/GalleryAmbience.jsx";
import GalleryHud from "../gallery3d/ui/GalleryHud.jsx";
import GalleryIndexDrawer from "../gallery3d/ui/GalleryIndexDrawer.jsx";
import {
  GalleryCursor,
  GalleryFallback2D,
  GalleryOnboardHint,
  GalleryPoster,
  GalleryShortcutsModal,
  GalleryStageSkeleton,
} from "../gallery3d/ui/GalleryExtras.jsx";
import "../gallery3d/ProjectGallery.css";

const ProjectGalleryScene = lazy(() => import("../gallery3d/scene/ProjectGalleryScene.jsx"));

const MODE_KEY = "nd_proj_3d_mode_v1";
const ONBOARD_KEY = "nd_proj_3d_onboard_v1";

/**
 * ProjectsListPage — 3D Diasec Architectural Glass Monolith Exhibition.
 *
 *   • Curved Gallery Arc (default) ↔ 3D Isometric Exhibition Table (`V`)
 *   • Focus Inspect + 180° Laser-Engraved Technical Dossier Flip (`Space`)
 *   • Live 3D Filtering (excluded monoliths glide into depth, matches morph)
 *   • Portal Zoom-In → Curtain handoff into `ProjectDetailPage` (`Enter`)
 *   • Dynamic cover-sampled ambient palette & blueprint grid scroll parallax
 */
const ProjectsListPage = () => {
  const navigate = useNavigate();
  const { theme, toggleTheme } = useTheme();
  const night = theme === "dark";
  const reduced = !!useReducedMotion();
  const fine = useFinePointer();
  const { projects, status } = useProjects();

  const [webgl] = useState(() => typeof window !== "undefined" && hasWebGL());
  const [webglLost, setWebglLost] = useState(false);
  const [touched, setTouched] = useState(false);
  useEffect(() => onFirstInteraction(() => setTouched(true)), []);

  const [kind, setKind] = useState("all");
  const [tech, setTech] = useState("");
  const [term, setTerm] = useState("");
  const [mode, setMode] = useState(() => {
    try {
      const saved = localStorage.getItem(MODE_KEY);
      return saved === "table" ? "table" : "arc";
    } catch { return "arc"; }
  });

  const [focusedId, setFocusedId] = useState(null);
  const [flipped, setFlipped] = useState(false);
  const [portalId, setPortalId] = useState(null);
  const [hovered, setHovered] = useState(null);
  const [indexOpen, setIndexOpen] = useState(false);
  const [focusSearch, setFocusSearch] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [showOnboard, setShowOnboard] = useState(() => {
    if (typeof window === "undefined") return false;
    try { return !window.localStorage.getItem(ONBOARD_KEY); } catch { return false; }
  });

  const rootRef = useRef(null);
  const portalTimerRef = useRef(0);

  const dismissOnboard = useCallback(() => {
    setShowOnboard(false);
    try { window.localStorage.setItem(ONBOARD_KEY, "1"); } catch { /* ignore */ }
  }, []);

  useEffect(() => {
    document.title = "İşler — Nuh Demir";
    releaseCurtain();
    return () => {
      clearTimeout(portalTimerRef.current);
      disposeAllProjectTextures();
    };
  }, []);

  useEffect(() => {
    try { localStorage.setItem(MODE_KEY, mode); } catch { /* ignore */ }
  }, [mode]);

  const facets = useMemo(() => facetsOf(projects), [projects]);
  const visible = useMemo(
    () => filterProjects(projects, { kind, tech, term }),
    [projects, kind, tech, term],
  );
  const visibleIds = useMemo(() => visible.map((p) => p.id), [visible]);
  const kinds = useMemo(
    () => [{ id: "all", label: "Tümü", count: projects.length }, ...facets.kinds],
    [projects.length, facets.kinds],
  );

  const unfocus = useCallback(() => {
    setFlipped(false);
    setFocusedId(null);
  }, []);

  const focusedIdRef = useRef(null);
  focusedIdRef.current = focusedId;

  const scroll = useGalleryScroll({
    count: visible.length,
    reduced,
    mode,
    onIntent: () => {
      dismissOnboard();
      if (focusedIdRef.current != null && !portalId) unfocus();
    },
  });
  const { goTo, setLocked, position, velocity, centered } = scroll;

  useEffect(() => {
    setLocked(focusedId != null || indexOpen || shortcutsOpen || mode === "table" || portalId != null);
  }, [focusedId, indexOpen, shortcutsOpen, mode, portalId, setLocked]);

  useEffect(() => {
    if (focusedId && !visibleIds.includes(focusedId)) {
      setFocusedId(null);
      setFlipped(false);
    }
  }, [focusedId, visibleIds]);

  const activeIndex = Math.min(Math.max(0, centered), Math.max(0, visible.length - 1));
  const focusedProject = useMemo(
    () => (focusedId ? visible.find((p) => p.id === focusedId) || null : null),
    [focusedId, visible],
  );
  const activeProject = focusedProject || hovered || visible[activeIndex] || visible[0] || null;
  const focusedVisibleIndex = focusedId ? visibleIds.indexOf(focusedId) : activeIndex;

  const palette = usePalette(activeProject?.thumb || activeProject?.cover);
  useEditorialBody({ ...palette, dark: night });
  const vars = {
    "--pg-accent": palette.accent,
    "--pg-deep": palette.deep,
    "--pg-soft": palette.soft,
  };

  useEffect(() => {
    if (!touched || !visible.length) return;
    const urls = [];
    for (let o = -2; o <= 2; o += 1) {
      const p = visible[((activeIndex + o) % visible.length + visible.length) % visible.length];
      if (p?.cover || p?.thumb) urls.push(p.cover || p.thumb);
    }
    prefetchArtwork(urls);
  }, [activeIndex, touched, visible]);

  const stageRef = useRef({
    k: 1,
    position,
    velocity,
    pointer: { x: 0, y: 0 },
    inspectDrag: { x: 0, y: 0 },
    justDragged: false,
    tableScroll: 0,
    mode: "arc",
    centeredIndex: 0,
    focusedId: null,
    focusedVisibleIndex: 0,
    flipped: false,
    portalId: null,
    reduced: false,
  });
  stageRef.current.position = position;
  stageRef.current.velocity = velocity;
  stageRef.current.mode = mode;
  stageRef.current.centeredIndex = activeIndex;
  stageRef.current.focusedId = focusedId;
  stageRef.current.focusedVisibleIndex = focusedVisibleIndex;
  stageRef.current.flipped = flipped;
  stageRef.current.portalId = portalId;
  stageRef.current.reduced = reduced;

  useEffect(() => {
    let inspectDragging = false;
    let startX = 0;
    let startY = 0;
    let movedDist = 0;
    let dragClearTimer = 0;

    const onPointerDown = (e) => {
      if (e.button !== 0 || stageRef.current.focusedId == null || stageRef.current.portalId != null) return;
      if (e.target?.closest?.("button, a, input, [data-lenis-prevent]")) return;
      inspectDragging = true;
      startX = e.clientX;
      startY = e.clientY;
      movedDist = 0;
    };

    const onPointerMove = (e) => {
      const nx = (e.clientX / Math.max(1, window.innerWidth)) * 2 - 1;
      const ny = -((e.clientY / Math.max(1, window.innerHeight)) * 2 - 1);
      stageRef.current.pointer.x = nx;
      stageRef.current.pointer.y = ny;

      if (inspectDragging) {
        const dx = e.clientX - startX;
        const dy = e.clientY - startY;
        movedDist = Math.max(movedDist, Math.hypot(dx, dy));
        stageRef.current.inspectDrag.x = Math.max(-2.2, Math.min(2.2, dx * 0.0095));
        stageRef.current.inspectDrag.y = Math.max(-0.45, Math.min(0.45, dy * 0.0045));
      }
    };

    const onPointerUp = () => {
      if (!inspectDragging) return;
      inspectDragging = false;
      const draggedX = stageRef.current.inspectDrag.x;
      if (movedDist > 7) {
        stageRef.current.justDragged = true;
        clearTimeout(dragClearTimer);
        dragClearTimer = setTimeout(() => { stageRef.current.justDragged = false; }, 120);
      }
      // Rotating past ~70 degrees snaps smoothly into 180° front/back flip
      if (Math.abs(draggedX) > 1.22) {
        setFlipped((f) => !f);
      }
      stageRef.current.inspectDrag.x = 0;
      stageRef.current.inspectDrag.y = 0;
    };

    const onWheelTable = (e) => {
      if (stageRef.current.mode !== "table" || stageRef.current.focusedId != null) return;
      if (e.target?.closest?.("[data-lenis-prevent]")) return;
      const rows = Math.max(1, Math.ceil(visibleIds.length / (visibleIds.length <= 6 ? 3 : 4)));
      const maxShift = Math.max(0, (rows - 2) * 1.4);
      const next = stageRef.current.tableScroll + e.deltaY * 0.004;
      stageRef.current.tableScroll = Math.max(-maxShift, Math.min(maxShift, next));
    };

    window.addEventListener("pointerdown", onPointerDown, { passive: true });
    window.addEventListener("pointermove", onPointerMove, { passive: true });
    window.addEventListener("pointerup", onPointerUp, { passive: true });
    window.addEventListener("wheel", onWheelTable, { passive: true });
    return () => {
      clearTimeout(dragClearTimer);
      window.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", onPointerUp);
      window.removeEventListener("wheel", onWheelTable);
    };
  }, [visibleIds.length]);

  useEffect(() => {
    stageRef.current.tableScroll = 0;
  }, [mode, kind, tech, term]);

  useEffect(() => {
    if (reduced) return undefined;
    let raf = 0;
    let lastShift = NaN;
    const tick = () => {
      const shift = Math.round(position.current * 140 * 10) / 10;
      if (shift !== lastShift && rootRef.current) {
        lastShift = shift;
        rootRef.current.style.setProperty("--pg-shift", `${shift}px`);
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [position, reduced]);

  const openPortal = useCallback((project, fallbackEl) => {
    if (!project || portalId) return;
    dismissOnboard();
    const to = `/projects/${project.slug}`;

    if (reduced || !webgl || webglLost) {
      if (fallbackEl && project.cover && !reduced) {
        openCurtain(fallbackEl.getBoundingClientRect(), project.cover, palette.deep).then(() => navigate(to));
      } else {
        navigate(to);
      }
      return;
    }

    setFocusedId(project.id);
    setFlipped(false);
    setPortalId(project.id);

    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const w = Math.min(vw * 0.62, vh * 0.96);
    const h = w / 1.58;
    const rect = {
      left: (vw - w) / 2,
      top: (vh - h) / 2,
      right: (vw + w) / 2,
      bottom: (vh + h) / 2,
      width: w,
      height: h,
    };

    portalTimerRef.current = setTimeout(() => {
      const src = project.cover || project.thumb;
      if (src) {
        openCurtain(rect, src, project.base || palette.deep || "#111").then(() => navigate(to));
      } else {
        navigate(to);
      }
    }, 340);
  }, [portalId, dismissOnboard, reduced, webgl, webglLost, palette.deep, navigate]);

  const handleSelectMonolith = useCallback((project, visIdx) => {
    dismissOnboard();
    if (portalId) return;

    if (focusedId === project.id) {
      setFlipped((f) => !f);
      return;
    }

    if (mode === "table") {
      setFocusedId(project.id);
      setFlipped(false);
      return;
    }

    if (visIdx !== activeIndex) {
      goTo(visIdx);
      return;
    }

    setFocusedId(project.id);
    setFlipped(false);
  }, [dismissOnboard, portalId, focusedId, mode, activeIndex, goTo]);

  const handleFlipToggle = useCallback(() => {
    dismissOnboard();
    if (!activeProject) return;
    if (focusedId !== activeProject.id) {
      setFocusedId(activeProject.id);
      setFlipped(true);
    } else {
      setFlipped((f) => !f);
    }
  }, [dismissOnboard, activeProject, focusedId]);

  const handlePrev = useCallback(() => {
    if (!visible.length || portalId) return;
    dismissOnboard();
    if (focusedId) {
      const idx = visibleIds.indexOf(focusedId);
      const prevIdx = (idx - 1 + visible.length) % visible.length;
      setFocusedId(visible[prevIdx].id);
      setFlipped(false);
      goTo(prevIdx);
    } else {
      goTo(activeIndex - 1);
    }
  }, [visible, portalId, dismissOnboard, focusedId, visibleIds, goTo, activeIndex]);

  const handleNext = useCallback(() => {
    if (!visible.length || portalId) return;
    dismissOnboard();
    if (focusedId) {
      const idx = visibleIds.indexOf(focusedId);
      const nextIdx = (idx + 1) % visible.length;
      setFocusedId(visible[nextIdx].id);
      setFlipped(false);
      goTo(nextIdx);
    } else {
      goTo(activeIndex + 1);
    }
  }, [visible, portalId, dismissOnboard, focusedId, visibleIds, goTo, activeIndex]);

  const handleToggleMode = useCallback(() => {
    dismissOnboard();
    setFocusedId(null);
    setFlipped(false);
    setMode((m) => (m === "arc" ? "table" : "arc"));
  }, [dismissOnboard]);

  const handleEscape = useCallback(() => {
    if (shortcutsOpen) { setShortcutsOpen(false); return; }
    if (indexOpen) { setIndexOpen(false); return; }
    if (flipped) { setFlipped(false); return; }
    if (focusedId) { setFocusedId(null); return; }
  }, [shortcutsOpen, indexOpen, flipped, focusedId]);

  useGalleryKeyboard({
    onPrev: handlePrev,
    onNext: handleNext,
    onFlipOrFocus: handleFlipToggle,
    onOpen: () => activeProject && openPortal(activeProject),
    onToggleMode: handleToggleMode,
    onToggleIndex: () => { setFocusSearch(false); setIndexOpen((o) => !o); },
    onOpenSearch: () => { setFocusSearch(true); setIndexOpen(true); },
    onToggleShortcuts: () => setShortcutsOpen((o) => !o),
    onEscape: handleEscape,
  });

  const handleJumpTo = useCallback((project, visIdx) => {
    setFocusedId(null);
    setFlipped(false);
    if (mode === "table") {
      setFocusedId(project.id);
    } else {
      goTo(visIdx);
    }
  }, [mode, goTo]);

  const clearFilters = useCallback(() => {
    setKind("all");
    setTech("");
    setTerm("");
  }, []);

  const hasActiveFilter = kind !== "all" || Boolean(tech) || Boolean(term.trim());

  const cursorLabel = useMemo(() => {
    if (!fine || indexOpen || shortcutsOpen || portalId) return "";
    if (!hovered) return "";
    if (focusedId === hovered.id) return flipped ? "ÖN YÜZ" : "ÇEVİR 180°";
    if (mode === "arc" && visible[activeIndex]?.id !== hovered.id) return "ODAKLA";
    return "İNCELE";
  }, [fine, indexOpen, shortcutsOpen, portalId, hovered, focusedId, flipped, mode, visible, activeIndex]);

  const use3D = webgl && !webglLost && status !== "loading" && projects.length > 0;

  return (
    <main
      ref={rootRef}
      id="projects"
      className={`pg ${night ? "tone-dark" : "tone-light"} ${focusedId ? "is-focus" : ""}`}
      style={vars}
    >
      <GalleryAmbience
        artUrl={activeProject?.cover || activeProject?.thumb}
        reduced={reduced}
        focused={Boolean(focusedId)}
      />

      <EditorialNav night={night} onToggleTheme={toggleTheme} reduced={reduced} variant="page" />

      {/* Hidden Lenis inertial scroll surface */}
      <div ref={scroll.wrapperRef} className="pg-scroll" aria-hidden="true">
        <div ref={scroll.contentRef} style={{ height: scroll.trackHeight }} />
      </div>

      {/* 3D WebGL Diasec Glass Monolith Exhibition Stage */}
      {status === "loading" && <GalleryStageSkeleton />}

      {use3D && !touched && <GalleryPoster projects={visible} />}

      {use3D && touched && (
        <div className={`pg-stage ${hovered ? "is-hover" : ""}`}>
          <Suspense fallback={<GalleryPoster projects={visible} />}>
            <ProjectGalleryScene
              projects={projects}
              visibleIds={visibleIds}
              stage={stageRef}
              accent={palette.accent}
              night={night}
              active={!indexOpen && !shortcutsOpen}
              onSelect={handleSelectMonolith}
              onOpenPortal={openPortal}
              onHoverChange={setHovered}
              onBgClick={() => { if (focusedId) unfocus(); }}
              onContextLost={setWebglLost}
            />
          </Suspense>
        </div>
      )}

      {/* Accessible 2D Editorial Fallback when WebGL unavailable/lost */}
      {(!webgl || webglLost) && status !== "loading" && (
        <GalleryFallback2D projects={visible} onOpen={openPortal} />
      )}

      {/* Swiss Editorial Exhibition HUD */}
      <GalleryHud
        status={status}
        project={activeProject}
        visible={visible}
        activeIndex={focusedId ? focusedVisibleIndex : activeIndex}
        totalVisible={visible.length}
        totalAll={projects.length}
        kinds={kinds}
        kind={kind}
        onKindChange={(next) => { dismissOnboard(); setKind(next); }}
        mode={mode}
        onModeChange={(next) => { dismissOnboard(); setFocusedId(null); setFlipped(false); setMode(next); }}
        focused={Boolean(focusedId)}
        flipped={flipped}
        onFlip={handleFlipToggle}
        onUnfocus={unfocus}
        onOpenPortal={openPortal}
        onJumpTo={handleJumpTo}
        onPrev={handlePrev}
        onNext={handleNext}
        onOpenIndex={() => { setFocusSearch(false); setIndexOpen(true); }}
        onOpenSearch={() => { setFocusSearch(true); setIndexOpen(true); }}
        onOpenShortcuts={() => setShortcutsOpen(true)}
        hasActiveFilter={hasActiveFilter}
        onClearFilters={clearFilters}
        reduced={reduced}
      />

      <GalleryOnboardHint show={showOnboard && status === "ready" && !focusedId} onDismiss={dismissOnboard} />

      {fine && use3D && <GalleryCursor label={cursorLabel} visible={Boolean(cursorLabel)} />}

      <GalleryIndexDrawer
        open={indexOpen}
        focusSearch={focusSearch}
        projects={projects}
        visible={visible}
        activeId={activeProject?.id}
        kinds={kinds}
        kind={kind}
        onKindChange={setKind}
        techChips={facets.tech}
        tech={tech}
        onTechToggle={(id) => setTech((cur) => (cur === id ? "" : id))}
        term={term}
        onTermChange={setTerm}
        onJumpTo={handleJumpTo}
        onOpenProject={openPortal}
        onClose={() => setIndexOpen(false)}
      />

      <GalleryShortcutsModal open={shortcutsOpen} onClose={() => setShortcutsOpen(false)} />
    </main>
  );
};

export default ProjectsListPage;
