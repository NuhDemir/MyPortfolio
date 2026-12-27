import { useEffect, useRef } from "react";
import { useLocation } from "react-router-dom";
import {
  initPosthog,
  startWebVitals,
  trackDwell,
  trackPageview,
  watchConversions,
} from "./analyticsClient.js";

const calcScrollPercent = () => {
  const doc = document.documentElement;
  const total = doc.scrollHeight - window.innerHeight;
  if (total <= 0) return 100;
  return Math.min(100, Math.max(0, Math.round((window.scrollY / total) * 100)));
};

/**
 * useAnalyticsTracker — mounts once inside `<Router>` to track:
 *  - PostHog init + Core Web Vitals (`LCP`, `INP`, `CLS`, `FCP`, `TTFB`)
 *  - SPA route pageviews (skips `/admin/*`)
 *  - Accurate dwell time & max scroll depth flushed via keepalive fetch
 *    on route change, `visibilitychange` (tab hidden), and `pagehide`.
 */
export const useAnalyticsTracker = () => {
  const { pathname } = useLocation();
  const stateRef = useRef({
    path: pathname,
    enteredAt: Date.now(),
    maxScroll: 0,
    flushed: false,
  });

  useEffect(() => {
    initPosthog();
    startWebVitals();
    return watchConversions();
  }, []);

  useEffect(() => {
    const flush = () => {
      const s = stateRef.current;
      if (s.flushed || !s.path) return;
      const elapsed = Date.now() - s.enteredAt;
      s.flushed = true;
      trackDwell({
        path: s.path,
        durationMs: elapsed,
        scrollDepth: s.maxScroll,
      });
    };

    const onScroll = () => {
      const pct = calcScrollPercent();
      if (pct > stateRef.current.maxScroll) {
        stateRef.current.maxScroll = pct;
      }
    };

    const onVisibility = () => {
      if (document.visibilityState === "hidden") {
        flush();
      } else if (document.visibilityState === "visible" && stateRef.current.flushed) {
        // User returned to the tab — start a fresh dwell window
        stateRef.current.enteredAt = Date.now();
        stateRef.current.flushed = false;
      }
    };

    // Start new page window
    stateRef.current = {
      path: pathname,
      enteredAt: Date.now(),
      maxScroll: calcScrollPercent(),
      flushed: false,
    };

    // Defer pageview slightly so `document.title` updates from page effects
    const titleTimer = setTimeout(() => trackPageview(pathname), 120);

    window.addEventListener("scroll", onScroll, { passive: true });
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("pagehide", flush);

    return () => {
      clearTimeout(titleTimer);
      flush();
      window.removeEventListener("scroll", onScroll);
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("pagehide", flush);
    };
  }, [pathname]);
};

export const AnalyticsTracker = () => {
  useAnalyticsTracker();
  return null;
};

export default useAnalyticsTracker;
