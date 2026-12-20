import { useState } from "react";
import {
  Braces,
  Check,
  CheckCircle2,
  Circle,
  Copy,
  Edit3,
  ExternalLink,
  Eye,
  Figma,
  Github,
  Heart,
  ImagePlus,
  Layers,
  Star,
  Trash2,
  X,
} from "lucide-react";
import { getDisplayThumbnail, getDisplayTitle } from "../../utils/projectManagement";
import { computeLocalProjectReadiness, resolveProjectTechList } from "../../hooks/useAdminProjects";

const STATUS_OPTIONS = [
  { value: "active", label: "Aktif" },
  { value: "live", label: "Yayında" },
  { value: "completed", label: "Tamamlandı" },
  { value: "in-progress", label: "Geliştiriliyor" },
  { value: "beta", label: "Beta" },
  { value: "draft", label: "Taslak" },
  { value: "archived", label: "Arşiv" },
];

/**
 * ProjectInspector — sticky desktop / slide-up mobile inspector for instant
 * zero-friction edits (featured, status, priority, quick cover, readiness checks).
 */
const ProjectInspector = ({
  project,
  onClose,
  onEdit,
  onQuickPatch,
  onQuickCover,
  onDuplicate,
  onJson,
  onDelete,
}) => {
  const [copiedSlug, setCopiedSlug] = useState(false);

  if (!project) {
    return (
      <aside className="prj-inspector is-empty">
        <Layers size={22} />
        <p>İncelemek için soldan bir proje seçin.</p>
        <small>İpucu: J / K ile gezinin, E ile düzenleyin, F ile öne çıkarın.</small>
      </aside>
    );
  }

  const title = getDisplayTitle(project);
  const thumb = getDisplayThumbnail(project);
  const techs = resolveProjectTechList(project);
  const readiness = computeLocalProjectReadiness(project);
  const featured = Boolean(project.isFeatured || project.featured);
  const status = String(project.status || project.metadata?.status || "active").toLowerCase();
  const priority = Number(project.priority ?? 5);
  const liveDemo = project.links?.liveDemo || project.liveUrl || "";
  const github = project.links?.github || project.githubUrl || "";
  const figma = project.links?.figma || "";
  const cs = project.caseStudy || {};
  const hasCaseStudy = Boolean(cs.problem || cs.solution || cs.impact || project.story?.problem || project.summary);

  const checks = [
    { label: "Kapak görseli", ok: Boolean(thumb) },
    { label: "En az 3 teknoloji", ok: techs.length >= 3 },
    { label: "Canlı demo veya GitHub", ok: Boolean(liveDemo || github) },
    { label: "Vaka analizi / hikaye", ok: hasCaseStudy },
    { label: "Etiket & SEO", ok: (project.tags || []).length >= 2 },
  ];

  const copySlug = async () => {
    if (!project.slug) return;
    try {
      await navigator.clipboard?.writeText(project.slug);
      setCopiedSlug(true);
      setTimeout(() => setCopiedSlug(false), 1600);
    } catch { /* ignore */ }
  };

  return (
    <aside className="prj-inspector">
      <div className="prj-inspector__head">
        <span className="prj-eyebrow">PROJE DENETÇİSİ</span>
        {onClose && (
          <button type="button" className="prj-icon-btn" onClick={onClose} aria-label="Denetçiyi kapat">
            <X size={16} />
          </button>
        )}
      </div>

      <div className="prj-inspector__cover">
        {thumb ? (
          <img src={thumb} alt={title} />
        ) : (
          <div className="prj-inspector__cover-empty">Kapak görseli yok</div>
        )}
        <button type="button" className="prj-inspector__cover-cta" onClick={() => onQuickCover(project)}>
          <ImagePlus size={13} /> Kapağı Değiştir
        </button>
      </div>

      <div className="prj-inspector__title-block">
        <h3>{title}</h3>
        {project.slug && (
          <button type="button" className="prj-slug-copy" onClick={copySlug}>
            <code>/{project.slug}</code>
            {copiedSlug ? <Check size={12} /> : <Copy size={12} />}
          </button>
        )}
      </div>

      <div className="prj-inspector__metrics">
        <div>
          <span>Görüntülenme</span>
          <strong><Eye size={13} /> {project.views || 0}</strong>
        </div>
        <div>
          <span>Beğeni</span>
          <strong><Heart size={13} /> {project.likes || 0}</strong>
        </div>
        <div>
          <span>Teknoloji</span>
          <strong>{techs.length}</strong>
        </div>
        <div>
          <span>Hazırlık</span>
          <strong>{readiness}/100</strong>
        </div>
      </div>

      {/* Readiness Checklist */}
      <div className="prj-inspector__box">
        <div className="prj-inspector__box-head">
          <span>Vitrin Kalitesi</span>
          <strong>%{readiness}</strong>
        </div>
        <div className="prj-readiness-bar">
          <span style={{ width: `${readiness}%` }} />
        </div>
        <ul className="prj-checklist">
          {checks.map((c) => (
            <li key={c.label} className={c.ok ? "is-ok" : ""}>
              {c.ok ? <CheckCircle2 size={13} /> : <Circle size={13} />}
              <span>{c.label}</span>
            </li>
          ))}
        </ul>
      </div>

      {/* Quick Inline Controls */}
      <div className="prj-inspector__box">
        <div className="prj-inline-ctrl">
          <span>Durum</span>
          <select
            value={status}
            onChange={(e) =>
              onQuickPatch(
                project,
                { status: e.target.value, metadata: { ...(project.metadata || {}), status: e.target.value } },
                "Durum güncellendi.",
              )
            }
          >
            {STATUS_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>{o.label}</option>
            ))}
          </select>
        </div>

        <div className="prj-inline-ctrl">
          <span>Vitrin (Öne Çıkan)</span>
          <button
            type="button"
            className={`prj-toggle-pill ${featured ? "is-on" : ""}`}
            onClick={() =>
              onQuickPatch(
                project,
                { isFeatured: !featured, featured: !featured },
                featured ? "Vitrinden çıkarıldı." : "Vitrine eklendi.",
              )
            }
          >
            <Star size={12} fill={featured ? "currentColor" : "none"} />
            <span>{featured ? "Vitrin" : "Standart"}</span>
          </button>
        </div>

        <div className="prj-inline-ctrl">
          <span>Öncelik ({priority}/10)</span>
          <input
            type="range"
            min={1}
            max={10}
            value={priority}
            onChange={(e) =>
              onQuickPatch(project, { priority: Number(e.target.value) }, `Öncelik ${e.target.value} olarak ayarlandı.`)
            }
          />
        </div>
      </div>

      {/* Tech & Links */}
      {techs.length > 0 && (
        <div className="prj-inspector__techs">
          {techs.map((t) => <span key={t}>{t}</span>)}
        </div>
      )}

      {(liveDemo || github || figma) && (
        <div className="prj-inspector__links">
          {liveDemo && <a href={liveDemo} target="_blank" rel="noreferrer"><ExternalLink size={13} /> Canlı Demo</a>}
          {github && <a href={github} target="_blank" rel="noreferrer"><Github size={13} /> GitHub</a>}
          {figma && <a href={figma} target="_blank" rel="noreferrer"><Figma size={13} /> Figma</a>}
        </div>
      )}

      {/* Actions */}
      <div className="prj-inspector__actions">
        <button type="button" className="prj-primary-btn" onClick={() => onEdit(project)}>
          <Edit3 size={14} /> Düzenle
        </button>
        <button type="button" className="prj-soft-btn" onClick={() => onJson(project)}>
          <Braces size={14} /> JSON
        </button>
        <button type="button" className="prj-soft-btn" onClick={() => onDuplicate(project)}>
          <Copy size={14} /> Kopyala
        </button>
        <button type="button" className="prj-soft-btn is-danger" onClick={() => onDelete(project)}>
          <Trash2 size={14} /> Sil
        </button>
      </div>
    </aside>
  );
};

export default ProjectInspector;
