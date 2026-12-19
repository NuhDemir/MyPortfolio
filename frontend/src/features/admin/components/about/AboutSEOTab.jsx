import { useMemo, useState } from "react";
// eslint-disable-next-line no-unused-vars
import { AnimatePresence, motion } from "framer-motion";
import { Globe, Plus, Search, X } from "lucide-react";

const TITLE_MAX = 60;
const DESC_MAX = 160;

const meterTone = (len, max) => {
  if (!len) return "is-empty";
  if (len <= max) return "is-good";
  return "is-over";
};

export const AboutSEOTab = ({ formData, onChange, onSetField }) => {
  const [kwInput, setKwInput] = useState("");

  const keywords = useMemo(
    () =>
      String(formData.seoKeywords || "")
        .split(",")
        .map((k) => k.trim())
        .filter(Boolean),
    [formData.seoKeywords],
  );

  const titleLen = (formData.seoTitle || "").length;
  const descLen = (formData.seoDescription || "").length;

  const commitKeyword = () => {
    const clean = kwInput.trim();
    if (!clean) return;
    if (!keywords.includes(clean)) {
      const next = [...keywords, clean].join(", ");
      onSetField?.("seoKeywords", next);
    }
    setKwInput("");
  };

  const removeKeyword = (target) => {
    const next = keywords.filter((k) => k !== target).join(", ");
    onSetField?.("seoKeywords", next);
  };

  return (
    <div className="abt-tab">
      {/* Live Search Engine Snippet Preview */}
      <section className="abt-section">
        <header className="abt-section__head">
          <div>
            <span className="abt-section__eyebrow">
              <Search size={11} /> CANLI ARAMA ÖNİZLEMESİ (SERP)
            </span>
            <h3>Arama Motorlarında Görünüm</h3>
          </div>
        </header>

        <div className="abt-serp">
          <div className="abt-serp__url">
            <Globe size={13} />
            <span>nuhdemir.netlify.app › hakkimda</span>
          </div>
          <h4 className="abt-serp__title">
            {formData.seoTitle?.trim() || formData.title?.trim() || "Nuh Demir | Hakkımda"}
          </h4>
          <p className="abt-serp__desc">
            {formData.seoDescription?.trim() ||
              formData.subtitle?.trim() ||
              "Arama sonuçlarında görünecek 150–160 karakterlik özet açıklama buraya yansır."}
          </p>
        </div>
      </section>

      {/* Meta Fields & Keyword Chips */}
      <section className="abt-section">
        <header className="abt-section__head">
          <div>
            <span className="abt-section__eyebrow">
              <Globe size={11} /> META ETİKETLERİ
            </span>
            <h3>Başlık, Açıklama &amp; Anahtar Kelimeler</h3>
          </div>
        </header>

        <label className="abt-field">
          <span className="abt-field__label-row">
            <span className="abt-field__label">SEO Başlık</span>
            <span className={`abt-field__counter ${meterTone(titleLen, TITLE_MAX)}`}>
              {titleLen} / {TITLE_MAX}
            </span>
          </span>
          <input
            className="abt-input"
            name="seoTitle"
            value={formData.seoTitle}
            onChange={onChange}
            placeholder="Nuh Demir | Hakkımda — Full-Stack Geliştirici"
          />
          <span className="abt-meter" aria-hidden="true">
            <span
              className={meterTone(titleLen, TITLE_MAX)}
              style={{ width: `${Math.min(100, (titleLen / TITLE_MAX) * 100)}%` }}
            />
          </span>
        </label>

        <label className="abt-field">
          <span className="abt-field__label-row">
            <span className="abt-field__label">SEO Açıklama (Meta Description)</span>
            <span className={`abt-field__counter ${meterTone(descLen, DESC_MAX)}`}>
              {descLen} / {DESC_MAX}
            </span>
          </span>
          <textarea
            className="abt-textarea"
            name="seoDescription"
            value={formData.seoDescription}
            onChange={onChange}
            rows={3}
            placeholder="Nuh Demir hakkında sayfası, mühendislik yaklaşımı, teknik yetkinlikler ve deneyimler..."
          />
          <span className="abt-meter" aria-hidden="true">
            <span
              className={meterTone(descLen, DESC_MAX)}
              style={{ width: `${Math.min(100, (descLen / DESC_MAX) * 100)}%` }}
            />
          </span>
        </label>

        <div className="abt-subblock">
          <span className="abt-field__label">Anahtar Kelimeler ({keywords.length})</span>
          <div className="abt-pills">
            <AnimatePresence initial={false}>
              {keywords.map((kw) => (
                <motion.span
                  key={kw}
                  layout
                  className="abt-pill"
                  initial={{ opacity: 0, scale: 0.85 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.85 }}
                  transition={{ duration: 0.16 }}
                >
                  {kw}
                  <button
                    type="button"
                    onClick={() => removeKeyword(kw)}
                    aria-label={`${kw} kaldır`}
                  >
                    <X size={11} />
                  </button>
                </motion.span>
              ))}
            </AnimatePresence>
          </div>

          <div className="abt-inline-add">
            <input
              className="abt-input"
              value={kwInput}
              onChange={(e) => setKwInput(e.target.value)}
              placeholder="Anahtar kelime yazıp Enter'a bas (full-stack, react, portfolio...)"
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === ",") {
                  e.preventDefault();
                  commitKeyword();
                }
              }}
            />
            <button
              type="button"
              className="abt-soft-btn"
              onClick={commitKeyword}
              disabled={!kwInput.trim()}
            >
              <Plus size={14} /> Ekle
            </button>
          </div>
        </div>
      </section>
    </div>
  );
};
