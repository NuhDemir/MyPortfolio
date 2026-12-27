import { useDeferredValue, useEffect, useMemo, useRef, useState } from "react";
import { BookmarkPlus, Check, X } from "lucide-react";
import BlogContentRenderer from "../../../../blog/components/Interactive/BlogContentRenderer.jsx";
import {
  blockSample, buildFence, buildImage, buildJsonFence, buildTable, chunkProblems, convertListBlock, fenceBody, isRawBlock, LIST_BLOCKS, parseImage, parseTable, repairJson, rowsToChartData, splitChunks, toCellValue,
} from "../../../utils/contentBlocks.js";
import { BLOG_BLOCK_CATALOG } from "../../../../blog/components/Interactive/blocks/blockRegistry.js";
import { saveToLibrary } from "./blockLibrary.js";
import GridEditor from "./GridEditor.jsx";
import ImageField from "./ImageField.jsx";
import PayloadForm from "./PayloadForm.jsx";

const CHART_TYPES = [["bar", "Bar"], ["line", "Çizgi"], ["area", "Alan"], ["composed", "Karma"], ["pie", "Pasta"], ["radar", "Radar"], ["scatter", "Dağılım"]];
const nameOf = (type) => BLOG_BLOCK_CATALOG.find((block) => block.id === type)?.label ?? type;

const ChartFields = ({ value, onChange }) => {
  const data = Array.isArray(value.data) ? value.data : [];
  const columns = [...new Set(data.flatMap(Object.keys))];
  const label = value.xKey && columns.includes(value.xKey) ? value.xKey : columns[0];
  const ordered = columns.length ? [label, ...columns.filter((column) => column !== label)] : ["etiket", "değer"];
  const grid = { columns: ordered, rows: data.map((row) => ordered.map((column) => row[column] ?? "")) };
  const write = (next) => {
    // Aynı adlı iki sütun birbirinin verisini silmesin
    const names = next.columns.map((column, index) => (next.columns.indexOf(column) === index && column ? column : `${column || "sütun"}${index + 1}`));
    const { xKey, dataKeys, ...rest } = value;
    const renamed = (key) => names[ordered.indexOf(key)] ?? key;
    onChange({
      ...rest,
      ...(xKey ? { xKey: names[0] } : {}),
      ...(dataKeys && next.columns.length === ordered.length ? { dataKeys: dataKeys.map(renamed) } : {}),
      data: next.rows.map((row) => Object.fromEntries(names.map((name, index) => [name, index === 0 ? row[0] : toCellValue(row[index])]))),
    });
  };
  const { data: _data, type, xKey: _x, dataKeys: _keys, ...texts } = value;
  return (
    <>
      <div className="ws-types" role="radiogroup" aria-label="Grafik türü">
        {CHART_TYPES.map(([id, text]) => <button key={id} type="button" role="radio" aria-checked={(type ?? "bar") === id} onClick={() => onChange({ ...value, type: id })}>{text}</button>)}
      </div>
      <PayloadForm block="chart" value={{ title: "", description: "", unit: "", ...texts }} onChange={(next) => onChange({ ...value, ...next })} />
      <GridEditor {...grid} onChange={write} onPasteRows={(rows) => onChange({ ...value, xKey: undefined, dataKeys: undefined, data: rowsToChartData(rows) })} />
    </>
  );
};

/** İşaretli görselde yeni nokta, görselin üstüne tıklanarak eklenir. */
const PinCanvas = ({ value, onChange }) =>
  value.src ? (
    <div className="ws-pins">
      <button
        type="button"
        aria-label="Görsele tıklayarak işaret ekle"
        onClick={(event) => {
          const box = event.currentTarget.getBoundingClientRect();
          const percent = (position, size) => Math.round((position / size) * 100);
          onChange({ ...value, pins: [...(value.pins ?? []), { x: percent(event.clientX - box.left, box.width), y: percent(event.clientY - box.top, box.height), title: `İşaret ${(value.pins?.length ?? 0) + 1}`, desc: "" }] });
        }}
      >
        <img src={value.src} alt="" />
        {(value.pins ?? []).map((pin, index) => <i key={index} style={{ left: `${pin.x}%`, top: `${pin.y}%` }}>{index + 1}</i>)}
      </button>
      <small>Yeni işaret için görselin üstüne tıklayın.</small>
    </div>
  ) : null;

