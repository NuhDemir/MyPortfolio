import { useCallback, useEffect, useMemo, useState } from "react";
import {
  bulkUpdateBlogs,
  deleteBlog,
  downloadBlogsCsv,
  duplicateBlogAdmin,
  getBlogAdminStats,
  getBlogs,
  updateBlog,
} from "../services/blogService";
import { resolveBlogId, resolveThumbnailUrl } from "../utils/blogManagement";
import { showAdminToast } from "../utils/adminToast";
import { useCachedList } from "./useCachedList.js";
import { extractContentBlocks } from "../../blog/components/Interactive/blocks/blockRegistry.js";

export const countBlogWords = (md = "") => {
  const clean = String(md || "")
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/[#*_`~>[\]()]/g, " ")
    .trim();
  if (!clean) return 0;
  return clean.split(/\s+/).filter(Boolean).length;
};

export const detectBlogWidgets = (md = "") => {
  const { blocks } = extractContentBlocks(md);
  return [...new Set(blocks.map((b) => b.label))];
};

export const computeLocalBlogSeoScore = (b) => {
  if (!b) return 0;
  let score = 0;
  const thumb = resolveThumbnailUrl(b);
  const words = countBlogWords(b.content);
  const seo = b.seo || {};
  if (b.title?.trim() && b.title.trim().length >= 12) score += 10;
  if (thumb) score += 15;
  if (b.excerpt?.trim() && b.excerpt.trim().length >= 40) score += 15;
  if (Array.isArray(b.tags) && b.tags.length >= 2) score += 10;
  if (words >= 250) score += 10;
  if (/^#{2,3}\s+.+/m.test(String(b.content || ""))) score += 10;
  if (seo.title?.trim()) score += 10;
  if (seo.description?.trim() && seo.description.trim().length >= 50) score += 10;
  if (Array.isArray(seo.keywords) && seo.keywords.length > 0) score += 5;
  if (seo.ogImage?.trim() || thumb) score += 5;
  return Math.min(100, score);
};

export const useAdminBlogs = () => {
  const [allBlogs, setAllBlogs] = useCachedList("blogs");
  const [statsData, setStatsData] = useState(null);
  const [loading, setLoading] = useState(allBlogs.length === 0);
  const [statsLoading, setStatsLoading] = useState(false);
  const [busyId, setBusyId] = useState(null);
  const [bulkBusy, setBulkBusy] = useState(false);
  const [exportingCsv, setExportingCsv] = useState(false);
  const [error, setError] = useState(null);

  const fetchStats = useCallback(async () => {
    setStatsLoading(true);
    try {
      const data = await getBlogAdminStats();
      setStatsData(data);
    } catch {
      /* non-blocking */
    } finally {
      setStatsLoading(false);
    }
  }, []);

  const fetchBlogs = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await getBlogs();
      const list = Array.isArray(data) ? data : [];
      setAllBlogs(list);
    } catch (err) {
      setError(err.message || "Blog yazıları getirilirken hata oluştu.");
    } finally {
      setLoading(false);
    }
  }, [setAllBlogs]);

  const refreshAll = useCallback(async () => {
    await Promise.all([fetchBlogs(), fetchStats()]);
  }, [fetchBlogs, fetchStats]);

  useEffect(() => {
    refreshAll();
  }, [refreshAll]);

  const handleQuickPatch = useCallback(
    async (blog, patch, toastText = "Blog güncellendi.") => {
      const id = resolveBlogId(blog);
      if (!id) return null;
      setBusyId(id);
      // İyimser: ekran hemen değişir, hata olursa eski kayıt döner
      setAllBlogs((prev) => prev.map((item) => (resolveBlogId(item) === id ? { ...item, ...patch } : item)));
      try {
        const updated = await updateBlog(id, patch);
        setAllBlogs((prev) =>
          prev.map((item) => (resolveBlogId(item) === id ? { ...item, ...updated } : item)),
        );
        if (toastText) showAdminToast(toastText, { type: "success" });
        fetchStats();
        return updated;
      } catch (err) {
        setAllBlogs((prev) => prev.map((item) => (resolveBlogId(item) === id ? blog : item)));
        showAdminToast(err.message, { type: "error" });
        return null;
      } finally {
        setBusyId(null);
      }
    },
    [fetchStats, setAllBlogs],
  );

  const handleDelete = useCallback(
    async (blog) => {
      const id = typeof blog === "string" ? blog : resolveBlogId(blog);
      if (!id) {
        setError("Blog kimliği bulunamadı.");
        return false;
      }
      const title = typeof blog === "object" ? blog?.title : "Bu blog yazısı";
      if (
        !window.confirm(
          `"${title}" yazısını silmek istediğinize emin misiniz? 30 gün boyunca İçerik Araçları → Çöp kutusu'ndan geri alabilirsiniz.`,
        )
      ) {
        return false;
      }

      setBusyId(id);
      try {
        await deleteBlog(id);
        setAllBlogs((prev) => prev.filter((b) => resolveBlogId(b) !== id));
        showAdminToast("Yazı çöp kutusuna taşındı.", { type: "success" });
        fetchStats();
        return true;
      } catch (err) {
        showAdminToast(err.message, { type: "error" });
        return false;
      } finally {
        setBusyId(null);
      }
    },
    [fetchStats, setAllBlogs],
  );

  const handleToggleStatus = useCallback(
    (blog) => {
      const nextPublished = !(blog.isPublished || blog.status === "published");
      return handleQuickPatch(
        blog,
        { isPublished: nextPublished, status: nextPublished ? "published" : "draft" },
        nextPublished ? "Yazı yayınlandı." : "Taslağa alındı.",
      );
    },
    [handleQuickPatch],
  );

  const handleToggleFeatured = useCallback(
    (blog) => {
      const nextFeatured = !(blog.featured || blog.isFeatured);
      return handleQuickPatch(
        blog,
        { featured: nextFeatured },
        nextFeatured ? "Öne çıkarıldı." : "Öne çıkandan kaldırıldı.",
      );
    },
    [handleQuickPatch],
  );

  const handleDuplicate = useCallback(
    async (blog) => {
      const id = resolveBlogId(blog);
      if (!id) return null;
      setBusyId(id);
      try {
        const cloned = await duplicateBlogAdmin(id);
        setAllBlogs((prev) => [cloned, ...prev]);
        showAdminToast(`"${blog.title}" taslak olarak kopyalandı.`, { type: "success" });
        fetchStats();
        return cloned;
      } catch (err) {
        showAdminToast(err.message, { type: "error" });
        return null;
      } finally {
        setBusyId(null);
      }
    },
    [fetchStats, setAllBlogs],
  );

  const handleBulkAction = useCallback(
    async (ids, action, payload = {}) => {
      if (!ids?.length) return false;
      setBulkBusy(true);
      try {
        const res = await bulkUpdateBlogs({ ids, action, payload });
        showAdminToast(`${res.affected || ids.length} yazı güncellendi.`, { type: "success" });
        await refreshAll();
        return true;
      } catch (err) {
        showAdminToast(err.message, { type: "error" });
        return false;
      } finally {
        setBulkBusy(false);
      }
    },
    [refreshAll],
  );

  const handleExportCsv = useCallback(async () => {
    setExportingCsv(true);
    try {
      const { filename } = await downloadBlogsCsv();
      showAdminToast(`${filename} indirildi.`, { type: "success" });
    } catch (err) {
      showAdminToast(err.message, { type: "error" });
    } finally {
      setExportingCsv(false);
    }
  }, []);

  const handleCopySlug = useCallback((blog) => {
    const slug = blog?.slug;
    if (!slug) {
      showAdminToast("Slug bulunamadı.", { type: "error" });
      return;
    }
    navigator.clipboard.writeText(slug).then(() => {
      showAdminToast("Slug kopyalandı.", { type: "success" });
    });
  }, []);

  const tags = useMemo(() => {
    const set = new Set();
    allBlogs.forEach((b) => {
      (Array.isArray(b.tags) ? b.tags : []).forEach((t) => set.add(t));
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b, "tr"));
  }, [allBlogs]);

  const categories = useMemo(() => {
    const set = new Set();
    allBlogs.forEach((b) => {
      if (b.category?.trim()) set.add(b.category.trim());
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b, "tr"));
  }, [allBlogs]);

  return {
    blogs: allBlogs,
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
    fetchBlogs,
    fetchStats,
    refreshAll,
    handleQuickPatch,
    handleDelete,
    handleToggleStatus,
    handleToggleFeatured,
    handleDuplicate,
    handleBulkAction,
    handleExportCsv,
    handleCopySlug,
  };
};

export default useAdminBlogs;
