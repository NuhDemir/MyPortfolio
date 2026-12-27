import { ArrowDown, ArrowUp, Copy, Plus, Trash2 } from "lucide-react";
import { blankLike } from "../../../utils/contentBlocks.js";
import ImageField from "./ImageField.jsx";

const LABELS = {
  title: "Başlık", description: "Açıklama", desc: "Açıklama", body: "Metin", content: "İçerik", text: "Metin", label: "Etiket", question: "Soru", questions: "Sorular", options: "Seçenekler", answer: "Doğru cevap", hint: "İpucu", explanation: "Açıklama",
  points: "Maddeler", items: "Öğeler", variant: "Tür", tone: "Ton", author: "Yazar", role: "Rol", source: "Kaynak", note: "Not", url: "Adres", src: "Görsel", alt: "Alt metin", caption: "Alt yazı", images: "Görseller", pins: "İşaretler", unit: "Birim", type: "Tür",
  tabs: "Sekmeler", language: "Dil", steps: "Adımlar", events: "Olaylar", date: "Tarih", detail: "Ayrıntı", pros: "Artılar", cons: "Eksiler", columns: "Sütunlar", rows: "Satırlar", feature: "Özellik", values: "Değerler", criteria: "Ölçütler", weight: "Ağırlık", scores: "Puanlar",
  name: "Ad", value: "Değer", score: "Puan", version: "Sürüm", entries: "Kayıtlar", milestones: "Kilometre taşları", status: "Durum", quarter: "Dönem", cards: "Kartlar", front: "Ön yüz", back: "Arka yüz", before: "Önce", after: "Sonra", commands: "Komutlar", cmd: "Komut", out: "Çıktı",
  method: "Metot", path: "Yol", auth: "Yetki", response: "Yanıt", layers: "Katmanlar", nodes: "Dosyalar", children: "İçindekiler", open: "Açık", highlight: "Vurgulu", keys: "Tuşlar", lowerIsBetter: "Düşük daha iyi", expression: "Formül", formula: "Formül", legend: "Simgeler", symbol: "Simge", meaning: "Anlamı",
  prompt: "Prompt", model: "Model", delta: "Değişim", sliders: "Kaydırıcılar", key: "Anahtar", min: "En az", max: "En çok", step: "Adım", default: "Varsayılan", verdict: "Karar", breakdown: "Dağılım", colors: "Renkler", hex: "Renk", domain: "Alan adı", provider: "Sağlayıcı", badge: "Rozet", message: "Mesaj",
  term: "Terim", phonetic: "Okunuş", partOfSpeech: "Türü", definition: "Tanım", number: "Numara", quote: "Alıntı", stage: "Aşama", action: "Düğme", q: "Soru", a: "Cevap", x: "Yatay %", y: "Dikey %", id: "Kimlik", xKey: "Etiket sütunu", dataKeys: "Sayı sütunları",
};
const CHOICES = {
  "callout.variant": [["info", "Bilgi"], ["note", "Not"], ["tip", "İpucu"], ["warning", "Uyarı"], ["danger", "Kritik"], ["editorial", "Editoryal"]],
  "alert-banner.tone": [["accent", "Vurgu"], ["info", "Bilgi"], ["tip", "İpucu"], ["warn", "Uyarı"], ["danger", "Kritik"]],
  "roadmap.status": [["done", "Tamamlandı"], ["active", "Aktif"], ["planned", "Planlandı"]],
  "changelog.type": [["added", "Eklendi"], ["changed", "Değişti"], ["fixed", "Düzeltildi"], ["removed", "Kaldırıldı"]],
  "api-spec.method": ["GET", "POST", "PUT", "PATCH", "DELETE"].map((name) => [name, name]),
};
const LONG = new Set(["body", "content", "text", "explanation", "definition", "prompt", "detail", "quote", "note", "response", "before", "after", "out", "a", "back", "description", "verdict"]);
const IMAGE_BLOCKS = new Set(["gallery", "annotated-image"]);
const labelOf = (key) => LABELS[key] ?? key;

/** Yazdıkça büyüyen alan; tek satırlık alanlarda Enter satır eklemez. */
const TextArea = ({ value, onChange, multiline, ...props }) => (
  <textarea
    {...props}
    className="ws-grow"
    rows={multiline ? 2 : 1}
    value={value ?? ""}
    onChange={(event) => onChange(event.target.value)}
    onKeyDown={(event) => { if (event.key === "Enter" && !multiline && !event.ctrlKey && !event.metaKey) event.preventDefault(); }}
  />
);