const readChunk = (chunk) => {
  if (chunk.kind === "image") return { mode: "image", value: parseImage(chunk.text) };
  if (chunk.kind === "table") return { mode: "table", value: parseTable(chunk.text) };
  if (chunk.kind !== "fence") return { mode: "text", value: chunk.text };
  const body = fenceBody(chunk);
  if (isRawBlock(chunk.type)) return { mode: "raw", value: body, lang: chunk.lang };
  const { value } = repairJson(body);
  return value && typeof value === "object" ? { mode: "json", value } : { mode: "raw", value: body, lang: chunk.lang, broken: true };
};
const writeChunk = ({ mode, value, lang }) =>
  ({ image: () => buildImage(value), table: () => buildTable(value), text: () => value.trim(), raw: () => buildFence(lang, value), json: () => buildJsonFence(lang, value) })[mode]();

/** Tek bir bloğu form + canlı önizleme ile düzenler. Kaydedilene kadar yazı değişmez. */
const BlockEditor = ({ chunk, onSave, onClose }) => {
  const [draft, setDraft] = useState(() => ({ lang: chunk.lang, ...readChunk(chunk) }));
  const [type, setType] = useState(chunk.type);
  const [showSource, setShowSource] = useState(false);
  const [saved, setSaved] = useState("");
  const dialog = useRef(null);
  const sample = useMemo(() => blockSample(type), [type]);
  const text = writeChunk(draft);
  const preview = useDeferredValue(text);
  const problems = useMemo(() => splitChunks(preview).flatMap(chunkProblems), [preview]);
  const set = (value) => setDraft((current) => ({ ...current, value }));
  // Yalnız JSON girintisi değişmişse değişiklik sayma; onarılan bozuk JSON ise kaydedilebilir
  const [initial] = useState(text);
  const [repaired] = useState(() => draft.mode === "json" && repairJson(fenceBody(chunk)).repaired);
  const changed = repaired || text !== initial;

  useEffect(() => {
    const element = dialog.current;
    element.showModal();
    return () => element.close();
  }, []);
  const close = () => (!changed || window.confirm("Bu bloktaki değişiklikler kaydedilmedi. Kapatılsın mı?")) && onClose();
  const save = () => onSave(text);

  return (
    <dialog
      ref={dialog}
      className="ws-dialog"
      aria-labelledby="ws-block-title"
      onCancel={(event) => { event.preventDefault(); close(); }}
      onKeyDown={(event) => {
        // Sayfa kısayolları (J, E, N…) düzenleyicinin altında çalışmasın
        event.stopPropagation();
        if ((event.ctrlKey || event.metaKey) && event.key === "Enter") save();
      }}
    >
      <header>
        <h3 id="ws-block-title">{chunk.kind === "fence" && type !== "code" ? nameOf(type) : chunk.label} <small>satır {chunk.line}</small></h3>
        <div className="ops-row">
          {type in LIST_BLOCKS && draft.mode === "json" && (
            <select aria-label="Blok türünü değiştir" value={type} onChange={(event) => { const next = event.target.value; setDraft({ mode: "json", lang: next, value: convertListBlock(draft.value, type, next) }); setType(next); }}>
              {Object.keys(LIST_BLOCKS).map((id) => <option key={id} value={id}>{nameOf(id)}</option>)}
            </select>
          )}
          <button type="button" className="blg-soft-btn" onClick={() => setSaved(saveToLibrary(`${nameOf(type)}: ${draft.value?.title ?? ""}`.replace(/: $/, ""), text) ? "Kitaplığa eklendi." : "Tarayıcı deposu dolu; eklenemedi.")}><BookmarkPlus size={14} /> Kitaplığa ekle</button>
          <button type="button" className="blg-icon-btn" onClick={close} aria-label="Kapat"><X size={16} /></button>
        </div>
      </header>
      <div className="ws-dialog__body">
        <div className="ws-dialog__form">
          {draft.broken && <p className="ws-error" role="alert">JSON onarılamadı. Kaynağı aşağıda düzeltin.</p>}
          {showSource || draft.mode === "raw" || draft.mode === "text" ? (
            <>
              {type === "code" && draft.mode === "raw" && <label className="ws-field"><span>Dil</span><input value={draft.lang} onChange={(event) => setDraft({ ...draft, lang: event.target.value.replace(/\s/g, "") })} placeholder="javascript" /></label>}
              <label className="ws-field"><span>{showSource ? "Kaynak" : "İçerik"}</span>
                <textarea
                  className="ws-source"
                  rows={18}
                  spellCheck={draft.mode === "text"}
                  value={showSource ? (draft.source ?? JSON.stringify(draft.value, null, 2)) : draft.value}
                  onChange={(event) => {
                    if (!showSource) return set(event.target.value);
                    const { value } = repairJson(event.target.value);
                    return setDraft({ ...draft, source: event.target.value, ...(value ? { value } : {}) });
                  }}
                />
              </label>
              {showSource && draft.source && !repairJson(draft.source).value && <p className="ws-error" role="alert">JSON henüz geçerli değil; son geçerli hâli kaydedilir.</p>}
            </>
          ) : draft.mode === "image" ? (
            "before" in draft.value ? (
              <>
                <ImageField label="Önce" value={draft.value.before} onChange={(before) => set({ ...draft.value, before })} />
                <ImageField label="Sonra" value={draft.value.after} onChange={(after) => set({ ...draft.value, after })} />
                <button type="button" className="blg-soft-btn" onClick={() => set({ before: draft.value.after, after: draft.value.before, beforeLabel: draft.value.beforeLabel, afterLabel: draft.value.afterLabel })}>Görselleri yer değiştir</button>
                <PayloadForm block="before-after" value={{ beforeLabel: draft.value.beforeLabel, afterLabel: draft.value.afterLabel }} onChange={(next) => set({ ...draft.value, ...next })} />
              </>
            ) : (
              <>
                <ImageField label="Görsel" value={draft.value.url} onChange={(url) => set({ ...draft.value, url })} />
                <PayloadForm block="image" value={{ alt: draft.value.alt, title: draft.value.title }} onChange={(next) => set({ ...draft.value, ...next })} />
                <button type="button" className="blg-soft-btn" onClick={() => set({ before: draft.value.url, after: "", beforeLabel: "Önce", afterLabel: "Sonra" })}>Önce/sonra karşılaştırmasına çevir</button>
              </>
            )
          ) : draft.mode === "table" ? (
            <GridEditor columns={draft.value.columns} rows={draft.value.rows} onChange={(next) => set({ ...draft.value, ...next })} onPasteRows={([columns, ...rows]) => set({ align: [], columns, rows: rows.map((row) => columns.map((_, index) => row[index] ?? "")) })} />
          ) : type === "chart" ? (
            <ChartFields value={draft.value} onChange={set} />
          ) : (
            <>
              {type === "annotated-image" && <PinCanvas value={draft.value} onChange={set} />}
              <PayloadForm block={type} value={draft.value} sample={sample} onChange={set} />
            </>
          )}
          {draft.mode === "json" && <button type="button" className="blg-snip-btn" onClick={() => { setShowSource(!showSource); setDraft({ ...draft, source: undefined }); }}>{showSource ? "Forma dön" : "JSON kaynağı"}</button>}
        </div>
        <div className="ws-dialog__preview" aria-label="Blok önizlemesi"><BlogContentRenderer content={preview} /></div>
      </div>
      <footer>
        <p role="status">{problems[0] ?? saved}</p>
        <button type="button" className="blg-soft-btn" onClick={close}>Vazgeç</button>
        <button type="button" className="blg-soft-btn is-primary" onClick={save} disabled={!changed}><Check size={14} /> Yazıya uygula</button>
      </footer>
    </dialog>
  );
};

export default BlockEditor;
