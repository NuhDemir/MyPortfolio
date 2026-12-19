import { useEffect, useRef } from "react";

/**
 * useDiscKeyboard — one keymap for the homepage.
 *   ← / →  (↑ / ↓)  browse: previous / next disc · focus: previous / next track
 *   Enter           play + focus the centred disc
 *   Space           play / pause
 *   Esc             close the list → leave focus
 *   L               open the list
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
          h.openIndex(); break;
        default:
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
};
