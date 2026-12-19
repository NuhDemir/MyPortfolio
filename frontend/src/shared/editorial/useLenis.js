import { useEffect } from "react";
import { useReducedMotion } from "framer-motion";
import Lenis from "lenis";

/**
 * useLenis — page-level smooth scrolling (window mode) for editorial pages.
 * Nested scrollers (code blocks, tables, dialogs) keep native scrolling.
 */
export const useLenis = () => {
  const reduced = useReducedMotion();
  useEffect(() => {
    if (reduced) return undefined;
    const lenis = new Lenis({
      autoRaf: true,
      lerp: 0.1,
      smoothWheel: true,
      allowNestedScroll: true,
      anchors: { offset: -96 },
      prevent: (node) => Boolean(node?.closest?.("[data-lenis-prevent], [role='dialog'], .mermaid-modal, pre")),
    });
    return () => lenis.destroy();
  }, [reduced]);
};

export default useLenis;
