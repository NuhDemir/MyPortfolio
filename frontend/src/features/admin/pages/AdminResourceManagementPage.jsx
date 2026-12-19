import { useMemo, useState } from "react";
import { Braces, LayoutGrid } from "lucide-react";
import { ErrorMessage } from "@shared";
import { useAdminResources } from "../hooks/useAdminResources.js";
import { useResourceTransfer } from "../hooks/useResourceTransfer.js";
import ResourceForm from "../components/resourceManagement/ResourceForm.jsx";
import ResourceManagementActions from "../components/resourceManagement/ResourceManagementActions.jsx";
import ResourcesTable from "../components/resourceManagement/ResourcesTable.jsx";
import ResourceJsonPanel from "../components/resourceManagement/ResourceJsonPanel.jsx";
import QuickCoverModal from "../components/common/QuickCoverModal.jsx";
import { updateResource } from "../services/resourceService.js";
import { showAdminToast } from "../utils/adminToast.js";
import "../styles/admin-shared.css";
import "../styles/about-management.css";
import "../components/resourceManagement/ResourceManagement.css";

const TABS = [
  { id: "list", label: "Kaynaklar", Icon: LayoutGrid },
  { id: "json", label: "JSON & Sürümler", Icon: Braces },
];

/**
 * Resources admin: curated library table + rich form for individual edits,
 * plus an About-style JSON & Revisions workspace for bulk/single export,
 * dry-run diff preview, merge/replace import, and one-click rollback.
 */
const AdminResourceManagementPage = () => {
  const { resources, loading, error, fetchResources, handleDelete } = useAdminResources();
  const transfer = useResourceTransfer({ onApplied: fetchResources });
  const [tab, setTab] = useState("list");
  const [editData, setEditData] = useState(null);
  const [showForm, setShowForm] = useState(false);
  const [coverTarget, setCoverTarget] = useState(null);

  const handleSaveQuickCover = async ({ file, url, fit }) => {
    if (!coverTarget) return;
    const id = coverTarget._id || coverTarget.id;
    if (!id) throw new Error("Kaynak kimliği bulunamadı.");
    if (file) {
      const fd = new FormData();
      fd.append("coverImage", file);
      fd.append("coverImageFit", fit || "cover");
      await updateResource(id, fd);
    } else {
      await updateResource(id, { coverImage: url, coverImageFit: fit || "cover" });
    }
    showAdminToast("Kaynak kapak görseli güncellendi.", { type: "success" });
    await fetchResources();
  };

  const stats = useMemo(() => {
    const featured = resources.filter((r) => r.isFeatured).length;
    const curated = resources.filter(
      (r) => r.whyRecommend || r.keyTakeaways?.length || r.quotes?.length,
    ).length;
    const upvotes = resources.reduce((sum, r) => sum + (Number(r.upvotes) || 0), 0);
    return { total: resources.length, featured, curated, upvotes };
  }, [resources]);

  const handleNew = () => {
    setEditData(null);
    setShowForm(true);
  };
  const handleEdit = (resource) => {
    setEditData(resource);
    setShowForm(true);
  };
  const handleOpenJsonFor = (resource) => {
    setTab("json");
    if (resource) transfer.loadOne(resource.slug || resource.id || resource._id);
  };
  const handleDeleteConfirm = (resource) => {
    if (
      window.confirm(
        `"${resource.title}" kaynağını silmek istediğinize emin misiniz? Silmeden önce sürüm geçmişine yedeği alınır.`,
      )
    ) {
      handleDelete(resource._id || resource.id);
    }
  };
  const handleSuccess = () => {
    setShowForm(false);
    setEditData(null);
    fetchResources();
  };
  const handleCancel = () => {
    setShowForm(false);
    setEditData(null);
  };

  return (
    <div className="admin-management-page res-admin">
      <div className="res-admin__header">
        <div>
          <h1>Kaynak Yönetimi</h1>
          <p className="res-admin__sub">
            Kütüphane rafı, kürasyon notları, JSON içe/dışa aktarma ve sürüm geçmişi.
          </p>
        </div>

        <dl className="res-admin__kpis" aria-label="Kütüphane özeti">
          <div>
            <dt>Toplam</dt>
            <dd>{stats.total}</dd>
          </div>
          <div>
            <dt>Başucu Rafı</dt>
            <dd>{stats.featured}</dd>
          </div>
          <div>
            <dt>Kürasyonlu</dt>
            <dd>{stats.curated}</dd>
          </div>
          <div>
            <dt>Faydalı Oy</dt>
            <dd>{stats.upvotes}</dd>
          </div>
        </dl>
      </div>

      {error ? <ErrorMessage message={error} /> : null}

      <nav className="abt-tabs" role="tablist" aria-label="Kaynak yönetimi sekmeleri">
        {TABS.map(({ id, label, Icon }) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={tab === id}
            className={`abt-tab-btn ${tab === id ? "abt-tab-btn--active" : ""}`}
            onClick={() => setTab(id)}
          >
            <Icon size={15} /> {label}
          </button>
        ))}
      </nav>

      {tab === "json" ? (
        <ResourceJsonPanel resources={resources} transfer={transfer} />
      ) : (
        <>
          {!showForm && (
            <ResourceManagementActions
              onNew={handleNew}
              onOpenJson={() => {
                setTab("json");
                transfer.loadTemplate();
              }}
              onExportJson={transfer.exportFile}
            />
          )}

          {showForm && (
            <ResourceForm editData={editData} onSuccess={handleSuccess} onCancel={handleCancel} />
          )}

          <ResourcesTable
            resources={resources}
            loading={loading}
            onEdit={handleEdit}
            onJson={handleOpenJsonFor}
            onQuickCover={(r) => setCoverTarget(r)}
            onDelete={handleDeleteConfirm}
          />
        </>
      )}

      <QuickCoverModal
        isOpen={Boolean(coverTarget)}
        title={coverTarget?.title}
        currentUrl={coverTarget?.coverImage || ""}
        currentFit={coverTarget?.coverImageFit || "cover"}
        showFitSelector
        onClose={() => setCoverTarget(null)}
        onSave={handleSaveQuickCover}
      />
    </div>
  );
};

export default AdminResourceManagementPage;
