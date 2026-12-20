import { memo, useState } from "react";
import {
  AlertTriangle,
  BookMarked,
  CheckCircle2,
  ChevronDown,
  Eye,
  EyeOff,
  Flame,
  Info,
  Lightbulb,
  Quote,
  Sparkles,
  UserCheck,
} from "lucide-react";
import { parseBlockPayload } from "./blockRegistry.js";

const CALLOUT_META = {
  info: { label: "Bilgi", Icon: Info, tone: "info" },
  note: { label: "Not", Icon: BookMarked, tone: "info" },
  tip: { label: "İpucu", Icon: Lightbulb, tone: "tip" },
  warning: { label: "Uyarı", Icon: AlertTriangle, tone: "warn" },
  danger: { label: "Kritik", Icon: Flame, tone: "danger" },
  editorial: { label: "Editoryal", Icon: Sparkles, tone: "accent" },
};

const CalloutBlock = ({ data, rawLang }) => {
  const variantKey = data?.variant || (CALLOUT_META[rawLang] ? rawLang : "info");
  const meta = CALLOUT_META[variantKey] || CALLOUT_META.info;
  const Icon = meta.Icon;
  const body = data?.body || data?.text || data?._raw || "";
  return (
    <aside className={`eb-box eb-callout is-${meta.tone}`} data-eb="callout">
      <div className="eb-callout__icon"><Icon size={16} /></div>
      <div className="eb-callout__content">
        <span className="eb-eyebrow">{data?.title || meta.label}</span>
        <p>{body}</p>
      </div>
    </aside>
  );
};

const PullQuoteBlock = ({ data }) => (
  <figure className="eb-box eb-pullquote" data-eb="pullquote">
    <span className="eb-pullquote__mark" aria-hidden="true">“</span>
    <blockquote>{data?.quote || data?.text || data?._raw}</blockquote>
    {(data?.author || data?.source) && (
      <figcaption>
        {data.author && <strong>{data.author}</strong>}
        {data.source && <span> · {data.source}</span>}
      </figcaption>
    )}
  </figure>
);

const QuoteCardBlock = ({ data }) => (
  <figure className="eb-box eb-quote" data-eb="quote">
    <Quote size={18} className="eb-quote__icon" />
    <blockquote>{data?.text || data?.quote || data?._raw}</blockquote>
    <figcaption className="eb-quote__foot">
      <div>
        <strong>{data?.author || "Kaynak"}</strong>
        {data?.role && <span>{data.role}</span>}
      </div>
      {data?.url && (
        <a href={data.url} target="_blank" rel="noopener noreferrer">Kaynağa git ↗</a>
      )}
    </figcaption>
  </figure>
);

const TldrBlock = ({ data }) => {
  const points = Array.isArray(data?.points) ? data.points : data?._raw ? data._raw.split("\n").filter(Boolean) : [];
  return (
    <section className="eb-box eb-tldr" data-eb="tldr">
      <span className="eb-eyebrow"><Sparkles size={12} /> {data?.title || "TL;DR · Hızlı Özet"}</span>
      <ul>
        {points.map((pt, i) => <li key={i}>{pt}</li>)}
      </ul>
    </section>
  );
};

const AuthorNoteBlock = ({ data }) => {
  const author = data?.author || "Nuh Demir";
  const initials = author.split(" ").map((w) => w[0]).slice(0, 2).join("").toUpperCase();
  return (
    <aside className="eb-box eb-author" data-eb="author-note">
      <div className="eb-author__avatar" aria-hidden="true">{initials}</div>
      <div>
        <div className="eb-author__meta">
          <strong>{author}</strong>
          {data?.role && <span>{data.role}</span>}
        </div>
        <p>{data?.note || data?.text || data?._raw}</p>
      </div>
    </aside>
  );
};

const FootnoteBlock = ({ data }) => (
  <aside className="eb-box eb-footnote" data-eb="footnote">
    <span className="eb-footnote__num">{data?.number || "01"}</span>
    <div>
      {data?.label && <span className="eb-eyebrow">{data.label}</span>}
      <p>{data?.text || data?._raw}</p>
    </div>
  </aside>
);

const DefinitionBlock = ({ data }) => (
  <dl className="eb-box eb-definition" data-eb="definition">
    <dt>
      <span className="eb-definition__term">{data?.term || "Kavram"}</span>
      {data?.phonetic && <span className="eb-definition__phonetic">{data.phonetic}</span>}
      {data?.partOfSpeech && <span className="eb-pill">{data.partOfSpeech}</span>}
    </dt>
    <dd>{data?.definition || data?.text || data?._raw}</dd>
  </dl>
);

