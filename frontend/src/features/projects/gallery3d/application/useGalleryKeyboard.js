import { useEffect } from "react";

const isTyping = (target) => {
  if (!target) return false;
  const tag = target.tagName;
  return tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || target.isContentEditable;
};

/**
 * useGalleryKeyboard — full keyboard choreography for the 3D Projects Exhibition:
 *   ← / →     Step previous / next monolith
 *   Space     Focus active monolith, or toggle 180° back-plate flip when focused
 *   Enter     Open active / focused project detail page (portal zoom)
 *   V         Morph 3D layout between Curved Gallery Arc ↔ Isometric Table
 *   I         Toggle editorial Index drawer
 *   F or /    Open Index drawer & focus search input
 *   ?         Toggle shortcuts guide
 *   Escape    Unflip → Unfocus → Close drawer / shortcuts
 */
export const useGalleryKeyboard = ({
  onPrev,
  onNext,
  onFlipOrFocus,
  onOpen,
  onToggleMode,
  onToggleIndex,
  onOpenSearch,
  onToggleShortcuts,
  onEscape,
}) => {
  useEffect(() => {
    const onKey = (e) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === "Escape") {
        onEscape?.();
        return;
      }
      if (isTyping(e.target)) return;

      switch (e.key) {
        case "ArrowLeft":
        case "a":
        case "A":
          e.preventDefault();
          onPrev?.();
          break;
        case "ArrowRight":
        case "d":
        case "D":
          e.preventDefault();
          onNext?.();
          break;
        case " ":
          e.preventDefault();
          onFlipOrFocus?.();
          break;
        case "Enter":
          e.preventDefault();
          onOpen?.();
          break;
        case "v":
        case "V":
          e.preventDefault();
          onToggleMode?.();
          break;
        case "i":
        case "I":
          e.preventDefault();
          onToggleIndex?.();
          break;
        case "f":
        case "F":
        case "/":
          e.preventDefault();
          onOpenSearch?.();
          break;
        case "?":
          e.preventDefault();
          onToggleShortcuts?.();
          break;
        default:
          break;
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onPrev, onNext, onFlipOrFocus, onOpen, onToggleMode, onToggleIndex, onOpenSearch, onToggleShortcuts, onEscape]);
};
