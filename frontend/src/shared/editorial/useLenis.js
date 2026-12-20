import { useEffect } from "react";
import { useReducedMotion } from "framer-motion";
import gsap from "gsap";
import Lenis from "lenis";

/**
 * useLenis — page-level smooth scrolling synchronized onto GSAP's single
 * unified requestAnimationFrame ticker (eliminates competing rAF loops).
 */
export const useLenis = () => {
  const reduced = useReducedMotion();
  useEffect(() => {
    if (reduced) return undefined;
    const lenis = new Lenis({
      autoRaf: false,
      lerp: 0.1,
      smoothWheel: true,
      allowNestedScroll: true,
      anchors: { offset: -96 },
      prevent: (node) => Boolean(node?.closest?.("[data-lenis-prevent], [role='dialog'], .mermaid-modal, pre")),
    });
    const onTick = (time) => lenis.raf(time * 1000);
    gsap.ticker.add(onTick);
    gsap.ticker.lagSmoothing(0);
    return () => {
      gsap.ticker.remove(onTick);
      lenis.destroy();
    };
  }, [reduced]);
};

export default useLenis;
