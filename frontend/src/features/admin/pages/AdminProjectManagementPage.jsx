import { useState } from "react";
import { Braces, LayoutGrid } from "lucide-react";
import { ErrorMessage } from "@shared";
import ProjectForm from "../components/projectManagement/ProjectForm.jsx";
import ProjectManagementActions from "../components/projectManagement/ProjectManagementActions.jsx";
import ProjectsTable from "../components/projectManagement/ProjectsTable.jsx";
import ProjectJsonPanel from "../components/projectManagement/ProjectJsonPanel.jsx";
import QuickCoverModal from "../components/common/QuickCoverModal.jsx";
import { useAdminProjects } from "../hooks/useAdminProjects";
import { useProjectEditor } from "../hooks/useProjectEditor";
import { useProjectTransfer } from "../hooks/useProjectTransfer";
import { updateProject } from "../services/projectService";
import { getDisplayThumbnail, getDisplayTitle, resolveProjectId } from "../utils/projectManagement";
import { showAdminToast } from "../utils/adminToast";
import "../styles/admin-shared.css";
import "../styles/about-management.css";

const TABS = [
  { id: "list", label: "Projeler", Icon: LayoutGrid },
  { id: "json", label: "JSON & Sürümler", Icon: Braces },
];

/**
 * Projects admin: card grid + form for quick edits, and a JSON workspace for
 * complete v4 presentations (bulk add / update, dry-run diff, revisions).
 */
const AdminProjectManagementPage = () => {
  const { projects, loading, error, setError, fetchProjects, handleDelete, setLoading } = useAdminProjects();
  const editor = useProjectEditor({ fetchProjects, setError, setLoading });
  const transfer = useProjectTransfer({ onApplied: fetchProjects });
  const [tab, setTab] = useState("list");
  const [coverTarget, setCoverTarget] = useState(null);

  const openJson = (project) => {
    setTab("json");
    if (project) transfer.loadOne(project.slug || project.id);
  };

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

  return (
    <div className="admin-management-page">
      <h1>Proje Yönetimi</h1>
      {error ? <ErrorMessage message={error} /> : null}

      <nav className="abt-tabs" role="tablist" aria-label="Proje yönetimi">
        {TABS.map(({ id, label, Icon }) => (
          <button key={id} type="button" role="tab" aria-selected={tab === id}
            className={`abt-tab-btn ${tab === id ? "abt-tab-btn--active" : ""}`} onClick={() => setTab(id)}>
            <Icon size={15} /> {label}
          </button>
        ))}
      </nav>

      {tab === "json" ? (
        <ProjectJsonPanel projects={projects} transfer={transfer} />
      ) : (
        <>
          {!editor.isFormVisible ? (
            <ProjectManagementActions
              onNewProject={editor.startNew}
              onOpenJson={() => { setTab("json"); transfer.loadTemplate(); }}
              onExportJson={transfer.exportFile}
            />
          ) : null}

          {editor.isFormVisible ? (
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
              onCancel={editor.resetForm}
            />
          ) : null}

          <ProjectsTable
            projects={projects}
            loading={loading}
            error={error}
            onEdit={editor.startEdit}
            onDelete={handleDelete}
            onJson={openJson}
            onQuickCover={(p) => setCoverTarget(p)}
          />
        </>
      )}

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
