import { useMemo } from "react";
// eslint-disable-next-line no-unused-vars
import { motion } from "framer-motion";
import {
  Braces,
  CheckSquare,
  Copy,
  Edit3,
  ExternalLink,
  Eye,
  Github,
  Heart,
  ImagePlus,
  Square,
  Star,
  Trash2,
} from "lucide-react";
import AdminDataTable from "../common/AdminDataTable.jsx";
import { getDisplayThumbnail, getDisplayTitle, resolveProjectId } from "../../utils/projectManagement";
import { computeLocalProjectReadiness, resolveProjectTechList } from "../../hooks/useAdminProjects";
import { EASE_OUT } from "@shared/editorial/motionTokens.js";

const STATUS_META = {
  active: { label: "Aktif", tone: "ok" },
  live: { label: "Yayında", tone: "ok" },
  completed: { label: "Tamamlandı", tone: "ok" },
  "in-progress": { label: "Geliştiriliyor", tone: "warn" },
  development: { label: "Geliştiriliyor", tone: "warn" },
  beta: { label: "Beta", tone: "warn" },
  draft: { label: "Taslak", tone: "muted" },
  archived: { label: "Arşiv", tone: "muted" },
};

const getStatusBadge = (p) => {
  const key = String(p?.status || p?.metadata?.status || "active").trim().toLowerCase();
  return STATUS_META[key] || { label: p?.status || "Aktif", tone: "muted" };
};

/**
 * ProjectStream — 3 view modes (Porcelain Cards, Visual Showcase Gallery,
 * TanStack Table v9 with CSV export) synced with sticky Inspector & Bulk Dock.
 */
