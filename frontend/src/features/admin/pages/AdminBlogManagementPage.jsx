import { useCallback, useEffect, useMemo, useRef, useState } from "react";
 
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import {
  Archive,
  ArrowUpRight,
  BarChart3,
  BookOpen,
  Braces,
  Download,
  Eye,
  EyeOff,
  Feather,
  FolderPlus,
  Gauge,
  Grid2x2,
  Heart,
  LayoutList,
  Plus,
  Radar,
  RefreshCw,
  Search,
  Sparkles,
  Star,
  Table2,
  Tag,
  Trash2,
  X,
} from "lucide-react";
import { ErrorMessage } from "@shared";
import { EASE_OUT } from "@shared/editorial/motionTokens.js";
import BlogForm from "../components/blogManagement/BlogForm.jsx";
import BlogPreviewModal from "../components/blogManagement/BlogPreviewModal.jsx";
import BlogJsonPanel from "../components/blogManagement/BlogJsonPanel.jsx";
import BlogAnalyticsStudio from "../components/blogManagement/BlogAnalyticsStudio.jsx";
import BlogStream from "../components/blogManagement/BlogStream.jsx";
import BlogInspector from "../components/blogManagement/BlogInspector.jsx";
import BlogAuditTab from "../components/blogManagement/BlogAuditTab.jsx";
import BlogMediaWizard from "../components/blogManagement/studio/BlogMediaWizard.jsx";
import "../styles/writing-studio.css";
import { useEscapeToClose } from "../hooks/useEscapeToClose.js";
import QuickCoverModal from "../components/common/QuickCoverModal.jsx";
import MagneticWrap from "../components/nav/MagneticWrap.jsx";
import {
  computeLocalBlogSeoScore,
  countBlogWords,
  useAdminBlogs,
} from "../hooks/useAdminBlogs.js";
import { useBlogEditor } from "../hooks/useBlogEditor.js";
import { useBlogTransfer } from "../hooks/useBlogTransfer.js";
import { updateBlog } from "../services/blogService.js";
import { resolveBlogId, resolveThumbnailUrl } from "../utils/blogManagement.js";
import { showAdminToast } from "../utils/adminToast.js";
import { useUrlState } from "../hooks/useUrlState.js";
import SavedViews from "../components/common/SavedViews.jsx";
import { isShiftHeld, toggleInRange } from "../utils/selection.js";
import "../styles/admin-shared.css";
import "../styles/about-management.css";
import "../styles/blog-management.css";

const MAIN_TABS = [
  { id: "studio", label: "Yayın Stüdyosu", Icon: Feather },
  { id: "analytics", label: "28 İstatistik & Analiz", Icon: BarChart3 },
  { id: "audit", label: "SEO & Editoryal Denetim", Icon: Radar },
  { id: "json", label: "JSON & Sürümler", Icon: Braces },
];

const STATUS_FILTERS = [
  { id: "all", label: "Tümü" },
  { id: "published", label: "Yayında" },
  { id: "draft", label: "Taslak" },
  { id: "scheduled", label: "Zamanlı" },
  { id: "archived", label: "Arşiv" },
];

const QUALITY_FILTERS = [
  { id: "all", label: "Kalite: Tümü" },
  { id: "featured", label: "Öne Çıkanlar" },
  { id: "missingCover", label: "Kapak Eksik" },
  { id: "lowSeo", label: "SEO Düşük (<60)" },
  { id: "interactive", label: "İnteraktif Bloklu" },
];

const SORT_OPTIONS = [
  { id: "newest", label: "En Yeni" },
  { id: "oldest", label: "En Eski" },
  { id: "views", label: "En Çok Okunan" },
  { id: "likes", label: "En Çok Beğenilen" },
  { id: "seoScore", label: "SEO Skoru" },
  { id: "words", label: "Kelime Sayısı" },
  { id: "priority", label: "Öncelik" },
];

const SPRING_TAB = { type: "spring", stiffness: 420, damping: 32, mass: 0.72 };

