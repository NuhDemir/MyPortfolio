import { useCallback, useEffect, useMemo, useRef, useState } from "react";
 
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import {
  Activity,
  BarChart3,
  Braces,
  Download,
  FolderKanban,
  Grid2x2,
  LayoutGrid,
  Plus,
  Search,
  Sparkles,
  Star,
  Table2,
  Trash2,
  X,
} from "lucide-react";
import { ErrorMessage } from "@shared";
import ProjectForm from "../components/projectManagement/ProjectForm.jsx";
import ProjectJsonPanel from "../components/projectManagement/ProjectJsonPanel.jsx";
import ProjectChartsStudio from "../components/projectManagement/ProjectChartsStudio.jsx";
import ProjectStream from "../components/projectManagement/ProjectStream.jsx";
import ProjectInspector from "../components/projectManagement/ProjectInspector.jsx";
import ProjectAuditTab from "../components/projectManagement/ProjectAuditTab.jsx";
import { useEscapeToClose } from "../hooks/useEscapeToClose.js";
import QuickCoverModal from "../components/common/QuickCoverModal.jsx";
import { computeLocalProjectReadiness, resolveProjectTechList, useAdminProjects } from "../hooks/useAdminProjects";
import { useProjectEditor } from "../hooks/useProjectEditor";
import { useProjectTransfer } from "../hooks/useProjectTransfer";
import { updateProject } from "../services/projectService";
import { getDisplayThumbnail, getDisplayTitle, resolveProjectId } from "../utils/projectManagement";
import { showAdminToast } from "../utils/adminToast";
import { EASE_OUT } from "@shared/editorial/motionTokens.js";
import { useUrlState } from "../hooks/useUrlState.js";
import SavedViews from "../components/common/SavedViews.jsx";
import { isShiftHeld, toggleInRange } from "../utils/selection.js";
import "../styles/admin-shared.css";
import "../styles/project-management.css";

const TABS = [
  { id: "stream", label: "Proje Akışı", Icon: FolderKanban },
  { id: "charts", label: "Görsel Analitik", Icon: BarChart3 },
  { id: "audit", label: "Sağlık Denetimi", Icon: Activity },
  { id: "json", label: "JSON & Sürümler", Icon: Braces },
];

const SORT_OPTIONS = [
  { value: "newest", label: "En Yeni" },
  { value: "views", label: "En Çok Görüntülenen" },
  { value: "readiness", label: "Hazırlık Skoru" },
  { value: "priority", label: "Öncelik" },
  { value: "title", label: "Başlık (A–Z)" },
];

/**
 * AdminProjectManagementPage — Soft Editorial Atelier for /admin/projects.
 * Chart-first artistic statistics, 3-mode stream, sticky Inspector, Audit queues,
 * JSON v4 studio, floating bulk dock, and zero-friction keyboard shortcuts.
 */
