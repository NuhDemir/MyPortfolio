import { useMemo } from "react";
// eslint-disable-next-line no-unused-vars
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  Award,
  BookOpen,
  Braces,
  Check,
  CheckCircle2,
  Copy,
  Edit3,
  ExternalLink,
  Eye,
  EyeOff,
  Heart,
  ImagePlus,
  Loader2,
  MousePointerClick,
  ShieldAlert,
  Star,
  Trash2,
} from "lucide-react";
import { EASE_OUT } from "@shared/editorial/motionTokens.js";
import AdminDataTable from "../common/AdminDataTable.jsx";
import { computeLocalCurationScore } from "../../hooks/useAdminResources.js";

const TYPE_LABELS = {
  kitap: "Kitap",
  video: "Video",
  makale: "Makale",
  kurs: "Kurs",
  arac: "Araç",
  diger: "Diğer",
};

const STATUS_LABELS = {
  okudum: "Okudum",
  okuyorum: "İnceliyorum",
  referans: "Başucu",
  sirada: "Sırada",
};

const SPINE_COLORS = [
  "#2b211a",
  "#4e1e24",
  "#1a2838",
  "#233329",
  "#6b3120",
  "#2b2434",
  "#1f2027",
];

const fmtNum = (n) => new Intl.NumberFormat("tr-TR").format(Number(n) || 0);

/**
 * ResourceStream — Supports 3 seamless editorial view modes:
 *   - "cards" : Soft porcelain Atelier cards with inline progress, curation ring, and 1-click actions
 *   - "table" : TanStack Table v9 sortable/searchable/paginated data grid
 *   - "shelf" : Tactile 3D-inspired horizontal bookshelf spine browser
 */
