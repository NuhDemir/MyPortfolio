import posthog from "posthog-js";
import { onCLS, onFCP, onINP, onLCP, onTTFB } from "web-vitals";

const API_BASE =
  import.meta.env.VITE_API_BASE_URL?.trim() ||
  (typeof window !== "undefined" && window.location.hostname === "localhost"
    ? "http://localhost:5000/api"
    : "https://nuhdemirdev.onrender.com/api");

const COLLECT_URL = `${API_BASE.replace(/\/+$/, "")}/analytics/collect`;
const SESSION_KEY = "nd_analytics_sid";

const POSTHOG_KEY = import.meta.env.VITE_POSTHOG_KEY?.trim() || "";
const POSTHOG_HOST = import.meta.env.VITE_POSTHOG_HOST?.trim() || "https://eu.i.posthog.com";

let posthogReady = false;
let vitalsStarted = false;

export const getPosthogStatus = () => ({
  frontendConfigured: Boolean(POSTHOG_KEY),
  host: POSTHOG_HOST,
});

export const initPosthog = () => {
  if (posthogReady || !POSTHOG_KEY || typeof window === "undefined") return;
  try {
    posthog.init(POSTHOG_KEY, {
      api_host: POSTHOG_HOST,
      capture_pageview: false, // SPA route changes are emitted explicitly
      capture_pageleave: true,
      autocapture: true,
      persistence: "localStorage+cookie",
      session_recording: {
        maskAllInputs: true,
      },
    });
    posthogReady = true;
  } catch {
    /* never break app if telemetry fails */
  }
};

export const getSessionId = () => {
  if (typeof window === "undefined") return "ssr";
  try {
    let sid = sessionStorage.getItem(SESSION_KEY);
    if (!sid) {
      sid =
        typeof crypto !== "undefined" && crypto.randomUUID
          ? crypto.randomUUID().slice(0, 18)
          : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
      sessionStorage.setItem(SESSION_KEY, sid);
    }
    return sid;
  } catch {
    return `${Date.now().toString(36)}`;
  }
};

const isAdminPath = (path) => {
  const p = String(path || "");
  return p.startsWith("/admin") || p.startsWith("/dmr217cms");
};

const readUtm = () => {
  if (typeof window === "undefined") return undefined;
  const params = new URLSearchParams(window.location.search);
  const source = params.get("utm_source") || "";
  const medium = params.get("utm_medium") || "";
  const campaign = params.get("utm_campaign") || "";
  if (!source && !medium && !campaign) return undefined;
  return { source, medium, campaign };
};

const deviceMeta = () => {
  if (typeof window === "undefined") return {};
  return {
    screen: `${window.screen?.width || 0}x${window.screen?.height || 0}`,
    language: navigator.language || "",
  };
};

/**
 * Reliable fire-and-forget dispatch. Uses `navigator.sendBeacon()` when
 * unloading or hiding the tab so dwell-time events are never cancelled by the browser.
 */
export const sendTelemetry = (events, { beacon = false } = {}) => {
  if (typeof window === "undefined") return;
  const list = (Array.isArray(events) ? events : [events]).filter(
    (e) => e && !isAdminPath(e.path),
  );
  if (!list.length) return;

  const payload = JSON.stringify({ events: list });

  if (beacon && typeof navigator !== "undefined" && typeof navigator.sendBeacon === "function") {
    try {
      const blob = new Blob([payload], { type: "text/plain;charset=UTF-8" });
      if (navigator.sendBeacon(COLLECT_URL, blob)) return;
    } catch {
      /* fall through to keepalive fetch */
    }
  }

  try {
    fetch(COLLECT_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: payload,
      keepalive: true,
    }).catch(() => {});
  } catch {
    /* ignore network failures silently */
  }
};

export const trackPageview = (path) => {
  if (typeof window === "undefined" || isAdminPath(path)) return;
  const utm = readUtm();
  sendTelemetry({
    type: "pageview",
    sessionId: getSessionId(),
    path,
    title: document.title || "",
    referrer: document.referrer || "",
    ...(utm ? { utm } : {}),
    ...deviceMeta(),
  });

  if (posthogReady) {
    posthog.capture("$pageview", { $current_url: window.location.href });
  }
};

export const trackDwell = ({ path, durationMs, scrollDepth }) => {
  if (typeof window === "undefined" || isAdminPath(path)) return;
  if (!durationMs || durationMs < 400) return;

  sendTelemetry(
    {
      type: "duration",
      sessionId: getSessionId(),
      path,
      durationMs: Math.round(durationMs),
      scrollDepth: Math.min(100, Math.max(0, Math.round(scrollDepth || 0))),
      ...deviceMeta(),
    },
    { beacon: true },
  );
};

export const trackEvent = (eventName, meta = {}, pathOverride) => {
  if (typeof window === "undefined" || !eventName) return;
  const path = pathOverride || window.location.pathname;
  if (isAdminPath(path)) return;

  sendTelemetry({
    type: "event",
    sessionId: getSessionId(),
    path,
    eventName,
    meta,
    ...deviceMeta(),
  });

  if (posthogReady) {
    posthog.capture(eventName, { path, ...meta });
  }
};

export const startWebVitals = () => {
  if (vitalsStarted || typeof window === "undefined") return;
  vitalsStarted = true;

  const report = (metric) => {
    const path = window.location.pathname;
    if (isAdminPath(path)) return;
    sendTelemetry(
      {
        type: "vital",
        sessionId: getSessionId(),
        path,
        vital: {
          name: metric.name,
          value: Number(metric.value.toFixed(metric.name === "CLS" ? 4 : 1)),
          rating: metric.rating || "",
        },
        ...deviceMeta(),
      },
      { beacon: true },
    );

    if (posthogReady) {
      posthog.capture(`web_vital_${metric.name.toLowerCase()}`, {
        path,
        value: metric.value,
        rating: metric.rating,
      });
    }
  };

  onLCP(report);
  onINP(report);
  onCLS(report);
  onFCP(report);
  onTTFB(report);
};
