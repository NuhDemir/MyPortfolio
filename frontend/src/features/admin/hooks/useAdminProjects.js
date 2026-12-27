import { useCallback, useEffect, useState } from "react";
import { useCachedList } from "./useCachedList.js";
import {
  bulkUpdateProjects,
  deleteProject,
  downloadProjectsCsv,
  duplicateProjectAdmin,
  getProjectAdminStats,
  getProjects,
  updateProject,
} from "../services/projectService";
import { getDisplayThumbnail, getDisplayTitle, resolveProjectId } from "../utils/projectManagement";
import { showAdminToast } from "../utils/adminToast";

export const resolveProjectTechList = (p) => {
  if (Array.isArray(p?.technologies) && p.technologies.length > 0) {
    return p.technologies.map((t) => (typeof t === "string" ? t : t?.name)).filter(Boolean);
  }
  if (Array.isArray(p?.techStack) && p.techStack.length > 0) {
    return p.techStack.flatMap((g) => g?.items || []).filter(Boolean);
  }
  return [];
};

export const computeLocalProjectReadiness = (p) => {
  if (!p) return 0;
  let score = 0;
  const title = getDisplayTitle(p);
  const thumb = getDisplayThumbnail(p);
  const techs = resolveProjectTechList(p);
  const liveDemo = p?.links?.liveDemo || p?.liveUrl || "";
  const github = p?.links?.github || p?.githubUrl || "";
  const cs = p?.caseStudy || {};
  const hasCaseStudy = Boolean(cs.problem || cs.solution || cs.impact || p?.story?.problem || p?.summary);
  const hasSeo = Boolean(p?.seo?.title || p?.seo?.description || (p?.seo?.keywords || []).length > 0);

  if (title.length >= 4) score += 10;
  if (p.tagline || p.metadata?.tagline || p.excerpt || p.summary) score += 10;
  if (thumb) score += 18;
  if (techs.length >= 3) score += 14;
  else if (techs.length > 0) score += 7;
  if (liveDemo) score += 14;
  if (github) score += 10;
  if (hasCaseStudy) score += 14;
  if (Array.isArray(p.tags) && p.tags.length >= 2) score += 5;
  if (hasSeo) score += 5;
  return Math.min(100, score);
};

export const useAdminProjects = () => {
  const [projects, setProjects] = useCachedList("projects");
  const [statsData, setStatsData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [statsLoading, setStatsLoading] = useState(false);
  const [error, setError] = useState(null);

  const fetchStats = useCallback(async () => {
    setStatsLoading(true);
    try {
      const stats = await getProjectAdminStats();
      setStatsData(stats);
    } catch {
      /* non-blocking */
    } finally {
      setStatsLoading(false);
    }
  }, []);

  const fetchProjects = useCallback(async () => {
    setLoading(true);
    try {
      const data = await getProjects();
      setProjects(Array.isArray(data) ? data : []);
      setError(null);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
    fetchStats();
  }, [fetchStats, setProjects]);

  useEffect(() => {
    fetchProjects();
  }, [fetchProjects]);

  const handleDelete = useCallback(
    async (project, { skipConfirm = false } = {}) => {
      const id = typeof project === "string" ? project : resolveProjectId(project);
      if (!id) {
        setError("Silinecek projenin kimliği bulunamadı.");
        return false;
      }
      if (!skipConfirm && !window.confirm("Proje çöp kutusuna taşınsın mı? 30 gün içinde geri alabilirsiniz.")) {
        return false;
      }
      setLoading(true);
      try {
        await deleteProject(id);
        showAdminToast("Proje çöp kutusuna taşındı.", { type: "success" });
        await fetchProjects();
        return true;
      } catch (err) {
        setError(err.message);
        showAdminToast(err.message, { type: "error" });
        return false;
      } finally {
        setLoading(false);
      }
    },
    [fetchProjects],
  );

  const handleQuickPatch = useCallback(
    async (project, patch, successMsg = "Proje güncellendi.") => {
      const id = resolveProjectId(project);
      if (!id) return false;
      const replace = (next) => setProjects((prev) => prev.map((item) => (resolveProjectId(item) === id ? next : item)));
      replace({ ...project, ...patch });
      try {
        replace({ ...project, ...patch, ...(await updateProject(id, patch)) });
        showAdminToast(successMsg, { type: "success" });
        fetchStats();
        return true;
      } catch (err) {
        replace(project);
        showAdminToast(err.message || "Güncelleme başarısız.", { type: "error" });
        return false;
      }
    },
    [fetchStats, setProjects],
  );

  const handleDuplicate = useCallback(
    async (project) => {
      const id = resolveProjectId(project);
      if (!id) return null;
      try {
        const cloned = await duplicateProjectAdmin(id);
        showAdminToast("Proje taslak olarak kopyalandı.", { type: "success" });
        await fetchProjects();
        return cloned;
      } catch (err) {
        showAdminToast(err.message || "Kopyalama başarısız.", { type: "error" });
        return null;
      }
    },
    [fetchProjects],
  );

  const handleBulkAction = useCallback(
    async ({ ids, action, value }) => {
      if (!ids?.length) return false;
      try {
        const res = await bulkUpdateProjects({ ids, action, value });
        showAdminToast(`${res.modified ?? ids.length} proje güncellendi.`, { type: "success" });
        await fetchProjects();
        return true;
      } catch (err) {
        showAdminToast(err.message || "Toplu işlem başarısız.", { type: "error" });
        return false;
      }
    },
    [fetchProjects],
  );

  const handleExportCsv = useCallback(async () => {
    try {
      await downloadProjectsCsv();
      showAdminToast("Projeler CSV olarak indirildi.", { type: "success" });
    } catch (err) {
      showAdminToast(err.message || "CSV indirilemedi.", { type: "error" });
    }
  }, []);

  return {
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
  };
};
