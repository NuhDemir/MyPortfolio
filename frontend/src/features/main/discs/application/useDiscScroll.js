import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import Lenis from "lenis";
import Snap from "lenis/snap";

const stepFor = (h) => Math.round(Math.max(320, h * 0.62));
const easeOutExpo = (t) => (t === 1 ? 1 : 1 - 2 ** (-10 * t));

/**
 * useDiscScroll — the carousel position is a real (virtual) scroll track,
 * smoothed by Lenis and snapped per disc by lenis/snap — the same recipe the
 * reference uses. Scroll Y / step = a float "disc index".
 *
 *  position : ref<number> read every frame by the 3D scene (no re-renders)
 *  centered : rounded index, as React state (drives DOM copy)
 *  goTo(i)  : animate the track to disc i
 *  onIntent : fires when the *visitor* scrolls (wheel / touch), not on goTo
 */
export const useDiscScroll = ({ count, reduced, onIntent }) => {
  const wrapperRef = useRef(null);
  const contentRef = useRef(null);
  const lenisRef = useRef(null);
  const position = useRef(0);
  const [centered, setCentered] = useState(0);
  const [step, setStep] = useState(() => (typeof window === "undefined" ? 600 : stepFor(window.innerHeight)));
  const intentRef = useRef(onIntent);
  intentRef.current = onIntent;
  const countRef = useRef(count);
  countRef.current = count;

  useEffect(() => {
    const onResize = () => setStep(stepFor(window.innerHeight));
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

  // One Lenis per mount; snap points are rebuilt when count / step change.
  useLayoutEffect(() => {
    const wrapper = wrapperRef.current;
    const content = contentRef.current;
    if (!wrapper || !content) return undefined;
    const lenis = new Lenis({
      wrapper,
      content,
      eventsTarget: wrapper.parentElement || wrapper, // the whole section scrolls the track
      autoRaf: true,
      smoothWheel: !reduced,
      syncTouch: !reduced,
      syncTouchLerp: 0.085,
      lerp: 0.085,
      wheelMultiplier: 0.9,
      touchMultiplier: 1.4,
      gestureOrientation: "both",
      prevent: (node) => node?.closest?.("[data-lenis-prevent]") != null,
    });
    lenisRef.current = lenis;
    const onScroll = ({ scroll }) => {
      const s = stepFor(window.innerHeight);
      const p = Math.max(0, Math.min(countRef.current - 1, scroll / s));
      position.current = p;
      const r = Math.round(p);
      setCentered((c) => (c === r ? c : r));
    };
    lenis.on("scroll", onScroll);
    return () => {
      lenis.destroy();
      lenisRef.current = null;
    };
  }, [reduced]);

  useEffect(() => {
    const lenis = lenisRef.current;
    if (!lenis || count < 2) return undefined;
    lenis.resize();
    const snap = new Snap(lenis, { type: "mandatory", debounce: 110, duration: reduced ? 0.01 : 0.85, easing: easeOutExpo });
    for (let i = 0; i < count; i += 1) snap.add(i * step);
    return () => snap.destroy();
  }, [count, step, reduced]);

  // Visitor intent (distinguishes a real gesture from programmatic goTo).
  useEffect(() => {
    const el = wrapperRef.current?.parentElement || wrapperRef.current;
    if (!el) return undefined;
    let acc = 0;
    let t;
    const fire = (delta) => {
      acc += Math.abs(delta);
      clearTimeout(t);
      t = setTimeout(() => { acc = 0; }, 220);
      if (acc > 24) { acc = 0; intentRef.current?.(); }
    };
    const inPrevented = (e) => e.target?.closest?.("[data-lenis-prevent]") != null;
    const onWheel = (e) => { if (!inPrevented(e)) fire(e.deltaY || e.deltaX); };
    let lastY = null;
    const onTouchStart = (e) => { lastY = e.touches[0]?.clientY ?? null; };
    const onTouchMove = (e) => {
      if (inPrevented(e)) return;
      const y = e.touches[0]?.clientY;
      if (lastY != null && y != null) fire(lastY - y);
      lastY = y;
    };
    el.addEventListener("wheel", onWheel, { passive: true });
    el.addEventListener("touchstart", onTouchStart, { passive: true });
    el.addEventListener("touchmove", onTouchMove, { passive: true });
    return () => {
      clearTimeout(t);
      el.removeEventListener("wheel", onWheel);
      el.removeEventListener("touchstart", onTouchStart);
      el.removeEventListener("touchmove", onTouchMove);
    };
  }, []);

  const goTo = useCallback((i, { immediate = false } = {}) => {
    const lenis = lenisRef.current;
    const n = countRef.current;
    if (!lenis || !n) return;
    const idx = Math.max(0, Math.min(n - 1, i));
    lenis.scrollTo(idx * stepFor(window.innerHeight), {
      immediate: immediate || reduced,
      duration: 1.15,
      easing: (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2),
      force: true,
    });
  }, [reduced]);

  const setLocked = useCallback((locked) => {
    const lenis = lenisRef.current;
    if (!lenis) return;
    if (locked) lenis.stop(); else lenis.start();
  }, []);

  return { wrapperRef, contentRef, position, centered, goTo, setLocked, trackHeight: Math.max(0, count - 1) * step };
};
