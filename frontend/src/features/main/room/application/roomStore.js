import { useSyncExternalStore } from "react";
import { INTERACTABLES, getInteractable } from "../domain/interactables.js";
import { sfx } from "./sfx.js";

/**
 * Minimal observable store (no external state library).
 * - UI subscribes through useRoomStore(selector)
 * - the 3D loop reads roomStore.getState() inside useFrame (no re-render)
 *
 * phase: "gate" (loader + START) → "intro" (fly-in + card) → "explore" ⇄ "focus" | "tour"
 */
const createStore = (initial) => {
  let state = initial;
  const listeners = new Set();
  return {
    getState: () => state,
    setState: (patch) => {
      const next = typeof patch === "function" ? patch(state) : patch;
      if (!next) return;
      let changed = false;
      for (const k in next) if (next[k] !== state[k]) { changed = true; break; }
      if (!changed) return;
      state = { ...state, ...next };
      listeners.forEach((l) => l());
    },
    subscribe: (l) => { listeners.add(l); return () => listeners.delete(l); },
  };
};

export const roomStore = createStore({
  phase: "gate",
  sceneReady: false,  // first frame rendered
  flyAt: 0,           // performance.now() when START was pressed
  camMode: "follow",  // "follow" | "overview"
  sfxOn: sfx.enabled,
  focusId: null,      // interactable whose panel is open
  nearbyId: null,     // interactable the avatar is standing next to
  hoverId: null,      // interactable under the pointer
  tourIndex: 0,
  moveTarget: null,   // { x, z, id? } click-to-move goal
  contactSent: false,
  quality: "high",
  pianoNotes: {},     // midi → true while pressed (drives 3D keys)
});

export const useRoomStore = (selector) =>
  useSyncExternalStore(roomStore.subscribe, () => selector(roomStore.getState()), () => selector(roomStore.getState()));

/* ── Commands (application use-cases) ───────────────────────────────────── */
const set = roomStore.setState;
const get = roomStore.getState;

export const roomActions = {
  sceneReady: () => set({ sceneReady: true }),
  /** START gate: unlock audio (user gesture) and begin the fly-in. */
  start: () => {
    sfx.unlock();
    sfx.whoosh();
    set({ phase: "intro", flyAt: performance.now() });
  },
  enter: () => { sfx.tick(); set({ phase: "explore" }); },
  toggleCamMode: () => { sfx.tick(); set({ camMode: get().camMode === "follow" ? "overview" : "follow" }); },
  toggleSfx: () => {
    const on = !get().sfxOn;
    sfx.setEnabled(on);
    if (on) { sfx.unlock(); sfx.tick(); }
    set({ sfxOn: on });
  },
  setNearby: (id) => set({ nearbyId: id }),
  setHover: (id) => set({ hoverId: id }),
  setQuality: (q) => set({ quality: q }),

  /** Walk to an interactable, then open it on arrival. */
  goTo: (id) => {
    const it = getInteractable(id);
    if (!it) return;
    const { phase } = get();
    if (phase === "gate") return;
    sfx.tick();
    set({ phase: phase === "intro" ? "explore" : phase, moveTarget: { x: it.stand[0], z: it.stand[1], id } });
  },
  moveTo: (x, z) => set({ moveTarget: { x, z } }),
  clearMove: () => set({ moveTarget: null }),

  /** Open directly (keyboard / room menu / arrival). */
  open: (id) => { sfx.open(); set({ phase: "focus", focusId: id, moveTarget: null }); },
  close: () => {
    const { phase } = get();
    if (phase === "tour" || phase === "focus") { sfx.close(); set({ phase: "explore", focusId: null }); }
  },

  startTour: () => { sfx.unlock(); sfx.open(); set({ phase: "tour", tourIndex: 0, focusId: null, moveTarget: null }); },
  tourStep: (delta) => {
    const n = INTERACTABLES.length;
    const i = get().tourIndex + delta;
    if (i < 0 || i >= n) { sfx.close(); set({ phase: "explore", focusId: null }); return; }
    sfx.whoosh();
    set({ tourIndex: i });
  },

  markContactSent: () => set({ contactSent: true }),
  pressNote: (midi, down) => set((s) => {
    const next = { ...s.pianoNotes };
    if (down) next[midi] = true; else delete next[midi];
    return { pianoNotes: next };
  }),
};

/** The interactable the camera should frame right now (focus or tour stop). */
export const selectCameraSubject = (s) => {
  if (s.phase === "focus") return getInteractable(s.focusId);
  if (s.phase === "tour") return INTERACTABLES[s.tourIndex] || null;
  return null;
};
