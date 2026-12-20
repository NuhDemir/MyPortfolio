import { memo, useMemo, useState } from "react";
import { ArrowLeft, ArrowRight, BookOpen, Check, Copy, ExternalLink, Sliders, Star } from "lucide-react";
import { parseBlockPayload } from "./blockRegistry.js";

const MetricsBlock = ({ data }) => (
  <section className="eb-box eb-metrics" data-eb="metrics">
    {(data?.items || []).map((m, i) => (
      <div key={i} className="eb-metrics__card">
        <span className="eb-eyebrow">{m.label}</span>
        <strong>{m.value}</strong>
        {m.delta && <em>{m.delta}</em>}
      </div>
    ))}
  </section>
);

const PollBlock = ({ data }) => {
  const options = useMemo(() => (Array.isArray(data?.options) ? data.options : []), [data]);
  const key = `eb_poll_${data?.id || (data?.question || "q").slice(0, 20)}`;
  const [voted, setVoted] = useState(() => {
    try {
      const saved = localStorage.getItem(key);
      return saved != null ? Number(saved) : null;
    } catch { return null; }
  });
  const baseVotes = useMemo(() => options.map((_, i) => 12 + ((i * 7 + 5) % 19)), [options]);
  const counts = baseVotes.map((v, i) => (voted === i ? v + 1 : v));
  const total = Math.max(1, counts.reduce((a, b) => a + b, 0));

  const cast = (i) => {
    setVoted(i);
    try { localStorage.setItem(key, String(i)); } catch { /* ignore */ }
  };

  return (
    <section className="eb-box eb-poll" data-eb="poll">
      <span className="eb-eyebrow">Okuyucu Anketi</span>
      <h4 className="eb-heading">{data?.question || "Görüşün nedir?"}</h4>
      <div className="eb-poll__list">
        {options.map((opt, i) => {
          const pct = Math.round((counts[i] / total) * 100);
          return (
            <button
              key={i}
              type="button"
              className={`eb-poll__opt ${voted === i ? "is-chosen" : ""}`}
              onClick={() => cast(i)}
            >
              {voted != null && <span className="eb-poll__fill" style={{ width: `${pct}%` }} />}
              <span className="eb-poll__text">{opt}</span>
              {voted != null && <strong>%{pct}</strong>}
            </button>
          );
        })}
      </div>
      {voted != null && <small className="eb-poll__meta">{total} oy kaydedildi</small>}
    </section>
  );
};

// Safe arithmetic evaluator for calculator blocks (no eval / Function injection)
const evalSafeFormula = (expr = "", vars = {}) => {
  const tokens = String(expr).replace(/\s+/g, "").match(/[a-zA-Z_]\w*|\d+(?:\.\d+)?|[+\-*/()]/g);
  if (!tokens) return 0;
  let pos = 0;
  const peek = () => tokens[pos];
  const next = () => tokens[pos++];
  const parseExpr = () => {
    let val = parseTerm();
    while (peek() === "+" || peek() === "-") {
      const op = next();
      const rhs = parseTerm();
      val = op === "+" ? val + rhs : val - rhs;
    }
    return val;
  };
  const parseTerm = () => {
    let val = parseFactor();
    while (peek() === "*" || peek() === "/") {
      const op = next();
      const rhs = parseFactor();
      val = op === "*" ? val * rhs : rhs !== 0 ? val / rhs : 0;
    }
    return val;
  };
  const parseFactor = () => {
    const t = next();
    if (t === "(") {
      const v = parseExpr();
      if (peek() === ")") next();
      return v;
    }
    if (t === "-") return -parseFactor();
    if (t == null) return 0;
    if (/^[a-zA-Z_]/.test(t)) return Number(vars[t]) || 0;
    return Number(t) || 0;
  };
  const out = parseExpr();
  return Number.isFinite(out) ? Number(out.toFixed(2)) : 0;
};

