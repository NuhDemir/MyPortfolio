import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import Lenis from "lenis";
import Snap from "lenis/snap";

const stepFor = (h) => Math.round(Math.max(300, h * 0.58));
const easeOutExpo = (t) => (t === 1 ? 1 : 1 - 2 ** (-10 * t));
const mod = (x, n) => ((x % n) + n) % n;
const halfStepsFor = (count) => (count >= 4 ? 8 * count : 0);

const vibrateTick = () => {
  if (typeof navigator !== "undefined" && typeof navigator.vibrate === "function") {
    try { navigator.vibrate(5); } catch { /* ignore unsupported */ }
  }
};

/**
 * useGalleryScroll — inertia-driven carousel scroll engine for the 3D projects
 * exhibition. Zero React re-renders per scroll frame: continuous `position`
 * and `velocity` live in refs consumed inside R3F `useFrame`.
 *
 * - Endless ring when `count >= 4`; bounded linear range when `count < 4`
 *   (so small filtered subsets never visually duplicate).
 * - Supports mouse wheel, trackpad horizontal/vertical, touch drag & swipe,
 *   and imperative `goTo(index)`.
 */
export const useGalleryScroll = ({ count, reduced, mode = "arc", onIntent }) => {
  const wrapperRef = useRef(null);
  const contentRef = useRef(null);
  const lenisRef = useRef(null);
  const position = useRef(0);
  const velocity = useRef(0);
  const lockedRef = useRef(false);
  const [centered, setCentered] = useState(0);
  const [step, setStep] = useState(() => (typeof window === "undefined" ? 560 : stepFor(window.innerHeight)));

  const intentRef = useRef(onIntent);
  intentRef.current = onIntent;
  const countRef = useRef(count);
  countRef.current = count;
  const modeRef = useRef(mode);
  modeRef.current = mode;
  const lastCenteredRef = useRef(0);

  useEffect(() => {
    let tid;
    const onResize = () => {
      clearTimeout(tid);
      tid = setTimeout(() => setStep(stepFor(window.innerHeight)), 150);
    };
    window.addEventListener("resize", onResize, { passive: true });
    return () => {
      clearTimeout(tid);
      window.removeEventListener("resize", onResize);
    };
  }, []);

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
      wheelMultiplier: 0.92,
      touchMultiplier: 1.35,
      gestureOrientation: "both",
      prevent: (node) => node?.closest?.("[data-lenis-prevent]") != null,
    });
    lenisRef.current = lenis;

    const onScroll = ({ scroll, velocity: v }) => {
      const s = stepFor(window.innerHeight);
      const n = Math.max(1, countRef.current);
      const rawPos = scroll / s;
      const isRing = n >= 4;
      position.current = isRing ? rawPos : Math.max(0, Math.min(n - 1, rawPos));
      velocity.current = Number.isFinite(v) ? v / s : 0;

      const idx = isRing
        ? mod(Math.round(position.current), n)
        : Math.max(0, Math.min(n - 1, Math.round(position.current)));

      if (idx !== lastCenteredRef.current) {
        lastCenteredRef.current = idx;
        vibrateTick();
        setCentered(idx);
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

    const isRing = count >= 4;
    const startStep = isRing ? halfStepsFor(count) : 0;
    position.current = startStep;
    lastCenteredRef.current = 0;
    setCentered(0);
    lenis.scrollTo(startStep * step, { immediate: true, force: true });

    if (mode === "table" || count <= 1) return undefined;

    const snap = new Snap(lenis, {
      type: "mandatory",
      debounce: 105,
      duration: reduced ? 0.01 : 0.82,
      easing: easeOutExpo,
    });
    const totalSteps = isRing ? halfStepsFor(count) * 2 : Math.max(0, count - 1);
    for (let k = 0; k <= totalSteps; k += 1) snap.add(k * step);
    return () => snap.destroy();
  }, [count, step, reduced, mode]);

  const goTo = useCallback((i, { immediate = false } = {}) => {
    const lenis = lenisRef.current;
    const n = countRef.current;
    if (!lenis || n < 1) return;
    const s = stepFor(window.innerHeight);
    const isRing = n >= 4;
    let targetPos;
    if (isRing) {
      const base = Math.round(position.current);
      let delta = mod(mod(i, n) - mod(base, n), n);
      if (delta > n / 2) delta -= n;
      targetPos = base + delta;
    } else {
      targetPos = Math.max(0, Math.min(n - 1, i));
    }

    lenis.scrollTo(targetPos * s, {
      immediate: immediate || reduced,
      duration: 0.98,
      easing: (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2),
      force: true,
    });
  }, [reduced]);

  // Pointer drag (desktop horizontal drag) + touch swipe + scroll intent detection
  useEffect(() => {
    const el = wrapperRef.current?.parentElement || wrapperRef.current;
    if (!el) return undefined;
    let acc = 0;
    let tid;
    const fireIntent = (delta) => {
      acc += Math.abs(delta);
      clearTimeout(tid);
      tid = setTimeout(() => { acc = 0; }, 220);
      if (acc > 26) { acc = 0; intentRef.current?.(); }
    };
    const inPrevented = (e) => e.target?.closest?.("[data-lenis-prevent]") != null;
    const onWheel = (e) => {
      if (!inPrevented(e)) fireIntent(e.deltaY || e.deltaX);
    };

    let startX = null;
    let startY = null;
    let swiped = false;
    const onTouchStart = (e) => {
      const t = e.touches[0];
      startX = t?.clientX ?? null;
      startY = t?.clientY ?? null;
      swiped = false;
    };
    const onTouchMove = (e) => {
      if (inPrevented(e)) return;
      const t = e.touches[0];
      if (!t || startX == null || startY == null) return;
      const dx = t.clientX - startX;
      const dy = t.clientY - startY;
      if (!swiped && Math.abs(dx) > 44 && Math.abs(dx) > Math.abs(dy) * 1.35) {
        swiped = true;
        if (lockedRef.current) {
          intentRef.current?.();
        } else if (modeRef.current === "arc") {
          const cur = lastCenteredRef.current;
          goTo(dx < 0 ? cur + 1 : cur - 1);
        }
      } else if (Math.abs(dy) > 28) {
        fireIntent(dy);
      }
    };

    // Desktop horizontal drag on canvas for tactile gallery panning
    let dragging = false;
    let dragLastX = 0;
    const onPointerDown = (e) => {
      if (e.pointerType !== "mouse" || e.button !== 0 || inPrevented(e)) return;
      if (e.target?.closest?.("button, a, input, [role='button']")) return;
      if (lockedRef.current || modeRef.current !== "arc") return;
      dragging = true;
      dragLastX = e.clientX;
    };
    const onPointerMove = (e) => {
      if (!dragging) return;
      const dx = e.clientX - dragLastX;
      dragLastX = e.clientX;
      const lenis = lenisRef.current;
      if (lenis && Math.abs(dx) > 0.5) {
        lenis.scrollTo(lenis.targetScroll - dx * 2.1, { immediate: false, duration: 0.35 });
      }
    };
    const onPointerUp = () => { dragging = false; };

    el.addEventListener("wheel", onWheel, { passive: true });
    el.addEventListener("touchstart", onTouchStart, { passive: true });
    el.addEventListener("touchmove", onTouchMove, { passive: true });
    el.addEventListener("pointerdown", onPointerDown, { passive: true });
    window.addEventListener("pointermove", onPointerMove, { passive: true });
    window.addEventListener("pointerup", onPointerUp, { passive: true });

    return () => {
      clearTimeout(tid);
      el.removeEventListener("wheel", onWheel);
      el.removeEventListener("touchstart", onTouchStart);
      el.removeEventListener("touchmove", onTouchMove);
      el.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", onPointerUp);
    };
  }, [goTo]);

  const setLocked = useCallback((locked) => {
    lockedRef.current = locked;
    if (locked) lenisRef.current?.stop();
    else lenisRef.current?.start();
  }, []);

  const isRing = count >= 4;
  const trackHeight = (isRing ? halfStepsFor(count) * 2 + 1 : Math.max(1, count)) * step + (typeof window === "undefined" ? 900 : window.innerHeight);

  return { wrapperRef, contentRef, trackHeight, position, velocity, centered, goTo, setLocked };
};