const ProjectStream = ({
  projects,
  viewMode,
  selectedId,
  checkedIds,
  onSelect,
  onToggleCheck,
  onEdit,
  onDelete,
  onDuplicate,
  onJson,
  onQuickCover,
  onToggleFeatured,
  onExportCsv,
}) => {
  const columns = useMemo(
    () => [
      {
        id: "title",
        header: "Proje",
        accessorFn: (row) => getDisplayTitle(row),
        cell: ({ row }) => {
          const p = row.original;
          const thumb = getDisplayThumbnail(p);
          return (
            <div className="prj-tbl-title">
              <span className="prj-tbl-thumb">
                {thumb ? <img src={thumb} alt="" /> : <em>{getDisplayTitle(p).slice(0, 1)}</em>}
              </span>
              <div>
                <strong>{getDisplayTitle(p)}</strong>
                <small>{p.slug || p.category || "—"}</small>
              </div>
            </div>
          );
        },
      },
      {
        id: "category",
        header: "Kategori",
        accessorFn: (row) => row.category || "web",
        cell: ({ getValue }) => <span className="prj-pill-soft">{getValue()}</span>,
      },
      {
        id: "status",
        header: "Durum",
        accessorFn: (row) => getStatusBadge(row).label,
        cell: ({ row }) => {
          const st = getStatusBadge(row.original);
          return <span className={`prj-status-pill is-${st.tone}`}>{st.label}</span>;
        },
      },
      {
        id: "readiness",
        header: "Hazırlık",
        accessorFn: (row) => computeLocalProjectReadiness(row),
        cell: ({ getValue }) => {
          const v = getValue();
          return <span className={`prj-score-chip ${v >= 80 ? "is-ok" : v >= 55 ? "is-warn" : "is-low"}`}>{v}/100</span>;
        },
      },
      {
        id: "views",
        header: "Görüntülenme",
        accessorFn: (row) => Number(row.views) || 0,
      },
      {
        id: "likes",
        header: "Beğeni",
        accessorFn: (row) => Number(row.likes) || 0,
      },
      {
        id: "actions",
        header: "İşlem",
        enableSorting: false,
        cell: ({ row }) => {
          const p = row.original;
          return (
            <div className="prj-tbl-actions" onClick={(e) => e.stopPropagation()}>
              <button type="button" onClick={() => onEdit(p)} title="Düzenle"><Edit3 size={14} /></button>
              <button type="button" onClick={() => onJson(p)} title="JSON"><Braces size={14} /></button>
              <button type="button" onClick={() => onDuplicate(p)} title="Kopyala"><Copy size={14} /></button>
              <button type="button" className="is-danger" onClick={() => onDelete(p)} title="Sil"><Trash2 size={14} /></button>
            </div>
          );
        },
      },
    ],
    [onDelete, onDuplicate, onEdit, onJson],
  );

  if (!projects.length) {
    return (
      <div className="prj-empty">
        <p>Filtrelerle eşleşen proje bulunamadı.</p>
      </div>
    );
  }

  if (viewMode === "table") {
    return (
      <div className="prj-table-wrap">
        <AdminDataTable
          data={projects}
          columns={columns}
          searchPlaceholder="Projelerde ara…"
          onExportCsv={onExportCsv}
          onRowClick={(row) => onSelect(resolveProjectId(row))}
        />
      </div>
    );
  }

  return (
    <div className={`prj-stream ${viewMode === "gallery" ? "is-gallery" : "is-cards"}`}>
      {projects.map((p, idx) => {
        const id = resolveProjectId(p);
        const title = getDisplayTitle(p);
        const thumb = getDisplayThumbnail(p);
        const tagline = p.tagline || p.metadata?.tagline || p.excerpt || p.summary || "";
        const st = getStatusBadge(p);
        const featured = Boolean(p.isFeatured || p.featured);
        const techs = resolveProjectTechList(p);
        const readiness = computeLocalProjectReadiness(p);
        const liveDemo = p.links?.liveDemo || p.liveUrl;
        const github = p.links?.github || p.githubUrl;
        const isSelected = selectedId === id;
        const isChecked = checkedIds.includes(id);

        return (
          <motion.article
            key={id || idx}
            className={`prj-card ${isSelected ? "is-selected" : ""} ${isChecked ? "is-checked" : ""}`}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.3, delay: Math.min(idx, 10) * 0.025, ease: EASE_OUT }}
            onClick={() => onSelect(id)}
          >
            <div className="prj-card__media">
              {thumb ? (
                <img src={thumb} alt={title} loading="lazy" decoding="async" />
              ) : (
                <div className="prj-card__placeholder">
                  <span>{title.slice(0, 2).toUpperCase()}</span>
                </div>
              )}

              <button
                type="button"
                className={`prj-card__check ${isChecked ? "is-on" : ""}`}
                onClick={(e) => { e.stopPropagation(); onToggleCheck(id); }}
                aria-label={`${title} seç`}
              >
                {isChecked ? <CheckSquare size={15} /> : <Square size={15} />}
              </button>

              <div className="prj-card__media-badges">
                <span className={`prj-status-pill is-${st.tone}`}>{st.label}</span>
                {featured && (
                  <span className="prj-featured-pill">
                    <Star size={11} fill="currentColor" /> Vitrin
                  </span>
                )}
              </div>

              <button
                type="button"
                className="prj-card__cover-btn"
                onClick={(e) => { e.stopPropagation(); onQuickCover(p); }}
                title="Hızlı kapak görseli değiştir"
              >
                <ImagePlus size={13} />
              </button>
            </div>

            <div className="prj-card__body">
              <div className="prj-card__eyebrow">
                <span>{p.category || "web"}</span>
                <span className={`prj-score-chip ${readiness >= 80 ? "is-ok" : readiness >= 55 ? "is-warn" : "is-low"}`}>
                  {readiness}/100
                </span>
              </div>

              <h3 className="prj-card__title">{title}</h3>
              {tagline && <p className="prj-card__tagline">{tagline}</p>}

              {techs.length > 0 && (
                <div className="prj-card__techs">
                  {techs.slice(0, 4).map((t) => <span key={t}>{t}</span>)}
                  {techs.length > 4 && <em>+{techs.length - 4}</em>}
                </div>
              )}

              <div className="prj-card__foot">
                <div className="prj-card__metrics">
                  <span><Eye size={13} /> {p.views || 0}</span>
                  <span><Heart size={13} /> {p.likes || 0}</span>
                  {liveDemo && (
                    <a href={liveDemo} target="_blank" rel="noreferrer" onClick={(e) => e.stopPropagation()} title="Canlı Demo">
                      <ExternalLink size={13} />
                    </a>
                  )}
                  {github && (
                    <a href={github} target="_blank" rel="noreferrer" onClick={(e) => e.stopPropagation()} title="GitHub">
                      <Github size={13} />
                    </a>
                  )}
                </div>

                <div className="prj-card__actions" onClick={(e) => e.stopPropagation()}>
                  <button
                    type="button"
                    className={featured ? "is-active" : ""}
                    onClick={() => onToggleFeatured(p)}
                    title={featured ? "Vitrinden çıkar" : "Vitrine ekle"}
                  >
                    <Star size={13.5} fill={featured ? "currentColor" : "none"} />
                  </button>
                  <button type="button" onClick={() => onEdit(p)} title="Düzenle (E)"><Edit3 size={13.5} /></button>
                  <button type="button" onClick={() => onJson(p)} title="JSON"><Braces size={13.5} /></button>
                  <button type="button" className="is-danger" onClick={() => onDelete(p)} title="Sil"><Trash2 size={13.5} /></button>
                </div>
              </div>
            </div>
          </motion.article>
        );
      })}
    </div>
  );
};

export default ProjectStream;
