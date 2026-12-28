import { memo } from "react";
 
import { AnimatePresence, LayoutGroup, motion } from "motion/react";
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  Compass,
  Grid3x3,
  Keyboard,
  List,
  RotateCw,
  Search,
  X,
} from "lucide-react";
import { LineReveal } from "@shared/editorial/LineReveal.jsx";
import { EASE_OUT } from "@shared/editorial/motionTokens.js";
import { GalleryOdometer } from "./GalleryExtras.jsx";

/**
 * GalleryHud — minimalist Swiss editorial interface framing the 3D canvas.
 * Pointer events pass straight through the open center so dragging, clicking,
 * and hovering monoliths feels effortless.
 */
const EMPTY_NOTICE = {
  loading: { title: "Sergi Kuruluyor…", text: "Projeler sunucudan geliyor; ilk açılış birkaç saniye sürebilir." },
  error: { title: "Projelere Ulaşılamıyor", text: "Sunucu şu an yanıt vermiyor." },
  empty: { title: "Henüz Proje Yok", text: "Yeni işler eklendiğinde burada olacak." },
  ready: { title: "Eşleşen Proje Yok", text: "Filtreyi temizleyerek tüm sergiye dönebilirsin." },
};

const GalleryHud = ({
  status,
  project,
  visible,
  activeIndex,
  totalVisible,
  totalAll,
  kinds,
  kind,
  onKindChange,
  mode,
  onModeChange,
  focused,
  flipped,
  onFlip,
  onUnfocus,
  onOpenPortal,
  onJumpTo,
  onPrev,
  onNext,
  onOpenIndex,
  onOpenSearch,
  onOpenShortcuts,
  hasActiveFilter,
  onClearFilters,
  reduced,
}) => {
  const showIndex = totalVisible > 0 ? activeIndex + 1 : 0;

  return (
    <div className={`pg-hud ${focused ? "is-focus" : ""}`}>
      {/* ── Top-left & Top-right subtle exhibition colophon ───────────── */}
      <motion.div
        className="pg-hud__top"
        initial={{ opacity: 0, y: reduced ? 0 : -10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.7, ease: EASE_OUT }}
      >
        <div className="pg-hud__colophon">
          <span className="ed-eyebrow">İşler — 3D Sergi</span>
          {focused ? (
            <button
              type="button"
              className="pg-hud__back"
              onClick={onUnfocus}
            >
              <ArrowLeft size={13} />
              <span>Sergiye Dön</span>
            </button>
          ) : (
            <span className="pg-hud__mode-tag">
              {mode === "arc" ? "Yay Galerisi" : "İzometrik Masa"} · {String(totalVisible).padStart(2, "0")}/{String(totalAll).padStart(2, "0")}
            </span>
          )}
        </div>

        <div className="pg-hud__top-right">
          {hasActiveFilter && (
            <button type="button" className="pg-hud__clear" onClick={onClearFilters}>
              <X size={12} />
              <span>Filtreyi Temizle</span>
            </button>
          )}
          <button
            type="button"
            className="pg-hud__icon-btn"
            onClick={onOpenSearch}
            aria-label="Proje ara (F)"
            title="Ara (F)"
          >
            <Search size={14} />
          </button>
          <button
            type="button"
            className="pg-hud__icon-btn"
            onClick={onOpenIndex}
            aria-label="Tüm projeler dizini (I)"
            title="Dizin (I)"
          >
            <List size={14} />
            <span>Dizin</span>
          </button>
          <button
            type="button"
            className="pg-hud__icon-btn pg-hud__icon-btn--quiet"
            onClick={onOpenShortcuts}
            aria-label="Klavye kısayolları (?)"
            title="Kısayollar (?)"
          >
            <Keyboard size={14} />
          </button>
        </div>
      </motion.div>

      {/* ── Focused Mode: quiet Swiss architectural dossier rail ─────── */}
      <AnimatePresence>
        {focused && project && (
          <motion.aside
            key={`dossier-${project.id}`}
            className="pg-dossier"
            aria-label="Proje teknik özeti"
            initial={{ opacity: 0, x: reduced ? 0 : 18 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: reduced ? 0 : 14 }}
            transition={{ duration: 0.45, ease: EASE_OUT }}
          >
            <span className="ed-eyebrow">İnceleme Modu</span>
            <dl className="pg-dossier__facts">
              {project.role && (
                <div><dt>Rol</dt><dd>{project.role}</dd></div>
              )}
              {project.architectureType && (
                <div><dt>Mimari</dt><dd>{project.architectureType}</dd></div>
              )}
              {project.outcomes?.[0] && (
                <div>
                  <dt>{project.outcomes[0].label}</dt>
                  <dd className="is-accent">{project.outcomes[0].value}</dd>
                </div>
              )}
              {project.period && (
                <div><dt>Süreç</dt><dd>{project.period}</dd></div>
              )}
            </dl>
            <div className="pg-dossier__links">
              {project.source && (
                <a href={project.source} target="_blank" rel="noopener noreferrer">
                  Kaynak Kod <ArrowUpRight size={12} />
                </a>
              )}
              {project.live && (
                <a href={project.live} target="_blank" rel="noopener noreferrer">
                  Canlı Demo <ArrowUpRight size={12} />
                </a>
              )}
            </div>
            <p className="pg-dossier__hint">Sürükle: 3D incele · Çift tıkla: detay</p>
          </motion.aside>
        )}
      </AnimatePresence>

      {/* ── Bottom Region: Exhibition Scrubber + Editorial Control Bar ── */}
      <div className="pg-hud__foot">
        {totalVisible > 1 && !focused && (
          <nav className="pg-scrubber" aria-label="Sergi dizin çubuğu">
            {visible.map((p, idx) => {
              const isOn = idx === activeIndex;
              return (
                <button
                  key={p.id}
                  type="button"
                  className={`pg-scrubber__tick ${isOn ? "is-on" : ""}`}
                  onClick={() => onJumpTo(p, idx)}
                  aria-label={`${p.number} — ${p.title}`}
                  aria-current={isOn ? "true" : undefined}
                >
                  <span className="pg-scrubber__tip">{p.number} · {p.title}</span>
                  <i aria-hidden="true" />
                </button>
              );
            })}
          </nav>
        )}

        <motion.span
          className="pg-hud__rule"
          aria-hidden="true"
          initial={{ scaleX: reduced ? 1 : 0 }}
          animate={{ scaleX: 1 }}
          transition={{ duration: 1.0, ease: EASE_OUT, delay: 0.15 }}
        />

        <div className="pg-hud__bottom">
        {/* Left: Active monolith identity */}
        <div className="pg-hud__meta">
          <div className="pg-hud__counter-row">
            <GalleryOdometer current={showIndex} total={totalVisible} />
            {project && (
              <span className="pg-hud__kicker">
                {[project.kindLabel, project.year, project.statusLabel].filter(Boolean).join(" · ")}
              </span>
            )}
          </div>

          <AnimatePresence mode="wait">
            {project ? (
              <motion.div
                key={project.id}
                className="pg-hud__identity"
                initial={{ opacity: 0, y: reduced ? 0 : 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: reduced ? 0 : -8 }}
                transition={{ duration: 0.45, ease: EASE_OUT }}
              >
                <h1 className="pg-hud__title">
                  <LineReveal reduced={reduced}>{project.title}</LineReveal>
                </h1>
                {(project.tagline || project.pitch) && (
                  <p className="pg-hud__tag">{project.tagline || project.pitch}</p>
                )}
                {focused && project.stack?.length > 0 && (
                  <div className="pg-hud__stack">
                    {project.stack.slice(0, 5).map((s) => (
                      <span key={s}>{s}</span>
                    ))}
                  </div>
                )}
              </motion.div>
            ) : (
              <motion.div
                key="empty"
                className="pg-hud__identity"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
              >
                <h1 className="pg-hud__title">{EMPTY_NOTICE[status].title}</h1>
                <p className="pg-hud__tag">
                  {EMPTY_NOTICE[status].text}{" "}
                  {status === "error" && <button type="button" className="pg-hud__retry" onClick={() => window.location.reload()}>Tekrar dene</button>}
                </p>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Center: Underlined platform tabs + 3D layout morph toggle */}
        <div className="pg-hud__center">
          <LayoutGroup id="pg-kinds">
            <div className="pg-hud__kinds" role="tablist" aria-label="Platform filtresi">
              {kinds.map((k) => (
                <button
                  key={k.id}
                  type="button"
                  role="tab"
                  aria-selected={kind === k.id}
                  className={`pg-hud__kind ${kind === k.id ? "is-on" : ""}`}
                  onClick={() => onKindChange(k.id)}
                >
                  <span>{k.label}</span>
                  <sup>{k.count}</sup>
                  {kind === k.id && (
                    <motion.span
                      layoutId="pg-kind-bar"
                      className="pg-hud__kind-bar"
                      transition={{ type: "spring", stiffness: 420, damping: 34 }}
                    />
                  )}
                </button>
              ))}
            </div>
          </LayoutGroup>

          <div className="pg-hud__modes" role="radiogroup" aria-label="3D Sahne Düzeni">
            <button
              type="button"
              role="radio"
              aria-checked={mode === "arc"}
              className={`pg-hud__mode-btn ${mode === "arc" ? "is-on" : ""}`}
              onClick={() => onModeChange("arc")}
              title="Yay Galerisi (V)"
            >
              <Compass size={13} />
              <span>Yay</span>
            </button>
            <button
              type="button"
              role="radio"
              aria-checked={mode === "table"}
              className={`pg-hud__mode-btn ${mode === "table" ? "is-on" : ""}`}
              onClick={() => onModeChange("table")}
              title="3D İzometrik Masa (V)"
            >
              <Grid3x3 size={13} />
              <span>Masa</span>
            </button>
          </div>
        </div>

        {/* Right: Flip, Live, Portal Detail Open & Prev/Next */}
        <div className="pg-hud__actions">
          {project && (
            <>
              <button
                type="button"
                className={`pg-hud__act ${flipped ? "is-on" : ""}`}
                onClick={onFlip}
                title="180° Arka Yüzü Çevir (Space)"
              >
                <RotateCw size={13} />
                <span>{flipped ? "Ön Yüz" : "Künye 180°"}</span>
              </button>

              {project.live && (
                <a
                  href={project.live}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="pg-hud__act pg-hud__act--ghost"
                  title="Canlı siteyi aç"
                >
                  <span>Canlı</span>
                  <ArrowUpRight size={13} />
                </a>
              )}

              <button
                type="button"
                className="pg-hud__cta"
                onClick={() => onOpenPortal(project)}
                title="Proje detayına gir (Enter)"
              >
                <span>İncele</span>
                <ArrowRight size={14} />
              </button>
            </>
          )}

          {totalVisible > 1 && (focused || mode === "arc") && (
            <div className="pg-hud__steppers">
              <button type="button" onClick={onPrev} aria-label="Önceki proje">
                <ArrowLeft size={15} />
              </button>
              <button type="button" onClick={onNext} aria-label="Sonraki proje">
                <ArrowRight size={15} />
              </button>
            </div>
          )}
        </div>
        </div>
      </div>
    </div>
  );
};

export default memo(GalleryHud);
