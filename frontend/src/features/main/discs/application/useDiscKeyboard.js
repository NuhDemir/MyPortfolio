import { useEffect, useRef } from "react";

/**
 * useDiscKeyboard — full studio keymap for the disc homepage.
 *   ← / → (↑ / ↓)  browse: previous / next disc · focus: previous / next track
 *   Enter           play + focus the centred disc
 *   Space           play / pause
 *   M               mute / unmute
 *   S               toggle shuffle
 *   R               cycle repeat (off / all / one)
 *   F               jump to currently playing disc
 *   L               toggle catalogue index
 *   ?               toggle keyboard shortcuts guide
 *   Esc             close modal → close index → leave focus
 */
export const useDiscKeyboard = (handlers) => {
  const ref = useRef(handlers);
  ref.current = handlers;
  useEffect(() => {
    const onKey = (e) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const tag = e.target?.tagName;
      if (/^(INPUT|TEXTAREA|SELECT)$/.test(tag) || e.target?.isContentEditable) return;
      const h = ref.current;

      if (e.key === "?") {
        e.preventDefault();
        h.toggleShortcuts?.();
        return;
      }

      if (h.shortcutsOpen) {
        if (e.key === "Escape") { e.preventDefault(); h.closeShortcuts?.(); }
        return;
      }

      if (h.indexOpen) {
        if (e.key === "Escape") { e.preventDefault(); h.closeIndex(); }
        return;
      }

      switch (e.key) {
        case "ArrowRight":
        case "ArrowDown":
          e.preventDefault(); h.step(1); break;
        case "ArrowLeft":
        case "ArrowUp":
          e.preventDefault(); h.step(-1); break;
        case "Enter":
          if (/^(BUTTON|A)$/.test(tag)) return;
          e.preventDefault(); h.selectCentered(); break;
        case " ":
          if (/^(BUTTON|A)$/.test(tag)) return;
          e.preventDefault(); h.toggle(); break;
        case "Escape":
          h.unfocus(); break;
        case "l":
        case "L":
          e.preventDefault(); h.openIndex(); break;
        case "m":
        case "M":
          e.preventDefault(); h.toggleMute?.(); break;
        case "s":
        case "S":
          e.preventDefault(); h.toggleShuffle?.(); break;
        case "r":
        case "R":
          e.preventDefault(); h.cycleRepeat?.(); break;
        case "f":
        case "F":
          e.preventDefault(); h.jumpPlaying?.(); break;
        default:
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
};
