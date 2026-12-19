import { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Link } from "react-router-dom";
import gsap from "gsap";
import { CustomEase } from "gsap/CustomEase";
import { useTheme } from "@core";
import { useSoundCloud } from "@shared";
import { useSoundCloudAudioPort } from "../room/application/audioPort.js";
import { hasWebGL } from "../v3/hooks.js";
import { placeholderTracks, toDiscTrack } from "./domain/trackInfo.js";
import { prefetchArtwork } from "@shared/editorial/imageStore.js";
import { usePalette } from "@shared/editorial/usePalette.js";
import { useDiscScroll } from "./application/useDiscScroll.js";
import { useDiscKeyboard } from "./application/useDiscKeyboard.js";
import DiscAmbience from "./ui/DiscAmbience.jsx";
import DiscMeta from "./ui/DiscMeta.jsx";
import DiscNav from "./ui/DiscNav.jsx";
import DiscPlayer from "./ui/DiscPlayer.jsx";
import DiscIndex from "./ui/DiscIndex.jsx";
import { CloseIcon, PlayIcon } from "./ui/icons.jsx";
import { LineReveal } from "@shared/editorial/LineReveal.jsx";
import { EASE_OUT } from "@shared/editorial/motionTokens.js";
import "@shared/editorial/editorial.css";
import "./DiscHome.css";

const DiscScene = lazy(() => import("./scene/DiscScene.jsx"));

gsap.registerPlugin(CustomEase);
// The flight curve: a held start, a fast middle, a long soft landing.
const FLIGHT = CustomEase.create("discFlight", "M0,0 C0.62,0 0.18,1 1,1");

const BASE_TITLE = "Nuh Demir | Portfolio";

/**
 * DiscHome — composition root of the homepage. Wires SoundCloud (through the
 * AudioPort), theme and router into: the scroll track, the WebGL discs and the
 * DOM layers. Every child is a pure view of the state assembled here.
 */
