import { useState } from "react";
// eslint-disable-next-line no-unused-vars
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  ArrowDown,
  ArrowUp,
  ChevronDown,
  ExternalLink,
  Image as ImageIcon,
  Layers,
  Link2,
  Plus,
  Trash2,
  X,
} from "lucide-react";
import { EASE_OUT } from "@shared/editorial/motionTokens.js";

const ServiceCard = ({
  service,
  index,
  total,
  defaultExpanded = false,
  onUpdate,
  onRemove,
  onMove,
  onAddTech,
  onRemoveTech,
  onAddLink,
  onRemoveLink,
}) => {
  const reduced = Boolean(useReducedMotion());
  const [expanded, setExpanded] = useState(defaultExpanded);
  const [newTech, setNewTech] = useState("");
  const [newLink, setNewLink] = useState({ label: "", url: "" });

  const techCount = service.tech?.length ?? 0;
  const linkCount = service.links?.length ?? 0;

  const commitTech = () => {
    if (!newTech.trim()) return;
    onAddTech(index, newTech);
    setNewTech("");
  };

  const commitLink = () => {
    if (!newLink.label.trim() || !newLink.url.trim()) return;
    onAddLink(index, newLink);
    setNewLink({ label: "", url: "" });
  };

  return (
    <motion.article
      layout={!reduced}
      className={`abt-svc ${expanded ? "is-open" : ""}`}
      initial={reduced ? { opacity: 0 } : { opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      exit={reduced ? { opacity: 0 } : { opacity: 0, scale: 0.98 }}
      transition={{ duration: 0.3, ease: EASE_OUT }}
    >
      <div
        className="abt-svc__head"
        onClick={() => setExpanded((v) => !v)}
        role="button"
        tabIndex={0}
        aria-expanded={expanded}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            setExpanded((v) => !v);
          }
        }}
      >
        <div className="abt-svc__lead">
          <span className="abt-svc__num">{String(index + 1).padStart(2, "0")}</span>
          {service.image && (
            <img src={service.image} alt="" className="abt-svc__thumb" />
          )}
          <div className="abt-svc__meta">
            <strong className="abt-svc__title">
              {service.title?.trim() || "Yeni Servis Kartı"}
            </strong>
            <div className="abt-svc__sub">
              {service.id && <code>{service.id}</code>}
              <span>{techCount} teknoloji</span>
              {linkCount > 0 && <span>· {linkCount} link</span>}
            </div>
          </div>
        </div>

        <div className="abt-svc__controls" onClick={(e) => e.stopPropagation()}>
          <button
            type="button"
            className="abt-icon-btn"
            onClick={() => onMove?.(index, index - 1)}
            disabled={index === 0}
            aria-label="Yukarı taşı"
            title="Yukarı taşı"
          >
            <ArrowUp size={13} />
          </button>
          <button
            type="button"
            className="abt-icon-btn"
            onClick={() => onMove?.(index, index + 1)}
            disabled={index === total - 1}
            aria-label="Aşağı taşı"
            title="Aşağı taşı"
          >
            <ArrowDown size={13} />
          </button>
          <button
            type="button"
            className="abt-icon-btn is-danger"
            onClick={() => onRemove(index)}
            aria-label="Servisi sil"
            title="Servisi sil"
          >
            <Trash2 size={13} />
          </button>
          <motion.span
            className="abt-svc__chev"
            animate={{ rotate: expanded ? 180 : 0 }}
            transition={{ duration: 0.24, ease: EASE_OUT }}
            aria-hidden="true"
          >
            <ChevronDown size={16} />
          </motion.span>
        </div>
      </div>

      <AnimatePresence initial={false}>
        {expanded && (
          <motion.div
            className="abt-svc__collapse"
            initial={reduced ? { opacity: 0 } : { height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={reduced ? { opacity: 0 } : { height: 0, opacity: 0 }}
            transition={{ duration: 0.32, ease: EASE_OUT }}
          >
            <div className="abt-svc__body">
              <div className="abt-fields-grid">
                <label className="abt-field">
                  <span className="abt-field__label">Benzersiz ID</span>
                  <input
                    className="abt-input abt-input--mono"
                    value={service.id || ""}
                    onChange={(e) => onUpdate(index, "id", e.target.value)}
                    placeholder="frontend-architecture"
                  />
                </label>

                <label className="abt-field">
                  <span className="abt-field__label">Servis Başlığı</span>
                  <input
                    className="abt-input"
                    value={service.title || ""}
                    onChange={(e) => onUpdate(index, "title", e.target.value)}
                    placeholder="Örn: Frontend Mimarisi & Performans"
                  />
                </label>
              </div>

              <div className="abt-fields-grid">
                <label className="abt-field">
                  <span className="abt-field__label">Problem</span>
                  <textarea
                    className="abt-textarea"
                    value={service.problem || ""}
                    onChange={(e) => onUpdate(index, "problem", e.target.value)}
                    rows={3}
                    placeholder="Çözülen temel mühendislik veya tasarım problemi..."
                  />
                </label>

                <label className="abt-field">
                  <span className="abt-field__label">Çözüm Yaklaşımı</span>
                  <textarea
                    className="abt-textarea"
                    value={service.solution || service.desc || ""}
                    onChange={(e) => onUpdate(index, "solution", e.target.value)}
                    rows={3}
                    placeholder="Uygulanan mimari, süreç ve ortaya çıkan değer..."
                  />
                </label>
              </div>

              <div className="abt-fields-grid">
                <label className="abt-field">
                  <span className="abt-field__label">
                    <ImageIcon size={11} /> Görsel URL
                  </span>
                  <input
                    className="abt-input"
                    value={service.image || ""}
                    onChange={(e) => onUpdate(index, "image", e.target.value)}
                    placeholder="https://res.cloudinary.com/..."
                  />
                </label>

                <label className="abt-field">
                  <span className="abt-field__label">Kısa Açıklama</span>
                  <input
                    className="abt-input"
                    value={service.description || ""}
                    onChange={(e) => onUpdate(index, "description", e.target.value)}
                    placeholder="Kart özetinde kullanılacak tek cümle..."
                  />
                </label>
              </div>

              {/* Technologies Pill Cloud */}
              <div className="abt-subblock">
                <span className="abt-field__label">Teknolojiler ({techCount})</span>
                <div className="abt-pills">
                  <AnimatePresence initial={false}>
                    {(service.tech || []).map((t, i) => (
                      <motion.span
                        key={`${t}-${i}`}
                        layout
                        className="abt-pill"
                        initial={{ opacity: 0, scale: 0.85 }}
                        animate={{ opacity: 1, scale: 1 }}
                        exit={{ opacity: 0, scale: 0.85 }}
                        transition={{ duration: 0.18 }}
                      >
                        {t}
                        <button
                          type="button"
                          onClick={() => onRemoveTech(index, i)}
                          aria-label={`${t} kaldır`}
                        >
                          <X size={11} />
                        </button>
                      </motion.span>
                    ))}
                  </AnimatePresence>
                </div>

                <div className="abt-inline-add">
                  <input
                    className="abt-input"
                    value={newTech}
                    onChange={(e) => setNewTech(e.target.value)}
                    placeholder="Teknoloji yazıp Enter'a bas (React, Node.js...)"
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        commitTech();
                      }
                    }}
                  />
                  <button
                    type="button"
                    className="abt-soft-btn"
                    onClick={commitTech}
                    disabled={!newTech.trim()}
                  >
                    <Plus size={14} /> Ekle
                  </button>
                </div>
              </div>

              {/* Links Block */}
              <div className="abt-subblock">
                <span className="abt-field__label">İlgili Bağlantılar ({linkCount})</span>
                {linkCount > 0 && (
                  <ul className="abt-link-list">
                    {(service.links || []).map((l, i) => (
                      <li key={`${l.url}-${i}`} className="abt-link-row">
                        <Link2 size={13} />
                        <a href={l.url} target="_blank" rel="noopener noreferrer">
                          <strong>{l.label}</strong>
                          <span>{l.url}</span>
                          <ExternalLink size={11} />
                        </a>
                        <button
                          type="button"
                          className="abt-icon-btn is-danger"
                          onClick={() => onRemoveLink(index, i)}
                          aria-label={`${l.label} kaldır`}
                        >
                          <X size={12} />
                        </button>
                      </li>
                    ))}
                  </ul>
                )}

                <div className="abt-inline-add abt-inline-add--dual">
                  <input
                    className="abt-input"
                    value={newLink.label}
                    onChange={(e) => setNewLink((p) => ({ ...p, label: e.target.value }))}
                    placeholder="Bağlantı etiketi"
                  />
                  <input
                    className="abt-input"
                    value={newLink.url}
                    onChange={(e) => setNewLink((p) => ({ ...p, url: e.target.value }))}
                    placeholder="https://..."
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        commitLink();
                      }
                    }}
                  />
                  <button
                    type="button"
                    className="abt-soft-btn"
                    onClick={commitLink}
                    disabled={!newLink.label.trim() || !newLink.url.trim()}
                  >
                    <Plus size={14} /> Ekle
                  </button>
                </div>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.article>
  );
};

