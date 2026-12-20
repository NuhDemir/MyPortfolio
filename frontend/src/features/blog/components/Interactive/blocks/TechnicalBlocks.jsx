import { memo, useState } from "react";
import { Check, ChevronDown, ChevronRight, Copy, FileCode2, Folder, Sparkles, Terminal } from "lucide-react";
import { parseBlockPayload } from "./blockRegistry.js";

const CopyBtn = ({ text, label = "Kopyala" }) => {
  const [ok, setOk] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard?.writeText(String(text || ""));
      setOk(true);
      setTimeout(() => setOk(false), 1600);
    } catch { /* ignore */ }
  };
  return (
    <button type="button" className="eb-copy-btn" onClick={copy}>
      {ok ? <Check size={12.5} /> : <Copy size={12.5} />}
      <span>{ok ? "Kopyalandı" : label}</span>
    </button>
  );
};

const CodeDiffBlock = ({ data }) => {
  const beforeLines = String(data?.before || "").split("\n");
  const afterLines = String(data?.after || "").split("\n");
  return (
    <section className="eb-box eb-diff" data-eb="code-diff">
      <div className="eb-tech-head">
        <span className="eb-eyebrow">{data?.title || "Kod Karşılaştırması (Diff)"}</span>
        <CopyBtn text={data?.after || ""} label="Yeniyi Kopyala" />
      </div>
      <div className="eb-diff__cols">
        <pre className="eb-diff__pane is-rem">
          {beforeLines.map((l, i) => <div key={i}><span>-</span><code>{l}</code></div>)}
        </pre>
        <pre className="eb-diff__pane is-add">
          {afterLines.map((l, i) => <div key={i}><span>+</span><code>{l}</code></div>)}
        </pre>
      </div>
    </section>
  );
};

const TerminalBlock = ({ data }) => {
  const cmds = Array.isArray(data?.commands) ? data.commands : [];
  const allCmdText = cmds.map((c) => c.cmd).filter(Boolean).join("\n");
  return (
    <section className="eb-box eb-terminal" data-eb="terminal">
      <div className="eb-terminal__bar">
        <span className="eb-eyebrow"><Terminal size={12} /> {data?.title || "Terminal"}</span>
        {allCmdText && <CopyBtn text={allCmdText} />}
      </div>
      <div className="eb-terminal__body">
        {cmds.map((c, i) => (
          <div key={i} className="eb-terminal__entry">
            <div className="eb-terminal__cmd"><em>$</em> <code>{c.cmd}</code></div>
            {c.out && <pre className="eb-terminal__out">{c.out}</pre>}
          </div>
        ))}
      </div>
    </section>
  );
};

const ApiSpecBlock = ({ data }) => {
  const method = String(data?.method || "GET").toUpperCase();
  return (
    <section className="eb-box eb-api" data-eb="api-spec">
      <div className="eb-api__head">
        <span className={`eb-http is-${method.toLowerCase()}`}>{method}</span>
        <code className="eb-api__path">{data?.path || "/api/endpoint"}</code>
        {data?.auth && <span className="eb-pill">{data.auth}</span>}
      </div>
      {data?.description && <p className="eb-api__desc">{data.description}</p>}
      {data?.response && (
        <div className="eb-api__resp">
          <div className="eb-tech-head">
            <span className="eb-eyebrow">Örnek Yanıt (JSON)</span>
            <CopyBtn text={data.response} />
          </div>
          <pre><code>{data.response}</code></pre>
        </div>
      )}
    </section>
  );
};

const ArchitectureBlock = ({ data }) => {
  const layers = Array.isArray(data?.layers) ? data.layers : [];
  return (
    <section className="eb-box eb-arch" data-eb="architecture">
      {data?.title && <h4 className="eb-heading">{data.title}</h4>}
      <div className="eb-arch__stack">
        {layers.map((layer, i) => (
          <div key={i} className="eb-arch__layer">
            <div className="eb-arch__label">
              <span>{String(i + 1).padStart(2, "0")}</span>
              <strong>{layer.name}</strong>
            </div>
            <div className="eb-arch__items">
              {(layer.items || []).map((item) => <span key={item}>{item}</span>)}
            </div>
          </div>
        ))}
      </div>
    </section>
  );
};

const TreeNode = ({ node, depth = 0 }) => {
  const hasChildren = Array.isArray(node.children) && node.children.length > 0;
  const [open, setOpen] = useState(node.open !== false);
  return (
    <li>
      <div
        className={`eb-tree__row ${node.highlight ? "is-hl" : ""}`}
        style={{ paddingLeft: `${depth * 18 + 6}px` }}
        onClick={() => hasChildren && setOpen((v) => !v)}
      >
        {hasChildren ? (open ? <ChevronDown size={13} /> : <ChevronRight size={13} />) : <span className="eb-tree__sp" />}
        {hasChildren ? <Folder size={13.5} /> : <FileCode2 size={13.5} />}
        <code>{node.name}</code>
        {node.note && <small>{node.note}</small>}
      </div>
      {hasChildren && open && (
        <ul>
          {node.children.map((child, idx) => <TreeNode key={idx} node={child} depth={depth + 1} />)}
        </ul>
      )}
    </li>
  );
};

