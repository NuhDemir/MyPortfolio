import { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Link, useNavigate } from "react-router-dom";
import { useReducedMotion } from "framer-motion";
import { useTheme } from "@core";
import { useSoundCloud, useDominantColor } from "@shared";
import Title from "../components/Main/Title.jsx";
import Subtitle from "../components/Main/Subtitle.jsx";
import ScenePoster from "./ScenePoster.jsx";
import PlayerDock from "./PlayerDock.jsx";
import { PlaylistSheet, ShortcutsPanel } from "./Sheets.jsx";
import { hasWebGL, useActiveInView, usePlayerShortcuts } from "./hooks.js";
import {
  ArrowIcon, GithubIcon, YoutubeIcon, LinkedinIcon, InstagramIcon, DocIcon,
} from "./icons/DoodleIcons.jsx";
import "./MainV3.css";

const Scene = lazy(() => import("./scene/Scene.jsx"));

const SOUNDCLOUD_URL = "https://soundcloud.com/nuh-demir-210070335/sets/playlist";

const SOCIALS = [
  { Icon: GithubIcon, href: "https://github.com/NuhDemir", label: "GitHub" },
  { Icon: YoutubeIcon, href: "https://www.youtube.com/@Yaz%C4%B1l%C4%B1mK%C4%B1raathanesi", label: "YouTube" },
  { Icon: LinkedinIcon, href: "https://www.linkedin.com/in/nuh-demir-69b737261/", label: "LinkedIn" },
  { Icon: InstagramIcon, href: "https://www.instagram.com/yazilimkiraathanesi/", label: "Instagram" },
  { Icon: DocIcon, href: "/cv.pdf", label: "CV (PDF)" },
];

/**
 * MainV3 — "Naive 3D Hi-Fi Diorama" homepage hero.
 * Pure consumer of <SoundCloudProvider>; the widget/iframe architecture is untouched.
 */
