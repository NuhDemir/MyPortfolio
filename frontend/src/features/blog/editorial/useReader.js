import { useCallback, useEffect, useRef, useState } from "react";

/**
 * SOLID Reader Hooks for BlogDetailPage:
 *   - useArticleEnhancements: MutationObserver-safe reveal, heading permalinks & J/K jump
 *   - useReaderPrefs: persisted Typography Studio (size, font, leading, measure, paper, focus, ruler, dyslexia)
 *   - useTimeLeft: single unified rAF scroll telemetry (eliminates duplicate scroll listeners)
 *   - useReadingResume: saves & restores last scroll position per article
 *   - useSpeechReader: Web Speech API audio reader (play/pause/stop/speed)
 *   - useArticleNotes: personal persisted margin notes per article
 *   - useArticleSearch: in-article live search with match jump
 */

export const vibrateLight = () => {
  if (typeof navigator !== "undefined" && typeof navigator.vibrate === "function") {
    try { navigator.vibrate(8); } catch { /* ignore */ }
  }
};

/* ── 1. Article DOM enhancements (MutationObserver + IntersectionObserver) ─ */
export const useArticleEnhancements = (contentRef, content, { reduced }) => {
  useEffect(() => {
    const root = contentRef.current?.querySelector(".blog-detail__content");
    if (!root || !content) return undefined;

    let io;
    const enhance = () => {
      const blocks = Array.from(root.children);
      if (!reduced && "IntersectionObserver" in window) {
        if (!io) {
          io = new IntersectionObserver(
            (entries) => {
              entries.forEach((e) => {
                if (e.isIntersecting) {
                  e.target.classList.add("is-in");
                  io.unobserve(e.target);
                }
              });
            },
            { rootMargin: "0px 0px -6% 0px", threshold: 0.04 },
          );
        }
        blocks.forEach((el) => {
          if (el.dataset.bxObserved) return;
          el.dataset.bxObserved = "1";
          const r = el.getBoundingClientRect();
          if (r.top > window.innerHeight * 0.94) {
            el.classList.add("bx-rv");
            io.observe(el);
          }
        });
      }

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
          vibrateLight();
          a.dataset.copied = "true";
          setTimeout(() => { delete a.dataset.copied; }, 1400);
        });
        h.appendChild(a);
      });
    };

    const tid = setTimeout(enhance, 180);
    const mo = new MutationObserver(() => enhance());
    mo.observe(root, { childList: true, subtree: true });

    return () => {
      clearTimeout(tid);
      mo.disconnect();
      io?.disconnect();
    };
  }, [contentRef, content, reduced]);
};

/* ── 2. Typography & Reader Preferences ────────────────────────────────── */
const KEY = "blog-reader-prefs-v2";
export const SIZES = ["xs", "s", "m", "l", "xl"];
export const FONTS = [
  { id: "sans", label: "Figtree" },
  { id: "serif", label: "Serif" },
  { id: "mono", label: "Mono" },
];
export const LEADINGS = [
  { id: "compact", label: "Sıkı" },
  { id: "normal", label: "Dengeli" },
  { id: "relaxed", label: "Ferah" },
];
export const MEASURES = [
  { id: "narrow", label: "Dar" },
  { id: "normal", label: "İdeal" },
  { id: "wide", label: "Geniş" },
];
export const PAPERS = [
  { id: "auto", label: "Otomatik" },
  { id: "sepia", label: "Sepya" },
  { id: "ivory", label: "Fildişi" },
  { id: "ink", label: "Gece" },
];

const DEFAULT_PREFS = Object.freeze({
  size: "m",
  font: "sans",
  leading: "normal",
  measure: "normal",
  paper: "auto",
  focus: false,
  ruler: false,
  dyslexia: false,
});

const readPrefs = () => {
  try {
    return { ...DEFAULT_PREFS, ...JSON.parse(localStorage.getItem(KEY) || "{}") };
  } catch {
    return { ...DEFAULT_PREFS };
  }
};

