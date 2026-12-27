import { useEffect } from "react";

/** Düzenleyici açıkken Esc iptal eder; üstte pencere ya da öneri menüsü varsa önce o kapanır. */
export const useEscapeToClose = (active, onClose) => {
  useEffect(() => {
    if (!active) return undefined;
    const onKeyDown = (event) => {
      if (event.key !== "Escape" || event.defaultPrevented || document.querySelector("dialog[open], [aria-modal='true']")) return;
      onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [active, onClose]);
};
