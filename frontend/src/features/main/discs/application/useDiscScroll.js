import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import Lenis from "lenis";
import Snap from "lenis/snap";

const stepFor = (h) => Math.round(Math.max(320, h * 0.62));
const easeOutExpo = (t) => (t === 1 ? 1 : 1 - 2 ** (-10 * t));
const mod = (x, n) => ((x % n) + n) % n;
// 8 full playlist wraps in each direction — endless feel with half the snap points.
const halfStepsFor = (count) => 8 * Math.max(1, count);

const vibrateTick = () => {
  if (typeof navigator !== "undefined" && typeof navigator.vibrate === "function") {
    try { navigator.vibrate(6); } catch { /* ignore unsupported */ }
  }
};

/**
 * useDiscScroll — an endless carousel with Lenis smoothing, horizontal touch
 * swipe support, velocity tracking (for 3D momentum tilt), subtle haptics, and
 * debounced resize.
 */
export const useDiscScroll = ({ count, reduced, onIntent }) => {
  const wrapperRef = useRef(null);
  const contentRef = useRef(null);
  const lenisRef = useRef(null);
  const position = useRef(0);
  const velocity = useRef(0);
  const lockedRef = useRef(false);
  const [centered, setCentered] = useState(0);
  const [step, setStep] = useState(() => (typeof window === "undefined" ? 600 : stepFor(window.innerHeight)));
  const intentRef = useRef(onIntent);
  intentRef.current = onIntent;
  const countRef = useRef(count);
  countRef.current = count;
  const prevCountRef = useRef(count);
  const lastCenteredRef = useRef(0);

  // Debounced resize prevents rebuilding snap tables on every resize frame.
  useEffect(() => {
    let tid;
    const onResize = () => {
      clearTimeout(tid);
      tid = setTimeout(() => setStep(stepFor(window.innerHeight)), 140);
    };
    window.addEventListener("resize", onResize, { passive: true });
    return () => {
      clearTimeout(tid);
      window.removeEventListener("resize", onResize);
    };
  }, []);

  // One Lenis per mount; snap points are rebuilt when count / step change.
  useLayoutEffect(() => {
    const wrapper = wrapperRef.current;
    const content = contentRef.current;
    if (!wrapper || !content) return undefined;
    const lenis = new Lenis({
      wrapper,
      content,
      eventsTarget: wrapper.parentElement || wrapper,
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
    lenis.scrollTo(halfStepsFor(countRef.current) * stepFor(window.innerHeight), { immediate: true, force: true });
    const onScroll = ({ scroll, velocity: v }) => {
      const s = stepFor(window.innerHeight);
      position.current = scroll / s;
      velocity.current = Number.isFinite(v) ? v / s : 0;
      const r = mod(Math.round(position.current), Math.max(1, countRef.current));
      if (r !== lastCenteredRef.current) {
        lastCenteredRef.current = r;
        vibrateTick();
        setCentered(r);
      }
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
    if (prevCountRef.current !== count) {
      const c = mod(Math.round(position.current), Math.max(1, prevCountRef.current));
      position.current = halfStepsFor(count) + c;
      lenis.scrollTo(position.current * step, { immediate: true, force: true });
      prevCountRef.current = count;
    }
    const snap = new Snap(lenis, { type: "mandatory", debounce: 110, duration: reduced ? 0.01 : 0.82, easing: easeOutExpo });
    const total = halfStepsFor(count) * 2;
    for (let k = 0; k <= total; k += 1) snap.add(k * step);
    return () => snap.destroy();
  }, [count, step, reduced]);

  const goTo = useCallback((i, { immediate = false } = {}) => {
    const lenis = lenisRef.current;
    const n = countRef.current;
    if (!lenis || !n) return;
    const s = stepFor(window.innerHeight);
    const base = Math.round(position.current);
    let delta = mod(mod(i, n) - mod(base, n), n);
    if (delta > n / 2) delta -= n;
    lenis.scrollTo((base + delta) * s, {
      immediate: immediate || reduced,
      duration: 1.05,
      easing: (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2),
      force: true,
    });
  }, [reduced]);

  // Visitor intent + horizontal swipe gestures on touch screens.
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

    let startX = null;
    let startY = null;
    let lastY = null;
    let swipedHoriz = false;

    const onTouchStart = (e) => {
      const touch = e.touches[0];
      startX = touch?.clientX ?? null;
      startY = touch?.clientY ?? null;
      lastY = startY;
      swipedHoriz = false;
    };
    const onTouchMove = (e) => {
      if (inPrevented(e)) return;
      const touch = e.touches[0];
      if (!touch) return;
      if (startX != null && startY != null && !swipedHoriz) {
        const dx = touch.clientX - startX;
        const dy = touch.clientY - startY;
        if (Math.abs(dx) > 42 && Math.abs(dx) > Math.abs(dy) * 1.35) {
          swipedHoriz = true;
          if (lockedRef.current) {
            intentRef.current?.();
          } else {
            const dir = dx < 0 ? 1 : -1;
            goTo(lastCenteredRef.current + dir);
          }
          return;
        }
      }
      if (lastY != null) fire(lastY - touch.clientY);
      lastY = touch.clientY;
    };
    const onTouchEnd = () => { startX = null; startY = null; lastY = null; swipedHoriz = false; };

    el.addEventListener("wheel", onWheel, { passive: true });
    el.addEventListener("touchstart", onTouchStart, { passive: true });
    el.addEventListener("touchmove", onTouchMove, { passive: true });
    el.addEventListener("touchend", onTouchEnd, { passive: true });
    return () => {
      clearTimeout(t);
      el.removeEventListener("wheel", onWheel);
      el.removeEventListener("touchstart", onTouchStart);
      el.removeEventListener("touchmove", onTouchMove);
      el.removeEventListener("touchend", onTouchEnd);
    };
  }, [goTo]);

  const setLocked = useCallback((locked) => {
    lockedRef.current = locked;
    const lenis = lenisRef.current;
    if (!lenis) return;
    if (locked) lenis.stop(); else lenis.start();
  }, []);

  return { wrapperRef, contentRef, position, velocity, centered, goTo, setLocked, trackHeight: halfStepsFor(count) * 2 * step };
};
