import { createContext, useContext, useState, useEffect, useCallback, useMemo } from "react";
import { useSoundCloudPlayer, buildSCUrl } from "../hooks/useSoundCloudPlayer.js";

const SoundCloudCoreContext = createContext(null);
const SoundCloudTimeContext = createContext({ currentTime: 0, duration: 0 });

/**
 * Provides SoundCloud playback state to the entire app tree.
 * Split into Core (low-frequency) and Time (high-frequency PLAY_PROGRESS)
 * contexts so heavy stages like DiscHome never re-render on every playback tick.
 */
export const SoundCloudProvider = ({ children }) => {
  const [shouldLoad, setShouldLoad] = useState(false);
  const player = useSoundCloudPlayer(shouldLoad);
  /** Pages that are *about* the music (the homepage) can load the widget right away. */
  const requestLoad = useCallback(() => setShouldLoad(true), []);

  const coreValue = useMemo(() => ({
    isPlaying: player.isPlaying,
    track: player.track,
    playlist: player.playlist,
    index: player.index,
    volume: player.volume,
    muted: player.muted,
    shuffle: player.shuffle,
    repeat: player.repeat,
    ready: player.ready,
    buffering: player.buffering,
    loadError: player.loadError,
    direction: player.direction,
    iframeRef: player.iframeRef,
    widgetRef: player.widgetRef,
    progRef: player.progRef,
    timeRef: player.timeRef,
    durationRef: player.durationRef,
    toggle: player.toggle,
    next: player.next,
    prev: player.prev,
    skip: player.skip,
    seek: player.seek,
    seekToSeconds: player.seekToSeconds,
    reloadPlaylist: player.reloadPlaylist,
    retryLoad: player.retryLoad,
    setVolume: player.setVolume,
    setMuted: player.setMuted,
    toggleShuffle: player.toggleShuffle,
    cycleRepeat: player.cycleRepeat,
    setDirection: player.setDirection,
    requestLoad,
  }), [
    player.isPlaying, player.track, player.playlist, player.index,
    player.volume, player.muted, player.shuffle, player.repeat,
    player.ready, player.buffering, player.loadError, player.direction,
    player.iframeRef, player.widgetRef, player.progRef, player.timeRef, player.durationRef,
    player.toggle, player.next, player.prev, player.skip, player.seek,
    player.seekToSeconds, player.reloadPlaylist, player.retryLoad,
    player.setVolume, player.setMuted, player.toggleShuffle, player.cycleRepeat,
    player.setDirection, requestLoad,
  ]);

  const timeValue = useMemo(
    () => ({ currentTime: player.currentTime, duration: player.duration }),
    [player.currentTime, player.duration],
  );

  useEffect(() => {
    const timer = setTimeout(() => setShouldLoad(true), 3500);
    const handleInteraction = () => setShouldLoad(true);

    window.addEventListener("scroll", handleInteraction, { once: true });
    window.addEventListener("click", handleInteraction, { once: true });
    window.addEventListener("touchstart", handleInteraction, { once: true });

    return () => {
      clearTimeout(timer);
      window.removeEventListener("scroll", handleInteraction);
      window.removeEventListener("click", handleInteraction);
      window.removeEventListener("touchstart", handleInteraction);
    };
  }, []);

  return (
    <SoundCloudCoreContext.Provider value={coreValue}>
      <SoundCloudTimeContext.Provider value={timeValue}>
        {/* Hidden SC iframe — lives at app level, never unmounts */}
        {shouldLoad && (
          <iframe
            key={player.reloadNonce}
            ref={player.iframeRef}
            title="SoundCloud Player"
            src={buildSCUrl()}
            allow="autoplay; encrypted-media"
            style={{
              position: "fixed",
              left: -9999,
              top: 0,
              width: 1,
              height: 1,
              opacity: 0,
              pointerEvents: "none",
              border: 0,
            }}
          />
        )}
        {children}
      </SoundCloudTimeContext.Provider>
    </SoundCloudCoreContext.Provider>
  );
};

/** Low-frequency playback state & controls (does NOT re-render on PLAY_PROGRESS). */
// eslint-disable-next-line react-refresh/only-export-components
export const useSoundCloudCore = () => {
  const ctx = useContext(SoundCloudCoreContext);
  if (!ctx) throw new Error("useSoundCloudCore must be used within SoundCloudProvider");
  return ctx;
};

/** High-frequency playback clock ({ currentTime, duration }). */
// eslint-disable-next-line react-refresh/only-export-components
export const useSoundCloudTime = () => useContext(SoundCloudTimeContext);

/** Backwards-compatible combined SoundCloud hook. */
// eslint-disable-next-line react-refresh/only-export-components
export const useSoundCloud = () => {
  const core = useSoundCloudCore();
  const time = useSoundCloudTime();
  return useMemo(() => ({ ...core, ...time }), [core, time]);
};

export default SoundCloudCoreContext;
