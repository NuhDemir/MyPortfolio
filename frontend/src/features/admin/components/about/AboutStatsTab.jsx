// eslint-disable-next-line no-unused-vars
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { ArrowDown, ArrowUp, BarChart3, Github, Hash, Plus, Trash2 } from "lucide-react";
import { EASE_OUT } from "@shared/editorial/motionTokens.js";

const GITHUB_OPTIONS = [
  { value: "public_repos", label: "Public Repo Sayısı" },
  { value: "followers", label: "Takipçi Sayısı" },
  { value: "following", label: "Takip Edilen" },
  { value: "public_gists", label: "Public Gist" },
];

export const AboutStatsTab = ({ stats, onUpdate, onAdd, onRemove, onMove }) => {
  const reduced = Boolean(useReducedMotion());

  return (
    <div className="abt-tab">
      <section className="abt-section">
        <header className="abt-section__head">
          <div>
            <span className="abt-section__eyebrow">
              <BarChart3 size={11} /> SAYISAL GÖSTERGELER
            </span>
            <h3>{stats.length} İstatistik Kartı</h3>
          </div>
          <button type="button" className="abt-soft-btn is-primary" onClick={onAdd}>
            <Plus size={15} /> İstatistik Ekle
          </button>
        </header>

        <div className="abt-stat-grid">
          <AnimatePresence initial={false}>
            {stats.map((s, i) => {
              const isGithub = s.valueSource === "github";
              const previewVal = isGithub
                ? GITHUB_OPTIONS.find((o) => o.value === (s.githubField || "public_repos"))?.label || "GitHub"
                : s.staticValue || "—";

              return (
                <motion.article
                  key={`stat-${i}`}
                  layout={!reduced}
                  className="abt-stat"
                  initial={reduced ? { opacity: 0 } : { opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={reduced ? { opacity: 0 } : { opacity: 0, scale: 0.96 }}
                  transition={{ duration: 0.28, ease: EASE_OUT }}
                >
                  <div className="abt-stat__top">
                    <div className="abt-stat__badge">
                      <span>{String(i + 1).padStart(2, "0")}</span>
                      <strong>{previewVal}</strong>
                    </div>

                    <div className="abt-stat__controls">
                      <button
                        type="button"
                        className="abt-icon-btn"
                        onClick={() => onMove?.(i, i - 1)}
                        disabled={i === 0}
                        aria-label="Yukarı taşı"
                      >
                        <ArrowUp size={13} />
                      </button>
                      <button
                        type="button"
                        className="abt-icon-btn"
                        onClick={() => onMove?.(i, i + 1)}
                        disabled={i === stats.length - 1}
                        aria-label="Aşağı taşı"
                      >
                        <ArrowDown size={13} />
                      </button>
                      <button
                        type="button"
                        className="abt-icon-btn is-danger"
                        onClick={() => onRemove(i)}
                        aria-label="İstatistiği sil"
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  </div>

                  {/* Segmented Source Selector */}
                  <div className="abt-seg" role="radiogroup" aria-label="Değer kaynağı">
                    <button
                      type="button"
                      role="radio"
                      aria-checked={!isGithub}
                      className={!isGithub ? "is-on" : ""}
                      onClick={() => onUpdate(i, "valueSource", "static")}
                    >
                      <Hash size={12} /> Statik
                    </button>
                    <button
                      type="button"
                      role="radio"
                      aria-checked={isGithub}
                      className={isGithub ? "is-on" : ""}
                      onClick={() => onUpdate(i, "valueSource", "github")}
                    >
                      <Github size={12} /> GitHub Canlı
                    </button>
                  </div>

                  <div className="abt-fields-grid">
                    <label className="abt-field">
                      <span className="abt-field__label">Anahtar (Key)</span>
                      <input
                        className="abt-input abt-input--mono"
                        value={s.key || ""}
                        onChange={(e) => onUpdate(i, "key", e.target.value)}
                        placeholder="projectsCount"
                      />
                    </label>
                    <label className="abt-field">
                      <span className="abt-field__label">Görünen Etiket</span>
                      <input
                        className="abt-input"
                        value={s.label || ""}
                        onChange={(e) => onUpdate(i, "label", e.target.value)}
                        placeholder="Tamamlanan Proje"
                      />
                    </label>
                  </div>

                  {!isGithub ? (
                    <label className="abt-field">
                      <span className="abt-field__label">Statik Değer</span>
                      <input
                        className="abt-input"
                        value={s.staticValue || ""}
                        onChange={(e) => onUpdate(i, "staticValue", e.target.value)}
                        placeholder="Örn: 42+, 6 Yıl, %99"
                      />
                    </label>
                  ) : (
                    <label className="abt-field">
                      <span className="abt-field__label">GitHub API Alanı</span>
                      <select
                        className="abt-select"
                        value={s.githubField || "public_repos"}
                        onChange={(e) => onUpdate(i, "githubField", e.target.value)}
                      >
                        {GITHUB_OPTIONS.map((opt) => (
                          <option key={opt.value} value={opt.value}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                    </label>
                  )}
                </motion.article>
              );
            })}
          </AnimatePresence>
        </div>

        {!stats.length && (
          <div className="abt-empty">
            <BarChart3 size={22} />
            <strong>Henüz istatistik kartı yok</strong>
            <p>Deneyim yılı, proje sayısı veya canlı GitHub verilerini sergile.</p>
            <button type="button" className="abt-soft-btn is-primary" onClick={onAdd}>
              <Plus size={14} /> İlk İstatistiği Ekle
            </button>
          </div>
        )}
      </section>
    </div>
  );
};
