import { useEffect, useMemo, useRef } from "react";

/**
 * AudioPort — the only surface the room depends on for music (DIP).
 *   live      : ref read every frame { isPlaying, progress, volume, muted, beat, reduced }
 *   commands  : toggle / next / prev / seekFraction / seekBy / setVolume / toggleMute / duck / unduck
 * Adapter below binds it to the SoundCloud context; another source (e.g. a local
 * <audio>) only needs to implement the same shape.
 */
export const useSoundCloudAudioPort = (sc, { reduced }) => {
  const live = useRef({ isPlaying: false, progress: 0, volume: 0.7, muted: false, beat: 0, reduced });
  const latest = useRef(sc);
  latest.current = sc;
  const pendingPlay = useRef(false);
  const duckState = useRef(null);

  useEffect(() => {
    const dur = sc.durationRef?.current ?? sc.duration ?? 0;
    const cur = sc.timeRef?.current ?? sc.currentTime ?? 0;
    Object.assign(live.current, {
      isPlaying: sc.isPlaying,
      progress: dur > 0 ? cur / dur : 0,
      volume: sc.volume,
      muted: sc.muted,
      reduced,
    });
  });

  // Play pressed before the widget was ready → honour it once ready.
  useEffect(() => {
    if (sc.ready && pendingPlay.current) {
      pendingPlay.current = false;
      sc.widgetRef.current?.play();
    }
  }, [sc.ready, sc.widgetRef]);

  const commands = useMemo(() => {
    const S = () => latest.current;
    const seekTo = (sec, play = false) => {
      const s = S();
      if (s.seekToSeconds) {
        s.seekToSeconds(sec, play);
        return;
      }
      const w = s.widgetRef.current;
      const dur = s.durationRef?.current ?? s.duration ?? 0;
      if (!w || !dur) return;
      w.seekTo(Math.max(0, Math.min(dur - 0.5, sec)) * 1000);
      if (play && !s.isPlaying) w.play();
    };
    return {
      toggle: () => {
        const s = S();
        if (!s.ready) { pendingPlay.current = !pendingPlay.current; return; }
        s.toggle();
      },
      isPending: () => pendingPlay.current,
      next: () => S().next(),
      prev: () => S().prev(),
      skip: (i, opts) => S().skip(i, opts),
      seekFraction: (f, play) => {
        const s = S();
        const dur = s.durationRef?.current ?? s.duration ?? 0;
        seekTo(f * dur, play);
      },
      seekBy: (d) => {
        const s = S();
        const cur = s.timeRef?.current ?? s.currentTime ?? 0;
        seekTo(cur + d);
      },
      setVolume: (v) => S().setVolume(v),
      toggleMute: () => S().setMuted(!S().muted),
      toggleShuffle: () => S().toggleShuffle?.(),
      cycleRepeat: () => S().cycleRepeat?.(),
      /** Lower the music while the visitor plays the piano. */
      duck: () => {
        if (duckState.current) return;
        const s = S();
        duckState.current = s.volume;
        if (s.isPlaying) s.setVolume(Math.min(s.volume, 0.15));
      },
      unduck: () => {
        if (duckState.current == null) return;
        S().setVolume(duckState.current);
        duckState.current = null;
      },
    };
  }, []);

  return { live, commands };
};