const Scalar = ({ block, name, value, siblings, onChange }) => {
  const label = labelOf(name);
  if (IMAGE_BLOCKS.has(block) && (name === "url" || name === "src")) return <ImageField label="Görsel" value={value} onChange={onChange} />;
  const wrap = (control) => <label className="ws-field"><span>{label}</span>{control}</label>;
  if (name === "answer" && Array.isArray(siblings?.options)) {
    const selected = typeof value === "number" ? value : siblings.options.indexOf(value);
    return wrap(
      <select value={selected} onChange={(event) => onChange(typeof value === "string" ? siblings.options[event.target.value] : Number(event.target.value))}>
        {!siblings.options[selected] && <option value={selected}>Seçin…</option>}
        {siblings.options.map((option, index) => <option key={index} value={index}>{index + 1}. {option}</option>)}
      </select>,
    );
  }
  const choices = CHOICES[`${block}.${name}`];
  if (choices) return wrap(<select value={value} onChange={(event) => onChange(event.target.value)}>{!choices.some(([id]) => id === value) && <option value={value}>{value || "Seçin…"}</option>}{choices.map(([id, text]) => <option key={id} value={id}>{text}</option>)}</select>);
  if (typeof value === "boolean") return <label className="ws-check"><input type="checkbox" checked={value} onChange={(event) => onChange(event.target.checked)} /> {label}</label>;
  if (typeof value === "number") return wrap(<input type="number" step="any" value={value} onChange={(event) => onChange(event.target.value === "" ? 0 : Number(event.target.value))} />);
  if (name === "hex") return wrap(<span className="ws-color"><input type="color" aria-label="Renk seç" value={/^#[\da-f]{6}$/i.test(value) ? value : "#000000"} onChange={(event) => onChange(event.target.value)} /><input value={value} onChange={(event) => onChange(event.target.value)} /></span>);
  return wrap(<TextArea value={value} onChange={onChange} multiline={LONG.has(name) || String(value).includes("\n")} />);
};

const ListField = ({ block, name, value, sample, siblings, onChange }) => {
  const shape = sample?.[0] ?? value[0] ?? "";
  const replace = (index, next) => onChange(value.map((item, position) => (position === index ? next : item)));
  const move = (index, step) => {
    const next = [...value];
    next.splice(index + step, 0, ...next.splice(index, 1));
    onChange(next);
  };
  const simple = value.every((item) => typeof item !== "object" || item === null);
  return (
    <fieldset className="ws-list">
      <legend>{labelOf(name)} <small>{value.length}</small></legend>
      {value.map((item, index) => (
        <div key={index} className={`ws-item ${simple ? "is-simple" : ""}`}>
          <div className="ws-item__body">
            {simple
              ? (typeof item === "boolean"
                ? <select aria-label={`${labelOf(name)} ${index + 1}`} value={String(item)} onChange={(event) => replace(index, { true: true, false: false }[event.target.value] ?? event.target.value)}><option value="true">Var</option><option value="false">Yok</option><option value="partial">Kısmen</option></select>
                : typeof item === "number"
                  ? <input aria-label={`${labelOf(name)} ${index + 1}`} type="number" step="any" value={item} onChange={(event) => replace(index, Number(event.target.value))} />
                  : <TextArea aria-label={`${labelOf(name)} ${index + 1}`} value={item} onChange={(next) => replace(index, next)} />)
              : <PayloadForm block={block} value={item} sample={sample?.[0]} onChange={(next) => replace(index, next)} />}
          </div>
          <span className="ws-item__tools">
            <button type="button" className="blg-icon-btn" disabled={index === 0} aria-label={`${index + 1}. öğeyi yukarı taşı`} onClick={() => move(index, -1)}><ArrowUp size={13} /></button>
            <button type="button" className="blg-icon-btn" disabled={index === value.length - 1} aria-label={`${index + 1}. öğeyi aşağı taşı`} onClick={() => move(index, 1)}><ArrowDown size={13} /></button>
            <button type="button" className="blg-icon-btn" aria-label={`${index + 1}. öğeyi çoğalt`} onClick={() => onChange(value.toSpliced(index + 1, 0, structuredClone(item)))}><Copy size={13} /></button>
            <button type="button" className="blg-icon-btn is-danger" aria-label={`${index + 1}. öğeyi sil`} onClick={() => onChange(value.toSpliced(index, 1), index, siblings)}><Trash2 size={13} /></button>
          </span>
        </div>
      ))}
      <button type="button" className="blg-soft-btn" aria-label={`${labelOf(name)}: yeni ekle`} onClick={() => onChange([...value, blankLike(shape)])}><Plus size={13} /> Yeni ekle</button>
    </fieldset>
  );
};

/** JSON blok verisini alan alan düzenler; bilinmeyen alanlar korunur. `sample` yeni öğelerin biçimidir. */
const PayloadForm = ({ block, value, sample, onChange }) => {
  // Örnekte olup bu blokta olmayan alanlar da doldurulabilsin (ör. ipucu)
  const missing = Object.keys(sample ?? {}).filter((key) => !(key in value) && !(key === "question" && value.questions) && !(value.questions && ["options", "answer", "hint", "explanation"].includes(key)));
  const set = (key, next, removed) => {
    const result = { ...value, [key]: next };
    // Seçenek silinince doğru cevap başka seçeneğe kaymasın
    if (key === "options" && typeof value.answer === "number" && removed !== undefined) result.answer = removed < value.answer ? value.answer - 1 : removed === value.answer ? -1 : value.answer;
    onChange(result);
  };
  return (
    <div className="ws-form">
      {Object.entries(value).map(([key, item]) => {
        if (Array.isArray(item)) return <ListField key={key} block={block} name={key} value={item} sample={sample?.[key]} siblings={value} onChange={(next, removed) => set(key, next, removed)} />;
        if (item && typeof item === "object") return <fieldset key={key} className="ws-list"><legend>{labelOf(key)}</legend><PayloadForm block={block} value={item} sample={sample?.[key]} onChange={(next) => set(key, next)} /></fieldset>;
        return <Scalar key={key} block={block} name={key} value={item ?? ""} siblings={value} onChange={(next) => set(key, next)} />;
      })}
      {missing.length > 0 && (
        <div className="ops-row">{missing.map((key) => <button key={key} type="button" className="blg-snip-btn" onClick={() => set(key, blankLike(sample[key]))}><Plus size={11} /> {labelOf(key)}</button>)}</div>
      )}
    </div>
  );
};

export default PayloadForm;
