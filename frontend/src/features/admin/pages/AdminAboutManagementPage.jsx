import { useEffect, useState } from "react";
// eslint-disable-next-line no-unused-vars
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  ArrowUpRight,
  BarChart3,
  CheckCircle2,
  Eye,
  FileJson,
  Globe,
  Layers,
  RefreshCw,
  RotateCcw,
  Save,
  Sparkles,
  UserRound,
} from "lucide-react";
import { ErrorMessage } from "@shared";
import { EASE_OUT } from "@shared/editorial/motionTokens.js";
import { useAdminAbout } from "../hooks/useAdminAbout";
import { AboutSummary } from "../components/about/AboutSummary";
import { AboutGeneralTab } from "../components/about/AboutGeneralTab";
import { AboutServicesTab } from "../components/about/AboutServicesTab";
import { AboutStatsTab } from "../components/about/AboutStatsTab";
import { AboutSEOTab } from "../components/about/AboutSEOTab";
import { AboutJsonPanel } from "../components/about/AboutJsonPanel";
import { AboutLivePreviewCard } from "../components/about/AboutLivePreviewCard";
import MagneticWrap from "../components/nav/MagneticWrap.jsx";
import "../styles/admin-shared.css";
import "../styles/about-management.css";

const TABS = [
  { key: "general", label: "Genel", Icon: UserRound },
  { key: "services", label: "Servisler", Icon: Layers, countKey: "services" },
  { key: "stats", label: "İstatistikler", Icon: BarChart3, countKey: "stats" },
  { key: "seo", label: "SEO", Icon: Globe },
  { key: "json", label: "JSON & Sürümler", Icon: FileJson },
];

const SPRING_TAB = { type: "spring", stiffness: 420, damping: 32, mass: 0.72 };

