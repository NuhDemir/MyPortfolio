import { useEffect } from "react";
import { roomActions, roomStore } from "../application/roomStore.js";
import { bindMovementKeys } from "../application/moveInput.js";

export const ROOM_KEYS = [
  ["W A S D", "Yürü (oklar da olur)"],
  ["E / Enter", "Yakındaki objeyle etkileşim"],
  ["T", "Rehberli tur"],
  ["C", "Kamera: takip / genel bakış"],
  ["Space", "Müziği oynat / duraklat"],
  ["[  ]", "5 sn geri / ileri sar"],
  ["N / P", "Sonraki / önceki parça"],
  ["M", "Sesi kapat / aç"],
  ["L", "Pikap paneli"],
  ["?", "Bu panel"],
  ["Esc", "Kapat / turdan çık"],
];

const typing = (el) => !!el && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName));
const activatable = (el) => !!el && /^(BUTTON|A|SUMMARY)$/.test(el.tagName);

/**
 * Global room keyboard. Disabled while a dialog owns the keyboard (panels,
 * shortcuts sheet) so the piano and forms never fight with movement keys.
 */
export const useRoomKeyboard = ({ commands, openShortcuts, dialogOpen }) => {
  useEffect(() => {
    if (dialogOpen) return undefined;
    // Movement keys only while exploring (tour uses ←/→ to step).
    const blocked = (e) => {
      const { phase } = roomStore.getState();
      return typing(e.target) || phase === "focus" || phase === "tour";
    };
    const unbindMove = bindMovementKeys(blocked);

    const onKey = (e) => {
      if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey || typing(e.target)) return;
      const s = roomStore.getState();
      if (s.phase === "gate") return;
      const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
      const run = (fn) => { e.preventDefault(); fn(); };

      if (k === "Escape" && (s.phase === "tour" || s.phase === "focus")) return run(roomActions.close);
      if ((k === "e" || k === "Enter") && s.phase === "explore" && s.nearbyId && !activatable(e.target)) return run(() => roomActions.open(s.nearbyId));
      if (s.phase === "tour" && (k === "ArrowRight" || k === "ArrowLeft")) return run(() => roomActions.tourStep(k === "ArrowRight" ? 1 : -1));

      const map = {
        " ": activatable(e.target) ? null : commands.toggle,
        "[": () => commands.seekBy(-5),
        "]": () => commands.seekBy(5),
        n: commands.next,
        p: commands.prev,
        m: commands.toggleMute,
        l: () => roomActions.open("music"),
        t: roomActions.startTour,
        c: roomActions.toggleCamMode,
        "?": openShortcuts,
      };
      const fn = map[k];
      if (fn) run(fn);
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      unbindMove();
    };
  }, [commands, openShortcuts, dialogOpen]);
};