const MainV3 = ({ onIsPlayingChange }) => {
  const sc = useSoundCloud();
  const {
    isPlaying, currentTime, duration, track, playlist, index,
    volume, muted, ready, widgetRef, next, prev, skip, setVolume, setMuted,
  } = sc;

  const { theme, toggleTheme } = useTheme();
  const navigate = useNavigate();
  const reduced = !!useReducedMotion();
  const glowColor = useDominantColor(track?.artwork_url || null);

  const stageRef = useRef(null);
  const active = useActiveInView(stageRef);
  const [webgl] = useState(() => typeof window !== "undefined" && hasWebGL());
  const [playlistOpen, setPlaylistOpen] = useState(false);
  const [keysOpen, setKeysOpen] = useState(false);
  const [pending, setPending] = useState(false);

  /* ── Live values read by the 3D scene every frame (no re-render) ── */
  const live = useRef({
    isPlaying: false, progress: 0, volume: 0.7, muted: false,
    beat: 0, energy: 0, locked: false, reduced, skipIntro: false,
  });
  useEffect(() => {
    Object.assign(live.current, {
      isPlaying,
      progress: duration > 0 ? currentTime / duration : 0,
      volume,
      muted,
      reduced,
    });
  });

  useEffect(() => { onIsPlayingChange?.(isPlaying); }, [isPlaying, onIsPlayingChange]);

  /* ── Play requested before the widget is ready → play as soon as it is ── */
  const [offline, setOffline] = useState(false);
  useEffect(() => {
    if (ready && pending) {
      widgetRef.current?.play();
      setPending(false);
    }
    if (ready) setOffline(false);
  }, [ready, pending, widgetRef]);

  // Widget never became ready (blocked by an extension, network, region…).
  useEffect(() => {
    if (ready) return undefined;
    const id = setTimeout(() => setOffline(true), pending ? 9000 : 15000);
    return () => clearTimeout(id);
  }, [ready, pending]);

  /* ── Now playing in the tab title ── */
  useEffect(() => {
    const base = "Nuh Demir | Portfolio";
    document.title = isPlaying && track?.title ? `♪ ${track.title} — Nuh Demir` : base;
    return () => { document.title = base; };
  }, [isPlaying, track?.title]);

  /* ── Stable actions (latest values via ref) ── */
  const latest = useRef(null);
  latest.current = { sc, isPlaying, duration, currentTime, ready, muted, volume };

  const actions = useMemo(() => {
    const L = () => latest.current;
    const doToggle = () => {
      navigator.vibrate?.(8); // subtle haptic tick on supporting phones
      if (!L().ready) { setPending((p) => !p); return; }
      L().sc.toggle();
    };
    const seekTo = (sec, { play = false } = {}) => {
      const { sc: s, duration: d, isPlaying: playing } = L();
      const w = s.widgetRef.current;
      if (!w || !d) return;
      w.seekTo(Math.max(0, Math.min(d - 0.5, sec)) * 1000);
      if (play && !playing) w.play();
    };
    return {
      toggle: doToggle,
      next: () => L().sc.next(),
      prev: () => L().sc.prev(),
      seekFraction: (f, opts) => seekTo(f * L().duration, opts),
      seekBy: (delta) => seekTo(L().currentTime + delta),
      setVolume: (v) => L().sc.setVolume(v),
      toggleMute: () => L().sc.setMuted(!L().muted),
      openPlaylist: () => setPlaylistOpen(true),
      navigate: (href) => navigate(href),
      toggleTheme: () => toggleTheme(),
    };
  }, [navigate, toggleTheme]);

  const closePlaylist = useCallback(() => setPlaylistOpen(false), []);
  const closeKeys = useCallback(() => setKeysOpen(false), []);
  const selectTrack = useCallback((i) => {
    if (latest.current.ready) skip(i);
    setPlaylistOpen(false);
  }, [skip]);

  /* ── Overworld-style sound pill ── */
  const soundOn = isPlaying && !muted;
  const onSoundPill = () => {
    if (!isPlaying) {
      if (muted) setMuted(false);
      actions.toggle();
    } else {
      setMuted(!muted);
    }
  };

  /* ── Keyboard ── */
  const shortcuts = useMemo(() => ({
    toggle: actions.toggle,
    seekBy: actions.seekBy,
    next: actions.next,
    prev: actions.prev,
    mute: actions.toggleMute,
    playlist: () => setPlaylistOpen((o) => !o),
    help: () => setKeysOpen((o) => !o),
    escape: () => { setPlaylistOpen(false); setKeysOpen(false); },
  }), [actions]);
  usePlayerShortcuts(shortcuts, !playlistOpen && !keysOpen);

  const total = playlist.length;
  const statusText = offline
    ? "SoundCloud'a ulaşılamadı"
    : pending
      ? "Bağlanıyor…"
      : isPlaying
        ? "Şimdi çalıyor"
        : ready ? "Plak hazır" : "SoundCloud";

  return (
    <section className={`mn3 ${isPlaying ? "is-playing" : ""}`} aria-labelledby="mn3-heading">
      <div className="mn3__glow" style={{ "--glow-color": glowColor }} aria-hidden="true" />

      <div className="mn3__hero">
        <div className="mn3__intro">
          <p className={`mn3__eyebrow ${offline ? "is-offline" : ""}`} role="status">
            <span className="mn3__status-dot" aria-hidden="true" />
            <span>{statusText}</span>
            {offline ? (
              <a className="mn3__eyebrow-link" href={SOUNDCLOUD_URL} target="_blank" rel="noopener noreferrer">Orada dinle ↗</a>
            ) : total > 0 && <span className="mn3__eyebrow-meta">· {total} parça</span>}
          </p>

          <div id="mn3-heading" className="mn3__title-wrap">
            <Title />
          </div>
          <Subtitle />

          <p className="mn3__lede">Kod yazarım, müzik yaparım. Plağı başlat, odayı keşfet.</p>

          <div className="mn3__ctas">
            <Link to="/projects" className="mn3-cta mn3-cta--primary">
              Projeleri keşfet <ArrowIcon size={18} />
            </Link>
            <Link to="/hakkimda" className="mn3-cta">Hakkımda</Link>
          </div>

          <nav className="mn3__social" aria-label="Sosyal medya">
            {SOCIALS.map(({ Icon, href, label }) => (
              <a key={label} href={href} target="_blank" rel="noopener noreferrer" className="mn3__social-link" aria-label={label} title={label}>
                <Icon size={20} />
              </a>
            ))}
          </nav>
        </div>

        <div className="mn3__stage" ref={stageRef}>
          <button
            type="button"
            className={`mn3-sound ${soundOn ? "is-on" : ""}`}
            onClick={onSoundPill}
            aria-pressed={soundOn}
            aria-label={soundOn ? "Sesi kapat" : "Sesi aç ve çal"}
          >
            <span className="mn3-sound__bars" aria-hidden="true"><span /><span /><span /><span /></span>
            <span>SES {soundOn ? "AÇIK" : "KAPALI"}</span>
          </button>

          <div className="mn3__canvas-wrap">
            {webgl ? (
              <Suspense fallback={<ScenePoster artworkUrl={track?.artwork_url} isPlaying={isPlaying} />}>
                <Scene
                  active={active}
                  theme={theme}
                  isPlaying={isPlaying}
                  artworkUrl={track?.artwork_url}
                  trackCount={total}
                  index={index}
                  live={live}
                  actions={actions}
                  playlistLabel="Parça listesi"
                />
              </Suspense>
            ) : (
              <ScenePoster artworkUrl={track?.artwork_url} isPlaying={isPlaying} />
            )}
          </div>

          <div className="mn3__grain" aria-hidden="true" />
          <div className="mn3__vignette" aria-hidden="true" />

          <p className="mn3__hint">
            {webgl
              ? <>Sürükle: döndür · Plağa dokun: çal · İğneyi sürükle: sar · <kbd>?</kbd> kısayollar</>
              : <>Plağı başlatmak için alttaki çaları kullan</>}
          </p>
        </div>
      </div>

      {/* Portalled: the page-transition wrapper uses will-change:transform,
          which would otherwise become the containing block for position:fixed. */}
      {createPortal(
      <div className="mn3-portal">
      <PlayerDock
        isPlaying={isPlaying}
        pending={pending && !ready}
        track={track}
        currentTime={currentTime}
        duration={duration}
        volume={volume}
        muted={muted}
        reduced={reduced}
        onToggle={actions.toggle}
        onPrev={prev}
        onNext={next}
        onSeekFraction={actions.seekFraction}
        onSeekBy={actions.seekBy}
        onVolume={setVolume}
        onMute={actions.toggleMute}
        onOpenPlaylist={() => setPlaylistOpen(true)}
        onOpenShortcuts={() => setKeysOpen(true)}
        playlistOpen={playlistOpen}
      />

      <PlaylistSheet
        open={playlistOpen}
        onClose={closePlaylist}
        playlist={playlist}
        index={index}
        isPlaying={isPlaying}
        onSelect={selectTrack}
        reduced={reduced}
        permalink={track?.permalink_url || SOUNDCLOUD_URL}
      />
      <ShortcutsPanel open={keysOpen} onClose={closeKeys} reduced={reduced} />
      </div>,
      document.body,
      )}
    </section>
  );
};

export default MainV3;
