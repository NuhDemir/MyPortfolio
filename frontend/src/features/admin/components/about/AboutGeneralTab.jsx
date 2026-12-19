// eslint-disable-next-line no-unused-vars
import { motion } from "framer-motion";
import { ArrowUpRight, Github, Radio, Sparkles } from "lucide-react";

const SPRING_SWITCH = { type: "spring", stiffness: 520, damping: 32 };

export const AboutGeneralTab = ({ formData, onChange, onToggleActive }) => {
  const subtitleLen = (formData.subtitle || "").length;

  return (
    <div className="abt-tab">
      {/* Block 1: Editorial Header & Manifesto */}
      <section className="abt-section">
        <header className="abt-section__head">
          <div>
            <span className="abt-section__eyebrow">
              <Sparkles size={11} /> 01 · KİMLİK &amp; MANİFESTO
            </span>
            <h3>Üst Bilgi ve Açılış Metni</h3>
          </div>
          <span className="abt-section__hint">/hakkimda sahnesinde ilk görünen alan</span>
        </header>

        <div className="abt-fields-grid">
          <label className="abt-field">
            <span className="abt-field__label">Üst Etiket (Badge)</span>
            <input
              className="abt-input"
              name="badge"
              value={formData.badge}
              onChange={onChange}
              placeholder="Örn: Künye · 2026"
            />
          </label>

          <label className="abt-field">
            <span className="abt-field__label">
              Ana Başlık <em>*</em>
            </span>
            <input
              className="abt-input"
              name="title"
              value={formData.title}
              onChange={onChange}
              placeholder="Örn: Kod, tasarım ve sakin mühendislik."
              required
            />
          </label>
        </div>

        <label className="abt-field">
          <span className="abt-field__label-row">
            <span className="abt-field__label">Alt Başlık / Manifesto Özeti</span>
            <span className="abt-field__counter">{subtitleLen} karakter</span>
          </span>
          <textarea
            className="abt-textarea"
            name="subtitle"
            value={formData.subtitle}
            onChange={onChange}
            rows={4}
            placeholder="Kendini ve çalışma yaklaşımını birkaç akıcı cümlede özetle..."
          />
        </label>
      </section>

      {/* Block 2: GitHub & Publication Switch */}
      <section className="abt-section">
        <header className="abt-section__head">
          <div>
            <span className="abt-section__eyebrow">
              <Github size={11} /> 02 · BAĞLANTI &amp; YAYIN
            </span>
            <h3>GitHub Kimliği ve Yayın Durumu</h3>
          </div>
          {formData.githubProfileUrl && (
            <a
              href={formData.githubProfileUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="abt-ghost-link"
            >
              Profili Aç <ArrowUpRight size={13} />
            </a>
          )}
        </header>

        <div className="abt-fields-grid">
          <label className="abt-field">
            <span className="abt-field__label">
              GitHub Kullanıcı Adı <em>*</em>
            </span>
            <div className="abt-input-prefix">
              <span>@</span>
              <input
                name="githubUsername"
                value={formData.githubUsername}
                onChange={onChange}
                placeholder="kullaniciadi"
                required
              />
            </div>
          </label>

          <label className="abt-field">
            <span className="abt-field__label">
              GitHub Profil URL <em>*</em>
            </span>
            <input
              className="abt-input"
              name="githubProfileUrl"
              type="url"
              value={formData.githubProfileUrl}
              onChange={onChange}
              placeholder="https://github.com/kullaniciadi"
              required
            />
          </label>
        </div>

        {/* Tactile Editorial Publication Toggle */}
        <div
          className={`abt-switch-card ${formData.isActive ? "is-on" : ""}`}
          role="group"
          aria-label="Yayın durumu"
        >
          <div className="abt-switch-card__copy">
            <span className="abt-switch-card__title">
              <Radio size={15} />
              Hakkımda Sayfası Yayında
            </span>
            <small>
              {formData.isActive
                ? "Ziyaretçiler /hakkimda sayfasındaki güncel künyeyi görebilir."
                : "Sayfa şu an pasif / taslak modunda; yalnızca admin panelinde görünür."}
            </small>
          </div>

          <button
            type="button"
            role="switch"
            aria-checked={formData.isActive}
            className={`abt-switch ${formData.isActive ? "is-on" : ""}`}
            onClick={() => onToggleActive?.(!formData.isActive)}
          >
            <motion.span
              className="abt-switch__thumb"
              layout
              transition={SPRING_SWITCH}
            />
          </button>
        </div>
      </section>
    </div>
  );
};