const isEditableTarget = (target) => {
  if (!target) return false;
  const tag = target.tagName;
  if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return true;
  return Boolean(target.isContentEditable);
};

const fmtNum = (n) => new Intl.NumberFormat("tr-TR").format(Number(n) || 0);

const AdminBlogManagementPage = () => {
  const reduced = Boolean(useReducedMotion());
  const {
    allBlogs,
    statsData,
    loading,
    statsLoading,
    busyId,
    bulkBusy,
    exportingCsv,
    error,
    tags,
    categories,
    setError,
    setLoading,
    refreshAll,
    handleQuickPatch,
    handleDelete,
    handleToggleStatus,
    handleToggleFeatured,
    handleDuplicate,
    handleBulkAction,
    handleExportCsv,
    handleCopySlug,
  } = useAdminBlogs();

  const editor = useBlogEditor({ fetchBlogs: refreshAll, setError, setLoading });
  useEscapeToClose(editor.isFormVisible, editor.cancelForm);
  const transfer = useBlogTransfer({ onApplied: refreshAll });

  const [tab, setTab] = useUrlState("tab", "studio");
  const [viewMode, setViewMode] = useUrlState("view", "cards"); // cards | grid | table
  const [statusFilter, setStatusFilter] = useUrlState("status", "all");
  const [categoryFilter, setCategoryFilter] = useUrlState("category", "all");
  const [tagFilter, setTagFilter] = useUrlState("tag", "all");
  const [qualityFilter, setQualityFilter] = useUrlState("quality", "all");
  const [searchQuery, setSearchQuery] = useUrlState("q", "");
  const [sortBy, setSortBy] = useUrlState("sort", "newest");

  const [focusedId, setFocusedId] = useState(null);
  const [mobileInspectorOpen, setMobileInspectorOpen] = useState(false);
  const [selectedIds, setSelectedIds] = useState(() => new Set());
  const [previewBlog, setPreviewBlog] = useState(null);
  const [coverTarget, setCoverTarget] = useState(null);
  const [mediaTarget, setMediaTarget] = useState(null);
  const closeMedia = useCallback(() => setMediaTarget(null), []);

  const filteredBlogs = useMemo(() => {
    const q = searchQuery.trim().toLocaleLowerCase("tr");
    const list = allBlogs.filter((b) => {
      const published = Boolean(b.isPublished || b.status === "published");
      const st = b.status || (published ? "published" : "draft");

      if (statusFilter !== "all" && st !== statusFilter) return false;
      if (categoryFilter !== "all" && (b.category || "geliştirme") !== categoryFilter) return false;
      if (tagFilter !== "all" && !(Array.isArray(b.tags) ? b.tags : []).includes(tagFilter)) {
        return false;
      }
      if (qualityFilter === "featured" && !(b.featured || b.isFeatured)) return false;
      if (qualityFilter === "missingCover" && resolveThumbnailUrl(b)) return false;
      if (qualityFilter === "lowSeo" && computeLocalBlogSeoScore(b) >= 60) return false;
      if (
        qualityFilter === "interactive" &&
        !/```(?:mermaid|chart|quiz|tabs|[\w-]+:live|live)\b/i.test(String(b.content || ""))
      ) {
        return false;
      }

      if (!q) return true;
      const hay = [
        b.title,
        b.slug,
        b.excerpt,
        b.category,
        ...(Array.isArray(b.tags) ? b.tags : []),
      ]
        .filter(Boolean)
        .join(" ")
        .toLocaleLowerCase("tr");
      return hay.includes(q);
    });

    const copy = [...list];
    if (sortBy === "oldest") {
      copy.sort((a, b) => new Date(a.createdAt || 0) - new Date(b.createdAt || 0));
    } else if (sortBy === "views") {
      copy.sort((a, b) => (b.views || 0) - (a.views || 0));
    } else if (sortBy === "likes") {
      copy.sort((a, b) => (b.likes || 0) - (a.likes || 0));
    } else if (sortBy === "seoScore") {
      copy.sort((a, b) => computeLocalBlogSeoScore(b) - computeLocalBlogSeoScore(a));
    } else if (sortBy === "words") {
      copy.sort((a, b) => countBlogWords(b.content) - countBlogWords(a.content));
    } else if (sortBy === "priority") {
      copy.sort((a, b) => (Number(b.priority) || 5) - (Number(a.priority) || 5));
    } else {
      copy.sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0));
    }
    return copy;
  }, [allBlogs, statusFilter, categoryFilter, tagFilter, qualityFilter, searchQuery, sortBy]);

  useEffect(() => {
    if (!filteredBlogs.length) {
      setFocusedId(null);
      setMobileInspectorOpen(false);
      return;
    }
    if (!focusedId || !filteredBlogs.some((b) => resolveBlogId(b) === focusedId)) {
      setFocusedId(resolveBlogId(filteredBlogs[0]));
    }
  }, [filteredBlogs, focusedId]);

  const focusedBlog = useMemo(
    () => filteredBlogs.find((b) => resolveBlogId(b) === focusedId) || null,
    [filteredBlogs, focusedId],
  );

  // Top 6 hero KPIs (backed by server statsData with local fallback)
  const kpis = useMemo(() => {
    if (statsData?.kpis) return statsData.kpis;
    const total = allBlogs.length;
    const publishedCount = allBlogs.filter((b) => b.isPublished || b.status === "published").length;
    const totalViews = allBlogs.reduce((s, b) => s + (Number(b.views) || 0), 0);
    const totalLikes = allBlogs.reduce((s, b) => s + (Number(b.likes) || 0), 0);
    const totalWords = allBlogs.reduce((s, b) => s + countBlogWords(b.content), 0);
    const avgSeoScore = total
      ? Math.round(allBlogs.reduce((s, b) => s + computeLocalBlogSeoScore(b), 0) / total)
      : 0;
    return {
      total,
      publishedCount,
      draftCount: total - publishedCount,
      featuredCount: allBlogs.filter((b) => b.featured || b.isFeatured).length,
      totalViews,
      totalLikes,
      likeRatePct: totalViews > 0 ? Number(((totalLikes / totalViews) * 100).toFixed(1)) : 0,
      totalWords,
      avgSeoScore,
      interactiveBlocksCount: 0,
    };
  }, [statsData, allBlogs]);

  const openJsonFor = useCallback(
    (blog) => {
      setTab("json");
      setMobileInspectorOpen(false);
      if (blog) transfer.loadOne(blog.slug || resolveBlogId(blog));
    },
    [transfer, setTab],
  );

  const handleStartEdit = useCallback(
    (blog) => {
      if (!blog) return;
      setTab("studio");
      setMobileInspectorOpen(false);
      editor.startEdit(blog);
    },
    [editor, setTab],
  );

  const handleStartNew = useCallback(() => {
    setTab("studio");
    setMobileInspectorOpen(false);
    editor.startNew();
  }, [editor, setTab]);

  const handleSaveQuickCover = async ({ file, url }) => {
    if (!coverTarget) return;
    const id = resolveBlogId(coverTarget);
    if (!id) throw new Error("Blog kimliği bulunamadı.");
    await updateBlog(id, file ? { thumbnail: file } : { thumbnailUrl: url });
    showAdminToast("Kapak görseli güncellendi.", { type: "success" });
    await refreshAll();
  };

  const handleSelectCard = useCallback((blog) => {
    setFocusedId(resolveBlogId(blog));
    if (typeof window !== "undefined" && window.innerWidth <= 1160) {
      setMobileInspectorOpen(true);
    }
  }, []);

  const selectionAnchor = useRef(null);
  const toggleSelect = useCallback((id) => {
    const anchor = selectionAnchor.current;
    const shift = isShiftHeld();
    selectionAnchor.current = id;
    setSelectedIds((prev) => toggleInRange(prev, id, filteredBlogs.map(resolveBlogId), anchor, shift));
  }, [filteredBlogs]);

  const toggleSelectAll = useCallback(() => {
    setSelectedIds((prev) => {
      const allSelected =
        filteredBlogs.length > 0 && filteredBlogs.every((b) => prev.has(resolveBlogId(b)));
      if (allSelected) return new Set();
      return new Set(filteredBlogs.map(resolveBlogId));
    });
  }, [filteredBlogs]);

  const runBulk = async (action) => {
    const ids = [...selectedIds];
    if (!ids.length) return;
    if (action === "delete") {
      if (
        !window.confirm(
          `Seçili ${ids.length} blog yazısını silmek istediğinden emin misin? (Sürüm geçmişine yedeklenir)`,
        )
      ) {
        return;
      }
    }
    let payload = {};
    if (action === "setCategory") {
      const category = window.prompt("Seçili yazıların yeni kategori adı:", "");
      if (!category?.trim()) return;
      payload = { category: category.trim() };
    } else if (action === "addTag") {
      const tag = window.prompt("Seçili yazılara eklenecek etiket:", "");
      if (!tag?.trim()) return;
      payload = { tag: tag.trim() };
    }
    const ok = await handleBulkAction(ids, action, payload);
    if (ok) setSelectedIds(new Set());
  };

  // Zero-friction keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e) => {
      if (editor.isFormVisible || mediaTarget || coverTarget || previewBlog || isEditableTarget(e.target)) return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;

      const key = e.key.toLowerCase();
      if (key === "escape" && mobileInspectorOpen) {
        setMobileInspectorOpen(false);
        return;
      }
      if (key === "n") {
        e.preventDefault();
        handleStartNew();
        return;
      }
      if (tab !== "studio" || !filteredBlogs.length) return;

      const idx = filteredBlogs.findIndex((b) => resolveBlogId(b) === focusedId);
      if (key === "j") {
        e.preventDefault();
        const next = filteredBlogs[(idx + 1) % filteredBlogs.length];
        if (next) setFocusedId(resolveBlogId(next));
      } else if (key === "k") {
        e.preventDefault();
        const prev =
          filteredBlogs[(idx - 1 + filteredBlogs.length) % filteredBlogs.length];
        if (prev) setFocusedId(resolveBlogId(prev));
      } else if (focusedBlog) {
        if (key === "e") {
          e.preventDefault();
          handleStartEdit(focusedBlog);
        } else if (key === "p") {
          e.preventDefault();
          handleToggleStatus(focusedBlog);
        } else if (key === "f") {
          e.preventDefault();
          handleToggleFeatured(focusedBlog);
        } else if (key === "c") {
          e.preventDefault();
          setCoverTarget(focusedBlog);
        }
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [
    editor.isFormVisible,
    coverTarget,
    mediaTarget,
    previewBlog,
    mobileInspectorOpen,
    tab,
    filteredBlogs,
    focusedId,
    focusedBlog,
    handleStartNew,
    handleStartEdit,
    handleToggleStatus,
    handleToggleFeatured,
  ]);

  const auditCount =
    (statsData?.needsAttention?.missingCover?.length || 0) +
    (statsData?.needsAttention?.lowSeo?.length || 0);

  return (
    <div className="blg-studio">
      {/* ── Editorial Masthead Hero ────────────────────────────────────── */}
      <motion.header
        className="blg-hero"
        initial={reduced ? { opacity: 0 } : { opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.46, ease: EASE_OUT }}
      >
        <div className="blg-hero__copy">
          <div className="blg-hero__kicker">
            <span className="blg-eyebrow">
              <Sparkles size={11} /> 04 · YAYIN ATÖLYESİ
            </span>
            <span className={`blg-health-pill ${(kpis.avgSeoScore || 0) >= 65 ? "is-ok" : "is-warn"}`}>
              <i aria-hidden="true" />
              SEO Ort. {kpis.avgSeoScore ?? 0}/100 · {kpis.publishedCount ?? 0} yayında
            </span>
          </div>

          <h1 className="blg-hero__title">
            Blog <em>&amp; Yayın Masası</em>
          </h1>
          <p className="blg-hero__desc">
            Canlı Markdown + Mermaid/Quiz/Grafik önizlemeli editör, 28 istatistikli analiz merkezi,
            SEO sağlık denetimi ve sürüm geçmişli JSON transferi.
          </p>
        </div>

        <div className="blg-hero__actions">
          <a
            href="/blog"
            target="_blank"
            rel="noopener noreferrer"
            className="blg-soft-btn"
          >
            Canlı Blog <ArrowUpRight size={14} />
          </a>
          <button
            type="button"
            className="blg-soft-btn"
            onClick={handleExportCsv}
            disabled={exportingCsv}
          >
            <Download size={14} /> {exportingCsv ? "Hazırlanıyor" : "CSV"}
          </button>
          <button
            type="button"
            className="blg-soft-btn"
            onClick={refreshAll}
            disabled={loading}
          >
            <RefreshCw size={14} className={loading ? "blg-spin" : ""} /> Yenile
          </button>
          <MagneticWrap strength={0.14} maxOffset={2.5}>
            <button
              type="button"
              className="blg-soft-btn is-primary"
              onClick={handleStartNew}
            >
              <Plus size={14.5} /> Yeni Yazı <kbd>N</kbd>
            </button>
          </MagneticWrap>
        </div>
      </motion.header>

      {error && <ErrorMessage message={error} />}

      {/* ── 6-Card Interactive Hero Bento ──────────────────────────────── */}
      <section className="blg-bento" aria-label="Hızlı blog metrikleri">
        {[
          {
            label: "Toplam Yazı",
            value: fmtNum(kpis.total),
            hint: `${fmtNum(kpis.publishedCount)} yayında · ${fmtNum(kpis.draftCount)} taslak`,
            Icon: Feather,
            onClick: () => { setTab("studio"); setStatusFilter("all"); },
          },
          {
            label: "Toplam Okunma",
            value: fmtNum(kpis.totalViews),
            hint: `Medyan: ${fmtNum(kpis.medianViews ?? 0)}`,
            Icon: Eye,
            tone: "accent",
            onClick: () => setTab("analytics"),
          },
          {
            label: "Beğeni & Oran",
            value: fmtNum(kpis.totalLikes),
            hint: `%${kpis.likeRatePct ?? 0} beğeni oranı`,
            Icon: Heart,
            tone: "ok",
            onClick: () => setTab("analytics"),
          },
          {
            label: "SEO Kalitesi",
            value: `${kpis.avgSeoScore ?? 0}%`,
            hint: `Kapak: %${kpis.coverCoveragePct ?? 0}`,
            Icon: Gauge,
            tone: (kpis.avgSeoScore || 0) >= 70 ? "ok" : "accent",
            onClick: () => setTab("audit"),
          },
          {
            label: "Külliyat",
            value: fmtNum(kpis.totalWords),
            hint: `~${fmtNum(kpis.totalReadingMinutes ?? 0)} dk toplam okuma`,
            Icon: BookOpen,
            onClick: () => setTab("analytics"),
          },
          {
            label: "Vitrin & Blok",
            value: `${kpis.featuredCount ?? 0} ★`,
            hint: `${kpis.interactiveBlocksCount ?? 0} interaktif blok`,
            Icon: Sparkles,
            tone: "accent",
            onClick: () => { setTab("studio"); setQualityFilter("featured"); },
          },
        ].map((card, idx) => {
          const CardIcon = card.Icon;
          return (
            <motion.button
              key={card.label}
              type="button"
              className={`blg-bento__card ${card.tone ? `is-${card.tone}` : ""}`}
              onClick={card.onClick}
              initial={reduced ? { opacity: 0 } : { opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4, delay: idx * 0.04, ease: EASE_OUT }}
              whileHover={reduced ? undefined : { y: -2 }}
              whileTap={reduced ? undefined : { scale: 0.985 }}
            >
              <div className="blg-bento__top">
                <span>{card.label}</span>
                <span className="blg-bento__ico">
                  <CardIcon size={14} />
                </span>
              </div>
              <strong>{card.value}</strong>
              <small>{card.hint}</small>
            </motion.button>
          );
        })}
      </section>

      {/* ── Main 4-Tab Silk Capsule Rail ───────────────────────────────── */}
      <nav className="blg-rail" role="tablist" aria-label="Blog yönetimi sekmeleri">
        {MAIN_TABS.map((t) => {
          const TabIcon = t.Icon;
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={active}
              className={`blg-rail__btn ${active ? "is-active" : ""}`}
              onClick={() => setTab(t.id)}
            >
              {active && (
                <motion.span
                  layoutId="blg-main-capsule"
                  className="blg-rail__capsule"
                  transition={SPRING_TAB}
                />
              )}
              <TabIcon size={14.5} />
              <span>{t.label}</span>
              {t.id === "audit" && auditCount > 0 && (
                <span className="blg-rail__badge">{auditCount}</span>
              )}
            </button>
          );
        })}
      </nav>

      {/* ── Active Tab Content ─────────────────────────────────────────── */}
      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={tab}
          initial={reduced ? { opacity: 0 } : { opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={reduced ? { opacity: 0 } : { opacity: 0, y: -6 }}
          transition={{ duration: 0.22, ease: EASE_OUT }}
        >
          {tab === "analytics" && (
            <BlogAnalyticsStudio
              statsData={statsData}
              loading={statsLoading}
              onRefresh={refreshAll}
              onOpenPost={(id) => {
                setFocusedId(id);
                setTab("studio");
              }}
            />
          )}

          {tab === "audit" && (
            <BlogAuditTab
              blogs={allBlogs}
              statsData={statsData}
              onEditBlog={handleStartEdit}
              onQuickCoverBlog={(b) => b && setCoverTarget(b)}
            />
          )}

          {tab === "json" && (
            <BlogJsonPanel
              blogs={allBlogs}
              transfer={transfer}
              onQuickCover={(item) => setCoverTarget(item)}
              onEditMedia={setMediaTarget}
            />
          )}

          {tab === "studio" && (
            <div className="blg-studio-body">
              {editor.isFormVisible && (
                <BlogForm
                  editingId={editor.editingId}
                  loading={loading}
                  formData={editor.formData}
                  categories={editor.categories}
                  coverPreview={editor.coverPreview}
                  coverMode={editor.coverMode}
                  coverUrl={editor.coverUrl}
                  coverFile={editor.coverFile}
                  onInputChange={editor.handleInputChange}
                  onCoverFileChange={editor.handleCoverFileChange}
                  onCoverUrlChange={editor.handleCoverUrlChange}
                  onCoverModeChange={editor.handleCoverModeChange}
                  onClearCover={editor.handleClearCover}
                  onSubmit={editor.handleSubmit}
                  onCancel={editor.cancelForm}
                  setFormData={editor.setFormData}
                  autosave={editor.autosave}
                  blogs={allBlogs}
                />
              )}

              <SavedViews page="blog" />
              {/* Filters & View Switcher */}
              <div className="blg-filters">
                <div className="blg-status-rail" role="tablist" aria-label="Durum filtresi">
                  {STATUS_FILTERS.map((s) => (
                    <button
                      key={s.id}
                      type="button"
                      role="tab"
                      aria-selected={statusFilter === s.id}
                      className={statusFilter === s.id ? "is-on" : ""}
                      onClick={() => setStatusFilter(s.id)}
                    >
                      {s.label}
                    </button>
                  ))}
                </div>

                <div className="blg-filter-tools">
                  <label className="blg-search">
                    <Search size={14} />
                    <input
                      type="search"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Başlık, slug, etiket ara..."
                    />
                    {searchQuery && (
                      <button type="button" onClick={() => setSearchQuery("")} aria-label="Temizle">
                        <X size={12} />
                      </button>
                    )}
                  </label>

                  {categories.length > 0 && (
                    <select
                      className="blg-select"
                      value={categoryFilter}
                      onChange={(e) => setCategoryFilter(e.target.value)}
                      aria-label="Kategori filtresi"
                    >
                      <option value="all">Kategori: Tümü</option>
                      {categories.map((c) => (
                        <option key={c} value={c}>{c}</option>
                      ))}
                    </select>
                  )}

                  {tags.length > 0 && (
                    <select
                      className="blg-select"
                      value={tagFilter}
                      onChange={(e) => setTagFilter(e.target.value)}
                      aria-label="Etiket filtresi"
                    >
                      <option value="all">Etiket: Tümü</option>
                      {tags.map((t) => (
                        <option key={t} value={t}>#{t}</option>
                      ))}
                    </select>
                  )}

                  <select
                    className="blg-select"
                    value={qualityFilter}
                    onChange={(e) => setQualityFilter(e.target.value)}
                    aria-label="Kalite filtresi"
                  >
                    {QUALITY_FILTERS.map((q) => (
                      <option key={q.id} value={q.id}>{q.label}</option>
                    ))}
                  </select>

                  <select
                    className="blg-select"
                    value={sortBy}
                    onChange={(e) => setSortBy(e.target.value)}
                    aria-label="Sıralama"
                  >
                    {SORT_OPTIONS.map((s) => (
                      <option key={s.id} value={s.id}>{s.label}</option>
                    ))}
                  </select>

                  <div className="blg-view-seg" role="group" aria-label="Görünüm modu">
                    <button
                      type="button"
                      className={viewMode === "cards" ? "is-on" : ""}
                      onClick={() => setViewMode("cards")}
                      title="Kart akışı"
                    >
                      <LayoutList size={14} />
                    </button>
                    <button
                      type="button"
                      className={viewMode === "grid" ? "is-on" : ""}
                      onClick={() => setViewMode("grid")}
                      title="Görsel galeri"
                    >
                      <Grid2x2 size={14} />
                    </button>
                    <button
                      type="button"
                      className={viewMode === "table" ? "is-on" : ""}
                      onClick={() => setViewMode("table")}
                      title="TanStack Tablo"
                    >
                      <Table2 size={14} />
                    </button>
                  </div>
                </div>
              </div>

              {/* Split Workspace: Stream + Sticky Inspector */}
              <div className={`blg-workspace ${viewMode === "table" ? "is-wide" : ""}`}>
                <div className="blg-main">
                  <BlogStream
                    blogs={filteredBlogs}
                    viewMode={viewMode}
                    loading={loading}
                    busyId={busyId}
                    focusedId={focusedId}
                    selectedIds={selectedIds}
                    onSelectCard={handleSelectCard}
                    onToggleSelect={toggleSelect}
                    onToggleSelectAll={toggleSelectAll}
                    onToggleStatus={handleToggleStatus}
                    onToggleFeatured={handleToggleFeatured}
                    onEdit={handleStartEdit}
                    onPreview={setPreviewBlog}
                    onQuickCover={(b) => setCoverTarget(b)}
                      onEditMedia={setMediaTarget}
                    onDuplicate={handleDuplicate}
                    onOpenJson={openJsonFor}
                    onDelete={handleDelete}
                    onExportCsv={handleExportCsv}
                    exportingCsv={exportingCsv}
                  />
                </div>

                {viewMode !== "table" && (
                  <div className="blg-aside">
                    <BlogInspector
                      blog={focusedBlog}
                      busy={Boolean(focusedBlog && busyId === resolveBlogId(focusedBlog))}
                      onQuickPatch={handleQuickPatch}
                      onEdit={handleStartEdit}
                      onPreview={setPreviewBlog}
                      onQuickCover={(b) => setCoverTarget(b)}
                      onEditMedia={setMediaTarget}
                      onDuplicate={handleDuplicate}
                      onOpenJson={openJsonFor}
                      onCopySlug={handleCopySlug}
                      onDelete={handleDelete}
                    />
                  </div>
                )}
              </div>
            </div>
          )}
        </motion.div>
      </AnimatePresence>

      {/* Mobile Inspector Drawer (<1160px) */}
      <AnimatePresence>
        {mobileInspectorOpen && focusedBlog && (
          <motion.div
            className="blg-drawer-scrim"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setMobileInspectorOpen(false)}
          >
            <motion.div
              className="blg-drawer-sheet"
              initial={reduced ? { opacity: 0 } : { y: 40, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={reduced ? { opacity: 0 } : { y: 30, opacity: 0 }}
              transition={{ duration: 0.26, ease: EASE_OUT }}
              onClick={(e) => e.stopPropagation()}
            >
              <BlogInspector
                blog={focusedBlog}
                busy={busyId === resolveBlogId(focusedBlog)}
                onQuickPatch={handleQuickPatch}
                onEdit={handleStartEdit}
                onPreview={setPreviewBlog}
                onQuickCover={(b) => setCoverTarget(b)}
                      onEditMedia={setMediaTarget}
                onDuplicate={handleDuplicate}
                onOpenJson={openJsonFor}
                onCopySlug={handleCopySlug}
                onDelete={handleDelete}
                onCloseMobile={() => setMobileInspectorOpen(false)}
                isMobileDrawer
              />
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Floating Bulk Action Dock */}
      <AnimatePresence>
        {selectedIds.size > 0 && (
          <motion.div
            className="blg-bulk-dock"
            role="region"
            aria-label="Toplu blog işlemleri"
            initial={reduced ? { opacity: 0 } : { opacity: 0, y: 24, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={reduced ? { opacity: 0 } : { opacity: 0, y: 18, scale: 0.97 }}
            transition={{ duration: 0.25, ease: EASE_OUT }}
          >
            <div className="blg-bulk-dock__count">
              <span className="blg-bulk-dock__dot" />
              <strong>{selectedIds.size}</strong> yazı seçildi
            </div>
            <div className="blg-bulk-dock__acts">
              <button type="button" className="blg-soft-btn" disabled={bulkBusy} onClick={() => runBulk("publish")}>
                <Eye size={13.5} /> Yayınla
              </button>
              <button type="button" className="blg-soft-btn" disabled={bulkBusy} onClick={() => runBulk("unpublish")}>
                <EyeOff size={13.5} /> Taslak
              </button>
              <button type="button" className="blg-soft-btn" disabled={bulkBusy} onClick={() => runBulk("feature")}>
                <Star size={13.5} /> Öne Çıkar
              </button>
              <button type="button" className="blg-soft-btn" disabled={bulkBusy} onClick={() => runBulk("setCategory")}>
                <FolderPlus size={13.5} /> Kategori
              </button>
              <button type="button" className="blg-soft-btn" disabled={bulkBusy} onClick={() => runBulk("addTag")}>
                <Tag size={13.5} /> Etiket
              </button>
              <button type="button" className="blg-soft-btn" disabled={bulkBusy} onClick={() => runBulk("archive")}>
                <Archive size={13.5} /> Arşivle
              </button>
              <button type="button" className="blg-soft-btn is-danger" disabled={bulkBusy} onClick={() => runBulk("delete")}>
                <Trash2 size={13.5} /> Sil
              </button>
              <button
                type="button"
                className="blg-icon-btn"
                onClick={() => setSelectedIds(new Set())}
                aria-label="Seçimi temizle"
              >
                <X size={15} />
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <BlogPreviewModal
        blog={previewBlog}
        isOpen={Boolean(previewBlog)}
        onClose={() => setPreviewBlog(null)}
      />

      {mediaTarget && <BlogMediaWizard blog={mediaTarget} onClose={closeMedia} onSaved={() => Promise.all([refreshAll(), transfer.loadRevisions()])} />}
      <QuickCoverModal
        isOpen={Boolean(coverTarget)}
        title={coverTarget?.title}
        currentUrl={coverTarget ? resolveThumbnailUrl(coverTarget) : ""}
        onClose={() => setCoverTarget(null)}
        onSave={handleSaveQuickCover}
      />
    </div>
  );
};

export default AdminBlogManagementPage;
