import React, { memo, useEffect, useState, useId, useCallback } from "react";
import DOMPurify from "dompurify";
import { Maximize2, X, GitBranch } from "lucide-react";
import { useTheme } from "../../../../core/context/ThemeContext.jsx";
import "./BlogMermaid.css";

let mermaidInstance = null;
let elkRegistered = false;
const getMermaid = async () => {
  if (!mermaidInstance) {
    const [mermaidMod, elkMod] = await Promise.all([
      import("mermaid"),
      import("@mermaid-js/layout-elk"),
    ]);
    mermaidInstance = mermaidMod.default;
    if (!elkRegistered) {
      mermaidInstance.registerLayoutLoaders(elkMod.default);
      elkRegistered = true;
    }
  }
  return mermaidInstance;
};

// Editorial tokens: paper + ink with hairline strokes, so diagrams read as
// part of the printed page in both themes (no foreign indigo chart look).
const THEME_VARS = {
  light: {
    fontSize: "13px",
    background: "transparent",
    primaryColor: "#f7f5f0",
    primaryBorderColor: "#121110",
    primaryTextColor: "#121110",
    secondaryColor: "#efece6",
    secondaryBorderColor: "#8a857c",
    tertiaryColor: "#fbfaf7",
    lineColor: "#6f6a62",
    textColor: "#121110",
    edgeLabelBackground: "#eeece8",
    clusterBkg: "#f1eee8",
    clusterBorder: "#c9c4ba",
    noteBkgColor: "#fbf1e6",
    noteBorderColor: "#ff7a45",
  },
  dark: {
    fontSize: "13px",
    background: "transparent",
    primaryColor: "#1b1b1f",
    primaryBorderColor: "#f2efe9",
    primaryTextColor: "#f2efe9",
    secondaryColor: "#232327",
    secondaryBorderColor: "#77736c",
    tertiaryColor: "#151518",
    lineColor: "#9b968e",
    textColor: "#f2efe9",
    edgeLabelBackground: "#111113",
    clusterBkg: "#18181b",
    clusterBorder: "#3a3a40",
    noteBkgColor: "#2a1d15",
    noteBorderColor: "#ff7a45",
  },
};

// useMaxWidth:true → mermaid emits an SVG with a viewBox and width:100%,
// so it always scales fluidly to the blog column's width (no manual zoom needed).
// layout:"elk" swaps mermaid's default dagre layered algorithm for the ELK
// engine, which packs nodes tighter and avoids the long, disproportionate
// edges dagre produces on multi-branch flowcharts — shapes stay readable
// instead of shrinking relative to over-long connector lines.
const buildConfig = (theme) => ({
  startOnLoad: false,
  securityLevel: "strict",
  fontFamily: "'Inter', system-ui, -apple-system, sans-serif",
  theme: "base",
  themeVariables: theme === "dark" ? THEME_VARS.dark : THEME_VARS.light,
  layout: "elk",
  elk: {
    mergeEdges: true,
    nodePlacementStrategy: "NETWORK_SIMPLEX",
  },
  flowchart: { useMaxWidth: true, htmlLabels: true, curve: "basis", padding: 14, nodeSpacing: 28, rankSpacing: 40 },
  sequence: { useMaxWidth: true, wrap: true, boxMargin: 8, messageFontSize: 13, actorFontSize: 13 },
  gantt: { useMaxWidth: true },
  pie: { useMaxWidth: true },
  er: { useMaxWidth: true },
  journey: { useMaxWidth: true },
  mindmap: { useMaxWidth: true },
  state: { useMaxWidth: true },
});

const BlogMermaid = memo(({ chart }) => {
  const { theme } = useTheme();
  const uid = useId().replace(/[:]/g, "");
  const [svg, setSvg] = useState(null);
  const [error, setError] = useState(null);
  const [expanded, setExpanded] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;

    const render = async () => {
      if (!chart || !chart.trim()) {
        setError({ kind: "syntax", message: "Boş diyagram verisi." });
        return;
      }
      let mermaid;
      try {
        mermaid = await getMermaid();
      } catch {
        // Stale dev deps or a dropped connection: the chunk itself failed.
        if (!cancelled) { setError({ kind: "load" }); setSvg(null); }
        return;
      }
      try {
        mermaid.initialize(buildConfig(theme));
        const { svg: renderedSvg } = await mermaid.render(`bm-${uid}`, chart.trim());
        if (!cancelled) {
          setSvg(DOMPurify.sanitize(renderedSvg, {
            USE_PROFILES: { svg: true, svgFilters: true },
            FORBID_TAGS: ["script", "foreignObject"],
            FORBID_ATTR: ["onload", "onerror", "onclick"],
          }));
          setError(null);
        }
      } catch (e) {
        if (!cancelled) {
          setError({ kind: "syntax", message: e?.message || "Diyagram render edilemedi." });
          setSvg(null);
        }
      }
    };

    render();
    return () => {
      cancelled = true;
    };
  }, [chart, theme, uid, attempt]);

  useEffect(() => {
    if (!expanded) return;
    const onKeyDown = (e) => {
      if (e.key === "Escape") setExpanded(false);
    };
    document.addEventListener("keydown", onKeyDown);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = prevOverflow;
    };
  }, [expanded]);

  const openExpanded = useCallback(() => setExpanded(true), []);
  const closeExpanded = useCallback(() => setExpanded(false), []);

  if (error) {
    return (
      <div className="bm-error" role="alert">
        <span>
          {error.kind === "load"
            ? "Diyagram modülü yüklenemedi. Bağlantı ya da önbellek sorunu olabilir."
            : `Diyagram çizilemedi: ${error.message}`}
        </span>
        {error.kind === "load" && (
          <button type="button" className="bm-toolbar__btn bm-retry" onClick={() => { setError(null); setAttempt((n) => n + 1); }}>
            Tekrar dene
          </button>
        )}
      </div>
    );
  }

  if (!svg) {
    return (
      <div className="bm-loading">
        <div className="bm-loading__spinner" />
        <span>Diyagram çiziliyor…</span>
      </div>
    );
  }

  return (
    <>
      <div className="bm-wrap">
        <div className="bm-toolbar">
          <span className="bm-toolbar__label">
            <GitBranch size={13} />
            Diyagram
          </span>
          <button
            type="button"
            className="bm-toolbar__btn"
            onClick={openExpanded}
            aria-label="Diyagrami tam ekran gor"
            title="Tam ekran"
          >
            <Maximize2 size={14} />
          </button>
        </div>
        <div className="bm-diagram" dangerouslySetInnerHTML={{ __html: svg }} />
      </div>

      {expanded && (
        <div className="bm-modal-overlay" onClick={closeExpanded} role="presentation">
          <div className="bm-modal" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true">
            <div className="bm-modal-toolbar">
              <span className="bm-toolbar__label bm-toolbar__label--modal">
                <GitBranch size={13} />
                Diyagram
              </span>
              <button type="button" className="bm-modal-close" onClick={closeExpanded} aria-label="Kapat">
                <X size={18} />
              </button>
            </div>
            <div className="bm-modal-scroll">
              <div className="bm-diagram bm-diagram--expanded" dangerouslySetInnerHTML={{ __html: svg }} />
            </div>
          </div>
        </div>
      )}
    </>
  );
});

BlogMermaid.displayName = "BlogMermaid";
export default BlogMermaid;
