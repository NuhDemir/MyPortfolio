import { axiosClient } from "@core";

/** Server error → readable message (+ zod issue list when present). */
const toError = (error, fallback) => {
  const data = error?.response?.data;
  const err = new Error(data?.message ?? error?.message ?? fallback);
  err.status = error?.response?.status;
  err.issues = Array.isArray(data?.issues) ? data.issues : Array.isArray(data?.errors)
    ? data.errors.map((i) => ({ path: (i.path || []).join("."), message: i.message }))
    : [];
  return err;
};

const call = async (request, fallback) => {
  try {
    const response = await request();
    return response.data;
  } catch (error) {
    throw toError(error, fallback);
  }
};

export const getAboutAdminContent = () =>
  call(() => axiosClient.get("/about/admin/content"), "About içeriği getirilirken hata oluştu.");

export const updateAboutAdminContent = (payload) =>
  call(() => axiosClient.put("/about/admin/content", payload), "About içeriği güncellenirken hata oluştu.");

export const exportAboutJson = () =>
  call(() => axiosClient.get("/about/admin/export", { params: { download: 0 } }), "Dışa aktarma başarısız.");

export const getAboutTemplate = () =>
  call(() => axiosClient.get("/about/admin/template"), "Şablon alınamadı.");

/** mode: "merge" | "replace"; dryRun previews the change list without saving. */
export const importAboutJson = ({ data, mode = "merge", dryRun = false, note = "" }) =>
  call(() => axiosClient.post("/about/admin/import", { data, mode, dryRun, note }), "İçe aktarma başarısız.");

export const listAboutRevisions = (limit = 20) =>
  call(() => axiosClient.get("/about/admin/revisions", { params: { limit } }), "Sürüm geçmişi alınamadı.");

export const getAboutRevision = (id) =>
  call(() => axiosClient.get(`/about/admin/revisions/${id}`), "Sürüm alınamadı.");

export const restoreAboutRevision = (id, note = "") =>
  call(() => axiosClient.post(`/about/admin/revisions/${id}/restore`, { note }), "Sürüm geri yüklenemedi.");

export default {
  getAboutAdminContent,
  updateAboutAdminContent,
  exportAboutJson,
  getAboutTemplate,
  importAboutJson,
  listAboutRevisions,
  getAboutRevision,
  restoreAboutRevision,
};
