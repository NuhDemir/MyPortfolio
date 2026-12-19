import { createContext, useContext } from "react";

/**
 * live    — mutable ref read inside useFrame (no React re-render per tick):
 *           { isPlaying, progress, volume, muted, beat, energy, locked, reduced }
 * actions — stable callbacks into the SoundCloud context / router / theme.
 */
export const SceneContext = createContext(null);

export const useScene = () => {
  const ctx = useContext(SceneContext);
  if (!ctx) throw new Error("useScene must be used inside <SceneContext.Provider>");
  return ctx;
};

/**
 * Synthetic rhythm. The SoundCloud widget is a cross-origin iframe, so its
 * audio cannot be analysed (no AnalyserNode access). Speakers / notes / plant
 * follow a fixed-BPM envelope that only runs while music is playing.
 */
export const BPM = 108;
export const beatEnvelope = (t) => Math.exp(-((t * BPM) / 60 % 1) * 5);

/** Frame-rate independent exponential smoothing factor. */
export const damp = (speed, dt) => 1 - Math.exp(-speed * dt);
