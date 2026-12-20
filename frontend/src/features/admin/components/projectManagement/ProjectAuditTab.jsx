import { BookOpen, CheckCircle2, Cpu, Edit3, ImageOff, ImagePlus, Link2 } from "lucide-react";

const QUEUES = [
  { key: "missingCover", title: "Kapak Görseli Eksik", hint: "Vitrin kartları için görsel yükleyin", Icon: ImageOff, action: "cover" },
  { key: "missingCaseStudy", title: "Vaka Analizi / Hikaye Eksik", hint: "Problem, çözüm ve etki ekleyin", Icon: BookOpen, action: "edit" },
  { key: "missingLinks", title: "Canlı Demo & GitHub Eksik", hint: "En az bir erişim bağlantısı tanımlayın", Icon: Link2, action: "edit" },
  { key: "missingTech", title: "Teknoloji Yığını Boş", hint: "Kullanılan araçları listeleyin", Icon: Cpu, action: "edit" },
];

/**
 * ProjectAuditTab — 4 actionable portfolio completeness queues.
 */
const ProjectAuditTab = ({ audit, projects, onEdit, onQuickCover }) => {
  const byId = new Map((projects || []).map((p) => [p.id || p._id, p]));

  return (
    <div className="prj-audit-grid">
      {QUEUES.map(({ key, title, hint, Icon, action }) => {
        const items = audit?.[key] || [];
        const QueueIcon = Icon;
        return (
          <section key={key} className="prj-audit-card">
            <header className="prj-audit-card__head">
              <div className="prj-audit-card__title">
                <QueueIcon size={16} />
                <div>
                  <h3>{title}</h3>
                  <p>{hint}</p>
                </div>
              </div>
              <span className={`prj-audit-badge ${items.length === 0 ? "is-ok" : "is-warn"}`}>
                {items.length}
              </span>
            </header>

            {items.length === 0 ? (
              <div className="prj-audit-ok">
                <CheckCircle2 size={16} />
                <span>Tüm projeler bu kriterde eksiksiz.</span>
              </div>
            ) : (
              <ul className="prj-audit-list">
                {items.map((item) => {
                  const full = byId.get(item.id);
                  return (
                    <li key={item.id}>
                      <div>
                        <strong>{item.title}</strong>
                        <small>{item.category} · Hazırlık {item.readiness}/100</small>
                      </div>
                      <button
                        type="button"
                        className="prj-soft-btn"
                        disabled={!full}
                        onClick={() => (action === "cover" ? onQuickCover(full) : onEdit(full))}
                      >
                        {action === "cover" ? <ImagePlus size={13} /> : <Edit3 size={13} />}
                        <span>{action === "cover" ? "Kapak Ekle" : "Tamamla"}</span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        );
      })}
    </div>
  );
};

export default ProjectAuditTab;
