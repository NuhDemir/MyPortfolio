import { useEffect, useMemo, useState } from "react";
 
import { motion, useReducedMotion } from "motion/react";
import {
  ArrowUpRight,
  Braces,
  CheckCircle2,
  Circle,
  Clock,
  Copy,
  Edit3,
  Eye,
  EyeOff,
  FileText,
  Heart,
  ImagePlus,
  MessageSquare,
  Sparkles,
  Star,
  Trash2,
  X,
} from "lucide-react";
import { EASE_OUT } from "@shared/editorial/motionTokens.js";
import {
  computeLocalBlogSeoScore,
  countBlogWords,
  detectBlogWidgets,
} from "../../hooks/useAdminBlogs.js";
import { resolveBlogId, resolveThumbnailUrl } from "../../utils/blogManagement.js";

const STATUS_LABEL = {
  published: "Yayında",
  draft: "Taslak",
  scheduled: "Zamanlı",
  archived: "Arşiv",
};

const fmtNum = (n) => new Intl.NumberFormat("tr-TR").format(Number(n) || 0);

/**
 * BlogInspector — Sticky Editorial Inspector (Desktop) / Slide-up Drawer (Mobile).
 * Instant SEO checklist, interactive widget detector, reading/word stats,
 * 1-click publish/featured/comments/priority toggles, and quick actions.
 */
