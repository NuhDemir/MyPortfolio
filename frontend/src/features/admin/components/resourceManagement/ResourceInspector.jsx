import { useEffect, useState } from "react";
// eslint-disable-next-line no-unused-vars
import { motion, useReducedMotion } from "framer-motion";
import {
  ArrowUpRight,
  Award,
  BookOpen,
  Braces,
  CheckCircle2,
  Copy,
  Edit3,
  Eye,
  EyeOff,
  Heart,
  ImagePlus,
  Link2,
  Loader2,
  MousePointerClick,
  ShieldAlert,
  Sparkles,
  Star,
  Trash2,
  X,
} from "lucide-react";
import { EASE_OUT } from "@shared/editorial/motionTokens.js";
import { computeLocalCurationScore } from "../../hooks/useAdminResources.js";

const STATUS_PILLS = [
  { value: "okudum", label: "Okudum" },
  { value: "okuyorum", label: "İnceliyorum" },
  { value: "referans", label: "Başucu" },
  { value: "sirada", label: "Sırada" },
];

const TYPE_LABELS = {
  kitap: "Kitap",
  video: "Video",
  makale: "Makale",
  kurs: "Kurs",
  arac: "Araç",
  diger: "Diğer",
};

const fmtNum = (n) => new Intl.NumberFormat("tr-TR").format(Number(n) || 0);

/**
 * ResourceInspector — Sticky Right Editorial Studio Inspector (Desktop) / Slide-up Drawer (Mobile).
 * Offers instant inline rating, reading progress slider, status switcher, featured/essential/active
 * toggles, live link health ping, duplicate, quick cover, JSON edit, and public preview.
 */
