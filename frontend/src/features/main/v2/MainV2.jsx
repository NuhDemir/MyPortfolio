import { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Link, useNavigate } from "react-router-dom";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { useProgress } from "@react-three/drei";
import { useTheme } from "@core";
import { useSoundCloud } from "@shared";
import { hasWebGL, useActiveInView } from "../v3/hooks.js";
import PlayerDock from "../v3/PlayerDock.jsx";
import { PlaylistSheet } from "../v3/Sheets.jsx";
import { useSoundCloudAudioPort } from "../room/application/audioPort.js";
import MusicApp from "./desk/ui/MusicApp.jsx";
import { useContent } from "../room/application/contentPorts.js";
import { screenOverlay } from "./desk/screenOverlay.js";
import { SCREEN } from "./desk/layout.js";
import { useAccentColor } from "./desk/useAccentColor.js";
import { buildLibrary, fromPost, fromResource } from "./desk/library.js";
import ShelfPanel from "./desk/ui/ShelfPanel.jsx";
import ContentCard from "./desk/ui/ContentCard.jsx";
import "../v3/MainV3.css";
import "./MainV2.css";

const SCREEN_PX_H = Math.round((SCREEN.px * SCREEN.h) / SCREEN.w);
const DeskScene = lazy(() => import("./desk/scene/DeskScene.jsx"));
// DEV only: Leva panel for hand-placing the iMac screen (stripped from production builds).
const ScreenTuner = import.meta.env.DEV ? lazy(() => import("./desk/ScreenTuner.dev.jsx")) : null;

/** Camera stops shown in the bar (key = keyboard shortcut). */
const VIEWS = [
  { id: "overview", label: "Genel", key: "1" },
  { id: "screen", label: "Ekran", key: "2" },
  { id: "turntable", label: "Pikap", key: "3" },
  { id: "blog", label: "Blog", key: "4" },
  { id: "resources", label: "Kaynaklar", key: "5" },
];
const SHELF_KIND = { blog: "post", resources: "resource" };