const FileTreeBlock = ({ data }) => (
  <section className="eb-box eb-tree" data-eb="file-tree">
    {data?.title && <span className="eb-eyebrow">{data.title}</span>}
    <ul>
      {(data?.nodes || []).map((n, i) => <TreeNode key={i} node={n} />)}
    </ul>
  </section>
);

const ShortcutsBlock = ({ data }) => (
  <section className="eb-box eb-shortcuts" data-eb="shortcuts">
    {data?.title && <h4 className="eb-heading">{data.title}</h4>}
    <ul>
      {(data?.items || []).map((item, i) => (
        <li key={i}>
          <span>{item.desc}</span>
          <span className="eb-kbd-group">
            {(item.keys || []).map((k) => <kbd key={k}>{k}</kbd>)}
          </span>
        </li>
      ))}
    </ul>
  </section>
);

const BenchmarkBlock = ({ data }) => {
  const items = Array.isArray(data?.items) ? data.items : [];
  const vals = items.map((i) => Number(i.value) || 0);
  const max = Math.max(1, ...vals);
  const min = Math.min(...vals.filter((v) => v > 0), max);
  const speedup = min > 0 && max > min ? (max / min).toFixed(1) : null;
  return (
    <section className="eb-box eb-bench" data-eb="benchmark">
      <div className="eb-tech-head">
        <div>
          <span className="eb-eyebrow">Performans Karşılaştırması</span>
          {data?.title && <h4 className="eb-heading">{data.title}</h4>}
        </div>
        {speedup && <span className="eb-pill is-accent">{speedup}× fark</span>}
      </div>
      <ul>
        {items.map((item, i) => {
          const v = Number(item.value) || 0;
          const pct = Math.max(6, Math.round((v / max) * 100));
          const isBest = data?.lowerIsBetter ? v === min : v === max;
          return (
            <li key={i}>
              <div className="eb-rubric__row">
                <span>{item.label}</span>
                <strong>{v}{data?.unit ? ` ${data.unit}` : ""}</strong>
              </div>
              <div className="eb-bar">
                <span className={isBest ? "is-best" : ""} style={{ width: `${pct}%` }} />
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
};

const FormulaBlock = ({ data }) => (
  <section className="eb-box eb-formula" data-eb="formula">
    {data?.title && <span className="eb-eyebrow">{data.title}</span>}
    <div className="eb-formula__expr">{data?.expression || data?._raw}</div>
    {Array.isArray(data?.legend) && data.legend.length > 0 && (
      <dl className="eb-formula__legend">
        {data.legend.map((l, i) => (
          <div key={i}>
            <dt>{l.symbol}</dt>
            <dd>{l.meaning}</dd>
          </div>
        ))}
      </dl>
    )}
  </section>
);

const PromptCardBlock = ({ data }) => (
  <section className="eb-box eb-prompt" data-eb="prompt-card">
    <div className="eb-tech-head">
      <span className="eb-eyebrow"><Sparkles size={12} /> {data?.model || "AI Prompt"}</span>
      <CopyBtn text={data?.prompt || data?._raw || ""} label="Prompt Kopyala" />
    </div>
    {data?.title && <h4 className="eb-heading">{data.title}</h4>}
    <pre className="eb-prompt__body">{data?.prompt || data?._raw}</pre>
  </section>
);

const TechStackBlock = ({ data }) => (
  <section className="eb-box eb-stack" data-eb="tech-stack">
    {data?.title && <span className="eb-eyebrow">{data.title}</span>}
    <div className="eb-stack__grid">
      {(data?.items || []).map((item, i) => (
        <div key={i} className="eb-stack__item">
          <strong>{item.name} {item.version && <em>v{item.version}</em>}</strong>
          {item.role && <span>{item.role}</span>}
        </div>
      ))}
    </div>
  </section>
);

const TechnicalBlocks = memo(({ type, raw }) => {
  const data = parseBlockPayload(raw);
  switch (type) {
    case "code-diff": return <CodeDiffBlock data={data} />;
    case "terminal": return <TerminalBlock data={data} />;
    case "api-spec": return <ApiSpecBlock data={data} />;
    case "architecture": return <ArchitectureBlock data={data} />;
    case "file-tree": return <FileTreeBlock data={data} />;
    case "shortcuts": return <ShortcutsBlock data={data} />;
    case "benchmark": return <BenchmarkBlock data={data} />;
    case "formula": return <FormulaBlock data={data} />;
    case "prompt-card": return <PromptCardBlock data={data} />;
    case "tech-stack": return <TechStackBlock data={data} />;
    default: return null;
  }
});

TechnicalBlocks.displayName = "TechnicalBlocks";
export default TechnicalBlocks;