const ResourceStream = ({
  resources = [],
  viewMode = "cards",
  loading = false,
  busyId = null,
  focusedId = null,
  selectedIds,
  onSelectCard,
  onToggleSelect,
  onToggleSelectAll,
  onQuickPatch,
  onEdit,
  onQuickCover,
  onDuplicate,
  onOpenJson,
  onRequestDelete,
  onExportCsv,
  exportingCsv = false,
}) => {
  const reduced = Boolean(useReducedMotion());
  const allChecked =
    resources.length > 0 && resources.every((r) => selectedIds?.has(r._id || r.id));

  const tableData = useMemo(
    () =>
      resources.map((r) => {
        const views = Number(r.views) || 0;
        const clicks = Number(r.clicks) || 0;
        return {
          ...r,
          _idResolved: r._id || r.id,
          typeLabel: TYPE_LABELS[r.type] || r.type,
          collectionName: r.curation?.collection || "—",
          statusLabel: STATUS_LABELS[r.curation?.status] || "—",
          progress: Number(r.curation?.progress) || 0,
          curationScore: computeLocalCurationScore(r),
          ctr: views > 0 ? Number(((clicks / views) * 100).toFixed(1)) : 0,
          linkStatus: r.linkHealth?.status || "unknown",
        };
      }),
    [resources],
  );

  const tableColumns = useMemo(
    () => [
      {
        accessorKey: "title",
        header: "Kaynak",
        cell: ({ row }) => {
          const r = row.original;
          return (
            <button
              type="button"
              className="rsx-tbl-title"
              onClick={() => onSelectCard?.(r)}
            >
              <strong>{r.title}</strong>
              {r.author && <small>{r.author}</small>}
            </button>
          );
        },
      },
      { accessorKey: "typeLabel", header: "Tür" },
      { accessorKey: "collectionName", header: "Koleksiyon" },
      {
        accessorKey: "rating",
        header: "Puan",
        cell: ({ getValue }) => (getValue() ? `${getValue()} ★` : "—"),
      },
      {
        accessorKey: "curationScore",
        header: "Kürasyon",
        cell: ({ getValue }) => <strong>{getValue()}/100</strong>,
      },
      {
        accessorKey: "views",
        header: "Gör.",
        cell: ({ getValue }) => fmtNum(getValue()),
      },
      {
        accessorKey: "clicks",
        header: "Tık",
        cell: ({ getValue }) => fmtNum(getValue()),
      },
      {
        accessorKey: "ctr",
        header: "CTR",
        cell: ({ getValue }) => `%${getValue()}`,
      },
      {
        accessorKey: "upvotes",
        header: "Oy",
        cell: ({ getValue }) => fmtNum(getValue()),
      },
      {
        id: "actions",
        header: "İşlem",
        enableSorting: false,
        cell: ({ row }) => {
          const r = row.original;
          return (
            <div className="rsx-tbl-acts">
              <button type="button" className="rsx-icon-btn" onClick={() => onQuickCover?.(r)} title="Kapak">
                <ImagePlus size={13.5} />
              </button>
              <button type="button" className="rsx-icon-btn" onClick={() => onEdit?.(r)} title="Düzenle">
                <Edit3 size={13.5} />
              </button>
              <button type="button" className="rsx-icon-btn is-danger" onClick={() => onRequestDelete?.(r)} title="Sil">
                <Trash2 size={13.5} />
              </button>
            </div>
          );
        },
      },
    ],
    [onSelectCard, onQuickCover, onEdit, onRequestDelete],
  );

  if (loading && resources.length === 0) {
    return (
      <div className="rsx-skel-stack" aria-label="Kaynaklar yükleniyor">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="rsx-skel-card" />
        ))}
      </div>
    );
  }

  if (resources.length === 0) {
    return (
      <div className="rsx-empty">
        <span className="rsx-empty__ico" aria-hidden="true">
          <BookOpen size={22} />
        </span>
        <strong>Bu filtrede kaynak bulunamadı</strong>
        <p>Filtreleri sıfırla ya da üstteki URL Hızlı Ekle çubuğuyla yeni bir kaynak ekle.</p>
      </div>
    );
  }

  if (viewMode === "table") {
    return (
      <section className="rsx-panel">
        <AdminDataTable
          data={tableData}
          columns={tableColumns}
          searchPlaceholder="Tabloda kaynak, yazar veya koleksiyon ara..."
          facets={[
            { columnId: "typeLabel", label: "Tür" },
            { columnId: "statusLabel", label: "Durum" },
            { columnId: "linkStatus", label: "Link" },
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

  if (viewMode === "shelf") {
    return (
      <section className="rsx-shelf-view">
        <div className="rsx-shelf-strip" role="listbox" aria-label="Kütüphane raf görünümü">
          {resources.map((r, idx) => {
            const id = r._id || r.id;
            const focused = focusedId === id;
            const bg = SPINE_COLORS[idx % SPINE_COLORS.length];
            return (
              <motion.button
                key={id}
                type="button"
                role="option"
                aria-selected={focused}
                className={`rsx-spine-book ${focused ? "is-focused" : ""} ${
                  r.curation?.isEssential ? "is-gold" : ""
                }`}
                style={{ "--_spine": bg }}
                whileHover={reduced ? undefined : { y: -12 }}
                transition={{ duration: 0.24, ease: EASE_OUT }}
                onClick={() => onSelectCard?.(r)}
              >
                <span className="rsx-spine-book__num">
                  {String(idx + 1).padStart(2, "0")}
                </span>
                <span className="rsx-spine-book__title">{r.title}</span>
                <span className="rsx-spine-book__foot">
                  {r.isFeatured ? "★" : TYPE_LABELS[r.type]?.slice(0, 3)}
                </span>
              </motion.button>
            );
          })}
        </div>
        <div className="rsx-shelf-plank" aria-hidden="true" />
      </section>
    );
  }

  return (
    <div className="rsx-stream">
      <div className="rsx-stream__head">
        <button type="button" className="rsx-select-all" onClick={onToggleSelectAll}>
          <span className={`rsx-check ${allChecked ? "is-on" : ""}`}>
            {allChecked && <Check size={11} strokeWidth={3} />}
          </span>
          <span>
            {allChecked
              ? "Tüm seçimleri kaldır"
              : `Görünen ${resources.length} kaynağı seç`}
          </span>
        </button>

        <span className="rsx-stream__hint">
          <kbd>J</kbd>/<kbd>K</kbd> gezin · <kbd>F</kbd> başucu · <kbd>V</kbd> yayın
        </span>
      </div>

      <div className="rsx-card-list">
        <AnimatePresence initial={false}>
          {resources.map((r) => {
            const id = r._id || r.id;
            const isFocused = focusedId === id;
            const isSelected = Boolean(selectedIds?.has(id));
            const isBusy = busyId === id;
            const score = computeLocalCurationScore(r);
            const views = Number(r.views) || 0;
            const clicks = Number(r.clicks) || 0;
            const ctr = views > 0 ? ((clicks / views) * 100).toFixed(0) : 0;
            const progress = Number(r.curation?.progress) || 0;
            const linkStatus = r.linkHealth?.status || "unknown";

            return (
              <motion.article
                key={id}
                layout={!reduced}
                className={`rsx-card ${isFocused ? "is-focused" : ""} ${
                  isSelected ? "is-checked" : ""
                } ${r.isActive === false ? "is-draft" : ""}`}
                initial={reduced ? { opacity: 0 } : { opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={reduced ? { opacity: 0 } : { opacity: 0, scale: 0.98 }}
                transition={{ duration: 0.25, ease: EASE_OUT }}
                onClick={() => onSelectCard?.(r)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    onSelectCard?.(r);
                  }
                }}
              >
                <div className="rsx-card__lead">
                  <button
                    type="button"
                    className={`rsx-check ${isSelected ? "is-on" : ""}`}
                    onClick={(e) => {
                      e.stopPropagation();
                      onToggleSelect?.(id);
                    }}
                    aria-label={isSelected ? "Seçimi kaldır" : "Toplu işlem için seç"}
                  >
                    {isSelected && <Check size={11} strokeWidth={3} />}
                  </button>

                  <div
                    className="rsx-card__thumb"
                    onClick={(e) => {
                      e.stopPropagation();
                      onQuickCover?.(r);
                    }}
                    title="Kapak görselini hızlı güncelle"
                  >
                    {r.coverImage ? (
                      <img
                        src={r.coverImage}
                        alt=""
                        style={{ objectFit: r.coverImageFit || "cover" }}
                        loading="lazy"
                      />
                    ) : (
                      <ImagePlus size={16} />
                    )}
                  </div>

                  <div className="rsx-card__body">
                    <div className="rsx-card__top">
                      <div className="rsx-card__title-wrap">
                        <strong>{r.title}</strong>
                        {r.curation?.isEssential && (
                          <span className="rsx-pill-sm is-gold" title="Altın Raf">
                            <Award size={10.5} /> Altın
                          </span>
                        )}
                        {r.isFeatured && (
                          <span className="rsx-pill-sm is-accent" title="Başucu Rafı">
                            ★ Başucu
                          </span>
                        )}
                      </div>

                      <div className="rsx-card__score" title="Kürasyon Kalite Skoru">
                        <span className={score >= 75 ? "is-high" : score >= 45 ? "is-mid" : "is-low"}>
                          {score}%
                        </span>
                      </div>
                    </div>

                    <div className="rsx-card__meta">
                      <span className="rsx-pill-sm">{TYPE_LABELS[r.type] || r.type}</span>
                      {r.author && <span>{r.author}</span>}
                      {r.curation?.collection && (
                        <span className="rsx-col-tag">{r.curation.collection}</span>
                      )}
                      {r.curation?.status && (
                        <span className="rsx-pill-sm">
                          {STATUS_LABELS[r.curation.status]}
                        </span>
                      )}
                      {r.rating > 0 && <span className="rsx-star-txt">★ {r.rating}</span>}
                      {linkStatus === "broken" && (
                        <span className="rsx-pill-sm is-danger">
                          <ShieldAlert size={10.5} /> Kırık Link
                        </span>
                      )}
                      {linkStatus === "ok" && (
                        <span className="rsx-pill-sm is-ok" title="Link doğrulandı">
                          <CheckCircle2 size={10.5} />
                        </span>
                      )}
                    </div>

                    {(r.curation?.verdict || r.whyRecommend || r.description) && (
                      <p className="rsx-card__excerpt">
                        {r.curation?.verdict || r.whyRecommend || r.description}
                      </p>
                    )}

                    {progress > 0 && progress < 100 && (
                      <div className="rsx-mini-progress" title={`Okuma ilerlemesi: %${progress}`}>
                        <span style={{ width: `${progress}%` }} />
                      </div>
                    )}

                    <div className="rsx-card__foot">
                      <div className="rsx-card__stats">
                        <span><Eye size={11.5} /> {fmtNum(views)}</span>
                        <span><MousePointerClick size={11.5} /> {fmtNum(clicks)}</span>
                        <span><Heart size={11.5} /> {fmtNum(r.upvotes)}</span>
                        <span>CTR %{ctr}</span>
                      </div>

                      <div
                        className="rsx-card__actions"
                        onClick={(e) => e.stopPropagation()}
                      >
                        {isBusy ? (
                          <Loader2 size={14} className="rsx-spin" />
                        ) : (
                          <>
                            <button
                              type="button"
                              className={`rsx-act-ico ${r.isActive !== false ? "is-ok" : ""}`}
                              onClick={() =>
                                onQuickPatch?.(
                                  r,
                                  { isActive: r.isActive === false },
                                  r.isActive === false ? "Yayına alındı." : "Gizlendi.",
                                )
                              }
                              title={r.isActive !== false ? "Gizle" : "Yayınla"}
                            >
                              {r.isActive !== false ? <Eye size={13.5} /> : <EyeOff size={13.5} />}
                            </button>
                            <button
                              type="button"
                              className={`rsx-act-ico ${r.isFeatured ? "is-accent" : ""}`}
                              onClick={() =>
                                onQuickPatch?.(
                                  r,
                                  { isFeatured: !r.isFeatured },
                                  !r.isFeatured ? "Başucu rafına eklendi." : "Başucu rafından çıkarıldı.",
                                )
                              }
                              title="Başucu rafı"
                            >
                              <Star size={13.5} fill={r.isFeatured ? "currentColor" : "none"} />
                            </button>
                            <button
                              type="button"
                              className="rsx-act-ico"
                              onClick={() => onEdit?.(r)}
                              title="Düzenle"
                            >
                              <Edit3 size={13.5} />
                            </button>
                            <button
                              type="button"
                              className="rsx-act-ico"
                              onClick={() => onDuplicate?.(r)}
                              title="Kopyala"
                            >
                              <Copy size={13.5} />
                            </button>
                            <button
                              type="button"
                              className="rsx-act-ico"
                              onClick={() => onOpenJson?.(r)}
                              title="JSON aç"
                            >
                              <Braces size={13.5} />
                            </button>
                            <a
                              href={r.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="rsx-act-ico"
                              title="Dış bağlantıyı aç"
                            >
                              <ExternalLink size={13.5} />
                            </a>
                            <button
                              type="button"
                              className="rsx-act-ico is-danger"
                              onClick={() => onRequestDelete?.(r)}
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

export default ResourceStream;