/* ── Real asset progress (drei useProgress → three's LoadingManager) ────── */
const Loader = () => {
  const { progress, active } = useProgress();
  const [shown, setShown] = useState(true);
  useEffect(() => {
    if (!active && progress >= 100) {
      const id = setTimeout(() => setShown(false), 350);
      return () => clearTimeout(id);
    }
    return undefined;
  }, [active, progress]);
  return (
    <AnimatePresence>
      {shown && (
        <motion.div className="dk-loader" role="status" aria-live="polite" exit={{ opacity: 0, transition: { duration: 0.5 } }}>
          <span className="dk-loader__label">Çalışma köşesi hazırlanıyor</span>
          <span className="dk-loader__track"><span style={{ transform: `scaleX(${Math.max(0.04, progress / 100)})` }} /></span>
          <span className="dk-loader__pct">{Math.round(progress)}%</span>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

/**
 * MainV2 — "Desk Corner" homepage. Composition root: wires SoundCloud,
 * content services, theme and router into the 3D desk scene and the HIG HUD.
 */
const MainV2 = ({ onIsPlayingChange }) => {
  const sc = useSoundCloud();
  const { theme, toggleTheme } = useTheme();
  const reduced = !!useReducedMotion();
  const night = theme === "dark";

  const navigate = useNavigate();
  const { live, commands } = useSoundCloudAudioPort(sc, { reduced });
  // Bookshelf = blog posts (upper boards) + resources (lower boards)
  const posts = useContent("posts");
  const resources = useContent("resources");
  const shelfLayout = useMemo(() => buildLibrary(posts.data, resources.data), [posts.data, resources.data]);
  const shelfLists = useMemo(() => ({
    post: posts.data.map(fromPost),
    resource: resources.data.map(fromResource),
  }), [posts.data, resources.data]);
  const [activeKey, setActiveKey] = useState(null);
  const releaseTimer = useRef(null);
  /**
   * Single selection shared by 3D books, the DOM panel and the ContentCard.
   * Releasing is delayed so the pointer can travel from a book to its card;
   * onActivate(null, key) only clears if `key` is still the active one.
   */
  const activateBook = useCallback((key, ifKey) => {
    clearTimeout(releaseTimer.current);
    if (key !== null) { setActiveKey(key); return; }
    releaseTimer.current = setTimeout(() => setActiveKey((k) => (ifKey && k !== ifKey ? k : null)), 450);
  }, []);
  const holdBook = useCallback(() => clearTimeout(releaseTimer.current), []);
  useEffect(() => () => clearTimeout(releaseTimer.current), []);
  const activeItem = useMemo(
    () => (activeKey ? [...shelfLists.post, ...shelfLists.resource].find((i) => i.key === activeKey) || null : null),
    [activeKey, shelfLists],
  );
  const openHref = useCallback((href) => navigate(href), [navigate]);
  const accent = useAccentColor(sc.track?.artwork_url);
  const [expand, setExpand] = useState(null); // { rect } while the music app is open fullscreen

  const [view, setViewState] = useState("overview");
  const setView = useCallback((v) => { setViewState(v); setActiveKey(null); }, []);
  const [playlistOpen, setPlaylistOpen] = useState(false);
  const [webgl] = useState(() => typeof window !== "undefined" && hasWebGL());
  const stageRef = useRef(null);
  const active = useActiveInView(stageRef);

  useEffect(() => { onIsPlayingChange?.(sc.isPlaying); }, [sc.isPlaying, onIsPlayingChange]);
  useEffect(() => {
    const base = "Nuh Demir | Portfolio";
    document.title = sc.isPlaying && sc.track?.title ? `♪ ${sc.track.title} — Nuh Demir` : base;
    return () => { document.title = base; };
  }, [sc.isPlaying, sc.track?.title]);

  /** Play track i (restart-free if it's already the current one). */
  const playTrack = useCallback((i) => {
    if (i === sc.index && sc.track) { if (!sc.isPlaying) commands.toggle(); return; }
    commands.skip(i);
  }, [sc.index, sc.track, sc.isPlaying, commands]);

  /** Fullscreen music app grows out of the iMac screen ("tab grow"). */
  const openFullscreen = useCallback(() => {
    const r = screenOverlay.el?.getBoundingClientRect();
    const rect = r && r.width > 0
      ? { top: r.top, left: r.left, width: r.width, height: r.height }
      : { top: window.innerHeight * 0.3, left: window.innerWidth * 0.3, width: window.innerWidth * 0.4, height: window.innerHeight * 0.4 };
    setExpand({ rect });
  }, []);
  const closeFullscreen = useCallback(() => setExpand(null), []);

  /** "Pikapta çal": play the track and fly the camera to the turntable. */
  const playOnTurntable = useCallback((i) => {
    playTrack(i);
    setExpand(null);
    setView("turntable");
  }, [playTrack, setView]);

  // Same props feed the iMac screen and the fullscreen overlay (one component, two hosts).
  const music = useMemo(() => ({
    tracks: sc.playlist,
    index: sc.index,
    isPlaying: sc.isPlaying,
    currentTime: sc.currentTime,
    duration: sc.duration,
    onSelect: playTrack,
    onPlayOnTurntable: playOnTurntable,
    onToggle: commands.toggle,
    onNext: commands.next,
    onPrev: commands.prev,
    onSeekFraction: commands.seekFraction,
  }), [sc.playlist, sc.index, sc.isPlaying, sc.currentTime, sc.duration, playTrack, playOnTurntable, commands]);

  const screenProps = useMemo(() => ({ music, onDoubleClick: openFullscreen }), [music, openFullscreen]);

  // Keyboard: 1/2/3 camera stops · Space play/pause · Esc back to overview
  useEffect(() => {
    const onKey = (e) => {
      if (e.metaKey || e.ctrlKey || playlistOpen) return;
      const tag = e.target?.tagName;
      if (/^(INPUT|TEXTAREA|SELECT)$/.test(tag)) return;
      const v = VIEWS.find((x) => x.key === e.key);
      if (v && !e.altKey) { e.preventDefault(); setView(v.id); return; }
      if (e.key === "Escape") {
        if (expand) { setExpand(null); return; }
        if (activeKey) { setActiveKey(null); return; } // close the card before leaving the view
        setView("overview");
      }
      if ((e.key === "f" || e.key === "F") && view === "screen") { e.preventDefault(); openFullscreen(); return; }
      if (e.key === " " && !/^(BUTTON|A)$/.test(tag)) { e.preventDefault(); commands.toggle(); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [commands, playlistOpen, view, openFullscreen, expand, setView, activeKey]);


  const closePlaylist = useCallback(() => setPlaylistOpen(false), []);
  const selectTrack = useCallback((i) => { commands.skip(i); setPlaylistOpen(false); }, [commands]);

  return (
    <section className={`dk ${night ? "is-night" : "is-day"} dk--${view} ${activeItem && SHELF_KIND[view] ? "has-card" : ""}`} style={{ "--accent": accent }} aria-labelledby="dk-title">
      <div className="dk-stage" ref={stageRef}>
        {webgl ? (
          <Suspense fallback={null}>
            <DeskScene
              active={active}
              night={night}
              accent={accent}
              view={view}
              reduced={reduced}
              live={live}
              commands={commands}
              artworkUrl={sc.track?.artwork_url}
              trackCount={sc.playlist.length}
              screenProps={screenProps}
              library={{ books: shelfLayout.books, activeKey, onActivate: activateBook, onOpen: openHref }}
              trackTitle={sc.track?.title}
              onFocusScreen={() => setView("screen")}
              onFocusTurntable={() => setView("turntable")}
              onUserMove={() => {}}
            />
          </Suspense>
        ) : (
          <div className="dk-fallback" aria-hidden="true" />
        )}
        {/* Live screen UI: a plain DOM layer the scene pins onto the 3D glass each frame */}
        {webgl && (
          <div
            className={`dk-screen-overlay ${view === "screen" ? "is-live" : ""}`}
            ref={(n) => { screenOverlay.el = n; }}
            onDoubleClick={openFullscreen}
            aria-hidden={view !== "screen"}
          >
            <div
              className="dk-screen"
              ref={(n) => { screenOverlay.inner = n; screenOverlay.designWidth = SCREEN.px; }}
              style={{ width: SCREEN.px, height: SCREEN_PX_H }}
            >
              <MusicApp {...music} accent={accent} variant="screen" />
            </div>
          </div>
        )}
        {webgl && <Loader />}
        {ScreenTuner && (
          <Suspense fallback={null}>
            <ScreenTuner onRequestScreenView={() => setView("screen")} />
          </Suspense>
        )}
      </div>

      {/* Content card (opaque) */}
      <AnimatePresence>
        {view === "overview" && (
          <motion.div
            className="dk-card"
            initial={reduced ? { opacity: 0 } : { opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            exit={reduced ? { opacity: 0 } : { opacity: 0, y: 12 }}
            transition={{ type: "spring", stiffness: 260, damping: 28, delay: reduced ? 0 : 0.2 }}
          >
            <p className="dk-card__eyebrow">
              <span className="dk-dot" aria-hidden="true" />
              {sc.isPlaying ? "Şimdi çalıyor" : "Software Developer & Musician"}
            </p>
            <h1 id="dk-title" className="dk-card__title">Nuh Demir</h1>
            <p className="dk-card__lede">Kod yazdığım ve müzik yaptığım köşeye hoş geldin. Ekrana yaklaş, plağı çevir.</p>
            <div className="dk-card__ctas">
              <button type="button" className="dk-btn dk-btn--primary" onClick={() => setView("screen")}>Ekrana yaklaş</button>
              <Link to="/projects" className="dk-btn">Projeler</Link>
              <Link to="/hakkimda" className="dk-btn">Hakkımda</Link>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Screen view: locked camera; the page inside the screen is fully interactive */}
      <AnimatePresence>
        {view === "screen" && !expand && (
          <motion.button
            type="button"
            className="dk-full"
            onClick={() => openFullscreen()}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0, transition: { delay: reduced ? 0 : 0.6 } }}
            exit={{ opacity: 0, y: 8 }}
            aria-label="Müzik uygulamasını tam ekranda aç (F)"
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M14 4h6v6M10 20H4v-6M20 4l-7 7M4 20l7-7" />
            </svg>
            Tam ekran
          </motion.button>
        )}
      </AnimatePresence>

      {createPortal(
        <AnimatePresence>
          {expand && (
            <motion.div
              key="ma-full"
              className="dk-grow dk-portal"
              style={{ "--accent": accent }}
              role="dialog"
              aria-modal="true"
              aria-label="Müzik"
              initial={reduced ? { opacity: 0 } : { top: expand.rect.top, left: expand.rect.left, width: expand.rect.width, height: expand.rect.height, borderRadius: 10 }}
              animate={reduced ? { opacity: 1, top: 0, left: 0, width: "100vw", height: "100dvh" } : { top: 0, left: 0, width: window.innerWidth, height: window.innerHeight, borderRadius: 0 }}
              exit={reduced ? { opacity: 0 } : { top: expand.rect.top, left: expand.rect.left, width: expand.rect.width, height: expand.rect.height, borderRadius: 10, opacity: 0 }}
              transition={{ type: "spring", stiffness: 210, damping: 30, mass: 0.9 }}
            >
              <MusicApp {...music} accent={accent} variant="full" onClose={closeFullscreen} />
            </motion.div>
          )}
        </AnimatePresence>,
        document.body,
      )}

      {/* Ambient light indicator */}
      <div className="dk-ambient" title="Ortam ışığı, çalan şarkının kapağından">
        <span className="dk-ambient__swatch" aria-hidden="true" />
        <span>Ortam ışığı</span>
      </div>

      {/* Shelf panel (Blog / Kaynaklar) — DOM twin of the 3D books */}
      <AnimatePresence>
        {SHELF_KIND[view] && (
          <ShelfPanel
            key={view}
            kind={SHELF_KIND[view]}
            items={shelfLists[SHELF_KIND[view]]}
            status={SHELF_KIND[view] === "post" ? posts.status : resources.status}
            activeKey={activeKey}
            onActivate={activateBook}
            onOpen={openHref}
            reduced={reduced}
          />
        )}
      </AnimatePresence>

      {/* ContentCard slot: left, slightly above centre on wide screens; bottom sheet on narrow ones (CSS) */}
      <AnimatePresence>
        {activeItem && SHELF_KIND[view] && (
          <motion.div
            key={activeItem.key}
            className="dk-cc-slot"
            initial={reduced ? { opacity: 0 } : { opacity: 0, x: -16, scale: 0.98 }}
            animate={{ opacity: 1, x: 0, scale: 1 }}
            exit={reduced ? { opacity: 0 } : { opacity: 0, x: -12, scale: 0.98, transition: { duration: 0.15 } }}
            transition={{ type: "spring", stiffness: 380, damping: 32 }}
          >
            <ContentCard
              item={activeItem}
              variant="slot"
              onOpen={openHref}
              onHold={holdBook}
              onRelease={() => activateBook(null, activeItem.key)}
              onClose={() => setActiveKey(null)}
            />
          </motion.div>
        )}
      </AnimatePresence>
      <p className="dk-sr" aria-live="polite">{activeItem ? `${activeItem.kindLabel}: ${activeItem.title}` : ""}</p>

      {/* Home bar: replaces the global navbar on the homepage (logo · camera stops · contact · theme) */}
      <nav className="dk-bar" aria-label="Ana sayfa gezinme">
        <button type="button" className="dk-bar__logo" onClick={() => setView("overview")} aria-label="Nuh Demir — genel görünüm">
          <img src={night ? "/logo/logo-portfolio-dark.png" : "/logo/logo-portfolio.png"} alt="" draggable={false} />
        </button>
        <span className="dk-bar__sep" aria-hidden="true" />
        <div className="dk-seg" role="tablist" aria-label="Kamera">
          {VIEWS.map((v) => (
            <button key={v.id} type="button" role="tab" aria-selected={view === v.id} className={view === v.id ? "is-on" : ""} onClick={() => setView(v.id)} title={`${v.label} (${v.key})`}>
              {view === v.id && <motion.span layoutId="dk-seg-pill" className="dk-seg__pill" transition={{ type: "spring", stiffness: 420, damping: 34 }} />}
              <span className="dk-seg__label">{v.label}</span>
            </button>
          ))}
        </div>
        <span className="dk-bar__sep" aria-hidden="true" />
        <Link to="/iletisim" className="dk-bar__link">İletişim</Link>
        <button
          type="button"
          className="dk-bar__icon"
          onClick={(e) => toggleTheme(e.currentTarget)}
          aria-label={night ? "Açık temaya geç" : "Koyu temaya geç"}
          title={night ? "Açık tema" : "Koyu tema"}
        >
          <AnimatePresence mode="wait" initial={false}>
            <motion.svg
              key={night ? "sun" : "moon"}
              width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"
              initial={reduced ? false : { opacity: 0, rotate: -40, scale: 0.6 }}
              animate={{ opacity: 1, rotate: 0, scale: 1 }}
              exit={reduced ? { opacity: 0 } : { opacity: 0, rotate: 40, scale: 0.6 }}
              transition={{ duration: 0.18 }}
              aria-hidden="true"
            >
              {night
                ? <path d="M12 4V2M12 22v-2M4.9 4.9L3.5 3.5M20.5 20.5l-1.4-1.4M4 12H2M22 12h-2M4.9 19.1l-1.4 1.4M20.5 3.5l-1.4 1.4M12 7a5 5 0 1 0 0 10 5 5 0 0 0 0-10z" />
                : <path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z" />}
            </motion.svg>
          </AnimatePresence>
        </button>
      </nav>

      {createPortal(
        <div className="mn3-portal dk-portal" style={{ "--accent": accent }}>
          <PlayerDock
            isPlaying={sc.isPlaying}
            pending={commands.isPending() && !sc.ready}
            track={sc.track}
            currentTime={sc.currentTime}
            duration={sc.duration}
            volume={sc.volume}
            muted={sc.muted}
            reduced={reduced}
            onToggle={commands.toggle}
            onPrev={commands.prev}
            onNext={commands.next}
            onSeekFraction={commands.seekFraction}
            onSeekBy={commands.seekBy}
            onVolume={commands.setVolume}
            onMute={commands.toggleMute}
            onOpenPlaylist={() => setPlaylistOpen(true)}
            onOpenShortcuts={() => setView("overview")}
            playlistOpen={playlistOpen}
          />
          <PlaylistSheet
            open={playlistOpen}
            onClose={closePlaylist}
            playlist={sc.playlist}
            index={sc.index}
            isPlaying={sc.isPlaying}
            onSelect={selectTrack}
            reduced={reduced}
            permalink={sc.track?.permalink_url}
          />
        </div>,
        document.body,
      )}
    </section>
  );
};

export default MainV2;
