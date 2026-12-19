import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import Lenis from "lenis";
import Snap from "lenis/snap";

const stepFor = (h) => Math.round(Math.max(320, h * 0.62));
const easeOutExpo = (t) => (t === 1 ? 1 : 1 - 2 ** (-10 * t));
const mod = (x, n) => ((x % n) + n) % n;
// The virtual track is far taller than the playlist: the visitor can ride the
// wheel a long way in either direction before any end is even in sight.
const halfStepsFor = (count) => 15 * Math.max(1, count);

/**
 * useDiscScroll — an endless carousel. The position is a real (virtual)
 * scroll track, smoothed by Lenis and snapped per disc by lenis/snap.
 * Scroll Y / step = a float raw position; the disc on the apex is
 * `rawPosition mod count`, so the wheel loops forever — it never ends
 * at the first or the last disc.
 *
 *  position : ref<number> raw (unwrapped) index — read every frame by the
 *             3D scene, which wraps it per disc (no re-renders)
 *  centered : apex index (position mod count), as React state
 *  goTo(i)  : animate the wheel the short way around to disc i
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
  const prevCountRef = useRef(count);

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
    // Park in the middle of the virtual span so both directions feel endless.
    lenis.scrollTo(halfStepsFor(countRef.current) * stepFor(window.innerHeight), { immediate: true, force: true });
    const onScroll = ({ scroll }) => {
      const s = stepFor(window.innerHeight);
      position.current = scroll / s;
      const r = mod(Math.round(position.current), Math.max(1, countRef.current));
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
    if (!lenis || count < 1) return undefined;
    lenis.resize();
    // Re-anchor the track when the playlist length changes (placeholders →
    // real playlist) so the same disc stays on the apex across the swap.
    if (prevCountRef.current !== count) {
      const c = mod(Math.round(position.current), Math.max(1, prevCountRef.current));
      position.current = halfStepsFor(count) + c;
      lenis.scrollTo(position.current * step, { immediate: true, force: true });
      prevCountRef.current = count;
    }
    const snap = new Snap(lenis, { type: "mandatory", debounce: 110, duration: reduced ? 0.01 : 0.85, easing: easeOutExpo });
    const total = halfStepsFor(count) * 2;
    for (let k = 0; k <= total; k += 1) snap.add(k * step);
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
    const s = stepFor(window.innerHeight);
    // The short way around the wheel: forward or backward, whichever is closer.
    const base = Math.round(position.current);
    let delta = mod(mod(i, n) - mod(base, n), n);
    if (delta > n / 2) delta -= n;
    lenis.scrollTo((base + delta) * s, {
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

  return { wrapperRef, contentRef, position, centered, goTo, setLocked, trackHeight: halfStepsFor(count) * 2 * step };
};
