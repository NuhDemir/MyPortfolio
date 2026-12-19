import { useSyncExternalStore } from "react";
import { SCREEN_TUNE } from "./layout.js";

/**
 * Tiny store for the iMac screen offsets. Production reads the constants;
 * in dev the Leva panel (ScreenTuner) writes here and the 3D screen follows live.
 */
let state = { ...SCREEN_TUNE };
const listeners = new Set();

export const screenTune = {
  get: () => state,
  set: (patch) => {
    state = { ...state, ...patch };
    listeners.forEach((l) => l());
  },
  subscribe: (l) => { listeners.add(l); return () => listeners.delete(l); },
};

export const useScreenTune = () => useSyncExternalStore(screenTune.subscribe, screenTune.get, screenTune.get);
