import { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, useReducedMotion } from "framer-motion";
import { useTheme } from "@core";
import { useSoundCloud } from "@shared";
import { hasWebGL, useActiveInView } from "../v3/hooks.js";
import ScenePoster from "../v3/ScenePoster.jsx";
import PlayerDock from "../v3/PlayerDock.jsx";
import { ShortcutsPanel } from "../v3/Sheets.jsx";
import { useSoundCloudAudioPort } from "./application/audioPort.js";
import { useContent } from "./application/contentPorts.js";
import { roomActions, useRoomStore } from "./application/roomStore.js";
import { getInteractable } from "./domain/interactables.js";
import { PANELS } from "./ui/panels/registry.js";
import { IntroCard, MiniHeader, InteractPrompt, ControlsHint, TourBar, Joystick } from "./ui/HUD.jsx";
import { useRoomKeyboard, ROOM_KEYS } from "./ui/useRoomKeyboard.js";
import Gate from "./ui/Gate.jsx";
import HudControls from "./ui/HudControls.jsx";
import "../v3/MainV3.css";
import "./room.css";

const RoomCanvas = lazy(() => import("./scene/RoomCanvas.jsx"));

const useCoarsePointer = () => {
  const [coarse, setCoarse] = useState(() => typeof window !== "undefined" && window.matchMedia("(pointer: coarse)").matches);
  useEffect(() => {
    const mq = window.matchMedia("(pointer: coarse)");
    const on = () => setCoarse(mq.matches);
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, []);
  return coarse;
};

/**
 * MainRoom — composition root of the walkable room homepage.
 * Wires concrete adapters (SoundCloud, content services, theme, router) into
 * the room's ports; scene and HUD only see those abstractions.
 */
const MainRoom = ({ onIsPlayingChange }) => {
  const sc = useSoundCloud();
  const { theme, toggleTheme } = useTheme();
  const reduced = !!useReducedMotion();
  const night = theme === "dark";
  const touch = useCoarsePointer();

  const { live, commands } = useSoundCloudAudioPort(sc, { reduced });
  const phase = useRoomStore((s) => s.phase);
  const focusId = useRoomStore((s) => s.focusId);
  const [keysOpen, setKeysOpen] = useState(false);

  // Content is fetched once the visitor shows intent (enter / tour), not on first paint.
  const wantsContent = phase !== "intro";
  const projects = useContent("projects", wantsContent);
  const posts = useContent("posts", wantsContent);

  const stageRef = useRef(null);
  const active = useActiveInView(stageRef);
  const [webgl] = useState(() => typeof window !== "undefined" && hasWebGL());

  useEffect(() => { onIsPlayingChange?.(sc.isPlaying); }, [sc.isPlaying, onIsPlayingChange]);

  useEffect(() => {
    const base = "Nuh Demir | Portfolio";
    document.title = sc.isPlaying && sc.track?.title ? `♪ ${sc.track.title} — Nuh Demir` : base;
    return () => { document.title = base; };
  }, [sc.isPlaying, sc.track?.title]);

  // Without WebGL there is nothing to load: skip the gate.
  useEffect(() => { if (!webgl && phase === "gate") roomActions.start(); }, [webgl, phase]);

  // Leaving the page resets the room for the next visit.
  useEffect(() => () => roomActions.close(), []);

  const closePanel = useCallback(() => roomActions.close(), []);
  const openShortcuts = useCallback(() => setKeysOpen(true), []);
  const closeShortcuts = useCallback(() => setKeysOpen(false), []);
  const onToggleTheme = useCallback(() => toggleTheme(), [toggleTheme]);

  useRoomKeyboard({ commands, openShortcuts, dialogOpen: keysOpen || phase === "focus" });

  const panelCtx = useMemo(
    () => ({ sc, commands, reduced, projects, posts }),
    [sc, commands, reduced, projects, posts],
  );
  const panelDef = phase === "focus" ? getInteractable(focusId) : null;
  const Panel = panelDef ? PANELS[panelDef.panel] : null;

  const status = sc.isPlaying ? `Şimdi çalıyor · ${sc.track?.title || "SoundCloud"}` : sc.ready ? "Plak hazır — pikaba dokun" : "Oda hazırlanıyor";

  return (
    <section className={`rm ${night ? "is-night" : "is-day"} rm--${phase}`} aria-label="Nuh Demir — etkileşimli oda">
      <div className="rm-stage" ref={stageRef}>
        {webgl ? (
          <Suspense fallback={<ScenePoster artworkUrl={sc.track?.artwork_url} isPlaying={sc.isPlaying} />}>
            <RoomCanvas
              active={active}
              night={night}
              reduced={reduced}
              live={live}
              commands={commands}
              artworkUrl={sc.track?.artwork_url}
              trackCount={sc.playlist.length}
              projects={projects.data}
              posts={posts.data}
              onToggleTheme={onToggleTheme}
            />
          </Suspense>
        ) : (
          <ScenePoster artworkUrl={sc.track?.artwork_url} isPlaying={sc.isPlaying} />
        )}
      </div>

      <AnimatePresence>{phase === "gate" && <Gate key="gate" />}</AnimatePresence>

      <div className="rm-hud">
        <AnimatePresence mode="wait">
          {phase === "intro" && <IntroCard key="intro" status={status} delay={reduced ? 0 : 1.5} />}
          {phase !== "intro" && phase !== "gate" && <MiniHeader key="mini" />}
        </AnimatePresence>
        {phase !== "gate" && <HudControls />}
        <ControlsHint touch={touch} />
        <TourBar />
        <InteractPrompt />
        {touch && phase === "explore" && <Joystick />}
      </div>

      {phase !== "gate" && createPortal(
        <div className="mn3-portal rm-portal">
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
            onOpenPlaylist={() => roomActions.open("music")}
            onOpenShortcuts={openShortcuts}
            playlistOpen={focusId === "music"}
          />
          <AnimatePresence>
            {Panel && <Panel key={panelDef.id} ctx={panelCtx} onClose={closePanel} />}
          </AnimatePresence>
          <ShortcutsPanel open={keysOpen} onClose={closeShortcuts} reduced={reduced} keys={ROOM_KEYS} tip="Objelere tıklayınca karakter oraya yürür. Masa lambasına dokunarak gündüz/gece arasında geçiş yap." />
        </div>,
        document.body,
      )}
    </section>
  );
};

export default MainRoom;
