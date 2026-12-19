import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { animate, useInView } from "framer-motion";
import { fetchAboutContent, fetchGitHubStats } from "../services/aboutService.js";
import { toAboutView } from "./aboutModel.js";

/** Loads the About document + live GitHub numbers. status: loading | ready | error */
export const useAboutPage = () => {
  const [state, setState] = useState({ status: "loading", content: null, github: null });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    let alive = true;
    (async () => {
      const [content, github] = await Promise.all([
        fetchAboutContent(controller.signal).catch(() => null),
        fetchGitHubStats(controller.signal).catch(() => null),
      ]);
      if (!alive) return;
      setState({ status: content ? "ready" : "error", content, github });
    })();
    return () => { alive = false; controller.abort(); };
  }, [attempt]);

  const view = useMemo(() => toAboutView(state.content, state.github), [state.content, state.github]);
  const retry = useCallback(() => { setState((s) => ({ ...s, status: "loading" })); setAttempt((n) => n + 1); }, []);
  return { status: state.status, view, retry };
};

/** Live wall-clock in the owner's time zone, plus the offset from the visitor. */
export const useLocalClock = (timeZone) => {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 15000);
    return () => clearInterval(id);
  }, []);
  return useMemo(() => {
    if (!timeZone) return null;
    try {
      const time = new Intl.DateTimeFormat("tr-TR", { timeZone, hour: "2-digit", minute: "2-digit" }).format(now);
      const hour = Number(new Intl.DateTimeFormat("en-GB", { timeZone, hour: "2-digit", hourCycle: "h23" }).format(now));
      const theirs = new Date(now.toLocaleString("en-US", { timeZone }));
      const mine = new Date(now.toLocaleString("en-US"));
      const diff = Math.round((theirs - mine) / 36e5);
      const awake = hour >= 8 && hour < 23;
      return { time, diff, awake };
    } catch {
      return null;
    }
  }, [now, timeZone]);
};

/** Which section id is in the reading zone (for the index rail). */
export const useActiveSection = (ids) => {
  const [active, setActive] = useState(ids[0] || null);
  const key = ids.join("|");
  useEffect(() => {
    if (!("IntersectionObserver" in window)) return undefined;
    const els = key.split("|").map((id) => document.getElementById(`ax-${id}`)).filter(Boolean);
    const io = new IntersectionObserver((entries) => {
      const hit = entries.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0];
      if (hit) setActive(hit.target.id.replace(/^ax-/, ""));
    }, { rootMargin: "-35% 0px -55% 0px" });
    els.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, [key]);
  return active;
};

/** Counts up to `value` the first time the element is seen. */
export const useCountUp = (value, { reduced, duration = 1.6 } = {}) => {
  const ref = useRef(null);
  const seen = useInView(ref, { once: true, amount: 0.6 });
  const numeric = typeof value === "number" && Number.isFinite(value);
  const [shown, setShown] = useState(numeric ? 0 : value);
  useEffect(() => {
    if (!numeric) { setShown(value); return undefined; }
    if (!seen) return undefined;
    if (reduced) { setShown(value); return undefined; }
    const controls = animate(0, value, { duration, ease: [0.16, 1, 0.3, 1], onUpdate: (v) => setShown(Math.round(v)) });
    return () => controls.stop();
  }, [seen, value, numeric, reduced, duration]);
  return [ref, numeric ? new Intl.NumberFormat("tr-TR").format(shown) : shown];
};

/** Clipboard with a short "copied" flag. */
export const useCopy = (timeout = 1600) => {
  const [copied, setCopied] = useState(null);
  const copy = useCallback(async (text, id = "default") => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(id);
      setTimeout(() => setCopied((c) => (c === id ? null : c)), timeout);
      return true;
    } catch {
      return false;
    }
  }, [timeout]);
  return [copied, copy];
};
