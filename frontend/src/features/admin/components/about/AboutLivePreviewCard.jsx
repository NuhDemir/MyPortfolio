import { useMemo } from "react";
// eslint-disable-next-line no-unused-vars
import { motion, useReducedMotion } from "framer-motion";
import {
  ArrowUpRight,
  CheckCircle2,
  Circle,
  Github,
  Layers,
  Sparkles,
} from "lucide-react";
import { EASE_OUT } from "@shared/editorial/motionTokens.js";

const GITHUB_FIELD_LABELS = {
  public_repos: "GitHub Repo",
  followers: "Takipçi",
  following: "Takip",
  public_gists: "Gist",
};

/**
 * AboutLivePreviewCard — Interactive tactile "Künye Kartı" (Press Pass)
 * mirroring the public /hakkimda editorial aesthetic in real time as the admin types.
 */
export const AboutLivePreviewCard = ({ formData, activeTab, onJumpTab }) => {
  const reduced = Boolean(useReducedMotion());

  const checks = useMemo(() => {
    const hasHero = Boolean(formData.title?.trim() && formData.subtitle?.trim());
    const hasGithub = Boolean(formData.githubUsername?.trim());
    const hasServices = (formData.services?.length ?? 0) > 0;
    const hasStats = (formData.stats?.length ?? 0) > 0;
    const hasSeo = Boolean(
      formData.seoTitle?.trim() && formData.seoDescription?.trim(),
    );

    const list = [
      { key: "general", label: "Üst başlık & manifesto", done: hasHero },
      { key: "general", label: "GitHub kimliği", done: hasGithub },
      { key: "services", label: "Servis kartları", done: hasServices },
      { key: "stats", label: "İstatistik göstergeleri", done: hasStats },
      { key: "seo", label: "SEO başlık & açıklama", done: hasSeo },
    ];
    const doneCount = list.filter((c) => c.done).length;
    return {
      list,
      doneCount,
      total: list.length,
      pct: Math.round((doneCount / list.length) * 100),
    };
  }, [formData]);

  const previewStats = (formData.stats || []).slice(0, 3);
  const previewServices = (formData.services || []).slice(0, 4);

  return (
    <aside className="abt-preview" aria-label="Canlı künye önizlemesi">
      <motion.div
        className="abt-pass"
        initial={reduced ? { opacity: 0 } : { opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.45, ease: EASE_OUT }}
      >
        <div className="abt-pass__top">
          <span className="abt-pass__eyebrow">
            <Sparkles size={11} />
            {formData.badge?.trim() || "KÜNYE ÖNİZLEME"}
          </span>
          <span className={`abt-pass__live ${formData.isActive ? "is-on" : "is-off"}`}>
            <i aria-hidden="true" />
            {formData.isActive ? "Yayında" : "Taslak"}
          </span>
        </div>

        <div className="abt-pass__hero">
          <h3 className="abt-pass__title">
            {formData.title?.trim() || "Hakkımda Başlığı"}
          </h3>
          <p className="abt-pass__sub">
            {formData.subtitle?.trim() ||
              "Genel sekmesinden alt başlığını ve manifestonu yazdığında burada anında görünür."}
          </p>
        </div>

        {previewStats.length > 0 && (
          <div className="abt-pass__stats">
            {previewStats.map((s, idx) => (
              <div key={s.key || idx} className="abt-pass__stat">
                <strong>
                  {s.valueSource === "github"
                    ? GITHUB_FIELD_LABELS[s.githubField] || "GitHub"
                    : s.staticValue || "—"}
                </strong>
                <span>{s.label || s.key || `Metrik ${idx + 1}`}</span>
              </div>
            ))}
          </div>
        )}

        {previewServices.length > 0 && (
          <div className="abt-pass__services">
            <span className="abt-pass__mini-label">
              <Layers size={11} /> Uzmanlık Alanları ({formData.services.length})
            </span>
            <div className="abt-pass__chips">
              {previewServices.map((svc, idx) => (
                <span key={svc.id || idx} className="abt-pass__chip">
                  {svc.title || "İsimsiz Servis"}
                </span>
              ))}
              {formData.services.length > 4 && (
                <span className="abt-pass__chip is-more">
                  +{formData.services.length - 4}
                </span>
              )}
            </div>
          </div>
        )}

        <div className="abt-pass__foot">
          <span className="abt-pass__gh">
            <Github size={13} />
            <span>{formData.githubUsername ? `@${formData.githubUsername}` : "github-eklenmedi"}</span>
          </span>
          <a
            href="/hakkimda"
            target="_blank"
            rel="noopener noreferrer"
            className="abt-pass__open"
          >
            /hakkimda <ArrowUpRight size={13} />
          </a>
        </div>
      </motion.div>

      {/* Content Readiness Checklist */}
      <div className="abt-health">
        <div className="abt-health__head">
          <div>
            <span className="abt-health__eyebrow">Künye Sağlığı</span>
            <strong>%{checks.pct} hazır</strong>
          </div>
          <span className="abt-health__ratio">
            {checks.doneCount}/{checks.total}
          </span>
        </div>

        <div className="abt-health__track" aria-hidden="true">
          <motion.span
            className="abt-health__fill"
            initial={false}
            animate={{ width: `${checks.pct}%` }}
            transition={{ duration: 0.45, ease: EASE_OUT }}
          />
        </div>

        <ul className="abt-health__list">
          {checks.list.map((item) => (
            <li key={item.label}>
              <button
                type="button"
                className={`abt-health__row ${item.done ? "is-done" : ""} ${
                  activeTab === item.key ? "is-here" : ""
                }`}
                onClick={() => onJumpTab?.(item.key)}
              >
                {item.done ? (
                  <CheckCircle2 size={14} className="abt-health__ico is-done" />
                ) : (
                  <Circle size={14} className="abt-health__ico" />
                )}
                <span>{item.label}</span>
              </button>
            </li>
          ))}
        </ul>
      </div>
    </aside>
  );
};

export default AboutLivePreviewCard;
