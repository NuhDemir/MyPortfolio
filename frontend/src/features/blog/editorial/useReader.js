import { useCallback, useEffect, useState } from "react";

/** Reader hooks for the article page (UI lives in reader.jsx). */

/* ── Article DOM enhancements ───────────────────────────────────────────── */
export const useArticleEnhancements = (contentRef, content, { reduced }) => {
  useEffect(() => {
    const root = contentRef.current?.querySelector(".blog-detail__content");
    if (!root || !content) return undefined;
    let observer;
    // Runs after the TOC hook has given headings their ids.
    const t = setTimeout(() => {
      // 1) Blocks rise in as they enter the viewport.
      const blocks = Array.from(root.children);
      if (!reduced && "IntersectionObserver" in window) {
        blocks.forEach((el) => {
          const r = el.getBoundingClientRect();
          if (r.top > window.innerHeight * 0.92) el.classList.add("bx-rv");
        });
        observer = new IntersectionObserver((entries) => {
          entries.forEach((e) => {
            if (e.isIntersecting) { e.target.classList.add("is-in"); observer.unobserve(e.target); }
          });
        }, { rootMargin: "0px 0px -8% 0px", threshold: 0.05 });
        blocks.forEach((el) => el.classList.contains("bx-rv") && observer.observe(el));
      }
      // 2) Permalink on every section heading.
      root.querySelectorAll("h2[id], h3[id]").forEach((h) => {
        if (h.querySelector(".bx-anchor")) return;
        const a = document.createElement("a");
        a.className = "bx-anchor";
        a.href = `#${h.id}`;
        a.setAttribute("aria-label", "Bu bölümün bağlantısını kopyala");
        a.textContent = "#";
        a.addEventListener("click", (ev) => {
          ev.preventDefault();
          const url = `${window.location.origin}${window.location.pathname}#${h.id}`;
          navigator.clipboard?.writeText(url).catch(() => {});
          window.history.replaceState(null, "", `#${h.id}`);
          a.dataset.copied = "true";
          setTimeout(() => { delete a.dataset.copied; }, 1400);
        });
        h.appendChild(a);
      });
    }, 260);
    return () => { clearTimeout(t); observer?.disconnect(); };
  }, [contentRef, content, reduced]);
};

/* ── Reader preferences ─────────────────────────────────────────────────── */
const KEY = "blog-reader-prefs";
export const SIZES = ["s", "m", "l"];
const readPrefs = () => {
  try { return { size: "m", focus: false, ...JSON.parse(localStorage.getItem(KEY) || "{}") }; } catch { return { size: "m", focus: false }; }
};

export const useReaderPrefs = () => {
  const [prefs, setPrefs] = useState(readPrefs);
  useEffect(() => { try { localStorage.setItem(KEY, JSON.stringify(prefs)); } catch { /* private mode */ } }, [prefs]);
  const setSize = useCallback((size) => setPrefs((p) => ({ ...p, size })), []);
  const step = useCallback((d) => setPrefs((p) => ({ ...p, size: SIZES[Math.max(0, Math.min(2, SIZES.indexOf(p.size) + d))] })), []);
  const toggleFocus = useCallback(() => setPrefs((p) => ({ ...p, focus: !p.focus })), []);

  // Keyboard: "+"/"-" text size, "f" focus mode (ignored while typing).
  useEffect(() => {
    const onKey = (e) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (/^(INPUT|TEXTAREA|SELECT)$/.test(e.target?.tagName) || e.target?.isContentEditable) return;
      if (e.key === "+" || e.key === "=") step(1);
      else if (e.key === "-") step(-1);
      else if (e.key === "f" || e.key === "F") toggleFocus();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [step, toggleFocus]);

  return { ...prefs, setSize, toggleFocus };
};

/* ── Time left ──────────────────────────────────────────────────────────── */
export const useTimeLeft = (articleRef, readingTime) => {
  const [state, setState] = useState({ left: readingTime, progress: 0 });
  useEffect(() => {
    let raf = 0;
    const measure = () => {
      raf = 0;
      const el = articleRef.current;
      if (!el) return;
      const r = el.getBoundingClientRect();
      const span = r.height - window.innerHeight * 0.6;
      const p = span > 0 ? Math.min(1, Math.max(0, (window.innerHeight * 0.3 - r.top) / span)) : 0;
      const left = Math.max(0, Math.ceil(readingTime * (1 - p)));
      setState((s) => (Math.abs(s.progress - p) < 0.002 && s.left === left ? s : { left, progress: p }));
    };
    const onScroll = () => { if (!raf) raf = requestAnimationFrame(measure); };
    measure();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, [articleRef, readingTime]);
  return state;
};
