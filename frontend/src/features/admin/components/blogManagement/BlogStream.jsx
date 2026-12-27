import { useMemo } from "react";
 
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import {
  Braces,
  Check,
  Clock,
  Copy,
  Edit3,
  Eye,
  EyeOff,
  FileText,
  Heart,
  ImagePlus,
  Images,
  Loader2,
  Star,
  Trash2,
} from "lucide-react";
import { EASE_OUT } from "@shared/editorial/motionTokens.js";
import AdminDataTable from "../common/AdminDataTable.jsx";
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
const fmtDate = (d) => {
  if (!d) return "—";
  try {
    return new Date(d).toLocaleDateString("tr-TR", { day: "2-digit", month: "short", year: "numeric" });
  } catch {
    return "—";
  }
};

/**
 * BlogStream — 3 Editorial View Modes:
 *  - "cards"   : Soft porcelain Atelier cards with SEO score, widget badges & 1-click actions
 *  - "grid"    : Visual editorial cover gallery
 *  - "table"   : TanStack Table v9 sortable/filterable grid
 */
const BlogStream = ({
  blogs = [],
  viewMode = "cards",
  loading = false,
  busyId = null,
  focusedId = null,
  selectedIds,
  onSelectCard,
  onToggleSelect,
  onToggleSelectAll,
  onToggleStatus,
  onToggleFeatured,
  onEdit,
  onPreview,
  onQuickCover,
  onEditMedia,
  onDuplicate,
  onOpenJson,
  onDelete,
  onExportCsv,
  exportingCsv = false,
}) => {
  const reduced = Boolean(useReducedMotion());
  const allChecked =
    blogs.length > 0 && blogs.every((b) => selectedIds?.has(resolveBlogId(b)));

  const tableData = useMemo(
    () =>
      blogs.map((b) => {
        const words = countBlogWords(b.content);
        const published = Boolean(b.isPublished || b.status === "published");
        return {
          ...b,
          _idResolved: resolveBlogId(b),
          statusLabel: STATUS_LABEL[b.status] || (published ? "Yayında" : "Taslak"),
          categoryLabel: b.category || "geliştirme",
          words,
          readingMin: b.readingTime || Math.max(1, Math.ceil(words / 200)),
          seoScore: computeLocalBlogSeoScore(b),
          dateText: fmtDate(b.publishedAt || b.createdAt),
        };
      }),
    [blogs],
  );

  const tableColumns = useMemo(
    () => [
      {
        accessorKey: "title",
        header: "Yazı",
        cell: ({ row }) => {
          const b = row.original;
          return (
            <button type="button" className="blg-tbl-title" onClick={() => onSelectCard?.(b)}>
              <strong>{b.title}</strong>
              <small>/{b.slug}</small>
            </button>
          );
        },
      },
      { accessorKey: "categoryLabel", header: "Kategori" },
      { accessorKey: "statusLabel", header: "Durum" },
      { accessorKey: "readingMin", header: "Süre", cell: ({ getValue }) => `${getValue()} dk` },
      { accessorKey: "words", header: "Kelime", cell: ({ getValue }) => fmtNum(getValue()) },
      {
        accessorKey: "seoScore",
        header: "SEO",
        cell: ({ getValue }) => <strong>{getValue()}%</strong>,
      },
      { accessorKey: "views", header: "Okunma", cell: ({ getValue }) => fmtNum(getValue()) },
      { accessorKey: "likes", header: "Beğeni", cell: ({ getValue }) => fmtNum(getValue()) },
      { accessorKey: "dateText", header: "Tarih" },
      {
        id: "actions",
        header: "İşlem",
        enableSorting: false,
        cell: ({ row }) => {
          const b = row.original;
          return (
            <div className="blg-tbl-acts">
              <button type="button" className="blg-icon-btn" onClick={() => onQuickCover?.(b)} title="Kapak">
                <ImagePlus size={13.5} />
              </button>
              <button type="button" className="blg-icon-btn" onClick={() => onEdit?.(b)} title="Düzenle">
                <Edit3 size={13.5} />
              </button>
              <button type="button" className="blg-icon-btn is-danger" onClick={() => onDelete?.(b)} title="Sil">
                <Trash2 size={13.5} />
              </button>
            </div>
          );
        },
      },
    ],
    [onSelectCard, onQuickCover, onEdit, onDelete],
  );

  if (loading && blogs.length === 0) {
    return (
      <div className="blg-skel-stack" aria-label="Yazılar yükleniyor">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="blg-skel-card" />
        ))}
      </div>
    );
  }

  if (blogs.length === 0) {
    return (
      <div className="blg-empty">
        <span className="blg-empty__ico" aria-hidden="true">
          <FileText size={22} />
        </span>
        <strong>Bu filtrede yazı bulunamadı</strong>
        <p>Filtreleri sıfırla ya da sağ üstten yeni bir blog yazısı oluştur.</p>
      </div>
    );
  }

  if (viewMode === "table") {
    return (
      <section className="blg-panel">
        <AdminDataTable
          data={tableData}
          columns={tableColumns}
          searchPlaceholder="Tabloda başlık, slug veya kategori ara..."
          facets={[
            { columnId: "categoryLabel", label: "Kategori" },
            { columnId: "statusLabel", label: "Durum" },
          ]}
          defaultPageSize={12}
          compact
          onExportCsv={onExportCsv}
          exportLabel="CSV İndir"
          exporting={exportingCsv}
        />
      </section>
    );
  }

  return (
    <div className="blg-stream">
      <div className="blg-stream__head">
        <button type="button" className="blg-select-all" onClick={onToggleSelectAll}>
          <span className={`blg-check ${allChecked ? "is-on" : ""}`}>
            {allChecked && <Check size={11} strokeWidth={3} />}
          </span>
          <span>
            {allChecked ? "Tüm seçimleri kaldır" : `Görünen ${blogs.length} yazıyı seç`}
          </span>
        </button>

        <span className="blg-stream__hint">
          <kbd>J</kbd>/<kbd>K</kbd> gezin · <kbd>P</kbd> yayınla · <kbd>E</kbd> düzenle
        </span>
      </div>

      <div className={viewMode === "grid" ? "blg-gallery-grid" : "blg-card-list"}>
        <AnimatePresence initial={false}>
          {blogs.map((b) => {
            const id = resolveBlogId(b);
            const thumb = resolveThumbnailUrl(b);
            const isFocused = focusedId === id;
            const isSelected = Boolean(selectedIds?.has(id));
            const isBusy = busyId === id;
            const published = Boolean(b.isPublished || b.status === "published");
            const featured = Boolean(b.featured || b.isFeatured);
            const words = countBlogWords(b.content);
            const readingMin = b.readingTime || Math.max(1, Math.ceil(words / 200));
            const seoScore = computeLocalBlogSeoScore(b);
            const widgets = detectBlogWidgets(b.content);

            return (
              <motion.article
                key={id}
                layout={!reduced}
                className={`blg-card ${viewMode === "grid" ? "is-tile" : ""} ${
                  isFocused ? "is-focused" : ""
                } ${isSelected ? "is-checked" : ""} ${!published ? "is-draft" : ""}`}
                initial={reduced ? { opacity: 0 } : { opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={reduced ? { opacity: 0 } : { opacity: 0, scale: 0.98 }}
                transition={{ duration: 0.25, ease: EASE_OUT }}
                onClick={() => onSelectCard?.(b)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    onSelectCard?.(b);
                  }
                }}
              >
                <div className="blg-card__lead">
                  <button
                    type="button"
                    className={`blg-check ${isSelected ? "is-on" : ""}`}
                    onClick={(e) => {
                      e.stopPropagation();
                      onToggleSelect?.(id);
                    }}
                    aria-label={isSelected ? "Seçimi kaldır" : "Toplu işlem için seç"}
                  >
                    {isSelected && <Check size={11} strokeWidth={3} />}
                  </button>

                  <div
                    className="blg-card__thumb"
                    onClick={(e) => {
                      e.stopPropagation();
                      onQuickCover?.(b);
                    }}
                    title="Kapak görselini hızlı güncelle"
                  >
                    {thumb ? <img src={thumb} alt="" loading="lazy" /> : <ImagePlus size={18} />}
                  </div>

                  <div className="blg-card__body">
                    <div className="blg-card__top">
                      <div className="blg-card__title-wrap">
                        <strong>{b.title}</strong>
                        {featured && (
                          <span className="blg-pill-sm is-accent">★ Öne Çıkan</span>
                        )}
                      </div>

                      <span
                        className={`blg-seo-pill ${
                          seoScore >= 75 ? "is-high" : seoScore >= 50 ? "is-mid" : "is-low"
                        }`}
                        title="SEO & Editoryal Skor"
                      >
                        SEO {seoScore}%
                      </span>
                    </div>

                    <div className="blg-card__meta">
                      <span className={`blg-pill-sm ${published ? "is-ok" : ""}`}>
                        {STATUS_LABEL[b.status] || (published ? "Yayında" : "Taslak")}
                      </span>
                      <span className="blg-pill-sm">{b.category || "geliştirme"}</span>
                      <span>{fmtDate(b.publishedAt || b.createdAt)}</span>
                      {widgets.slice(0, 2).map((w) => (
                        <span key={w} className="blg-pill-sm is-accent">{w}</span>
                      ))}
                    </div>

                    {b.excerpt && <p className="blg-card__excerpt">{b.excerpt}</p>}

                    <div className="blg-card__foot">
                      <div className="blg-card__stats">
                        <span><Eye size={11.5} /> {fmtNum(b.views)}</span>
                        <span><Heart size={11.5} /> {fmtNum(b.likes)}</span>
                        <span><Clock size={11.5} /> {readingMin} dk</span>
                        <span>{fmtNum(words)} klm</span>
                      </div>

                      <div
                        className="blg-card__actions"
                        onClick={(e) => e.stopPropagation()}
                      >
                        {isBusy ? (
                          <Loader2 size={14} className="blg-spin" />
                        ) : (
                          <>
                            <button
                              type="button"
                              className={`blg-act-ico ${published ? "is-ok" : ""}`}
                              onClick={() => onToggleStatus?.(b)}
                              title={published ? "Taslağa al" : "Yayınla"}
                            >
                              {published ? <Eye size={13.5} /> : <EyeOff size={13.5} />}
                            </button>
                            <button
                              type="button"
                              className={`blg-act-ico ${featured ? "is-accent" : ""}`}
                              onClick={() => onToggleFeatured?.(b)}
                              title="Öne çıkar"
                            >
                              <Star size={13.5} fill={featured ? "currentColor" : "none"} />
                            </button>
                            <button
                              type="button"
                              className="blg-act-ico"
                              onClick={() => onEdit?.(b)}
                              title="Düzenle"
                            >
                              <Edit3 size={13.5} />
                            </button>
                            <button
                              type="button"
                              className="blg-act-ico"
                              onClick={() => onPreview?.(b)}
                              title="Önizle"
                            >
                              <FileText size={13.5} />
                            </button>
                            <button
                              type="button"
                              className="blg-act-ico"
                              onClick={() => onDuplicate?.(b)}
                              title="Kopyala"
                            >
                              <Copy size={13.5} />
                            </button>
                            <button
                              type="button"
                              className="blg-act-ico"
                              onClick={() => onOpenJson?.(b)}
                              title="JSON aç"
                            >
                              <Braces size={13.5} />
                            </button>
                            <button
                              type="button"
                              className="blg-act-ico"
                              onClick={() => onEditMedia?.(b)}
                              title="Görselleri adım adım güncelle"
                              aria-label={`${b.title} görsellerini güncelle`}
                            >
                              <Images size={13} />
                            </button>
                            <button
                              type="button"
                              className="blg-act-ico is-danger"
                              onClick={() => onDelete?.(b)}
                              title="Sil"
                            >
                              <Trash2 size={13.5} />
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              </motion.article>
            );
          })}
        </AnimatePresence>
      </div>
    </div>
  );
};

export default BlogStream;
