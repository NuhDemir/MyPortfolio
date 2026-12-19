import { useEffect, useState } from "react";

/** True when the browser can create a WebGL context (checked once). */
let webglCache = null;
export const hasWebGL = () => {
  if (webglCache !== null) return webglCache;
  try {
    const c = document.createElement("canvas");
    webglCache = !!(window.WebGLRenderingContext && (c.getContext("webgl2") || c.getContext("webgl")));
  } catch {
    webglCache = false;
  }
  return webglCache;
};

/** Element is on screen AND the tab is visible → keep the render loop alive. */
export const useActiveInView = (ref) => {
  const [inView, setInView] = useState(true);
  const [visible, setVisible] = useState(() => typeof document === "undefined" || !document.hidden);

  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === "undefined") return undefined;
    const io = new IntersectionObserver(([entry]) => setInView(entry.isIntersecting), { threshold: 0.05 });
    io.observe(el);
    return () => io.disconnect();
  }, [ref]);

  useEffect(() => {
    const onVis = () => setVisible(!document.hidden);
    document.addEventListener("visibilitychange", onVis);
    return () => document.removeEventListener("visibilitychange", onVis);
  }, []);

  return inView && visible;
};

const isTypingTarget = (el) =>
  !!el && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName));

const isActivatable = (el) => !!el && /^(BUTTON|A|SUMMARY)$/.test(el.tagName);

/**
 * Global player shortcuts. Space only fires when focus is not on a
 * button/link (those already activate natively on Space).
 */
export const usePlayerShortcuts = (handlers, enabled = true) => {
  useEffect(() => {
    if (!enabled) return undefined;
    const onKey = (e) => {
      if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey) return;
      const t = e.target;
      if (isTypingTarget(t) || t?.closest?.("[role='dialog']")) {
        if (e.key === "Escape") handlers.escape?.();
        return;
      }
      if (t?.getAttribute?.("role") === "slider") return; // slider owns arrows
      const key = e.key.length === 1 ? e.key.toLowerCase() : e.key;
      const map = {
        " ": isActivatable(t) ? null : handlers.toggle,
        ArrowRight: () => handlers.seekBy(5),
        ArrowLeft: () => handlers.seekBy(-5),
        n: handlers.next,
        p: handlers.prev,
        m: handlers.mute,
        l: handlers.playlist,
        "?": handlers.help,
        Escape: handlers.escape,
      };
      const fn = map[key];
      if (!fn) return;
      e.preventDefault();
      fn();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [handlers, enabled]);
};