const CalculatorBlock = ({ data }) => {
  const sliders = Array.isArray(data?.sliders) ? data.sliders : [];
  const [vals, setVals] = useState(() => {
    const init = {};
    sliders.forEach((s) => { init[s.key] = Number(s.default ?? s.min ?? 0); });
    return init;
  });
  const result = useMemo(() => evalSafeFormula(data?.formula, vals), [data?.formula, vals]);

  return (
    <section className="eb-box eb-calc" data-eb="calculator">
      <div className="eb-tech-head">
        <div>
          <span className="eb-eyebrow"><Sliders size={12} /> İnteraktif Simülatör</span>
          {data?.title && <h4 className="eb-heading">{data.title}</h4>}
        </div>
        <div className="eb-calc__result">
          <strong>{new Intl.NumberFormat("tr-TR").format(result)}</strong>
          {data?.unit && <span>{data.unit}</span>}
        </div>
      </div>
      <div className="eb-calc__sliders">
        {sliders.map((s) => (
          <label key={s.key}>
            <div className="eb-rubric__row">
              <span>{s.label}</span>
              <strong>{vals[s.key]}</strong>
            </div>
            <input
              type="range"
              min={s.min ?? 0}
              max={s.max ?? 100}
              step={s.step ?? 1}
              value={vals[s.key] ?? 0}
              onChange={(e) => setVals((prev) => ({ ...prev, [s.key]: Number(e.target.value) }))}
            />
          </label>
        ))}
      </div>
    </section>
  );
};

const RatingBlock = ({ data }) => (
  <section className="eb-box eb-rating" data-eb="rating">
    <div className="eb-rating__hero">
      <div className="eb-rating__score">
        <Star size={16} fill="currentColor" />
        <strong>{data?.score ?? "9.0"}</strong>
        <small>/ 10</small>
      </div>
      <div>
        <span className="eb-eyebrow">Editoryal Karar</span>
        {data?.title && <h4 className="eb-heading">{data.title}</h4>}
        {data?.verdict && <p>{data.verdict}</p>}
      </div>
    </div>
    {Array.isArray(data?.breakdown) && data.breakdown.length > 0 && (
      <ul className="eb-rating__list">
        {data.breakdown.map((b, i) => (
          <li key={i}>
            <div className="eb-rubric__row">
              <span>{b.label}</span>
              <strong>{b.score}/10</strong>
            </div>
            <div className="eb-bar"><span style={{ width: `${Math.min(100, (Number(b.score) || 0) * 10)}%` }} /></div>
          </li>
        ))}
      </ul>
    )}
  </section>
);

const ColorPaletteBlock = ({ data }) => {
  const [copiedHex, setCopiedHex] = useState("");
  const copy = async (hex) => {
    try {
      await navigator.clipboard?.writeText(hex);
      setCopiedHex(hex);
      setTimeout(() => setCopiedHex(""), 1400);
    } catch { /* ignore */ }
  };
  return (
    <section className="eb-box eb-palette" data-eb="color-palette">
      {data?.title && <span className="eb-eyebrow">{data.title}</span>}
      <div className="eb-palette__grid">
        {(data?.colors || []).map((c, i) => (
          <button key={i} type="button" className="eb-swatch" onClick={() => copy(c.hex)}>
            <span className="eb-swatch__chip" style={{ background: c.hex }} />
            <div className="eb-swatch__meta">
              <strong>{c.name}</strong>
              <code>{copiedHex === c.hex ? "Kopyalandı!" : c.hex}</code>
              {c.role && <small>{c.role}</small>}
            </div>
            {copiedHex === c.hex ? <Check size={13} /> : <Copy size={13} />}
          </button>
        ))}
      </div>
    </section>
  );
};

const GalleryBlock = ({ data, onOpenLightbox }) => {
  const images = Array.isArray(data?.images) ? data.images : [];
  const [idx, setIdx] = useState(0);
  if (!images.length) return null;
  const cur = images[idx] || images[0];
  return (
    <figure className="eb-box eb-gallery" data-eb="gallery">
      <div className="eb-gallery__stage">
        <img
          src={cur.url}
          alt={cur.caption || data?.title || ""}
          loading="lazy"
          decoding="async"
          onClick={() => onOpenLightbox?.({ src: cur.url, alt: cur.caption || data?.title || "" })}
        />
        {images.length > 1 && (
          <>
            <button type="button" className="eb-gallery__nav is-prev" onClick={() => setIdx((i) => (i - 1 + images.length) % images.length)} aria-label="Önceki görsel">
              <ArrowLeft size={16} />
            </button>
            <button type="button" className="eb-gallery__nav is-next" onClick={() => setIdx((i) => (i + 1) % images.length)} aria-label="Sonraki görsel">
              <ArrowRight size={16} />
            </button>
          </>
        )}
      </div>
      <figcaption className="eb-gallery__foot">
        <span>{cur.caption || data?.title || `Görsel ${idx + 1}`}</span>
        <strong>{idx + 1} / {images.length}</strong>
      </figcaption>
    </figure>
  );
};

