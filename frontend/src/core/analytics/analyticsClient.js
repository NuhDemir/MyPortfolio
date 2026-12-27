import { onFirstInteraction, whenIdle } from "../utils/whenIdle.js";

const getResourceTimingSummary = () => {
  if (typeof performance === "undefined" || typeof performance.getEntriesByType !== "function") return null;
  const entries = performance.getEntriesByType("resource").slice(-100);
  const js = entries.filter((entry) => entry.name.includes(".js") || entry.name.includes("javascript"));
  const css = entries.filter((entry) => entry.name.includes(".css"));
  const slow = entries
    .filter((entry) => entry.duration > 600)
    .sort((a, b) => b.duration - a.duration)
    .slice(0, 5)
    .map((entry) => ({
      name: entry.name.split("/").pop()?.slice(0, 100) || "resource",
      durationMs: Math.round(entry.duration),
      transferSize: entry.transferSize || 0,
    }));
  return {
    jsCount: js.length,
    cssCount: css.length,
    slowResources: slow,
  };
};

const getVitalAttribution = (metric) => {
  const attribution = metric?.attribution || {};
  return {
    element: attribution.element?.tagName
      ? `${attribution.element.tagName.toLowerCase()}${attribution.element.id ? `#${attribution.element.id}` : ""}`
      : attribution.element?.nodeName?.toLowerCase() || "",
    url: attribution.url ? String(attribution.url).slice(0, 180) : "",
    loadState: attribution.loadState || "",
  };
};

const API_BASE =
  import.meta.env.VITE_API_BASE_URL?.trim() ||
  (typeof window !== "undefined" && window.location.hostname === "localhost"
    ? "http://localhost:5000/api"
    : "https://nuhdemirdev.onrender.com/api");

const COLLECT_URL = `${API_BASE.replace(/\/+$/, "")}/analytics/collect`;
const SESSION_KEY = "nd_analytics_sid";

const POSTHOG_KEY = import.meta.env.VITE_POSTHOG_KEY?.trim() || "";
const POSTHOG_HOST = import.meta.env.VITE_POSTHOG_HOST?.trim() || "https://eu.i.posthog.com";

let posthog = null;
let posthogRequested = false;
let vitalsStarted = false;

export const getPosthogStatus = () => ({
  frontendConfigured: Boolean(POSTHOG_KEY),
  host: POSTHOG_HOST,
});

export const initPosthog = () => {
  if (posthogRequested || !POSTHOG_KEY || typeof window === "undefined") return;
  posthogRequested = true;
  // SDK yalnız gerçek ziyaretçi etkileşiminde iner; botlar ve ilk boyama ödemez
  onFirstInteraction(async () => {
  try {
    const { default: client } = await import("posthog-js");
    client.init(POSTHOG_KEY, {
      api_host: POSTHOG_HOST,
      capture_pageview: false, // SPA route changes are emitted explicitly
      capture_pageleave: true,
      autocapture: true,
      persistence: "localStorage+cookie",
      session_recording: {
        maskAllInputs: true,
      },
    });
    posthog = client;
    posthog.capture("$pageview", { $current_url: window.location.href });
  } catch {
    /* never break app if telemetry fails */
  }
  });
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
 * Fire-and-forget gönderim. `keepalive` sekme kapanırken isteği yaşatır;
 * sendBeacon'dan farkı çerez taşımamasıdır (üçüncü taraf çerezi oluşmaz).
 */
export const sendTelemetry = (events) => {
  if (typeof window === "undefined") return;
  const list = (Array.isArray(events) ? events : [events])
    // Alan sınırları sunucuda doğrulanır; burada yalnız bariz geçersizler elenir
    .filter((e) => e?.type && !isAdminPath(e.path))
    .map((e) => ({ ...e, path: e.path?.slice(0, 240), title: e.title?.slice(0, 160), referrer: e.referrer?.slice(0, 320), eventName: e.eventName?.slice(0, 80) }));
  if (!list.length) return;

  const payload = JSON.stringify({ events: list });

  try {
    fetch(COLLECT_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: payload,
      keepalive: true, // sekme kapanırken de gönderilir
      credentials: "omit",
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

  if (posthog) {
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

  if (posthog) {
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
        meta: {
          attribution: getVitalAttribution(metric),
          resources: getResourceTimingSummary(),
        },
        ...deviceMeta(),
      },
    );

    if (posthog) {
      posthog.capture(`web_vital_${metric.name.toLowerCase()}`, {
        path,
        value: metric.value,
        rating: metric.rating,
      });
    }
  };

  // Ölçümler tarayıcıda tamponlanır; kütüphane geç gelse de kayıp olmaz
  whenIdle(() => import("web-vitals/attribution").then(({ onCLS, onFCP, onINP, onLCP, onTTFB }) => [onLCP, onINP, onCLS, onFCP, onTTFB].forEach((observe) => observe(report))).catch(() => {}));
};

/** Dönüşüm bağlantıları: CV indirme ve canlı proje açma. */
export const watchConversions = () => {
  const onClick = (event) => {
    const link = event.target.closest?.("a[href]");
    if (!link) return;
    if (link.hasAttribute("download") || /\.pdf($|\?)/i.test(link.href)) trackEvent("cv_download", { href: link.href.slice(0, 200) });
    else if (window.location.pathname.startsWith("/projects/") && link.host !== window.location.host && link.protocol.startsWith("http")) trackEvent("project_demo_click", { href: link.href.slice(0, 200) });
  };
  document.addEventListener("click", onClick, { capture: true });
  return () => document.removeEventListener("click", onClick, { capture: true });
};