const BlogInspector = ({
  blog,
  busy = false,
  onQuickPatch,
  onEdit,
  onPreview,
  onQuickCover,
  onEditMedia,
  onDuplicate,
  onOpenJson,
  onCopySlug,
  onDelete,
  onCloseMobile,
  isMobileDrawer = false,
}) => {
  const reduced = Boolean(useReducedMotion());
  const [localPriority, setLocalPriority] = useState(5);

  useEffect(() => {
    setLocalPriority(Number(blog?.priority) || 5);
  }, [blog?._id, blog?.id, blog?.priority]);

  const checklist = useMemo(() => {
    if (!blog) return [];
    const thumb = resolveThumbnailUrl(blog);
    const words = countBlogWords(blog.content);
    const seo = blog.seo || {};
    return [
      { label: "Kapak görseli", ok: Boolean(thumb) },
      { label: "Özet / Standfirst (≥40 krk)", ok: Boolean(blog.excerpt?.trim() && blog.excerpt.trim().length >= 40) },
      { label: "En az 2 etiket", ok: Array.isArray(blog.tags) && blog.tags.length >= 2 },
      { label: "İçerik derinliği (≥250 kelime)", ok: words >= 250 },
      { label: "SEO Başlık & Açıklama", ok: Boolean(seo.title?.trim() && seo.description?.trim()) },
    ];
  }, [blog]);

  if (!blog) {
    return (
      <aside className="blg-insp blg-insp--empty" aria-label="Blog inceleyici">
        <span className="blg-insp__empty-ico" aria-hidden="true">
          <FileText size={22} />
        </span>
        <h3>Yayın İnceleyici</h3>
        <p>
          Soldaki akıştan bir yazı seçerek SEO skorunu, kelime derinliğini, interaktif bloklarını
          ve yayın ayarlarını anında yönetebilirsin.
        </p>
        <div className="blg-insp__keys">
          <span><kbd>J</kbd>/<kbd>K</kbd> Gezin</span>
          <span><kbd>E</kbd> Düzenle</span>
          <span><kbd>P</kbd> Yayınla</span>
          <span><kbd>F</kbd> Öne Çıkar</span>
          <span><kbd>C</kbd> Kapak</span>
        </div>
      </aside>
    );
  }

  const id = resolveBlogId(blog);
  const thumb = resolveThumbnailUrl(blog);
  const words = countBlogWords(blog.content);
  const readingMin = blog.readingTime || Math.max(1, Math.ceil(words / 200));
  const widgets = detectBlogWidgets(blog.content);
  const seoScore = computeLocalBlogSeoScore(blog);
  const published = Boolean(blog.isPublished || blog.status === "published");
  const featured = Boolean(blog.featured || blog.isFeatured);
  const commentsOpen = blog.allowComments !== false;
  const statusKey = blog.status || (published ? "published" : "draft");

  return (
    <motion.aside
      key={id}
      className={`blg-insp ${isMobileDrawer ? "is-drawer" : ""}`}
      initial={reduced ? { opacity: 0 } : { opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.26, ease: EASE_OUT }}
      aria-label="Seçili yazı inceleyicisi"
    >
      {/* Cover & Title */}
      <div className="blg-insp__cover">
        {thumb ? (
          <img src={thumb} alt={blog.title} />
        ) : (
          <div className="blg-insp__cover-empty">
            <FileText size={22} />
            <span>Kapak eklenmemiş</span>
          </div>
        )}
        <div className="blg-insp__cover-overlay">
          <span className={`blg-pill-sm ${published ? "is-ok" : ""}`}>
            {STATUS_LABEL[statusKey] || statusKey}
          </span>
          <div className="blg-insp__cover-btns">
            <button
              type="button"
              className="blg-cover-act"
              onClick={() => onQuickCover?.(blog)}
              title="Kapak görselini değiştir (C)"
            >
              <ImagePlus size={13.5} /> Kapak
            </button>
            <button type="button" className="blg-cover-act" onClick={() => onEditMedia?.(blog)}>Tüm görseller</button>
            {isMobileDrawer && (
              <button
                type="button"
                className="blg-cover-act"
                onClick={onCloseMobile}
                aria-label="Kapat"
              >
                <X size={14} />
              </button>
            )}
          </div>
        </div>
      </div>

      <div className="blg-insp__title-block">
        <div className="blg-insp__meta-row">
          <span className="blg-pill-sm">{blog.category || "geliştirme"}</span>
          {blog.slug && (
            <button
              type="button"
              className="blg-slug-btn"
              onClick={() => onCopySlug?.(blog)}
              title="Slug'ı kopyala"
            >
              /{blog.slug} <Copy size={10.5} />
            </button>
          )}
        </div>
        <h3>{blog.title}</h3>
      </div>

      {/* Key Metrics */}
      <div className="blg-insp__metrics">
        <div>
          <span><Eye size={11.5} /> Okunma</span>
          <strong>{fmtNum(blog.views)}</strong>
        </div>
        <div>
          <span><Heart size={11.5} /> Beğeni</span>
          <strong>{fmtNum(blog.likes)}</strong>
        </div>
        <div>
          <span><Clock size={11.5} /> Süre</span>
          <strong>{readingMin} dk</strong>
        </div>
        <div>
          <span>Kelime</span>
          <strong>{fmtNum(words)}</strong>
        </div>
      </div>

      {/* SEO Health Ring + Checklist */}
      <div className="blg-seo-box">
        <div className="blg-seo-box__head">
          <span><Sparkles size={11} /> SEO &amp; Editoryal Skor</span>
          <strong>{seoScore}/100</strong>
        </div>
        <div className="blg-seo-box__track">
          <span
            className={seoScore >= 75 ? "is-high" : seoScore >= 50 ? "is-mid" : "is-low"}
            style={{ width: `${seoScore}%` }}
          />
        </div>
        <ul className="blg-seo-checks">
          {checklist.map((c) => (
            <li key={c.label} className={c.ok ? "is-ok" : ""}>
              {c.ok ? <CheckCircle2 size={12.5} /> : <Circle size={12.5} />}
              <span>{c.label}</span>
            </li>
          ))}
        </ul>
      </div>

      {/* Detected Interactive Widgets */}
      {widgets.length > 0 && (
        <div className="blg-insp__widgets">
          <span className="blg-insp__label">İnteraktif Bileşenler</span>
          <div className="blg-widget-pills">
            {widgets.map((w) => (
              <span key={w} className="blg-pill-sm is-accent">{w}</span>
            ))}
          </div>
        </div>
      )}

      {/* Quick Toggles */}
      <div className="blg-insp__toggles">
        <button
          type="button"
          disabled={busy}
          className={`blg-toggle-pill ${published ? "is-ok" : ""}`}
          onClick={() =>
            onQuickPatch?.(
              blog,
              { isPublished: !published, status: !published ? "published" : "draft" },
              !published ? "Yazı yayınlandı." : "Taslağa alındı.",
            )
          }
        >
          {published ? <Eye size={13.5} /> : <EyeOff size={13.5} />}
          <span>{published ? "Yayında" : "Taslak"}</span>
        </button>

        <button
          type="button"
          disabled={busy}
          className={`blg-toggle-pill ${featured ? "is-accent" : ""}`}
          onClick={() =>
            onQuickPatch?.(
              blog,
              { featured: !featured },
              !featured ? "Öne çıkarıldı." : "Öne çıkandan kaldırıldı.",
            )
          }
        >
          <Star size={13.5} fill={featured ? "currentColor" : "none"} />
          <span>Öne Çıkan</span>
        </button>

        <button
          type="button"
          disabled={busy}
          className={`blg-toggle-pill ${commentsOpen ? "is-ok" : ""}`}
          onClick={() =>
            onQuickPatch?.(
              blog,
              { allowComments: !commentsOpen },
              !commentsOpen ? "Yorumlar açıldı." : "Yorumlar kapatıldı.",
            )
          }
        >
          <MessageSquare size={13.5} />
          <span>Yorumlar</span>
        </button>
      </div>

      {/* Inline Priority Slider */}
      <div className="blg-insp__priority">
        <div className="blg-insp__label-row">
          <span className="blg-insp__label">Editoryal Öncelik</span>
          <strong>{localPriority}/10</strong>
        </div>
        <input
          type="range"
          min="1"
          max="10"
          disabled={busy}
          value={localPriority}
          onChange={(e) => setLocalPriority(Number(e.target.value))}
          onPointerUp={() => {
            if (localPriority !== (Number(blog.priority) || 5)) {
              onQuickPatch?.(
                blog,
                { priority: localPriority },
                `Öncelik ${localPriority}/10 yapıldı.`,
              );
            }
          }}
        />
      </div>

      {/* Action Footer */}
      <div className="blg-insp__actions">
        <button type="button" className="blg-soft-btn is-primary" onClick={() => onEdit?.(blog)}>
          <Edit3 size={13.5} /> Düzenle
        </button>
        <button type="button" className="blg-soft-btn" onClick={() => onPreview?.(blog)}>
          <Eye size={13.5} /> Önizle
        </button>
        {published && blog.slug && (
          <a
            href={`/blog/${blog.slug}`}
            target="_blank"
            rel="noopener noreferrer"
            className="blg-icon-btn"
            title="Canlı sayfada aç"
            aria-label="Canlı sayfada aç"
          >
            <ArrowUpRight size={14.5} />
          </a>
        )}
        <button
          type="button"
          className="blg-icon-btn"
          onClick={() => onDuplicate?.(blog)}
          disabled={busy}
          title="Taslak olarak kopyala"
        >
          <Copy size={14} />
        </button>
        <button
          type="button"
          className="blg-icon-btn"
          onClick={() => onOpenJson?.(blog)}
          title="JSON editörde aç"
        >
          <Braces size={14} />
        </button>
        <button
          type="button"
          className="blg-icon-btn is-danger"
          onClick={() => onDelete?.(blog)}
          disabled={busy}
          title="Sil"
        >
          <Trash2 size={14} />
        </button>
      </div>
    </motion.aside>
  );
};

export default BlogInspector;
