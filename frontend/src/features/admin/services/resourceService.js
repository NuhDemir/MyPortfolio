import { axiosClient } from "@core";

const resolveErrorMessage = (error, fallback) => {
  if (error?.response?.data?.message) return error.response.data.message;
  if (error?.message) return error.message;
  return fallback;
};

export const getResources = async () => {
  try {
    const response = await axiosClient.get("/resources/admin/list");
    return response.data;
  } catch (error) {
    if (error?.response?.status === 404) {
      const fallback = await axiosClient.get("/resources");
      return fallback.data;
    }
    throw new Error(resolveErrorMessage(error, "Kaynaklar getirilirken hata oluştu."));
  }
};

export const getResourceBySlug = async (slug) => {
  try {
    const response = await axiosClient.get(`/resources/${slug}`);
    return response.data;
  } catch (error) {
    throw new Error(resolveErrorMessage(error, "Kaynak getirilirken hata oluştu."));
  }
};

export const createResource = async (resourceData) => {
  try {
    const response = await axiosClient.post("/resources", resourceData);
    return response.data;
  } catch (error) {
    throw new Error(resolveErrorMessage(error, "Kaynak oluşturulurken hata oluştu."));
  }
};

export const updateResource = async (id, resourceData) => {
  try {
    const response = await axiosClient.put(`/resources/${id}`, resourceData);
    return response.data;
  } catch (error) {
    throw new Error(resolveErrorMessage(error, "Kaynak güncellenirken hata oluştu."));
  }
};

export const deleteResource = async (id) => {
  try {
    const response = await axiosClient.delete(`/resources/${id}`);
    return response.data;
  } catch (error) {
    throw new Error(resolveErrorMessage(error, "Kaynak silinirken hata oluştu."));
  }
};

/* ── JSON transfer & revision history (mirrors Admin About & Projects) ───── */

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

export const exportResourcesEnvelope = (ids = []) =>
  call(
    () =>
      axiosClient.get("/resources/admin/export", {
        params: { download: 0, ids: ids.join(",") || undefined },
      }),
    "Dışa aktarma başarısız.",
  );

export const exportResourceEnvelope = (idOrSlug) =>
  call(
    () =>
      axiosClient.get(`/resources/admin/export/${encodeURIComponent(idOrSlug)}`, {
        params: { download: 0 },
      }),
    "Kaynak dışa aktarılamadı.",
  );

export const getResourceTemplate = () =>
  call(() => axiosClient.get("/resources/admin/template"), "Şablon alınamadı.");

export const importResourcesJson = ({ data, mode = "merge", dryRun = false, note = "" }) =>
  call(
    () => axiosClient.post("/resources/admin/import", { data, mode, dryRun, note }),
    "İçe aktarma başarısız.",
  );

export const listResourceRevisions = ({ resourceId, limit = 40 } = {}) =>
  call(
    () =>
      axiosClient.get("/resources/admin/revisions", {
        params: { resourceId: resourceId || undefined, limit },
      }),
    "Sürüm geçmişi alınamadı.",
  );

export const getResourceRevision = (id) =>
  call(() => axiosClient.get(`/resources/admin/revisions/${id}`), "Sürüm alınamadı.");

export const restoreResourceRevision = (id, note = "") =>
  call(
    () => axiosClient.post(`/resources/admin/revisions/${id}/restore`, { note }),
    "Sürüm geri yüklenemedi.",
  );

/* ── Statistical analytics, bulk ops, link-health, metadata autofill & CSV ─ */

export const getResourceAdminStats = () =>
  call(() => axiosClient.get("/resources/admin/stats"), "Kaynak istatistikleri alınamadı.");

export const bulkUpdateResources = ({ ids, action, payload = {} }) =>
  call(
    () => axiosClient.post("/resources/admin/bulk", { ids, action, payload }),
    "Toplu işlem başarısız.",
  );

export const duplicateResource = (id) =>
  call(
    () => axiosClient.post(`/resources/admin/${encodeURIComponent(id)}/duplicate`),
    "Kaynak kopyalanamadı.",
  );

export const checkResourceLinks = (ids = []) =>
  call(
    () => axiosClient.post("/resources/admin/check-links", { ids }),
    "Link sağlık taraması başarısız.",
  );

export const fetchResourceUrlMetadata = (url) =>
  call(
    () => axiosClient.post("/resources/admin/fetch-metadata", { url }),
    "URL meta bilgileri çekilemedi.",
  );

export const downloadResourcesCsv = async () => {
  try {
    const response = await axiosClient.get("/resources/admin/export/csv", {
      responseType: "blob",
    });
    const disposition = response.headers?.["content-disposition"] || "";
    const match = disposition.match(/filename="([^"]+)"/i);
    const filename = match?.[1] || `kaynaklar-${new Date().toISOString().slice(0, 10)}.csv`;
    const blob = new Blob([response.data], { type: "text/csv;charset=utf-8;" });
    const url = window.URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.URL.revokeObjectURL(url);
    return { filename };
  } catch (error) {
    throw new Error(resolveErrorMessage(error, "CSV dışa aktarılamadı."));
  }
};