const DiscHome = ({ onIsPlayingChange }) => {
  const sc = useSoundCloud();
  const { theme, toggleTheme } = useTheme();
  const night = theme === "dark";
  const reduced = !!useReducedMotion();
  const { commands } = useSoundCloudAudioPort(sc, { reduced });
  const [webgl] = useState(() => typeof window !== "undefined" && hasWebGL());

  // The homepage is about the music: boot the widget right away.
  const { requestLoad, reloadPlaylist } = sc;
  useEffect(() => { requestLoad?.(); }, [requestLoad]);

  /* ── Tracks ───────────────────────────────────────────────────────────── */
  const loading = sc.playlist.length === 0;
  const tracks = useMemo(
    () => (loading ? placeholderTracks() : sc.playlist.map(toDiscTrack)),
    [loading, sc.playlist],
  );
  // Long playlists arrive half-empty; re-read until every sound has a title.
  const unhydrated = !loading && tracks.some((t) => !t.hydrated);
  useEffect(() => {
    if (!unhydrated || !reloadPlaylist) return undefined;
    let n = 0;
    const id = setInterval(() => { n += 1; reloadPlaylist(); if (n > 10) clearInterval(id); }, 2500);
    return () => clearInterval(id);
  }, [unhydrated, reloadPlaylist]);

  /* ── Focus (the chosen disc on the platter) ───────────────────────────── */
  const [focused, setFocused] = useState(null);
  const focusedRef = useRef(null);
  focusedRef.current = focused;
  const [indexOpen, setIndexOpen] = useState(false);

  const unfocus = useCallback(() => setFocused(null), []);
  const scroll = useDiscScroll({
    count: tracks.length,
    reduced,
    onIntent: () => { if (focusedRef.current != null) unfocus(); },
  });
  const { goTo, setLocked, position, centered } = scroll;

  useEffect(() => { setLocked(focused != null || indexOpen); }, [focused, indexOpen, setLocked]);

  /** Choose a disc: fly it to the middle, start it, park the rest. */
  const select = useCallback((i) => {
    if (loading) { requestLoad?.(); return; }
    goTo(i);
    setFocused(i);
    setIndexOpen(false);
    if (i === sc.index && sc.track) { if (!sc.isPlaying) commands.toggle(); return; }
    commands.skip(i);
  }, [loading, requestLoad, goTo, sc.index, sc.track, sc.isPlaying, commands]);

  // Follow the player (next / prev / auto-advance) while a disc is focused.
  const firstSync = useRef(true);
  useEffect(() => {
    if (loading) return;
    if (firstSync.current) { firstSync.current = false; goTo(sc.index, { immediate: true }); return; }
    if (focusedRef.current != null && focusedRef.current !== sc.index) {
      setFocused(sc.index);
      goTo(sc.index);
    }
  }, [sc.index, loading, goTo]);

  const toggle = useCallback(() => {
    // Pressing play from the bar also puts the current disc on the platter.
    if (!sc.isPlaying && focusedRef.current == null && !loading) { setFocused(sc.index); goTo(sc.index); }
    commands.toggle();
  }, [sc.isPlaying, sc.index, loading, goTo, commands]);

  /* ── Stage ref read by the WebGL scene every frame ────────────────────── */
  const stage = useRef({ position, focus: { value: 0 }, focusedIndex: null, playing: false, reduced, k: 1 });
  Object.assign(stage.current, { position, playing: sc.isPlaying, reduced, count: tracks.length });
  useEffect(() => {
    const s = stage.current;
    const tl = gsap.timeline();
    if (focused == null) {
      tl.to(s.focus, { value: 0, duration: reduced ? 0.25 : 1.05, ease: reduced ? "none" : FLIGHT })
        .call(() => { s.focusedIndex = null; });
    } else if (s.focusedIndex != null && s.focusedIndex !== focused && s.focus.value > 0.05) {
      // Swap records: the old one goes back to the row, then the new one flies in.
      tl.to(s.focus, { value: 0, duration: reduced ? 0.15 : 0.55, ease: "power2.in" })
        .call(() => { s.focusedIndex = focused; })
        .to(s.focus, { value: 1, duration: reduced ? 0.2 : 1.1, ease: reduced ? "none" : FLIGHT });
    } else {
      s.focusedIndex = focused;
      tl.to(s.focus, { value: 1, duration: reduced ? 0.25 : 1.35, ease: reduced ? "none" : FLIGHT });
    }
    return () => tl.kill();
  }, [focused, reduced]);

  /* ── What the page is "about" right now → palette / ambience ─────────── */
  const shownIndex = focused ?? centered;
  const shown = tracks[Math.min(shownIndex, tracks.length - 1)] || tracks[0];
  const playing = loading ? null : tracks[sc.index] || null;
  const palette = usePalette(shown?.art);
  const tone = focused != null ? (palette.isDark ? "dark" : "light") : night ? "dark" : "light";

  useEffect(() => {
    const near = [];
    for (let i = centered - 3; i <= centered + 3; i += 1) if (tracks[i]) near.push(tracks[i].art);
    prefetchArtwork(near);
  }, [centered, tracks]);

  // Pattern parallax follows the scroll track (no React renders).
  const ambRef = useRef(null);
  useEffect(() => {
    const tick = () => ambRef.current?.style.setProperty("--dh-shift", `${(position.current * 140).toFixed(1)}px`);
    gsap.ticker.add(tick);
    return () => gsap.ticker.remove(tick);
  }, [position]);

  /* ── Side effects: title, parent callback ─────────────────────────────── */
  useEffect(() => { onIsPlayingChange?.(sc.isPlaying); }, [sc.isPlaying, onIsPlayingChange]);
  useEffect(() => {
    document.title = sc.isPlaying && sc.track?.title ? `♪ ${sc.track.title} — Nuh Demir` : BASE_TITLE;
    return () => { document.title = BASE_TITLE; };
  }, [sc.isPlaying, sc.track?.title]);

  /* ── Keyboard ─────────────────────────────────────────────────────────── */
  useDiscKeyboard({
    indexOpen,
    closeIndex: () => setIndexOpen(false),
    openIndex: () => setIndexOpen(true),
    step: (dir) => {
      if (focusedRef.current != null) { if (dir > 0) commands.next(); else commands.prev(); return; }
      goTo(centered + dir);
    },
    selectCentered: () => select(centered),
    toggle,
    unfocus,
  });

  const style = {
    "--dh-accent": palette.accent,
    "--dh-deep": palette.deep,
    "--dh-soft": palette.soft,
    "--dh-base": palette.base,
  };

  return (
    <section
      className={`dh tone-${tone} ${night ? "is-night" : "is-day"} ${focused != null ? "is-focus" : "is-browse"} ${loading ? "is-loading" : ""}`}
      style={style}
      aria-label="Nuh Demir — müzik ve yazılım"
    >
      <DiscAmbience ref={ambRef} artUrl={focused != null ? shown?.art : null} reduced={reduced} />

      {/* Virtual scroll track (Lenis) — the stage stays pinned inside it */}
      <div className="dh-scroller" ref={scroll.wrapperRef}>
        <div className="dh-track" ref={scroll.contentRef} style={{ height: `calc(100dvh + ${scroll.trackHeight}px)` }}>
          <div className="dh-stage">
            {webgl ? (
              <Suspense fallback={null}>
                <DiscScene
                  tracks={tracks}
                  centered={centered}
                  stage={stage}
                  accent={palette.accent}
                  deep={palette.deep}
                  onSelect={select}
                  active
                />
              </Suspense>
            ) : (
              <button type="button" className="dh-fallback" onClick={() => select(centered)} aria-label={`${shown.title} — çal`}>
                <span className={`dh-fallback__disc ${sc.isPlaying && focused != null ? "is-spinning" : ""}`} style={shown.art ? { backgroundImage: `url(${shown.art})` } : undefined} />
              </button>
            )}
          </div>
        </div>
      </div>

      {/* ── DOM layers ───────────────────────────────────────────────────── */}
      <DiscNav night={night} onToggleTheme={toggleTheme} onOpenIndex={() => setIndexOpen(true)} indexOpen={indexOpen} reduced={reduced} />

      <AnimatePresence>
        {focused != null && (
          <motion.button
            type="button"
            className="dh-close"
            onClick={unfocus}
            aria-label="Plağı geri koy (Esc)"
            initial={{ opacity: 0, scale: 0.6 }}
            animate={{ opacity: 1, scale: 1, transition: { delay: reduced ? 0 : 0.5, duration: 0.4, ease: EASE_OUT } }}
            exit={{ opacity: 0, scale: 0.6, transition: { duration: 0.2 } }}
          >
            <CloseIcon size={18} />
          </motion.button>
        )}
      </AnimatePresence>

      {shown && <DiscMeta track={shown} reduced={reduced} focused={focused != null} />}

      <div className="dh-counter" aria-hidden="true">
        <span className="dh-counter__num">{String(Math.min(shownIndex, tracks.length - 1) + 1).padStart(2, "0")}</span>
        <span className="dh-counter__sep">/</span>
        <span className="dh-counter__tot">{String(tracks.length).padStart(2, "0")}</span>
      </div>

      <AnimatePresence>
        {focused == null && (
          <motion.aside
            className="dh-intro"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1, transition: { delay: reduced ? 0 : 0.8 } }}
            exit={{ opacity: 0, transition: { duration: 0.25 } }}
          >
            <p className="dh-eyebrow">Software Developer &amp; Musician</p>
            <p className="dh-intro__name"><LineReveal reduced={reduced} delay={0.9}>Nuh Demir</LineReveal></p>
            <p className="dh-intro__lede">Kod yazıyorum, müzik yapıyorum. Plakları kaydır, birini seç, dinle.</p>
            <div className="dh-intro__links">
              <Link to="/projects">Projeler</Link>
              <Link to="/hakkimda">Hakkımda</Link>
            </div>
          </motion.aside>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {focused == null && (
          <motion.div
            className="dh-cta"
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0, transition: { delay: reduced ? 0 : 0.6, duration: 0.7, ease: EASE_OUT } }}
            exit={{ opacity: 0, y: 10, transition: { duration: 0.2 } }}
          >
            <button type="button" className="dh-cta__btn" onClick={() => select(centered)} disabled={loading}>
              <PlayIcon size={18} />
              <span>{loading ? "Plaklar diziliyor" : playing && sc.isPlaying && centered === sc.index ? "Plağa dön" : "Dinle"}</span>
            </button>
            <span className="dh-cta__hint">{loading ? "SoundCloud bağlanıyor…" : "Kaydır · Tıkla · Enter"}</span>
          </motion.div>
        )}
      </AnimatePresence>

      <DiscPlayer
        track={playing}
        isPlaying={sc.isPlaying}
        pending={commands.isPending() && !sc.ready}
        currentTime={sc.currentTime}
        duration={sc.duration}
        volume={sc.volume}
        muted={sc.muted}
        focused={focused != null}
        reduced={reduced}
        onToggle={toggle}
        onPrev={commands.prev}
        onNext={commands.next}
        onSeekFraction={commands.seekFraction}
        onSeekBy={commands.seekBy}
        onVolume={commands.setVolume}
        onMute={commands.toggleMute}
        onOpenIndex={() => setIndexOpen(true)}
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
    </section>
  );
};

export default DiscHome;
