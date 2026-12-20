import { memo, useMemo, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  CheckSquare,
  Minus,
  RotateCw,
  Square,
  Trophy,
  X,
} from "lucide-react";
import { parseBlockPayload } from "./blockRegistry.js";

const TimelineBlock = ({ data }) => {
  const events = Array.isArray(data?.events) ? data.events : [];
  return (
    <section className="eb-box eb-timeline" data-eb="timeline">
      {data?.title && <h4 className="eb-heading">{data.title}</h4>}
      <ol className="eb-timeline__list">
        {events.map((ev, i) => (
          <li key={i}>
            <span className="eb-timeline__dot" />
            <div className="eb-timeline__content">
              <span className="eb-eyebrow">{ev.date || `Adım ${i + 1}`}</span>
              <strong>{ev.title}</strong>
              {ev.detail && <p>{ev.detail}</p>}
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
};

const StepperBlock = ({ data }) => {
  const steps = Array.isArray(data?.steps) ? data.steps : [];
  const [idx, setIdx] = useState(0);
  if (!steps.length) return null;
  const cur = steps[idx] || steps[0];
  return (
    <section className="eb-box eb-stepper" data-eb="stepper">
      <div className="eb-stepper__head">
        <div>
          <span className="eb-eyebrow">{data?.title || "Adım Adım"} · {idx + 1}/{steps.length}</span>
          <h4 className="eb-heading">{cur.title}</h4>
        </div>
        <div className="eb-stepper__dots">
          {steps.map((_, i) => (
            <button key={i} type="button" className={i === idx ? "is-on" : i < idx ? "is-done" : ""} onClick={() => setIdx(i)} aria-label={`Adım ${i + 1}`} />
          ))}
        </div>
      </div>
      <p className="eb-stepper__body">{cur.body}</p>
      <div className="eb-stepper__foot">
        <button type="button" className="eb-btn is-ghost" disabled={idx === 0} onClick={() => setIdx((i) => Math.max(0, i - 1))}>
          <ArrowLeft size={14} /> Önceki
        </button>
        <button type="button" className="eb-btn" disabled={idx === steps.length - 1} onClick={() => setIdx((i) => Math.min(steps.length - 1, i + 1))}>
          Sonraki <ArrowRight size={14} />
        </button>
      </div>
    </section>
  );
};

const ProsConsBlock = ({ data }) => (
  <section className="eb-box eb-proscons" data-eb="pros-cons">
    {data?.title && <h4 className="eb-heading">{data.title}</h4>}
    <div className="eb-proscons__grid">
      <div className="eb-proscons__col is-pro">
        <span className="eb-eyebrow">Artılar</span>
        <ul>{(data?.pros || []).map((p, i) => <li key={i}><Check size={14} /> {p}</li>)}</ul>
      </div>
      <div className="eb-proscons__col is-con">
        <span className="eb-eyebrow">Dikkat / Ödünleşimler</span>
        <ul>{(data?.cons || []).map((c, i) => <li key={i}><X size={14} /> {c}</li>)}</ul>
      </div>
    </div>
  </section>
);

const ComparisonBlock = ({ data }) => {
  const cols = Array.isArray(data?.columns) ? data.columns : [];
  const rows = Array.isArray(data?.rows) ? data.rows : [];
  const renderCell = (val) => {
    if (val === true) return <span className="eb-cmp-yes"><Check size={15} /></span>;
    if (val === false) return <span className="eb-cmp-no"><X size={15} /></span>;
    if (val === "partial") return <span className="eb-cmp-part"><Minus size={15} /></span>;
    return <span>{String(val ?? "—")}</span>;
  };
  return (
    <section className="eb-box eb-comparison" data-eb="comparison">
      {data?.title && <h4 className="eb-heading">{data.title}</h4>}
      <div className="eb-table-scroll">
        <table className="eb-table">
          <thead>
            <tr>
              <th>Özellik</th>
              {cols.map((c) => <th key={c}>{c}</th>)}
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => (
              <tr key={i}>
                <td><strong>{r.feature}</strong></td>
                {(r.values || []).map((v, j) => <td key={j}>{renderCell(v)}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
};

const DecisionMatrixBlock = ({ data }) => {
  const criteria = useMemo(() => (Array.isArray(data?.criteria) ? data.criteria : []), [data]);
  const options = useMemo(() => (Array.isArray(data?.options) ? data.options : []), [data]);
  const totals = useMemo(() => options.map((opt) =>
    criteria.reduce((sum, c, idx) => sum + (Number(opt.scores?.[idx]) || 0) * (Number(c.weight) || 1), 0),
  ), [criteria, options]);
  const maxTotal = Math.max(0, ...totals);

  return (
    <section className="eb-box eb-decision" data-eb="decision-matrix">
      {data?.title && <h4 className="eb-heading">{data.title}</h4>}
      <div className="eb-table-scroll">
        <table className="eb-table">
          <thead>
            <tr>
              <th>Kriter (Ağırlık)</th>
              {options.map((o, i) => (
                <th key={o.name} className={totals[i] === maxTotal && maxTotal > 0 ? "is-winner" : ""}>
                  {o.name} {totals[i] === maxTotal && maxTotal > 0 && <Trophy size={12} />}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {criteria.map((c, ci) => (
              <tr key={c.name}>
                <td>{c.name} <em className="eb-weight">×{c.weight || 1}</em></td>
                {options.map((o) => <td key={o.name}>{o.scores?.[ci] ?? 0}</td>)}
              </tr>
            ))}
            <tr className="eb-table__total">
              <td><strong>Toplam Ağırlıklı Puan</strong></td>
              {totals.map((t, i) => (
                <td key={i} className={t === maxTotal && maxTotal > 0 ? "is-winner" : ""}><strong>{t}</strong></td>
              ))}
            </tr>
          </tbody>
        </table>
      </div>
    </section>
  );
};

const ChangelogBlock = ({ data }) => (
  <section className="eb-box eb-changelog" data-eb="changelog">
    <div className="eb-changelog__head">
      <span className="eb-pill is-accent">{data?.version || "v1.0"}</span>
      {data?.date && <span className="eb-eyebrow">{data.date}</span>}
    </div>
    <ul>
      {(data?.entries || []).map((e, i) => (
        <li key={i}>
          <span className={`eb-chg-badge is-${(e.type || "added").toLowerCase()}`}>{e.type || "added"}</span>
          <span>{e.text}</span>
        </li>
      ))}
    </ul>
  </section>
);

const RoadmapBlock = ({ data }) => (
  <section className="eb-box eb-roadmap" data-eb="roadmap">
    {data?.title && <h4 className="eb-heading">{data.title}</h4>}
    <div className="eb-roadmap__grid">
      {(data?.milestones || []).map((m, i) => (
        <article key={i} className={`eb-roadmap__card is-${m.status || "planned"}`}>
          <div className="eb-roadmap__top">
            <span className="eb-eyebrow">{m.quarter || `Faz ${i + 1}`}</span>
            <span className={`eb-pill is-${m.status || "planned"}`}>
              {m.status === "done" ? "Tamamlandı" : m.status === "active" ? "Aktif" : "Planlandı"}
            </span>
          </div>
          <strong>{m.title}</strong>
          {m.desc && <p>{m.desc}</p>}
        </article>
      ))}
    </div>
  </section>
);

const RubricBlock = ({ data }) => (
  <section className="eb-box eb-rubric" data-eb="rubric">
    {data?.title && <h4 className="eb-heading">{data.title}</h4>}
    <ul>
      {(data?.items || []).map((item, i) => {
        const pct = Math.min(100, Math.max(0, Number(item.score) || 0));
        return (
          <li key={i}>
            <div className="eb-rubric__row">
              <span>{item.label}</span>
              <strong>{pct}/100</strong>
            </div>
            <div className="eb-bar"><span style={{ width: `${pct}%` }} /></div>
          </li>
        );
      })}
    </ul>
  </section>
);

const ChecklistBlock = ({ data }) => {
  const items = Array.isArray(data?.items) ? data.items : [];
  const storageKey = `eb_chk_${data?.id || (data?.title || "list").slice(0, 20)}`;
  const [checked, setChecked] = useState(() => {
    try { return JSON.parse(localStorage.getItem(storageKey) || "[]"); } catch { return []; }
  });

  const toggle = (idx) => {
    setChecked((prev) => {
      const next = prev.includes(idx) ? prev.filter((x) => x !== idx) : [...prev, idx];
      try { localStorage.setItem(storageKey, JSON.stringify(next)); } catch { /* ignore */ }
      return next;
    });
  };
  const pct = items.length ? Math.round((checked.length / items.length) * 100) : 0;

  return (
    <section className="eb-box eb-checklist" data-eb="checklist">
      <div className="eb-checklist__head">
        <div>
          <span className="eb-eyebrow">İnteraktif Kontrol Listesi</span>
          {data?.title && <h4 className="eb-heading">{data.title}</h4>}
        </div>
        <strong>%{pct}</strong>
      </div>
      <div className="eb-bar"><span style={{ width: `${pct}%` }} /></div>
      <ul>
        {items.map((item, i) => {
          const on = checked.includes(i);
          return (
            <li key={i}>
              <button type="button" className={on ? "is-done" : ""} onClick={() => toggle(i)} aria-pressed={on}>
                {on ? <CheckSquare size={15} /> : <Square size={15} />}
                <span>{item}</span>
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
};

const FlashcardsBlock = ({ data }) => {
  const cards = Array.isArray(data?.cards) ? data.cards : [];
  const [idx, setIdx] = useState(0);
  const [flipped, setFlipped] = useState(false);
  if (!cards.length) return null;
  const card = cards[idx] || cards[0];
  return (
    <section className="eb-box eb-flashcards" data-eb="flashcards">
      <div className="eb-stepper__head">
        <span className="eb-eyebrow">{data?.title || "Çalışma Kartları"} · {idx + 1}/{cards.length}</span>
        <button type="button" className="eb-btn is-ghost" onClick={() => setFlipped((f) => !f)}>
          <RotateCw size={13} /> Çevir
        </button>
      </div>
      <button type="button" className={`eb-flashcard ${flipped ? "is-flipped" : ""}`} onClick={() => setFlipped((f) => !f)}>
        <span className="eb-eyebrow">{flipped ? "Yanıt / Açıklama" : "Kavram (Çevirmek için tıkla)"}</span>
        <p>{flipped ? card.back : card.front}</p>
      </button>
      <div className="eb-stepper__foot">
        <button type="button" className="eb-btn is-ghost" onClick={() => { setFlipped(false); setIdx((i) => (i - 1 + cards.length) % cards.length); }}>
          <ArrowLeft size={14} /> Önceki
        </button>
        <button type="button" className="eb-btn is-ghost" onClick={() => { setFlipped(false); setIdx((i) => (i + 1) % cards.length); }}>
          Sonraki <ArrowRight size={14} />
        </button>
      </div>
    </section>
  );
};

const StructuredBlocks = memo(({ type, raw }) => {
  const data = parseBlockPayload(raw);
  switch (type) {
    case "timeline": return <TimelineBlock data={data} />;
    case "stepper": return <StepperBlock data={data} />;
    case "pros-cons": return <ProsConsBlock data={data} />;
    case "comparison": return <ComparisonBlock data={data} />;
    case "decision-matrix": return <DecisionMatrixBlock data={data} />;
    case "changelog": return <ChangelogBlock data={data} />;
    case "roadmap": return <RoadmapBlock data={data} />;
    case "rubric": return <RubricBlock data={data} />;
    case "checklist": return <ChecklistBlock data={data} />;
    case "flashcards": return <FlashcardsBlock data={data} />;
    default: return null;
  }
});

StructuredBlocks.displayName = "StructuredBlocks";
export default StructuredBlocks;
