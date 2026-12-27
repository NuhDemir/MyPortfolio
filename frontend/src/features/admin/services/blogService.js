import { axiosClient, toApiError } from "@core";

const resolveErrorMessage = (error, fallback) =>
  error?.response?.data?.message ?? error?.message ?? fallback;

export const getBlogs = async () => {
  try {
    const response = await axiosClient.get("/blog", { params: { scope: "admin" } });
    return response.data;
  } catch (error) {
    throw new Error(
      resolveErrorMessage(error, "Blog yazıları getirilirken hata oluştu."),
    );
  }
};

export const getBlogBySlug = async (slug) => {
  try {
    const response = await axiosClient.get(`/blog/${slug}`, { params: { scope: "admin" } });
    return response.data;
  } catch (error) {
    throw new Error(
      resolveErrorMessage(
        error,
        "Blog yazısı detayları getirilirken hata oluştu.",
      ),
    );
  }
};

export const createBlog = async (blogData) => {
  try {
    const hasFile = blogData.thumbnail instanceof File || blogData.thumbnail instanceof Blob;

    if (!hasFile) {
      const response = await axiosClient.post("/blog", blogData);
      return response.data;
    }

    const formData = new FormData();

    Object.entries(blogData).forEach(([key, value]) => {
      if (value === undefined || value === null) return;
      if (key === "tags" && Array.isArray(value)) {
        formData.append(key, value.join(","));
      } else if (key === "thumbnail") {
        formData.append(key, value);
      } else if (typeof value === "object") {
        formData.append(key, JSON.stringify(value));
      } else {
        formData.append(key, String(value));
      }
    });

    const response = await axiosClient.post("/blog", formData);
    return response.data;
  } catch (error) {
    throw toApiError(error, "Blog yazısı oluşturulurken hata oluştu.");
  }
};

export const updateBlog = async (id, updateData) => {
  try {
    const hasFile = updateData.thumbnail instanceof File || updateData.thumbnail instanceof Blob;

    if (!hasFile) {
      // No file upload — send as JSON so booleans/numbers are preserved correctly
      const body = { ...updateData };
      // Convert tags array to comma-separated string for consistency with backend parser
      if (Array.isArray(body.tags)) {
        body.tags = body.tags.join(",");
      }
      const response = await axiosClient.put(`/blog/${id}`, body);
      return response.data;
    }

    // File upload path — use FormData
    const formData = new FormData();
    Object.entries(updateData).forEach(([key, value]) => {
      if (value === undefined || value === null) return;
      if (key === "tags" && Array.isArray(value)) {
        formData.append(key, value.join(","));
      } else if (value instanceof Blob) {
        formData.append(key, value);
      } else if (typeof value === "object") {
        // Nesneler "[object Object]" olarak gitmesin
        formData.append(key, JSON.stringify(value));
      } else {
        formData.append(key, String(value));
      }
    });

    const response = await axiosClient.put(`/blog/${id}`, formData, {
      headers: { "Content-Type": "multipart/form-data" },
    });
    return response.data;
  } catch (error) {
    throw toApiError(error, "Blog yazısı güncellenirken hata oluştu.");
  }
};

export const deleteBlog = async (id) => {
  try {
    const response = await axiosClient.delete(`/blog/${id}`);
    return response.data;
  } catch (error) {
    throw new Error(
      resolveErrorMessage(error, "Blog yazısı silinirken hata oluştu."),
    );
  }
};

export const exportBlogsJson = async () => {
  try {
    return await axiosClient.get("/blog/export/json", {
      responseType: "blob",
    });
  } catch (error) {
    throw new Error(
      resolveErrorMessage(error, "Blog JSON dışa aktarılırken hata oluştu."),
    );
  }
};

/* ── JSON transfer & revision history (Admin About / Projects pattern) ─── */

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

export const exportBlogsEnvelope = (ids = []) =>
  call(
    () =>
      axiosClient.get("/blog/admin/export", {
        params: { download: 0, ids: ids.join(",") || undefined },
      }),
    "Bloglar dışa aktarılamadı.",
  );

export const exportBlogEnvelope = (idOrSlug) =>
  call(
    () =>
      axiosClient.get(`/blog/admin/export/${encodeURIComponent(idOrSlug)}`, {
        params: { download: 0 },
      }),
    "Blog yazısı dışa aktarılamadı.",
  );

export const getBlogTemplate = () =>
  call(() => axiosClient.get("/blog/admin/template"), "Şablon alınamadı.");

export const importBlogsJson = ({ data, mode = "merge", dryRun = false, note = "" }) =>
  call(
    () => axiosClient.post("/blog/admin/import", { data, mode, dryRun, note }),
    "İçe aktarma başarısız.",
  );

export const listBlogRevisions = ({ blogId, limit = 40 } = {}) =>
  call(
    () =>
      axiosClient.get("/blog/admin/revisions", {
        params: { blogId: blogId || undefined, limit },
      }),
    "Sürüm geçmişi alınamadı.",
  );

export const getBlogRevision = (id) =>
  call(() => axiosClient.get(`/blog/admin/revisions/${id}`), "Sürüm alınamadı.");

export const restoreBlogRevision = (id, note = "") =>
  call(
    () => axiosClient.post(`/blog/admin/revisions/${id}/restore`, { note }),
    "Sürüm geri yüklenemedi.",
  );

/* ── Statistical analytics, bulk ops, duplicate & CSV ──────────────────── */

export const getBlogAdminStats = () =>
  call(() => axiosClient.get("/blog/admin/stats"), "Blog istatistikleri alınamadı.");

export const bulkUpdateBlogs = ({ ids, action, payload = {} }) =>
  call(
    () => axiosClient.post("/blog/admin/bulk", { ids, action, payload }),
    "Toplu blog işlemi başarısız.",
  );

export const duplicateBlogAdmin = (id) =>
  call(
    () => axiosClient.post(`/blog/admin/${encodeURIComponent(id)}/duplicate`),
    "Blog yazısı kopyalanamadı.",
  );

export const uploadBlogMedia = (file) => {
  const fd = new FormData();
  fd.append("image", file);
  return call(
    () =>
      axiosClient.post("/blog/admin/media", fd, {
        headers: { "Content-Type": "multipart/form-data" },
      }),
    "Blog görseli yüklenemedi.",
  );
};

export const downloadBlogsCsv = async () => {
  try {
    const response = await axiosClient.get("/blog/admin/export/csv", {
      responseType: "blob",
    });
    const disposition = response.headers?.["content-disposition"] || "";
    const match = disposition.match(/filename="([^"]+)"/i);
    const filename = match?.[1] || `bloglar-${new Date().toISOString().slice(0, 10)}.csv`;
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