export const AboutServicesTab = ({
  services,
  onUpdate,
  onAdd,
  onRemove,
  onMove,
  onAddTech,
  onRemoveTech,
  onAddLink,
  onRemoveLink,
}) => (
  <div className="abt-tab">
    <section className="abt-section">
      <header className="abt-section__head">
        <div>
          <span className="abt-section__eyebrow">
            <Layers size={11} /> UZMANLIK &amp; HİZMETLER
          </span>
          <h3>{services.length} Servis Kartı</h3>
        </div>
        <button type="button" className="abt-soft-btn is-primary" onClick={onAdd}>
          <Plus size={15} /> Yeni Servis Ekle
        </button>
      </header>

      <div className="abt-svc-stack">
        <AnimatePresence initial={false}>
          {services.map((s, i) => (
            <ServiceCard
              key={s.id || `svc-${i}`}
              service={s}
              index={i}
              total={services.length}
              defaultExpanded={i === 0 && !s.title}
              onUpdate={onUpdate}
              onRemove={onRemove}
              onMove={onMove}
              onAddTech={onAddTech}
              onRemoveTech={onRemoveTech}
              onAddLink={onAddLink}
              onRemoveLink={onRemoveLink}
            />
          ))}
        </AnimatePresence>

        {!services.length && (
          <div className="abt-empty">
            <Layers size={22} />
            <strong>Henüz servis kartı yok</strong>
            <p>Sunduğun teknik uzmanlıkları ve yaklaşımını eklemek için ilk kartı oluştur.</p>
            <button type="button" className="abt-soft-btn is-primary" onClick={onAdd}>
              <Plus size={14} /> İlk Servisi Ekle
            </button>
          </div>
        )}
      </div>
    </section>
  </div>
);