export const useReaderPrefs = () => {
  const [prefs, setPrefs] = useState(readPrefs);
  useEffect(() => {
    try { localStorage.setItem(KEY, JSON.stringify(prefs)); } catch { /* private mode */ }
  }, [prefs]);

  const setPref = useCallback((key, value) => setPrefs((p) => ({ ...p, [key]: value })), []);
  const setSize = useCallback((size) => setPref("size", size), [setPref]);
  const stepSize = useCallback((d) => {
    setPrefs((p) => ({
      ...p,
      size: SIZES[Math.max(0, Math.min(SIZES.length - 1, SIZES.indexOf(p.size) + d))],
    }));
  }, []);
  const toggleFocus = useCallback(() => setPrefs((p) => ({ ...p, focus: !p.focus })), []);
  const toggleRuler = useCallback(() => setPrefs((p) => ({ ...p, ruler: !p.ruler })), []);
  const toggleDyslexia = useCallback(() => setPrefs((p) => ({ ...p, dyslexia: !p.dyslexia })), []);
  const resetPrefs = useCallback(() => setPrefs({ ...DEFAULT_PREFS }), []);

  return {
    ...prefs,
    setPref,
    setSize,
    stepSize,
    toggleFocus,
    toggleRuler,
    toggleDyslexia,
    resetPrefs,
  };
};

/* ── 3. Unified rAF Scroll Telemetry (Single Scroll Listener) ──────────── */
export const useTimeLeft = (articleRef, readingTime, wordCount = 0) => {
  const [state, setState] = useState({
    left: readingTime,
    wordsLeft: wordCount,
    progress: 0,
    showDock: false,
    passed80: false,
  });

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
      const wordsLeft = Math.max(0, Math.round(wordCount * (1 - p)));
      const comments = document.getElementById("comments-section");
      const nearEnd = comments ? comments.getBoundingClientRect().top < window.innerHeight * 0.65 : false;
      const showDock = window.scrollY > 440 && !nearEnd;
      const maxDoc = document.documentElement.scrollHeight - window.innerHeight;
      const passed80 = maxDoc > 0 && window.scrollY / maxDoc > 0.82;

      setState((s) =>
        Math.abs(s.progress - p) < 0.004 && s.left === left && s.showDock === showDock && s.passed80 === passed80
          ? s
          : { left, wordsLeft, progress: p, showDock, passed80 },
      );
    };
    const onScroll = () => { if (!raf) raf = requestAnimationFrame(measure); };
    measure();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll, { passive: true });
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, [articleRef, readingTime, wordCount]);

  return state;
};

/* ── 4. Reading Position Memory (Resume Where You Left Off) ────────────── */
const POS_PREFIX = "nd_blog_pos_";

export const useReadingResume = (slug, progress) => {
  const [savedPos, setSavedPos] = useState(null);

  useEffect(() => {
    if (!slug) return;
    try {
      const raw = JSON.parse(localStorage.getItem(`${POS_PREFIX}${slug}`) || "null");
      if (raw && raw.pct >= 12 && raw.pct < 92 && raw.y > 400) {
        setSavedPos(raw);
      } else {
        setSavedPos(null);
      }
    } catch {
      setSavedPos(null);
    }
  }, [slug]);

  useEffect(() => {
    if (!slug || progress < 0.05) return;
    const pct = Math.round(progress * 100);
    try {
      if (pct >= 94) {
        localStorage.removeItem(`${POS_PREFIX}${slug}`);
      } else {
        localStorage.setItem(`${POS_PREFIX}${slug}`, JSON.stringify({ y: Math.round(window.scrollY), pct }));
      }
    } catch { /* ignore */ }
  }, [slug, progress]);

  const resume = useCallback(() => {
    if (!savedPos) return;
    window.scrollTo({ top: savedPos.y, behavior: "smooth" });
    setSavedPos(null);
  }, [savedPos]);

  const dismiss = useCallback(() => setSavedPos(null), []);

  return { savedPos, resume, dismiss };
};