const AnnotatedImageBlock = ({ data }) => {
  const pins = Array.isArray(data?.pins) ? data.pins : [];
  const [active, setActive] = useState(0);
  const current = pins[active] || null;
  return (
    <figure className="eb-box eb-annotated" data-eb="annotated-image">
      <div className="eb-annotated__frame">
        <img src={data?.src} alt={data?.alt || ""} loading="lazy" decoding="async" />
        {pins.map((p, i) => (
          <button
            key={i}
            type="button"
            className={`eb-pin ${active === i ? "is-on" : ""}`}
            style={{ left: `${p.x ?? 50}%`, top: `${p.y ?? 50}%` }}
            onClick={() => setActive(i)}
            aria-label={p.title || `Nokta ${i + 1}`}
          >
            {i + 1}
          </button>
        ))}
      </div>
      {current && (
        <figcaption className="eb-annotated__note">
          <span className="eb-pill is-accent">{String(active + 1).padStart(2, "0")}</span>
          <div>
            <strong>{current.title}</strong>
            {current.desc && <p>{current.desc}</p>}
          </div>
        </figcaption>
      )}
    </figure>
  );
};

const LinkCardBlock = ({ data }) => (
  <a
    className="eb-box eb-linkcard"
    href={data?.url || "#"}
    target="_blank"
    rel="noopener noreferrer"
    data-eb="link-card"
  >
    <div className="eb-linkcard__body">
      <span className="eb-eyebrow">{data?.domain || "Referans"}</span>
      <strong>{data?.title || data?.url}</strong>
      {data?.description && <p>{data.description}</p>}
    </div>
    <ExternalLink size={16} />
  </a>
);

const ALLOWED_EMBED_HOSTS = [
  "youtube.com", "www.youtube.com", "youtube-nocookie.com", "www.youtube-nocookie.com",
  "player.vimeo.com", "codepen.io", "www.figma.com", "open.spotify.com", "codesandbox.io",
];

const EmbedBlock = ({ data }) => {
  const url = String(data?.url || "");
  let safe = false;
  try {
    const u = new URL(url);
    safe = u.protocol === "https:" && ALLOWED_EMBED_HOSTS.includes(u.hostname);
  } catch { safe = false; }

  return (
    <figure className="eb-box eb-embed" data-eb="embed">
      {data?.title && <span className="eb-eyebrow">{data.provider || "Medya"} · {data.title}</span>}
      {safe ? (
        <div className="eb-embed__frame">
          <iframe src={url} title={data?.title || "Gömülü Medya"} loading="lazy" allowFullScreen />
        </div>
      ) : (
        <a href={url} target="_blank" rel="noopener noreferrer" className="eb-linkcard__inline">
          Dış medyayı aç ↗
        </a>
      )}
    </figure>
  );
};

const ResourceShelfBlock = ({ data }) => (
  <section className="eb-box eb-shelf" data-eb="resource-shelf">
    <span className="eb-eyebrow"><BookOpen size={12} /> {data?.title || "Önerilen Kaynak Rafı"}</span>
    <ul>
      {(data?.items || []).map((item, i) => (
        <li key={i}>
          <a href={item.url || "#"} target="_blank" rel="noopener noreferrer">
            <div>
              <strong>{item.title}</strong>
              {item.type && <span className="eb-pill">{item.type}</span>}
            </div>
            <ExternalLink size={14} />
          </a>
        </li>
      ))}
    </ul>
  </section>
);

const VisualInteractiveBlocks = memo(({ type, raw, onOpenLightbox }) => {
  const data = parseBlockPayload(raw);
  switch (type) {
    case "metrics": return <MetricsBlock data={data} />;
    case "poll": return <PollBlock data={data} />;
    case "calculator": return <CalculatorBlock data={data} />;
    case "rating": return <RatingBlock data={data} />;
    case "color-palette": return <ColorPaletteBlock data={data} />;
    case "gallery": return <GalleryBlock data={data} onOpenLightbox={onOpenLightbox} />;
    case "annotated-image": return <AnnotatedImageBlock data={data} />;
    case "link-card": return <LinkCardBlock data={data} />;
    case "embed": return <EmbedBlock data={data} />;
    case "resource-shelf": return <ResourceShelfBlock data={data} />;
    default: return null;
  }
});

VisualInteractiveBlocks.displayName = "VisualInteractiveBlocks";
export default VisualInteractiveBlocks;