const fmtUpdated = (d) => {
  if (!d) return "";
  try {
    return new Date(d).toLocaleString("tr-TR", {
      day: "2-digit",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return "";
  }
};

const AdminAboutManagementPage = () => {
  const reduced = Boolean(useReducedMotion());
  const [mobilePreviewOpen, setMobilePreviewOpen] = useState(false);

  const {
    loading, saving, error, successMessage,
    formData, activeTab, setActiveTab,
    isDirty, meta, resetChanges, setFieldValue, saveContent,
    handleInputChange, handleSubmit, refresh,
    updateService, addService, removeService, moveService,
    addServiceTech, removeServiceTech,
    addServiceLink, removeServiceLink,
    updateStat, addStat, removeStat, moveStat,
  } = useAdminAbout();

  // Zero-friction keyboard save: Ctrl+S / ⌘S
  useEffect(() => {
    const onKeyDown = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "s") {
        if (activeTab === "json") return;
        e.preventDefault();
        if (!saving && !loading) {
          saveContent();
        }
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [activeTab, saving, loading, saveContent]);

  const isJsonTab = activeTab === "json";

  return (
    <div className="abt-studio">
      {/* ── Editorial Atelier Masthead ─────────────────────────────────── */}
      <motion.header
        className="abt-hero"
        initial={reduced ? { opacity: 0 } : { opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.48, ease: EASE_OUT }}
      >
        <div className="abt-hero__copy">
          <div className="abt-hero__kicker">
            <span className="abt-hero__eyebrow">
              <Sparkles size={11} /> 01 · KÜNYE ATÖLYESİ
            </span>
            <span className={`abt-status-pill ${formData.isActive ? "is-live" : "is-draft"}`}>
              <i aria-hidden="true" />
              {formData.isActive ? "Yayında" : "Taslak"}
            </span>
            {meta.updatedAt && (
              <span className="abt-hero__stamp">
                Son kayıt: {fmtUpdated(meta.updatedAt)}
              </span>
            )}
          </div>

          <h1 className="abt-hero__title">
            Hakkımda <em>&amp; Künye</em>
          </h1>
          <p className="abt-hero__desc">
            Kamusal <code>/hakkimda</code> künyesini, servis kartlarını, canlı istatistikleri,
            SEO etiketlerini ve tam JSON sürüm geçmişini tek bir sakin çalışma alanında yönet.
          </p>
        </div>

        <div className="abt-hero__actions">
          <MagneticWrap strength={0.14} maxOffset={2.5}>
            <a
              href="/hakkimda"
              target="_blank"
              rel="noopener noreferrer"
              className="abt-soft-btn"
            >
              Canlı Sayfa <ArrowUpRight size={14} />
            </a>
          </MagneticWrap>

          <button
            type="button"
            className="abt-soft-btn"
            onClick={refresh}
            disabled={loading || saving}
          >
            <RefreshCw size={14} className={loading ? "abt-spin" : ""} />
            <span>{loading ? "Yenileniyor" : "Yenile"}</span>
          </button>

          {!isJsonTab && (
            <MagneticWrap strength={0.14} maxOffset={2.5}>
              <button
                type="button"
                className="abt-soft-btn is-primary"
                onClick={saveContent}
                disabled={saving || loading}
              >
                <Save size={14} />
                <span>{saving ? "Kaydediliyor…" : "Kaydet"}</span>
              </button>
            </MagneticWrap>
          )}
        </div>
      </motion.header>

      {/* Inline Feedback Banners */}
      <AnimatePresence>
        {error && (
          <motion.div
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
          >
            <ErrorMessage message={error} />
          </motion.div>
        )}
        {successMessage && (
          <motion.div
            className="abt-toast-banner"
            role="status"
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.25, ease: EASE_OUT }}
          >
            <CheckCircle2 size={16} />
            <span>{successMessage}</span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ── Interactive Bento Metric Ribbon ────────────────────────────── */}
      <AboutSummary
        formData={formData}
        activeTab={activeTab}
        onSelectTab={setActiveTab}
      />

      {/* ── Soft Silk Segmented Tab Bar + Mobile Preview Toggle ────────── */}
      <div className="abt-rail-wrap">
        <nav className="abt-rail" role="tablist" aria-label="Hakkımda bölümleri">
          {TABS.map((tab) => {
            const TabIcon = tab.Icon;
            const active = activeTab === tab.key;
            const count = tab.countKey ? formData[tab.countKey]?.length ?? 0 : null;

            return (
              <button
                key={tab.key}
                type="button"
                role="tab"
                aria-selected={active}
                className={`abt-rail__btn ${active ? "is-active" : ""}`}
                onClick={() => setActiveTab(tab.key)}
              >
                {active && (
                  <motion.span
                    layoutId="abt-tab-capsule"
                    className="abt-rail__capsule"
                    transition={SPRING_TAB}
                  />
                )}
                <TabIcon size={14.5} strokeWidth={active ? 2 : 1.75} />
                <span>{tab.label}</span>
                {count !== null && <span className="abt-rail__count">{count}</span>}
              </button>
            );
          })}
        </nav>

        {!isJsonTab && (
          <button
            type="button"
            className={`abt-preview-toggle ${mobilePreviewOpen ? "is-on" : ""}`}
            onClick={() => setMobilePreviewOpen((v) => !v)}
            aria-expanded={mobilePreviewOpen}
          >
            <Eye size={14} />
            <span>{mobilePreviewOpen ? "Önizlemeyi Gizle" : "Canlı Künye"}</span>
          </button>
        )}
      </div>

      {/* Collapsible Mobile Preview Sheet (shown only <1120px when toggled) */}
      <AnimatePresence initial={false}>
        {mobilePreviewOpen && !isJsonTab && (
          <motion.div
            className="abt-mobile-preview"
            initial={reduced ? { opacity: 0 } : { height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={reduced ? { opacity: 0 } : { height: 0, opacity: 0 }}
            transition={{ duration: 0.3, ease: EASE_OUT }}
          >
            <AboutLivePreviewCard
              formData={formData}
              activeTab={activeTab}
              onJumpTab={(tab) => {
                setActiveTab(tab);
                setMobilePreviewOpen(false);
              }}
            />
          </motion.div>
        )}
      </AnimatePresence>

      {/* ── Main Split Atelier Workspace ───────────────────────────────── */}
      <div className={`abt-workspace ${isJsonTab ? "is-wide" : ""}`}>
        <form onSubmit={handleSubmit} className="abt-stage">
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={activeTab}
              initial={reduced ? { opacity: 0 } : { opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={reduced ? { opacity: 0 } : { opacity: 0, y: -8 }}
              transition={{ duration: 0.24, ease: EASE_OUT }}
            >
              {activeTab === "general" && (
                <AboutGeneralTab
                  formData={formData}
                  onChange={handleInputChange}
                  onToggleActive={(val) => setFieldValue("isActive", val)}
                />
              )}
              {activeTab === "services" && (
                <AboutServicesTab
                  services={formData.services}
                  onUpdate={updateService}
                  onAdd={addService}
                  onRemove={removeService}
                  onMove={moveService}
                  onAddTech={addServiceTech}
                  onRemoveTech={removeServiceTech}
                  onAddLink={addServiceLink}
                  onRemoveLink={removeServiceLink}
                />
              )}
              {activeTab === "stats" && (
                <AboutStatsTab
                  stats={formData.stats}
                  onUpdate={updateStat}
                  onAdd={addStat}
                  onRemove={removeStat}
                  onMove={moveStat}
                />
              )}
              {activeTab === "seo" && (
                <AboutSEOTab
                  formData={formData}
                  onChange={handleInputChange}
                  onSetField={setFieldValue}
                />
              )}
              {activeTab === "json" && <AboutJsonPanel onApplied={refresh} />}
            </motion.div>
          </AnimatePresence>
        </form>

        {/* Sticky Editorial Live Preview Column (Desktop) */}
        {!isJsonTab && (
          <div className="abt-aside">
            <AboutLivePreviewCard
              formData={formData}
              activeTab={activeTab}
              onJumpTab={setActiveTab}
            />
          </div>
        )}
      </div>

      {/* ── Zero-Friction Floating Unsaved Changes Save Dock ───────────── */}
      <AnimatePresence>
        {isDirty && !isJsonTab && (
          <motion.div
            className="abt-save-dock"
            role="region"
            aria-label="Kaydedilmemiş değişiklikler"
            initial={reduced ? { opacity: 0 } : { opacity: 0, y: 26, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={reduced ? { opacity: 0 } : { opacity: 0, y: 20, scale: 0.97 }}
            transition={{ duration: 0.28, ease: EASE_OUT }}
          >
            <div className="abt-save-dock__info">
              <span className="abt-save-dock__dot" aria-hidden="true" />
              <span>Kaydedilmemiş değişiklikler var</span>
            </div>
            <div className="abt-save-dock__btns">
              <button
                type="button"
                className="abt-soft-btn"
                onClick={resetChanges}
                disabled={saving}
              >
                <RotateCcw size={13.5} />
                <span>Geri Al</span>
              </button>
              <button
                type="button"
                className="abt-soft-btn is-primary"
                onClick={saveContent}
                disabled={saving || loading}
              >
                <Save size={13.5} />
                <span>{saving ? "Kaydediliyor…" : "Değişiklikleri Kaydet"}</span>
                <kbd>Ctrl S</kbd>
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default AdminAboutManagementPage;