const AdminProjectManagementPage = () => {
  const reduced = Boolean(useReducedMotion());
  const {
    projects,
    statsData,
    loading,
    statsLoading,
    error,
    setError,
    fetchProjects,
    fetchStats,
    handleDelete,
    handleQuickPatch,
    handleDuplicate,
    handleBulkAction,
    handleExportCsv,
    setLoading,
  } = useAdminProjects();

  const editor = useProjectEditor({ fetchProjects, setError, setLoading });
  useEscapeToClose(editor.isFormVisible, editor.cancelForm);
  const transfer = useProjectTransfer({ onApplied: fetchProjects });

  const [tab, setTab] = useUrlState("tab", "stream");
  const [viewMode, setViewMode] = useUrlState("view", "cards"); // cards | gallery | table
  const [search, setSearch] = useUrlState("q", "");
  const [categoryFilter, setCategoryFilter] = useUrlState("category", "all");
  const [statusFilter, setStatusFilter] = useUrlState("status", "all");
  const [onlyFeatured, setOnlyFeatured] = useUrlState("featured", false);
  const [sortBy, setSortBy] = useUrlState("sort", "newest");
  const [selectedId, setSelectedId] = useState(null);
  const [mobileInspectorOpen, setMobileInspectorOpen] = useState(false);
  const [checkedIds, setCheckedIds] = useState([]);
  const [coverTarget, setCoverTarget] = useState(null);

  const categories = useMemo(() => {
    const set = new Set();
    projects.forEach((p) => { if (p.category) set.add(String(p.category).toLowerCase()); });
    return [...set].sort();
  }, [projects]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = projects.filter((p) => {
      if (categoryFilter !== "all" && String(p.category || "web").toLowerCase() !== categoryFilter) return false;
      const st = String(p.status || p.metadata?.status || "active").toLowerCase();
      if (statusFilter !== "all" && st !== statusFilter) return false;
      if (onlyFeatured && !(p.isFeatured || p.featured)) return false;
      if (!q) return true;
      const hay = [
        getDisplayTitle(p),
        p.slug,
        p.tagline,
        p.metadata?.tagline,
        p.category,
        ...(p.tags || []),
        ...resolveProjectTechList(p),
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return hay.includes(q);
    });

    const sorted = [...list];
    if (sortBy === "views") sorted.sort((a, b) => (Number(b.views) || 0) - (Number(a.views) || 0));
    else if (sortBy === "readiness") sorted.sort((a, b) => computeLocalProjectReadiness(b) - computeLocalProjectReadiness(a));
    else if (sortBy === "priority") sorted.sort((a, b) => (Number(b.priority) || 0) - (Number(a.priority) || 0));
    else if (sortBy === "title") sorted.sort((a, b) => getDisplayTitle(a).localeCompare(getDisplayTitle(b), "tr"));
    else sorted.sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0));
    return sorted;
  }, [projects, search, categoryFilter, statusFilter, onlyFeatured, sortBy]);

  useEffect(() => {
    if (!filtered.length) { setSelectedId(null); return; }
    if (!selectedId || !filtered.some((p) => resolveProjectId(p) === selectedId)) {
      setSelectedId(resolveProjectId(filtered[0]));
    }
  }, [filtered, selectedId]);

  const selectedProject = useMemo(
    () => projects.find((p) => resolveProjectId(p) === selectedId) || null,
    [projects, selectedId],
  );

  const openJson = useCallback((project) => {
    setTab("json");
    if (project) transfer.loadOne(project.slug || resolveProjectId(project));
  }, [transfer, setTab]);

  const startEditProject = useCallback((project) => {
    setTab("stream");
    editor.startEdit(project);
    setMobileInspectorOpen(false);
  }, [editor, setTab]);

  const selectionAnchor = useRef(null);
  const toggleCheck = useCallback((id) => {
    const anchor = selectionAnchor.current;
    const shift = isShiftHeld();
    selectionAnchor.current = id;
    setCheckedIds((prev) => [...toggleInRange(prev, id, filtered.map(resolveProjectId), anchor, shift)]);
  }, [filtered]);

  const runBulk = useCallback(async (action, value) => {
    if (action === "delete" && !window.confirm(`Seçili ${checkedIds.length} projeyi çöp kutusuna taşımak istiyor musunuz?`)) return;
    const ok = await handleBulkAction({ ids: checkedIds, action, value });
    if (ok) setCheckedIds([]);
  }, [checkedIds, handleBulkAction]);

  // Zero-friction keyboard shortcuts: N (new), J/K (navigate), E (edit), F (feature)
  useEffect(() => {
    const onKey = (e) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (/^(INPUT|TEXTAREA|SELECT)$/.test(e.target?.tagName) || e.target?.isContentEditable) return;
      if (editor.isFormVisible || tab !== "stream") return;
      const idx = filtered.findIndex((p) => resolveProjectId(p) === selectedId);
      if (e.key === "n" || e.key === "N") { e.preventDefault(); editor.startNew(); }
      else if (e.key === "j" || e.key === "J") {
        e.preventDefault();
        const next = filtered[Math.min(filtered.length - 1, idx + 1)];
        if (next) setSelectedId(resolveProjectId(next));
      } else if (e.key === "k" || e.key === "K") {
        e.preventDefault();
        const prev = filtered[Math.max(0, idx - 1)];
        if (prev) setSelectedId(resolveProjectId(prev));
      } else if ((e.key === "e" || e.key === "E") && selectedProject) {
        e.preventDefault();
        startEditProject(selectedProject);
      } else if ((e.key === "f" || e.key === "F") && selectedProject) {
        e.preventDefault();
        const feat = Boolean(selectedProject.isFeatured || selectedProject.featured);
        handleQuickPatch(
          selectedProject,
          { isFeatured: !feat, featured: !feat },
          feat ? "Vitrinden çıkarıldı." : "Vitrine eklendi.",
        );
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [editor, filtered, handleQuickPatch, selectedId, selectedProject, startEditProject, tab]);

  const handleSaveQuickCover = async ({ file, url, syncHero }) => {
    if (!coverTarget) return;
    const id = resolveProjectId(coverTarget);
    if (!id) throw new Error("Proje kimliği bulunamadı.");
    if (file) {
      const fd = new FormData();
      fd.append("image", file);
      if (syncHero) fd.append("syncHero", "true");
      await updateProject(id, fd);
    } else {
      await updateProject(id, {
        imageUrl: url,
        visuals: {
          ...(coverTarget.visuals || {}),
          thumbnailUrl: url,
          ...(syncHero ? { heroImageUrl: url } : {}),
        },
      });
    }
    showAdminToast("Proje kapak görseli güncellendi.", { type: "success" });
    await fetchProjects();
  };

  const auditCount = useMemo(() => {
    const a = statsData?.audit;
    if (!a) return 0;
    return (a.missingCover?.length || 0) + (a.missingCaseStudy?.length || 0) + (a.missingLinks?.length || 0) + (a.missingTech?.length || 0);
  }, [statsData]);

  const summary = statsData?.summary || {};

  return (
    <div className="prj-atelier">
      {/* Editorial Masthead */}
      <header className="prj-masthead">
        <div>
          <span className="prj-eyebrow">
            <Sparkles size={11} /> PROJE ATÖLYESİ · {projects.length} ESER
            {summary.avgReadiness != null ? ` · ORT. OLGUNLUK %${summary.avgReadiness}` : ""}
          </span>
          <h1>Proje <em>Stüdyosu</em></h1>
        </div>

        <div className="prj-masthead__actions">
          <button type="button" className="prj-soft-btn" onClick={handleExportCsv}>
            <Download size={14} /> <span>CSV</span>
          </button>
          <button type="button" className="prj-soft-btn" onClick={() => { setTab("json"); transfer.loadTemplate(); }}>
            <Braces size={14} /> <span>JSON Şablon</span>
          </button>
          <button type="button" className="prj-primary-btn" onClick={() => { setTab("stream"); editor.startNew(); }}>
            <Plus size={15} /> <span>Yeni Proje</span>
          </button>
        </div>
      </header>

      {error && <ErrorMessage message={error} />}

      {/* Silk Capsule Tab Rail */}
      <nav className="prj-tabs" role="tablist" aria-label="Proje yönetimi sekmeleri">
        {TABS.map(({ id, label, Icon }) => {
          const TabIcon = Icon;
          const active = tab === id;
          return (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={active}
              className={`prj-tab ${active ? "is-active" : ""}`}
              onClick={() => setTab(id)}
            >
              {active && (
                <motion.span
                  layoutId="prj-tab-pill"
                  className="prj-tab__pill"
                  transition={{ type: "spring", stiffness: 420, damping: 32 }}
                />
              )}
              <TabIcon size={14.5} />
              <span>{label}</span>
              {id === "audit" && auditCount > 0 && <em className="prj-tab__badge">{auditCount}</em>}
            </button>
          );
        })}
      </nav>

      {/* Main Content */}
      {tab === "charts" ? (
        <ProjectChartsStudio
          statsData={statsData}
          loading={statsLoading}
          onRefresh={fetchStats}
          onOpenProject={(id) => {
            setSelectedId(id);
            setTab("stream");
          }}
        />
      ) : tab === "audit" ? (
        <ProjectAuditTab
          audit={statsData?.audit}
          projects={projects}
          onEdit={startEditProject}
          onQuickCover={(p) => setCoverTarget(p)}
        />
      ) : tab === "json" ? (
        <ProjectJsonPanel projects={projects} transfer={transfer} />
      ) : editor.isFormVisible ? (
        <div className="prj-form-wrap">
          <ProjectForm
            editingId={editor.editingId}
            loading={loading}
            formData={editor.formData}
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
            autosave={editor.autosave}
          />
        </div>
      ) : (
        <>
          <SavedViews page="projects" />
          {/* Filter & View Toolbar */}
          <div className="prj-toolbar">
            <label className="prj-search">
              <Search size={14} />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Proje, teknoloji veya etiket ara…"
              />
            </label>

            <div className="prj-toolbar__filters">
              <select value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)} aria-label="Kategori">
                <option value="all">Tüm Kategoriler</option>
                {categories.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>

              <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} aria-label="Durum">
                <option value="all">Tüm Durumlar</option>
                <option value="active">Aktif</option>
                <option value="live">Yayında</option>
                <option value="completed">Tamamlandı</option>
                <option value="in-progress">Geliştiriliyor</option>
                <option value="beta">Beta</option>
                <option value="draft">Taslak</option>
                <option value="archived">Arşiv</option>
              </select>

              <select value={sortBy} onChange={(e) => setSortBy(e.target.value)} aria-label="Sıralama">
                {SORT_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
              </select>

              <button
                type="button"
                className={`prj-chip-btn ${onlyFeatured ? "is-on" : ""}`}
                onClick={() => setOnlyFeatured((v) => !v)}
              >
                <Star size={13} fill={onlyFeatured ? "currentColor" : "none"} />
                <span>Vitrin</span>
              </button>

              <div className="prj-view-switch" role="group" aria-label="Görünüm modu">
                <button type="button" className={viewMode === "cards" ? "is-on" : ""} onClick={() => setViewMode("cards")} title="Kart görünümü">
                  <LayoutGrid size={14} />
                </button>
                <button type="button" className={viewMode === "gallery" ? "is-on" : ""} onClick={() => setViewMode("gallery")} title="Galeri görünümü">
                  <Grid2x2 size={14} />
                </button>
                <button type="button" className={viewMode === "table" ? "is-on" : ""} onClick={() => setViewMode("table")} title="Tablo görünümü">
                  <Table2 size={14} />
                </button>
              </div>
            </div>
          </div>

          {/* Split Workspace: Stream + Sticky Inspector */}
          <div className={`prj-workspace ${viewMode === "table" ? "is-full" : ""}`}>
            <ProjectStream
              projects={filtered}
              viewMode={viewMode}
              selectedId={selectedId}
              checkedIds={checkedIds}
              onSelect={(id) => {
                setSelectedId(id);
                if (window.innerWidth <= 1120) setMobileInspectorOpen(true);
              }}
              onToggleCheck={toggleCheck}
              onEdit={startEditProject}
              onDelete={handleDelete}
              onDuplicate={handleDuplicate}
              onJson={openJson}
              onQuickCover={(p) => setCoverTarget(p)}
              onToggleFeatured={(p) => {
                const feat = Boolean(p.isFeatured || p.featured);
                handleQuickPatch(p, { isFeatured: !feat, featured: !feat }, feat ? "Vitrinden çıkarıldı." : "Vitrine eklendi.");
              }}
              onExportCsv={handleExportCsv}
            />

            {viewMode !== "table" && (
              <div className="prj-desktop-inspector">
                <ProjectInspector
                  project={selectedProject}
                  onEdit={startEditProject}
                  onQuickPatch={handleQuickPatch}
                  onQuickCover={(p) => setCoverTarget(p)}
                  onDuplicate={handleDuplicate}
                  onJson={openJson}
                  onDelete={handleDelete}
                />
              </div>
            )}
          </div>
        </>
      )}

      {/* Mobile Inspector Slide-Up Drawer */}
      <AnimatePresence>
        {mobileInspectorOpen && selectedProject && (
          <motion.div
            className="prj-drawer-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setMobileInspectorOpen(false)}
          >
            <motion.div
              className="prj-drawer"
              onClick={(e) => e.stopPropagation()}
              initial={reduced ? { opacity: 0 } : { y: "100%" }}
              animate={{ y: 0, opacity: 1 }}
              exit={reduced ? { opacity: 0 } : { y: "100%" }}
              transition={{ duration: 0.36, ease: EASE_OUT }}
            >
              <ProjectInspector
                project={selectedProject}
                onClose={() => setMobileInspectorOpen(false)}
                onEdit={startEditProject}
                onQuickPatch={handleQuickPatch}
                onQuickCover={(p) => setCoverTarget(p)}
                onDuplicate={handleDuplicate}
                onJson={openJson}
                onDelete={handleDelete}
              />
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Floating Bulk Action Dock */}
      <AnimatePresence>
        {checkedIds.length > 0 && (
          <motion.div
            className="prj-bulk-dock"
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 24 }}
            transition={{ duration: 0.25, ease: EASE_OUT }}
          >
            <strong>{checkedIds.length} seçili</strong>
            <button type="button" onClick={() => runBulk("feature")}>
              <Star size={13} /> Vitrine Ekle
            </button>
            <button type="button" onClick={() => runBulk("unfeature")}>Vitrinden Çıkar</button>
            <button type="button" onClick={() => runBulk("setStatus", "live")}>Yayına Al</button>
            <button type="button" onClick={() => runBulk("setStatus", "archived")}>Arşivle</button>
            <button type="button" className="is-danger" onClick={() => runBulk("delete")}>
              <Trash2 size={13} /> Sil
            </button>
            <button type="button" className="prj-bulk-close" onClick={() => setCheckedIds([])} aria-label="Seçimi temizle">
              <X size={14} />
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      <QuickCoverModal
        isOpen={Boolean(coverTarget)}
        title={coverTarget ? getDisplayTitle(coverTarget) : ""}
        currentUrl={coverTarget ? getDisplayThumbnail(coverTarget) : ""}
        showSyncHero
        onClose={() => setCoverTarget(null)}
        onSave={handleSaveQuickCover}
      />
    </div>
  );
};

export default AdminProjectManagementPage;
