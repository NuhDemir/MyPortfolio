import { axiosClient } from "@core";

const handleError = (error, context) => {
  console.error(`Proje ${context} hata detayı:`, error.response || error);
  const message =
    error.response?.data?.message ||
    `Proje ${context} bir sunucu hatası oluştu. Lütfen tekrar deneyin.`;
  throw new Error(message);
};

export const getProjects = async () => {
  try {
    const response = await axiosClient.get("/projects");
    return response.data;
  } catch (error) {
    handleError(error, "getirilirken");
  }
};

export const createProject = async (formData) => {
  try {
    const isFormData =
      typeof FormData !== "undefined" && formData instanceof FormData;

    const response = isFormData
      ? await axiosClient.post("/projects", formData, {
          headers: { "Content-Type": "multipart/form-data" },
        })
      : await axiosClient.post("/projects", formData);
    return response.data;
  } catch (error) {
    handleError(error, "oluşturulurken");
  }
};

export const updateProject = async (id, formData) => {
  try {
    const isFormData =
      typeof FormData !== "undefined" && formData instanceof FormData;

    const response = isFormData
      ? await axiosClient.put(`/projects/${id}`, formData, {
          headers: { "Content-Type": "multipart/form-data" },
        })
      : await axiosClient.put(`/projects/${id}`, formData);
    return response.data;
  } catch (error) {
    handleError(error, "güncellenirken");
  }
};

export const deleteProject = async (id) => {
  try {
    const response = await axiosClient.delete(`/projects/${id}`);
    return response.data;
  } catch (error) {
    handleError(error, "silinirken");
  }
};

export const exportProjectsJson = async () => {
  try {
    return await axiosClient.get("/projects/export/json", {
      responseType: "blob",
    });
  } catch (error) {
    handleError(error, "JSON dışa aktarılırken");
  }
};

/* ── JSON transfer, revisions, migration (schema v4) ─────────────────────── */

/** Server error → readable message (+ per-item plan / zod issues when present). */
const toTransferError = (error, fallback) => {
  const data = error?.response?.data;
  const err = new Error(data?.message ?? error?.message ?? fallback);
  err.status = error?.response?.status;
  err.items = Array.isArray(data?.items) ? data.items : [];
  err.summary = data?.summary;
  err.issues = Array.isArray(data?.errors)
    ? data.errors.map((i) => ({ path: (i.path || []).join("."), message: i.message }))
    : [];
  return err;
};

const call = async (request, fallback) => {
  try {
    return (await request()).data;
  } catch (error) {
    throw toTransferError(error, fallback);
  }
};

export const exportProjectsEnvelope = (ids = []) =>
  call(() => axiosClient.get("/projects/admin/export", { params: { download: 0, ids: ids.join(",") || undefined } }), "Dışa aktarma başarısız.");

export const exportProjectEnvelope = (idOrSlug) =>
  call(() => axiosClient.get(`/projects/admin/export/${encodeURIComponent(idOrSlug)}`, { params: { download: 0 } }), "Proje dışa aktarılamadı.");

export const getProjectTemplate = () =>
  call(() => axiosClient.get("/projects/admin/template"), "Şablon alınamadı.");

/** mode: "merge" | "replace"; dryRun returns the per-project plan without saving. */
export const importProjectsJson = ({ data, mode = "merge", dryRun = false, note = "" }) =>
  call(() => axiosClient.post("/projects/admin/import", { data, mode, dryRun, note }), "İçe aktarma başarısız.");

export const listProjectRevisions = ({ projectId, limit = 30 } = {}) =>
  call(() => axiosClient.get("/projects/admin/revisions", { params: { projectId: projectId || undefined, limit } }), "Sürüm geçmişi alınamadı.");

export const getProjectRevision = (id) =>
  call(() => axiosClient.get(`/projects/admin/revisions/${id}`), "Sürüm alınamadı.");

export const restoreProjectRevision = (id, note = "") =>
  call(() => axiosClient.post(`/projects/admin/revisions/${id}/restore`, { note }), "Sürüm geri yüklenemedi.");

export const migrateProjects = (dryRun = true) =>
  call(() => axiosClient.post("/projects/admin/migrate", { dryRun }), "Geçiş başarısız.");

export const getProjectAdminStats = () =>
  call(() => axiosClient.get("/projects/admin/stats"), "Proje istatistikleri alınamadı.");

export const bulkUpdateProjects = ({ ids, action, value }) =>
  call(() => axiosClient.post("/projects/admin/bulk", { ids, action, value }), "Toplu işlem başarısız.");

export const duplicateProjectAdmin = (id) =>
  call(() => axiosClient.post(`/projects/admin/${id}/duplicate`), "Proje kopyalanamadı.");

export const uploadProjectMedia = (file) => {
  const fd = new FormData();
  fd.append("image", file);
  return call(
    () =>
      axiosClient.post("/projects/admin/media", fd, {
        headers: { "Content-Type": "multipart/form-data" },
      }),
    "Proje görseli yüklenemedi.",
  );
};

export const downloadProjectsCsv = async () => {
  try {
    const res = await axiosClient.get("/projects/admin/export/csv", { responseType: "blob" });
    const blob = new Blob([res.data], { type: "text/csv;charset=utf-8;" });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `projeler-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.URL.revokeObjectURL(url);
  } catch (error) {
    handleError(error, "CSV dışa aktarılırken");
  }
};