/* ── 5. Web Speech API Audio Reader (TTS) ──────────────────────────────── */
export const useSpeechReader = (contentRef) => {
  const supported = typeof window !== "undefined" && "speechSynthesis" in window;
  const [speaking, setSpeaking] = useState(false);
  const [paused, setPaused] = useState(false);
  const [rate, setRate] = useState(1);

  const stop = useCallback(() => {
    if (!supported) return;
    window.speechSynthesis.cancel();
    setSpeaking(false);
    setPaused(false);
  }, [supported]);

  useEffect(() => () => stop(), [stop]);

  const start = useCallback((customRate) => {
    if (!supported) return;
    const text = contentRef.current?.innerText?.replace(/\s+/g, " ").trim();
    if (!text) return;
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text.slice(0, 12000));
    utter.lang = "tr-TR";
    utter.rate = customRate ?? rate;
    utter.onend = () => { setSpeaking(false); setPaused(false); };
    utter.onerror = () => { setSpeaking(false); setPaused(false); };
    window.speechSynthesis.speak(utter);
    setSpeaking(true);
    setPaused(false);
  }, [supported, contentRef, rate]);

  const toggle = useCallback(() => {
    if (!supported) return;
    if (!speaking) { start(); return; }
    if (paused) {
      window.speechSynthesis.resume();
      setPaused(false);
    } else {
      window.speechSynthesis.pause();
      setPaused(true);
    }
  }, [supported, speaking, paused, start]);

  const changeRate = useCallback((nextRate) => {
    setRate(nextRate);
    if (speaking) start(nextRate);
  }, [speaking, start]);

  return { supported, speaking, paused, rate, toggle, stop, changeRate };
};

/* ── 6. Personal Persisted Margin Notes ────────────────────────────────── */
const NOTES_PREFIX = "nd_blog_notes_";

export const useArticleNotes = (slug) => {
  const [notes, setNotes] = useState([]);

  useEffect(() => {
    if (!slug) return;
    try {
      setNotes(JSON.parse(localStorage.getItem(`${NOTES_PREFIX}${slug}`) || "[]"));
    } catch {
      setNotes([]);
    }
  }, [slug]);

  const persist = useCallback((next) => {
    setNotes(next);
    if (!slug) return;
    try { localStorage.setItem(`${NOTES_PREFIX}${slug}`, JSON.stringify(next)); } catch { /* ignore */ }
  }, [slug]);

  const addNote = useCallback((text, quote = "") => {
    const clean = String(text || "").trim();
    if (!clean) return;
    const item = {
      id: `${Date.now()}`,
      text: clean,
      quote: String(quote || "").trim(),
      at: new Date().toLocaleTimeString("tr-TR", { hour: "2-digit", minute: "2-digit" }),
    };
    persist([item, ...notes]);
  }, [notes, persist]);

  const removeNote = useCallback((id) => {
    persist(notes.filter((n) => n.id !== id));
  }, [notes, persist]);

  return { notes, addNote, removeNote };
};

/* ── 7. In-Article Keyword Search ──────────────────────────────────────── */
export const useArticleSearch = (contentRef) => {
  const [query, setQuery] = useState("");
  const [matches, setMatches] = useState([]);
  const [cursor, setCursor] = useState(0);
  const lastElsRef = useRef([]);

  const clearMarks = useCallback(() => {
    lastElsRef.current.forEach((el) => el.classList.remove("bx-find-hit", "bx-find-cur"));
    lastElsRef.current = [];
  }, []);

  useEffect(() => {
    clearMarks();
    const q = query.trim().toLocaleLowerCase("tr");
    const root = contentRef.current?.querySelector(".blog-detail__content");
    if (!q || !root) { setMatches([]); setCursor(0); return; }

    const els = Array.from(root.querySelectorAll("p, li, h2, h3, h4, blockquote, td")).filter((el) =>
      (el.textContent || "").toLocaleLowerCase("tr").includes(q),
    );
    els.forEach((el) => el.classList.add("bx-find-hit"));
    lastElsRef.current = els;
    setMatches(els);
    setCursor(0);
    if (els[0]) {
      els[0].classList.add("bx-find-cur");
      els[0].scrollIntoView({ behavior: "smooth", block: "center" });
    }
    return () => clearMarks();
  }, [query, contentRef, clearMarks]);

  const jump = useCallback((dir) => {
    if (!matches.length) return;
    matches[cursor]?.classList.remove("bx-find-cur");
    const next = (cursor + dir + matches.length) % matches.length;
    matches[next]?.classList.add("bx-find-cur");
    matches[next]?.scrollIntoView({ behavior: "smooth", block: "center" });
    setCursor(next);
  }, [matches, cursor]);

  return { query, setQuery, count: matches.length, cursor, jump, clear: () => setQuery("") };
};