const ResourceInspector = ({
  resource,
  busy = false,
  checkingLinks = false,
  onQuickPatch,
  onEdit,
  onQuickCover,
  onDuplicate,
  onCheckSingleLink,
  onOpenJson,
  onRequestDelete,
  onCloseMobile,
  isMobileDrawer = false,
}) => {
  const reduced = Boolean(useReducedMotion());
  const [localProgress, setLocalProgress] = useState(0);

  useEffect(() => {
    setLocalProgress(Number(resource?.curation?.progress) || 0);
  }, [resource?._id, resource?.id, resource?.curation?.progress]);

  if (!resource) {
    return (
      <aside className="rsx-insp rsx-insp--empty" aria-label="Kaynak inceleyici">
        <span className="rsx-insp__empty-ico" aria-hidden="true">
          <BookOpen size={22} />
        </span>
        <h3>Kütüphane İnceleyici</h3>
        <p>
          Soldaki katalogdan bir kaynak seçerek puanını, okuma ilerlemesini, başucu/altın raf
          durumunu veya kapak görselini anında düzenleyebilirsin.
        </p>
        <div className="rsx-insp__keys">
          <span><kbd>J</kbd>/<kbd>K</kbd> Gezin</span>
          <span><kbd>E</kbd> Düzenle</span>
          <span><kbd>F</kbd> Başucu</span>
          <span><kbd>V</kbd> Yayın</span>
          <span><kbd>C</kbd> Kapak</span>
        </div>
      </aside>
    );
  }

  const id = resource._id || resource.id;
  const score = computeLocalCurationScore(resource);
  const views = Number(resource.views) || 0;
  const clicks = Number(resource.clicks) || 0;
  const upvotes = Number(resource.upvotes) || 0;
  const ctr = views > 0 ? ((clicks / views) * 100).toFixed(1) : "0.0";
  const linkStatus = resource.linkHealth?.status || "unknown";
  const isActive = resource.isActive !== false;
  const isFeatured = Boolean(resource.isFeatured);
  const isEssential = Boolean(resource.curation?.isEssential);

  const patchCuration = (partial, msg) =>
    onQuickPatch?.(
      resource,
      { curation: { ...(resource.curation || {}), ...partial } },
      msg,
    );

  return (
    <motion.aside
      key={id}
      className={`rsx-insp ${isMobileDrawer ? "is-drawer" : ""}`}
      initial={reduced ? { opacity: 0 } : { opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.26, ease: EASE_OUT }}
      aria-label="Seçili kaynak inceleyicisi"
    >
      {/* Top Bar */}
      <header className="rsx-insp__head">
        <div className="rsx-insp__cover-wrap">
          {resource.coverImage ? (
            <img
              src={resource.coverImage}
              alt={resource.title}
              style={{ objectFit: resource.coverImageFit || "cover" }}
            />
          ) : (
            <span className="rsx-insp__cover-empty">
              <BookOpen size={20} />
            </span>
          )}
          <button
            type="button"
            className="rsx-insp__cover-btn"
            onClick={() => onQuickCover?.(resource)}
            title="Kapak görselini değiştir (C)"
          >
            <ImagePlus size={13} />
          </button>
        </div>

        <div className="rsx-insp__title-block">
          <div className="rsx-insp__badges">
            <span className="rsx-pill-sm">{TYPE_LABELS[resource.type] || resource.type}</span>
            {isEssential && (
              <span className="rsx-pill-sm is-gold">
                <Award size={11} /> Altın Raf
              </span>
            )}
            <span className={`rsx-pill-sm ${isActive ? "is-ok" : ""}`}>
              {isActive ? "Yayında" : "Gizli"}
            </span>
          </div>
          <h3>{resource.title}</h3>
          {resource.author && <small>— {resource.author}</small>}
        </div>

        {isMobileDrawer && (
          <button
            type="button"
            className="rsx-icon-btn"
            onClick={onCloseMobile}
            aria-label="Kapat"
          >
            <X size={16} />
          </button>
        )}
      </header>

      {/* Live Performance + Curation Score */}
      <div className="rsx-insp__metrics">
        <div>
          <span><Eye size={11.5} /> İnceleme</span>
          <strong>{fmtNum(views)}</strong>
        </div>
        <div>
          <span><MousePointerClick size={11.5} /> Tıklama</span>
          <strong>{fmtNum(clicks)}</strong>
        </div>
        <div>
          <span><Heart size={11.5} /> Faydalı</span>
          <strong>{fmtNum(upvotes)}</strong>
        </div>
        <div>
          <span>CTR</span>
          <strong>%{ctr}</strong>
        </div>
      </div>

      {/* Curation Quality Meter */}
      <div className="rsx-quality">
        <div className="rsx-quality__head">
          <span><Sparkles size={11} /> Kürasyon Kalitesi</span>
          <strong>{score}/100</strong>
        </div>
        <div className="rsx-quality__track">
          <span
            className={score >= 75 ? "is-high" : score >= 45 ? "is-mid" : "is-low"}
            style={{ width: `${score}%` }}
          />
        </div>
      </div>

      {/* Verdict / Why Recommend excerpt */}
      {(resource.curation?.verdict || resource.whyRecommend) && (
        <blockquote className="rsx-insp__verdict">
          “{resource.curation?.verdict || resource.whyRecommend}”
        </blockquote>
      )}

      {/* Inline Quick Star Rating */}
      <div className="rsx-insp__control">
        <span className="rsx-insp__label">Hızlı Puanlama</span>
        <div className="rsx-stars-inline" role="radiogroup" aria-label="Puan ver">
          {[1, 2, 3, 4, 5].map((n) => (
            <button
              key={n}
              type="button"
              disabled={busy}
              className={Number(resource.rating) >= n ? "is-on" : ""}
              onClick={() =>
                onQuickPatch?.(
                  resource,
                  { rating: Number(resource.rating) === n ? 0 : n },
                  `Puan ${Number(resource.rating) === n ? "temizlendi" : `${n}/5 yapıldı`}.`,
                )
              }
              aria-label={`${n} yıldız`}
            >
              ★
            </button>
          ))}
          <small>{resource.rating || 0}/5</small>
        </div>
      </div>

      {/* Inline Reading Progress Slider */}
      <div className="rsx-insp__control">
        <div className="rsx-insp__label-row">
          <span className="rsx-insp__label">Okuma İlerlemesi</span>
          <strong>%{localProgress}</strong>
        </div>
        <input
          type="range"
          min="0"
          max="100"
          step="5"
          disabled={busy}
          value={localProgress}
          onChange={(e) => setLocalProgress(Number(e.target.value))}
          onPointerUp={() => {
            if (localProgress !== (Number(resource.curation?.progress) || 0)) {
              patchCuration(
                {
                  progress: localProgress,
                  ...(localProgress === 100 ? { status: "okudum" } : {}),
                },
                `İlerleme %${localProgress} olarak kaydedildi.`,
              );
            }
          }}
          className="rsx-slider"
        />
      </div>

      {/* Inline Curation Status Switcher */}
      <div className="rsx-insp__control">
        <span className="rsx-insp__label">Okuma Durumu</span>
        <div className="rsx-status-pills">
          {STATUS_PILLS.map((st) => {
            const on = resource.curation?.status === st.value;
            return (
              <button
                key={st.value}
                type="button"
                disabled={busy}
                className={on ? "is-on" : ""}
                onClick={() =>
                  patchCuration(
                    {
                      status: on ? null : st.value,
                      ...(st.value === "okudum" && !on ? { progress: 100 } : {}),
                    },
                    `Durum "${on ? "Belirtilmedi" : st.label}" yapıldı.`,
                  )
                }
              >
                {st.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Quick Toggles: Publish / Featured / Essential */}
      <div className="rsx-insp__toggles">
        <button
          type="button"
          disabled={busy}
          className={`rsx-toggle-pill ${isActive ? "is-ok" : ""}`}
          onClick={() =>
            onQuickPatch?.(
              resource,
              { isActive: !isActive },
              !isActive ? "Kaynak yayına alındı." : "Kaynak gizlendi.",
            )
          }
        >
          {isActive ? <Eye size={13.5} /> : <EyeOff size={13.5} />}
          <span>{isActive ? "Yayında" : "Gizli"}</span>
        </button>

        <button
          type="button"
          disabled={busy}
          className={`rsx-toggle-pill ${isFeatured ? "is-accent" : ""}`}
          onClick={() =>
            onQuickPatch?.(
              resource,
              { isFeatured: !isFeatured },
              !isFeatured ? "Başucu rafına eklendi." : "Başucu rafından çıkarıldı.",
            )
          }
        >
          <Star size={13.5} fill={isFeatured ? "currentColor" : "none"} />
          <span>Başucu</span>
        </button>

        <button
          type="button"
          disabled={busy}
          className={`rsx-toggle-pill ${isEssential ? "is-gold" : ""}`}
          onClick={() =>
            patchCuration(
              { isEssential: !isEssential },
              !isEssential ? "Altın rafa eklendi." : "Altın raftan çıkarıldı.",
            )
          }
        >
          <Award size={13.5} />
          <span>Altın Raf</span>
        </button>
      </div>

      {/* Live Link Health Bar */}
      <div className={`rsx-link-bar is-${linkStatus}`}>
        <div className="rsx-link-bar__info">
          {linkStatus === "ok" ? (
            <CheckCircle2 size={14} />
          ) : linkStatus === "broken" ? (
            <ShieldAlert size={14} />
          ) : (
            <Link2 size={14} />
          )}
          <span>
            {linkStatus === "ok"
              ? `Sağlıklı · HTTP ${resource.linkHealth?.statusCode || 200} (${resource.linkHealth?.latencyMs ?? 0}ms)`
              : linkStatus === "broken"
                ? `Kırık · ${resource.linkHealth?.error || "Erişilemiyor"}`
                : "Link henüz test edilmedi"}
          </span>
        </div>
        <button
          type="button"
          className="rsx-link-btn"
          disabled={checkingLinks}
          onClick={() => onCheckSingleLink?.(id)}
        >
          {checkingLinks ? <Loader2 size={12} className="rsx-spin" /> : "Test Et"}
        </button>
      </div>

      {/* Action Footer */}
      <div className="rsx-insp__actions">
        <button
          type="button"
          className="rsx-soft-btn is-primary"
          onClick={() => onEdit?.(resource)}
        >
          <Edit3 size={13.5} /> Düzenle
        </button>
        <a
          href={`/kaynaklar/${resource.slug}`}
          target="_blank"
          rel="noopener noreferrer"
          className="rsx-soft-btn"
        >
          Önizle <ArrowUpRight size={13.5} />
        </a>
        <button
          type="button"
          className="rsx-icon-btn"
          onClick={() => onDuplicate?.(resource)}
          disabled={busy}
          title="Taslak olarak kopyala"
          aria-label="Kopyala"
        >
          <Copy size={14.5} />
        </button>
        <button
          type="button"
          className="rsx-icon-btn"
          onClick={() => onOpenJson?.(resource)}
          title="JSON editörde aç"
          aria-label="JSON aç"
        >
          <Braces size={14.5} />
        </button>
        <button
          type="button"
          className="rsx-icon-btn is-danger"
          onClick={() => onRequestDelete?.(resource)}
          disabled={busy}
          title="Sil"
          aria-label="Sil"
        >
          <Trash2 size={14.5} />
        </button>
      </div>
    </motion.aside>
  );
};

export default ResourceInspector;
