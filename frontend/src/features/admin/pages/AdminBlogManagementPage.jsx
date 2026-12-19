import { useState } from "react";
import { BarChart3, Braces, LayoutGrid } from "lucide-react";
import { ErrorMessage } from "@shared";
import BlogStatsBar from "../components/blogManagement/BlogStatsBar.jsx";
import BlogFilters from "../components/blogManagement/BlogFilters.jsx";
import BlogManagementActions from "../components/blogManagement/BlogManagementActions.jsx";
import BlogForm from "../components/blogManagement/BlogForm.jsx";
import BlogCardGrid from "../components/blogManagement/BlogCardGrid.jsx";
import BlogPreviewModal from "../components/blogManagement/BlogPreviewModal.jsx";
import BlogStatisticsPanel from "../components/blogManagement/BlogStatisticsPanel.jsx";
import BlogJsonPanel from "../components/blogManagement/BlogJsonPanel.jsx";
import QuickCoverModal from "../components/common/QuickCoverModal.jsx";
import { useAdminBlogs } from "../hooks/useAdminBlogs";
import { useBlogEditor } from "../hooks/useBlogEditor";
import { useBlogTransfer } from "../hooks/useBlogTransfer";
import { updateBlog } from "../services/blogService";
import { resolveBlogId, resolveThumbnailUrl } from "../utils/blogManagement";
import { showAdminToast } from "../utils/adminToast";
import "../styles/admin-shared.css";
import "../styles/about-management.css";

const INITIAL_FILTERS = { query: "", tag: "", status: "", isPublished: "", dateFrom: "", dateTo: "", sort: "newest" };

const TABS = [
  { id: "management", label: "Yazılar", Icon: LayoutGrid },
  { id: "json", label: "JSON & Sürümler", Icon: Braces },
  { id: "statistics", label: "İstatistikler", Icon: BarChart3 },
];

const AdminBlogManagementPage = () => {
  const {
    blogs,
    allBlogs,
    loading,
    error,
    hasMore,
    stats,
    tags,
    setError,
    fetchBlogs,
    loadMore,
    handleDelete,
    handleToggleStatus,
    handleToggleFeatured,
    handleDuplicate,
    handleCopySlug,
    setLoading,
  } = useAdminBlogs();

  const editor = useBlogEditor({ fetchBlogs, setError, setLoading });
  const transfer = useBlogTransfer({ onApplied: () => fetchBlogs(true) });
  const [filters, setFilters] = useState(INITIAL_FILTERS);
  const [previewBlog, setPreviewBlog] = useState(null);
  const [coverTarget, setCoverTarget] = useState(null);
  const [activeTab, setActiveTab] = useState("management");

  const filteredBlogs = blogs
    .filter((b) => {
      if (filters.query && !(b.title || "").toLowerCase().includes(filters.query.toLowerCase())) return false;
      if (filters.tag && !(Array.isArray(b.tags) ? b.tags : []).includes(filters.tag)) return false;
      if (filters.status && b.status !== filters.status) return false;
      if (filters.isPublished === "true" && !b.isPublished) return false;
      if (filters.isPublished === "false" && b.isPublished) return false;
      if (filters.dateFrom && new Date(b.createdAt) < new Date(filters.dateFrom)) return false;
      if (filters.dateTo && new Date(b.createdAt) > new Date(filters.dateTo)) return false;
      return true;
    })
    .sort((a, b) => {
      switch (filters.sort) {
        case "oldest": return new Date(a.createdAt) - new Date(b.createdAt);
        case "views": return (b.views || 0) - (a.views || 0);
        case "readingTime": return (b.readingTime || 0) - (a.readingTime || 0);
        default: return new Date(b.createdAt) - new Date(a.createdAt);
      }
    });

  const openJsonFor = (blog) => {
    setActiveTab("json");
    if (blog) transfer.loadOne(blog.slug || resolveBlogId(blog));
  };

  const handleSaveQuickCover = async ({ file, url }) => {
    if (!coverTarget) return;
    const id = resolveBlogId(coverTarget);
    if (!id) throw new Error("Blog kimliği bulunamadı.");
    await updateBlog(id, file ? { thumbnail: file } : { thumbnailUrl: url });
    showAdminToast("Kapak görseli güncellendi.", { type: "success" });
    await fetchBlogs(true);
  };

  return (
    <div className="admin-management-page">
      <h1>Blog Yönetimi</h1>
      {error && <ErrorMessage message={error} />}

      <nav className="abt-tabs" role="tablist" aria-label="Blog yönetimi sekmeleri">
        {TABS.map(({ id, label, Icon }) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={activeTab === id}
            className={`abt-tab-btn ${activeTab === id ? "abt-tab-btn--active" : ""}`}
            onClick={() => setActiveTab(id)}
          >
            <Icon size={15} /> {label}
          </button>
        ))}
      </nav>

      {activeTab === "json" ? (
        <BlogJsonPanel
          blogs={allBlogs || blogs}
          transfer={transfer}
          onQuickCover={(item) => setCoverTarget(item)}
        />
      ) : activeTab === "management" ? (
        <>
          <BlogStatsBar stats={stats} />

          {!editor.isFormVisible && (
            <>
              <BlogManagementActions
                onNew={editor.startNew}
                onOpenJson={() => {
                  setActiveTab("json");
                  transfer.loadTemplate();
                }}
                onExportJson={transfer.exportFile}
                loading={loading || !!transfer.busy}
              />
              <BlogFilters filters={filters} onChange={setFilters} tags={tags} />
            </>
          )}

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
              onCancel={editor.resetForm}
              setFormData={editor.setFormData}
            />
          )}

          <BlogCardGrid
            blogs={filteredBlogs}
            loading={loading}
            hasMore={hasMore}
            onLoadMore={loadMore}
            onEdit={editor.startEdit}
            onJson={openJsonFor}
            onQuickCover={(b) => setCoverTarget(b)}
            onDelete={handleDelete}
            onToggleStatus={handleToggleStatus}
            onToggleFeatured={handleToggleFeatured}
            onPreview={setPreviewBlog}
            onDuplicate={handleDuplicate}
            onCopySlug={handleCopySlug}
          />

          <BlogPreviewModal
            blog={previewBlog}
            isOpen={!!previewBlog}
            onClose={() => setPreviewBlog(null)}
          />
        </>
      ) : (
        <BlogStatisticsPanel
          blogs={allBlogs || []}
          onRefresh={() => fetchBlogs(true)}
          loading={loading}
        />
      )}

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