const KeyTakeawaysBlock = ({ data }) => {
  const items = Array.isArray(data?.items) ? data.items : [];
  return (
    <section className="eb-box eb-takeaways" data-eb="key-takeaways">
      <span className="eb-eyebrow">{data?.title || "Temel Çıkarımlar"}</span>
      <ol>
        {items.map((item, i) => (
          <li key={i}>
            <span>{String(i + 1).padStart(2, "0")}</span>
            <p>{item}</p>
          </li>
        ))}
      </ol>
    </section>
  );
};

const AlertBannerBlock = ({ data }) => (
  <div className={`eb-box eb-banner is-${data?.tone || "accent"}`} data-eb="alert-banner">
    {data?.badge && <span className="eb-banner__badge">{data.badge}</span>}
    <p>{data?.message || data?.text || data?._raw}</p>
  </div>
);

const CheckpointBlock = ({ data }) => {
  const [done, setDone] = useState(false);
  return (
    <div className={`eb-box eb-checkpoint ${done ? "is-done" : ""}`} data-eb="checkpoint">
      <div>
        <span className="eb-eyebrow"><UserCheck size={12} /> {data?.stage || "Okuma Kontrol Noktası"}</span>
        <p>{data?.prompt || "Bu bölümü özümsedin mi?"}</p>
      </div>
      <button type="button" className="eb-btn" onClick={() => setDone((v) => !v)} aria-pressed={done}>
        <CheckCircle2 size={15} />
        <span>{done ? "Tamamlandı" : data?.action || "İşaretle"}</span>
      </button>
    </div>
  );
};

const SpoilerBlock = ({ data }) => {
  const [open, setOpen] = useState(false);
  return (
    <div className="eb-box eb-spoiler" data-eb="spoiler">
      <button type="button" className="eb-spoiler__trigger" onClick={() => setOpen((v) => !v)} aria-expanded={open}>
        {open ? <EyeOff size={15} /> : <Eye size={15} />}
        <span>{open ? "Gizle" : data?.label || "İçeriği Göster"}</span>
      </button>
      {open && <div className="eb-spoiler__body">{data?.content || data?.text || data?._raw}</div>}
    </div>
  );
};

const AccordionBlock = ({ data }) => {
  const items = Array.isArray(data?.items) ? data.items : [];
  const [openIdx, setOpenIdx] = useState(0);
  return (
    <section className="eb-box eb-accordion" data-eb="accordion">
      {data?.title && <span className="eb-eyebrow">{data.title}</span>}
      <div className="eb-accordion__list">
        {items.map((item, i) => {
          const isOpen = openIdx === i;
          return (
            <div key={i} className={`eb-accordion__item ${isOpen ? "is-open" : ""}`}>
              <button
                type="button"
                className="eb-accordion__q"
                onClick={() => setOpenIdx(isOpen ? -1 : i)}
                aria-expanded={isOpen}
              >
                <span>{item.q || item.title}</span>
                <ChevronDown size={15} />
              </button>
              {isOpen && <div className="eb-accordion__a">{item.a || item.body}</div>}
            </div>
          );
        })}
      </div>
    </section>
  );
};

const EditorialBlocks = memo(({ type, raw, rawLang }) => {
  const data = parseBlockPayload(raw);
  switch (type) {
    case "callout": return <CalloutBlock data={data} rawLang={rawLang} />;
    case "pullquote": return <PullQuoteBlock data={data} />;
    case "quote": return <QuoteCardBlock data={data} />;
    case "tldr": return <TldrBlock data={data} />;
    case "author-note": return <AuthorNoteBlock data={data} />;
    case "footnote": return <FootnoteBlock data={data} />;
    case "definition": return <DefinitionBlock data={data} />;
    case "key-takeaways": return <KeyTakeawaysBlock data={data} />;
    case "alert-banner": return <AlertBannerBlock data={data} />;
    case "checkpoint": return <CheckpointBlock data={data} />;
    case "spoiler": return <SpoilerBlock data={data} />;
    case "accordion": return <AccordionBlock data={data} />;
    default: return null;
  }
});

EditorialBlocks.displayName = "EditorialBlocks";
export default EditorialBlocks;
