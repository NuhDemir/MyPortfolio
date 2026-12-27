import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import DOMPurify from "dompurify";
import { highlightJson, formatJson, isValidJson } from "../../utils/jsonHighlighter.js";
import { jsonErrorPosition, suggestKeys, unknownKeys } from "../../utils/jsonAssist.js";
import "./JsonEditor.css";

const JsonEditor = ({ value, onChange, placeholder, rows = 15, validator, loadTemplate }) => {
  const textareaRef = useRef(null);
  const highlightRef = useRef(null);

  const [template, setTemplate] = useState(null);
  const [assist, setAssist] = useState({ items: [], start: 0 });

  // Şablon, alan önerisi ve yazım denetimi için şema görevi görür
  useEffect(() => {
    let alive = true;
    loadTemplate?.().then((data) => alive && setTemplate(data)).catch(() => {});
    return () => {
      alive = false;
    };
  }, [loadTemplate]);
  const position = useMemo(() => (value.trim() ? jsonErrorPosition(value) : null), [value]);
  const unknown = useMemo(() => {
    if (!template || position || !value.trim()) return [];
    const data = JSON.parse(value);
    // Zarfsız yapıştırılan içerik de denetlensin
    const shape = data?.format ? template : Array.isArray(data) ? template.items : (template.items?.[0] ?? template.content ?? template);
    return [...new Set(unknownKeys(data, shape).map((path) => path.replace(/\[\d+\]/g, "[]")))].slice(0, 8);
  }, [position, template, value]);

  const refreshAssist = (element) => setAssist(template ? suggestKeys(element.value, element.selectionStart, template) : { items: [], start: 0 });
  const acceptKey = (key) => {
    const element = textareaRef.current;
    const after = value.slice(element.selectionStart).replace(/^[^",}\n]*"?/, "");
    const next = `${value.slice(0, assist.start)}${key}"${after.trimStart().startsWith(":") ? "" : ": "}${after}`;
    onChange(next);
    setAssist({ items: [], start: 0 });
    const caret = assist.start + key.length + 3;
    requestAnimationFrame(() => {
      element.focus();
      element.setSelectionRange(caret, caret);
    });
  };

  const highlighted = useMemo(() => highlightJson(value), [value]);

  const validation = useMemo(() => {
    if (validator) return validator(value);
    const valid = isValidJson(value);
    return {
      valid,
      errors: valid ? [] : value.trim() ? ["Geçersiz JSON."] : [],
    };
  }, [value, validator]);

  const syncScroll = useCallback(() => {
    if (textareaRef.current && highlightRef.current) {
      highlightRef.current.scrollTop = textareaRef.current.scrollTop;
      highlightRef.current.scrollLeft = textareaRef.current.scrollLeft;
    }
  }, []);

  const handleChange = (e) => {
    onChange(e.target.value);
    refreshAssist(e.target);
  };

  const handleFormat = useCallback(() => {
    const formatted = validation.formatted || formatJson(value);
    if (formatted !== value) onChange(formatted);
  }, [value, onChange, validation.formatted]);

  const handleKeyDown = useCallback(
    (e) => {
      if (e.key === "Tab") {
        e.preventDefault();
        const ta = textareaRef.current;
        if (!ta) return;
        const start = ta.selectionStart;
        const end = ta.selectionEnd;
        const newValue = value.substring(0, start) + "  " + value.substring(end);
        onChange(newValue);
        requestAnimationFrame(() => { ta.selectionStart = ta.selectionEnd = start + 2; });
      }
    },
    [value, onChange],
  );

  return (
    <div className="json-editor">
      <div className="json-editor__toolbar">
        <span className={`json-editor__status ${validation.valid ? "json-editor__status--valid" : value.trim() ? "json-editor__status--invalid" : ""}`}>
          {validation.valid ? "Geçerli" : value.trim() ? `${validation.errors.length} hata` : ""}
        </span>
        <button type="button" className="admin-btn admin-btn--secondary" onClick={handleFormat}>
          Biçimlendir
        </button>
      </div>

      {validation.errors.length > 0 && (
        <ul className="json-editor__errors">
          {validation.errors.map((err, i) => (
            <li key={i}>{err}</li>
          ))}
        </ul>
      )}

      {position && <p className="ops-error">Hata: satır {position.line}, sütun {position.column}</p>}
      {unknown.length > 0 && <p role="status">Şablonda olmayan alanlar: {unknown.join(", ")}. Yazımı kontrol edin.</p>}
      {assist.items.length > 0 && (
        <div className="ops-row" aria-label="Alan önerileri">
          {assist.items.map((item) => <button key={item.key} type="button" className="admin-btn admin-btn--secondary" onMouseDown={(e) => { e.preventDefault(); acceptKey(item.key); }}>{item.key} <small>{item.type}</small></button>)}
        </div>
      )}

      <div className="json-editor__container">
        <pre ref={highlightRef} className="json-editor__highlight" aria-hidden="true"
          dangerouslySetInnerHTML={{ __html: DOMPurify.sanitize(highlighted + "\n", { USE_PROFILES: { html: true } }) }} />
        <textarea ref={textareaRef} value={value} onChange={handleChange}
          onScroll={syncScroll} onKeyDown={handleKeyDown} placeholder={placeholder}
          rows={rows} className="json-editor__textarea"
          aria-label="JSON içeriği" aria-invalid={Boolean(position)} spellCheck={false} autoComplete="off" autoCorrect="off" autoCapitalize="off" />
      </div>
    </div>
  );
};

export default JsonEditor;
