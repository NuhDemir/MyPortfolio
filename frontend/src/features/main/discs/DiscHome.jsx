import { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from "react";
 
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { Link } from "react-router-dom";
import gsap from "gsap";
import { CustomEase } from "gsap/CustomEase";
import { useTheme } from "@core";
import { onFirstInteraction } from "@core/utils/whenIdle.js";
import { useSoundCloudCore } from "@shared";
import { useSoundCloudAudioPort } from "../room/application/audioPort.js";
import { hasWebGL } from "../v3/hooks.js";
import { findTrackIndexByQuery, placeholderTracks, toDiscTrack } from "./domain/trackInfo.js";
import { prefetchArtwork } from "@shared/editorial/imageStore.js";
import { usePalette } from "@shared/editorial/usePalette.js";
import { useDiscScroll } from "./application/useDiscScroll.js";
import { useDiscKeyboard } from "./application/useDiscKeyboard.js";
import DiscPoster from "./ui/DiscPoster.jsx";
import DiscAmbience from "./ui/DiscAmbience.jsx";
import DiscMeta from "./ui/DiscMeta.jsx";
import DiscNav from "./ui/DiscNav.jsx";
import DiscPlayer from "./ui/DiscPlayer.jsx";
import DiscIndex from "./ui/DiscIndex.jsx";
import {
  EditorialCursor,
  FirstVisitHint,
  MagneticWrap,
  OdometerCounter,
  ShortcutsModal,
} from "./ui/DiscExtras.jsx";
import { ChevronLeft, ChevronRight, CloseIcon, DiscIcon, ExternalIcon, PlayIcon, RefreshIcon } from "./ui/icons.jsx";
import { LineReveal } from "@shared/editorial/LineReveal.jsx";
import { EASE_OUT } from "@shared/editorial/motionTokens.js";
import "@shared/editorial/editorial.css";
import "./DiscHome.css";

const DiscScene = lazy(() => import("./scene/DiscScene.jsx"));

gsap.registerPlugin(CustomEase);
const FLIGHT = CustomEase.create("discFlight", "M0,0 C0.62,0 0.18,1 1,1");

const BASE_TITLE = "Nuh Demir | Portfolio";
const SOUNDCLOUD_PROFILE = "https://soundcloud.com/nuh-demir-210070335/sets/playlist";
const ONBOARD_KEY = "nd_disc_onboard_seen_v1";

/**
 * DiscHome — composition root of the editorial 3D disc homepage.
 * Uses `useSoundCloudCore()` (isolated from PLAY_PROGRESS) so playback ticks
 * never re-render the homepage tree or the WebGL scene.
 */
const DiscHome = ({ onIsPlayingChange }) => {
  const sc = useSoundCloudCore();
  const { theme, toggleTheme } = useTheme();
  const night = theme === "dark";
  const reduced = !!useReducedMotion();
  const { commands } = useSoundCloudAudioPort(sc, { reduced });
  const [sceneReady, setSceneReady] = useState(false);
  const [webglLost, setWebglLost] = useState(false);

  const { requestLoad, reloadPlaylist } = sc;
  const [touched, setTouched] = useState(false);
  useEffect(() => onFirstInteraction(() => {
    setTouched(true);
    requestLoad?.();
  }), [requestLoad]);

  /* ── Tracks ───────────────────────────────────────────────────────────── */
  const loading = sc.playlist.length === 0;
  const tracks = useMemo(
    () => (loading ? placeholderTracks() : sc.playlist.map(toDiscTrack)),
    [loading, sc.playlist],
  );
  const unhydrated = !loading && tracks.some((t) => !t.hydrated);
  useEffect(() => {
    if (!unhydrated || !reloadPlaylist) return undefined;
    let n = 0;
    const id = setInterval(() => {
      n += 1;
      reloadPlaylist();
      if (n > 8) clearInterval(id);
    }, 3000);
    return () => clearInterval(id);
  }, [unhydrated, reloadPlaylist]);

  /* ── Focus, Index, Shortcuts, Onboarding & Hover Cursor ───────────────── */
  const [focused, setFocused] = useState(null);
  const focusedRef = useRef(null);
  focusedRef.current = focused;
  const [indexOpen, setIndexOpen] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [hoveredDisc, setHoveredDisc] = useState(null);
  // Sahne ilk etkileşimde (ya da parça bağlantısıyla gelince) kurulur
  const wantsScene = touched || focused != null;
  const showFallback = wantsScene && (webglLost || !hasWebGL());
  const [showOnboard, setShowOnboard] = useState(() => {
    if (typeof window === "undefined") return false;
    try { return !window.localStorage.getItem(ONBOARD_KEY); } catch { return false; }
  });

  const dismissOnboard = useCallback(() => {
    setShowOnboard(false);
    try { window.localStorage.setItem(ONBOARD_KEY, "1"); } catch { /* ignore */ }
  }, []);

  const unfocus = useCallback(() => setFocused(null), []);
  const scroll = useDiscScroll({
    count: tracks.length,
    reduced,
    onIntent: () => {
      dismissOnboard();
      if (focusedRef.current != null) unfocus();
    },
  });
  const { goTo, setLocked, position, velocity, centered } = scroll;

  useEffect(() => {
    setLocked(focused != null || indexOpen || shortcutsOpen);
  }, [focused, indexOpen, shortcutsOpen, setLocked]);

  /** Choose a disc: fly it to the platter, lock index sync, and start playback. */
  const select = useCallback((i) => {
    dismissOnboard();
    if (loading) { requestLoad?.(); return; }
    const target = ((i % tracks.length) + tracks.length) % tracks.length;
    goTo(target);
    setFocused(target);
    setIndexOpen(false);
    if (target === sc.index && sc.track) {
      if (!sc.isPlaying) commands.toggle();
      return;
    }
    commands.skip(target, { autoPlay: true });
  }, [dismissOnboard, loading, requestLoad, tracks.length, goTo, sc.index, sc.track, sc.isPlaying, commands]);

  // Deep-link support (`/?track=apple`) & initial wheel sync once playlist loads.
  const firstSync = useRef(true);
  useEffect(() => {
    if (loading) return;
    if (firstSync.current) {
      firstSync.current = false;
      const param = new URLSearchParams(window.location.search).get("track");
      const linkedIdx = findTrackIndexByQuery(tracks, param);
      if (linkedIdx >= 0) {
        goTo(linkedIdx, { immediate: true });
        setFocused(linkedIdx);
        commands.skip(linkedIdx, { autoPlay: false });
        return;
      }
      goTo(sc.index, { immediate: true });
      return;
    }
    if (focusedRef.current != null && focusedRef.current !== sc.index) {
      setFocused(sc.index);
      goTo(sc.index);
    }
  }, [sc.index, loading, tracks, goTo, commands]);

  // Keep `?track=` query parameter cleanly synced in focus mode without polluting history.
  useEffect(() => {
    if (loading || typeof window === "undefined") return;
    const url = new URL(window.location.href);
    if (focused != null && tracks[focused]?.slug) {
      url.searchParams.set("track", tracks[focused].slug);
    } else {
      url.searchParams.delete("track");
    }
    window.history.replaceState(null, "", url.pathname + url.search + url.hash);
  }, [focused, loading, tracks]);

  const toggle = useCallback(() => {
    dismissOnboard();
    if (!sc.isPlaying && focusedRef.current == null && !loading) {
      setFocused(sc.index);
      goTo(sc.index);
    }
    commands.toggle();
  }, [dismissOnboard, sc.isPlaying, sc.index, loading, goTo, commands]);

  const jumpToPlaying = useCallback(() => {
    if (loading) return;
    dismissOnboard();
    goTo(sc.index);
    setFocused(sc.index);
  }, [dismissOnboard, loading, goTo, sc.index]);

  const stepWheel = useCallback((dir) => {
    dismissOnboard();
    if (focusedRef.current != null) {
      if (dir > 0) commands.next(); else commands.prev();
      return;
    }
    goTo(centered + dir);
  }, [dismissOnboard, centered, goTo, commands]);

  /* ── Stage ref read by WebGL every frame (zero React re-renders) ─────── */
  const pointerRef = useRef({ x: 0, y: 0 });
  const stage = useRef({
    position,
    velocity,
    pointer: pointerRef.current,
    timeRef: sc.timeRef,
    durationRef: sc.durationRef,
    focus: { value: 0 },
    focusedIndex: null,
    hoveredIndex: null,
    playing: false,
    reduced,
    k: 1,
  });
  Object.assign(stage.current, {
    position,
    velocity,
    timeRef: sc.timeRef,
    durationRef: sc.durationRef,
    playing: sc.isPlaying,
    reduced,
    count: tracks.length,
  });

  useEffect(() => {
    if (reduced || typeof window === "undefined") return undefined;
    const onPointer = (e) => {
      pointerRef.current.x = (e.clientX / window.innerWidth) * 2 - 1;
      pointerRef.current.y = -((e.clientY / window.innerHeight) * 2 - 1);
    };
    const onLeave = () => {
      pointerRef.current.x = 0;
      pointerRef.current.y = 0;
    };
    window.addEventListener("pointermove", onPointer, { passive: true });
    window.addEventListener("pointerleave", onLeave, { passive: true });
    return () => {
      window.removeEventListener("pointermove", onPointer);
      window.removeEventListener("pointerleave", onLeave);
    };
  }, [reduced]);

  useEffect(() => {
    const s = stage.current;
    const tl = gsap.timeline();
    if (focused == null) {
      tl.to(s.focus, { value: 0, duration: reduced ? 0.25 : 1.0, ease: reduced ? "none" : FLIGHT })
        .call(() => { s.focusedIndex = null; });
    } else if (s.focusedIndex != null && s.focusedIndex !== focused && s.focus.value > 0.05) {
      tl.to(s.focus, { value: 0, duration: reduced ? 0.15 : 0.5, ease: "power2.in" })
        .call(() => { s.focusedIndex = focused; })
        .to(s.focus, { value: 1, duration: reduced ? 0.2 : 1.05, ease: reduced ? "none" : FLIGHT });
    } else {
      s.focusedIndex = focused;
      tl.to(s.focus, { value: 1, duration: reduced ? 0.25 : 1.25, ease: reduced ? "none" : FLIGHT });
    }
    return () => tl.kill();
  }, [focused, reduced]);

  /* ── Active Track, Neighbours & Palette ───────────────────────────────── */
  const shownIndex = focused ?? centered;
  const shown = tracks[Math.min(shownIndex, tracks.length - 1)] || tracks[0];
  const playing = loading ? null : tracks[sc.index] || null;
  const prevTrack = !loading && tracks.length > 1
    ? tracks[((sc.index - 1) % tracks.length + tracks.length) % tracks.length]
    : null;
  const nextTrack = !loading && tracks.length > 1
    ? tracks[(sc.index + 1) % tracks.length]
    : null;
  const palette = usePalette(shown?.art);
  const tone = focused != null ? (palette.isDark ? "dark" : "light") : night ? "dark" : "light";

  // Komşu kapakların renk analizi ziyaretçi gezinmeye başlayınca yapılır
  useEffect(() => {
    if (!touched) return;
    const near = [];
    for (let i = centered - 3; i <= centered + 3; i += 1) {
      const idx = ((i % tracks.length) + tracks.length) % tracks.length;
      if (tracks[idx]?.art) near.push(tracks[idx].art);
    }
    prefetchArtwork(near);
  }, [centered, touched, tracks]);

  // Pattern parallax follows scroll track (no React renders).
  const ambRef = useRef(null);
  useEffect(() => {
    let last = "";
    const tick = () => {
      const shift = `${(position.current * 140).toFixed(1)}px`;
      if (shift === last || !ambRef.current) return; // boştayken stil hesabı tetiklenmesin
      last = shift;
      ambRef.current.style.setProperty("--dh-shift", shift);
    };
    gsap.ticker.add(tick);
    return () => gsap.ticker.remove(tick);
  }, [position]);

  /* ── Side effects: document title, parent callback ────────────────────── */
  useEffect(() => { onIsPlayingChange?.(sc.isPlaying); }, [sc.isPlaying, onIsPlayingChange]);
  useEffect(() => {
    document.title = sc.isPlaying && sc.track?.title ? `♪ ${sc.track.title} — Nuh Demir` : BASE_TITLE;
    return () => { document.title = BASE_TITLE; };
  }, [sc.isPlaying, sc.track?.title]);

  /* ── Keyboard ─────────────────────────────────────────────────────────── */
  useDiscKeyboard({
    indexOpen,
    shortcutsOpen,
    closeIndex: () => setIndexOpen(false),
    openIndex: () => setIndexOpen((v) => !v),
    toggleShortcuts: () => setShortcutsOpen((v) => !v),
    closeShortcuts: () => setShortcutsOpen(false),
    step: stepWheel,
    selectCentered: () => select(centered),
    toggle,
    unfocus,
    toggleMute: commands.toggleMute,
    toggleShuffle: commands.toggleShuffle,
    cycleRepeat: commands.cycleRepeat,
    jumpPlaying: jumpToPlaying,
  });

  const handleToggleTheme = useCallback((el) => {
    toggleTheme(reduced ? null : el);
  }, [reduced, toggleTheme]);

  const cursorLabel = useMemo(() => {
    if (hoveredDisc == null || indexOpen || shortcutsOpen) return "";
    if (focused === hoveredDisc) return sc.isPlaying ? "DURAKLAT" : "ÇAL";
    return hoveredDisc === centered ? "DİNLE" : "ODAKLA";
  }, [hoveredDisc, indexOpen, shortcutsOpen, focused, sc.isPlaying, centered]);

  const showReturnPill = !loading && sc.isPlaying && playing && focused == null && centered !== sc.index;
  const style = {
    "--dh-accent": palette.accent,
    "--dh-deep": palette.deep,
    "--dh-soft": palette.soft,
    "--dh-base": palette.base,
  };

  return (
    <section
      className={`dh ${touched ? "is-touched" : ""} tone-${tone} ${night ? "is-night" : "is-day"} ${focused != null ? "is-focus" : "is-browse"} ${loading ? "is-loading" : ""}`}
      style={style}
      aria-label="Nuh Demir — müzik ve yazılım"
    >
      <DiscAmbience ref={ambRef} artUrl={shown?.art || null} focused={focused != null} reduced={reduced} />

      {/* Virtual scroll track (Lenis) — the stage stays pinned inside it */}
      <div className="dh-scroller" ref={scroll.wrapperRef}>
        <div className="dh-track" ref={scroll.contentRef} style={{ height: `calc(100dvh + ${scroll.trackHeight}px)` }}>
          <div className="dh-stage">
            {!sceneReady && !showFallback && (
              <DiscPoster tracks={tracks} centered={centered} onSelect={select} />
            )}
            {wantsScene && !showFallback && (
              <Suspense fallback={null}>
                <DiscScene
                  tracks={tracks}
                  centered={centered}
                  stage={stage}
                  accent={palette.accent}
                  deep={palette.deep}
                  onSelect={select}
                  onHoverChange={setHoveredDisc}
                  onContextLost={setWebglLost}
                  onReady={setSceneReady}
                  active
                />
              </Suspense>
            )}
            {wantsScene && showFallback && (
              <button
                type="button"
                className="dh-fallback"
                onClick={() => select(centered)}
                aria-label={`${shown.title} — çal`}
              >
                <span
                  className={`dh-fallback__disc ${sc.isPlaying && focused != null ? "is-spinning" : ""}`}
                  style={shown.art ? { backgroundImage: `url(${shown.art})` } : undefined}
                />
              </button>
            )}
          </div>
        </div>
      </div>

      {/* ── DOM layers ───────────────────────────────────────────────────── */}
      <DiscNav
        night={night}
        onToggleTheme={handleToggleTheme}
        onOpenIndex={() => setIndexOpen(true)}
        onOpenShortcuts={() => setShortcutsOpen(true)}
        indexOpen={indexOpen}
        reduced={reduced}
      />

      {/* Browse side arrows for non-scroll / mouse discovery */}
      <AnimatePresence>
        {focused == null && !loading && (
          <>
            <motion.button
              type="button"
              className="dh-side-arrow is-prev"
              onClick={() => stepWheel(-1)}
              aria-label="Önceki plak"
              initial={{ opacity: 0, x: -12 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -12 }}
              transition={{ duration: 0.35, ease: EASE_OUT }}
            >
              <ChevronLeft size={20} />
            </motion.button>
            <motion.button
              type="button"
              className="dh-side-arrow is-next"
              onClick={() => stepWheel(1)}
              aria-label="Sonraki plak"
              initial={{ opacity: 0, x: 12 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 12 }}
              transition={{ duration: 0.35, ease: EASE_OUT }}
            >
              <ChevronRight size={20} />
            </motion.button>
          </>
        )}
      </AnimatePresence>

      {/* Close (focus mode) */}
      <AnimatePresence>
        {focused != null && (
          <motion.button
            type="button"
            className="dh-close"
            onClick={unfocus}
            aria-label="Plağı geri koy (Esc)"
            title="Plağı geri koy (Esc)"
            initial={{ opacity: 0, scale: 0.6 }}
            animate={{ opacity: 1, scale: 1, transition: { delay: reduced ? 0 : 0.4, duration: 0.38, ease: EASE_OUT } }}
            exit={{ opacity: 0, scale: 0.6, transition: { duration: 0.2 } }}
          >
            <CloseIcon size={18} />
          </motion.button>
        )}
      </AnimatePresence>

      {shown && (
        <DiscMeta
          track={shown}
          reduced={reduced}
          focused={focused != null}
          isTrackPlaying={!loading && sc.isPlaying && shownIndex === sc.index}
        />
      )}

      <OdometerCounter
        current={shownIndex}
        total={tracks.length}
        playingIndex={loading ? -1 : sc.index}
        isPlaying={sc.isPlaying}
        tracks={tracks}
        onJump={(i) => { dismissOnboard(); if (focused != null) select(i); else goTo(i); }}
        reduced={reduced}
      />

      {/* Return-to-playing pill when browsing away from active track */}
      <AnimatePresence>
        {showReturnPill && (
          <motion.button
            type="button"
            className="dh-playing-pill"
            onClick={jumpToPlaying}
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.35, ease: EASE_OUT }}
          >
            <DiscIcon size={14} className="dh-playing-pill__spin" />
            <span>Şu an çalıyor: <strong>{playing.title}</strong></span>
            <span className="dh-playing-pill__go">Plağa git →</span>
          </motion.button>
        )}
      </AnimatePresence>

      {/* Portfolio identity intro (browse) */}
      <AnimatePresence>
        {focused == null && (
          <motion.aside
            className="dh-intro"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1, transition: { delay: reduced ? 0 : 0.65 } }}
            exit={{ opacity: 0, transition: { duration: 0.25 } }}
          >
            <span className="dh-status">
              <i className="dh-status__dot" aria-hidden="true" />
              Projeler için müsait · İstanbul
            </span>
            <p className="dh-eyebrow">Software Developer &amp; Musician</p>
            <p className="dh-intro__name"><LineReveal reduced={reduced} delay={0.75}>Nuh Demir</LineReveal></p>
            <p className="dh-intro__lede">Kod yazıyorum, müzik yapıyorum. Plakları kaydır, birini seç, dinle.</p>
            <div className="dh-intro__links">
              <Link to="/projects">Projeler</Link>
              <Link to="/hakkimda">Hakkımda</Link>
              <Link to="/iletisim">İletişim</Link>
            </div>
          </motion.aside>
        )}
      </AnimatePresence>

      {/* Dual-identity persistent studio pill in focus mode so recruiters can jump straight to work */}
      <AnimatePresence>
        {focused != null && (
          <motion.div
            className="dh-work-dock"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0, transition: { delay: reduced ? 0 : 0.45, duration: 0.45, ease: EASE_OUT } }}
            exit={{ opacity: 0, y: 10, transition: { duration: 0.2 } }}
          >
            <span className="dh-work-dock__dot" aria-hidden="true" />
            <span className="dh-work-dock__label">Yazılım &amp; İşler</span>
            <Link to="/projects">Projeler</Link>
            <Link to="/hakkimda">Hakkımda</Link>
            <Link to="/iletisim">İletişim</Link>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Primary CTA + Offline/Error Recovery (browse) */}
      <AnimatePresence>
        {focused == null && (
          <motion.div
            className="dh-cta"
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0, transition: { delay: reduced ? 0 : 0.5, duration: 0.65, ease: EASE_OUT } }}
            exit={{ opacity: 0, y: 10, transition: { duration: 0.2 } }}
          >
            {loading && sc.loadError ? (
              <div className="dh-offline">
                <p className="dh-offline__msg">SoundCloud bağlantısı zaman aşımına uğradı.</p>
                <div className="dh-offline__actions">
                  <button type="button" className="dh-offline__btn" onClick={sc.retryLoad}>
                    <RefreshIcon size={14} />
                    <span>Yeniden Dene</span>
                  </button>
                  <a className="dh-offline__btn is-ghost" href={SOUNDCLOUD_PROFILE} target="_blank" rel="noreferrer">
                    <ExternalIcon size={14} />
                    <span>SoundCloud&apos;da Aç</span>
                  </a>
                </div>
              </div>
            ) : (
              <>
                <MagneticWrap disabled={reduced || loading}>
                  <button type="button" className="dh-cta__btn" onClick={() => select(centered)} disabled={loading}>
                    <PlayIcon size={18} />
                    <span>
                      {loading
                        ? "Plaklar diziliyor"
                        : playing && sc.isPlaying && centered === sc.index
                          ? "Plağa dön"
                          : "Dinle"}
                    </span>
                  </button>
                </MagneticWrap>
                <span className="dh-cta__hint">
                  {loading ? "SoundCloud bağlanıyor…" : "Kaydır · Sürükle · Tıkla · Enter"}
                </span>
              </>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      <FirstVisitHint visible={showOnboard && focused == null && !loading} onDismiss={dismissOnboard} reduced={reduced} />

      <DiscPlayer
        track={playing}
        prevTrack={prevTrack}
        nextTrack={nextTrack}
        isPlaying={sc.isPlaying}
        pending={commands.isPending() && !sc.ready}
        buffering={sc.buffering}
        volume={sc.volume}
        muted={sc.muted}
        shuffle={sc.shuffle}
        repeat={sc.repeat}
        focused={focused != null}
        reduced={reduced}
        onToggle={toggle}
        onPrev={commands.prev}
        onNext={commands.next}
        onSeekFraction={commands.seekFraction}
        onSeekBy={commands.seekBy}
        onVolume={commands.setVolume}
        onMute={commands.toggleMute}
        onToggleShuffle={commands.toggleShuffle}
        onCycleRepeat={commands.cycleRepeat}
        onOpenIndex={() => setIndexOpen(true)}
        onFocusPlaying={jumpToPlaying}
        onOpenShortcuts={() => setShortcutsOpen(true)}
      />

      <DiscIndex
        open={indexOpen}
        tracks={tracks}
        playingIndex={loading ? -1 : sc.index}
        isPlaying={sc.isPlaying}
        onSelect={select}
        onClose={() => setIndexOpen(false)}
        reduced={reduced}
      />

      <ShortcutsModal open={shortcutsOpen} onClose={() => setShortcutsOpen(false)} reduced={reduced} />
      <EditorialCursor label={cursorLabel} reduced={reduced} />
    </section>
  );
};

export default DiscHome;
