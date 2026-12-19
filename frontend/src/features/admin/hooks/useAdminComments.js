import { useCallback, useEffect, useRef, useState } from "react";
import { commentService } from "../services/commentService";
import { getCurrentUser } from "../services/authService";
import { showAdminToast } from "../utils/adminToast";

const DEFAULT_PAGE_SIZE = 12;

export const useAdminComments = () => {
  const [comments, setComments] = useState([]);
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(false);
  const [busyId, setBusyId] = useState(null);
  const [bulkBusy, setBulkBusy] = useState(false);
  const [error, setError] = useState(null);
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(DEFAULT_PAGE_SIZE);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [statusFilter, setStatusFilter] = useState("all");
  const [sortOrder, setSortOrder] = useState("-createdAt");
  const cancelRef = useRef(false);

  const fetchComments = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = { page, limit, sort: sortOrder };
      if (statusFilter !== "all") {
        params.status = statusFilter;
      }
      const response = await commentService.getAllComments(params);
      if (cancelRef.current) return;
      setComments(response.data || []);
      setTotalPages(response.totalPages || 1);
      setTotal(response.total || 0);
    } catch {
      if (cancelRef.current) return;
      setError("Yorumlar yüklenirken bir hata oluştu.");
    } finally {
      if (!cancelRef.current) setLoading(false);
    }
  }, [page, limit, statusFilter, sortOrder]);

  const fetchStats = useCallback(async () => {
    try {
      const response = await commentService.getStats();
      if (!cancelRef.current) setStats(response.data);
    } catch {
      // stats silently fail
    }
  }, []);

  const refreshAll = useCallback(async () => {
    await Promise.all([fetchComments(), fetchStats()]);
  }, [fetchComments, fetchStats]);

  useEffect(() => {
    cancelRef.current = false;
    fetchComments();
    fetchStats();
    return () => {
      cancelRef.current = true;
    };
  }, [fetchComments, fetchStats]);

  const handleStatusChange = useCallback(async (id, action) => {
    if (!id) return;
    setBusyId(id);
    setError(null);
    try {
      if (action === "approve") await commentService.approveComment(id);
      else if (action === "reject") await commentService.rejectComment(id);
      else if (action === "spam") await commentService.markAsSpam(id);

      showAdminToast(
        {
          approve: "Yorum onaylandı ve yayına alındı.",
          reject: "Yorum reddedildi.",
          spam: "Spam olarak işaretlendi.",
        }[action] || "Durum güncellendi.",
        { type: "success" },
      );
      await refreshAll();
    } catch (err) {
      setError("Durum güncellenirken bir hata oluştu.");
      showAdminToast(err?.message || "İşlem başarısız.", { type: "error" });
    } finally {
      setBusyId(null);
    }
  }, [refreshAll]);

  const handleUpdateContent = useCallback(async (id, nextContent) => {
    const clean = String(nextContent || "").trim();
    if (!id || !clean) return false;
    setBusyId(id);
    setError(null);
    try {
      await commentService.updateComment(id, { content: clean });
      showAdminToast("Yorum metni güncellendi.", { type: "success" });
      await fetchComments();
      return true;
    } catch (err) {
      showAdminToast(err?.message || "Yorum güncellenemedi.", { type: "error" });
      return false;
    } finally {
      setBusyId(null);
    }
  }, [fetchComments]);

  const handleReply = useCallback(async (parentComment, replyText) => {
    const clean = String(replyText || "").trim();
    if (!parentComment?._id || !clean) return false;
    const user = getCurrentUser();
    const rawRef = parentComment.resourceId || parentComment.blogId;
    const resourceId =
      typeof rawRef === "object" ? rawRef?._id || rawRef?.id : rawRef;

    setBusyId(parentComment._id);
    setError(null);
    try {
      await commentService.createComment({
        resourceType: parentComment.resourceType || "Blog",
        resourceId,
        blogId: parentComment.resourceType === "Project" ? undefined : resourceId,
        parentId: parentComment._id,
        status: "approved",
        content: clean,
        author: {
          name: user?.username || "Nuh Demir",
          email: user?.email || "admin@nuhdemir.dev",
          jobTitle: "Yazar",
        },
      });
      showAdminToast("Yanıtın yayınlandı.", { type: "success" });
      await refreshAll();
      return true;
    } catch (err) {
      showAdminToast(err?.message || "Yanıt gönderilemedi.", { type: "error" });
      return false;
    } finally {
      setBusyId(null);
    }
  }, [refreshAll]);

  const handleDelete = useCallback(async (id) => {
    if (!id) return;
    setBusyId(id);
    setError(null);
    try {
      await commentService.deleteComment(id);
      showAdminToast("Yorum kalıcı olarak silindi.", { type: "success" });
      if (comments.length === 1 && page > 1) {
        setPage((prev) => prev - 1);
      } else {
        await fetchComments();
      }
      await fetchStats();
    } catch (err) {
      setError("Yorum silinirken bir hata oluştu.");
      showAdminToast(err?.message || "Silme başarısız.", { type: "error" });
    } finally {
      setBusyId(null);
    }
  }, [comments.length, page, fetchComments, fetchStats]);

  const handleBulkAction = useCallback(async (ids, action) => {
    if (!Array.isArray(ids) || ids.length === 0) return false;
    setBulkBusy(true);
    setError(null);
    try {
      const runner = {
        approve: (id) => commentService.approveComment(id),
        reject: (id) => commentService.rejectComment(id),
        spam: (id) => commentService.markAsSpam(id),
        delete: (id) => commentService.deleteComment(id),
      }[action];
      if (!runner) return false;

      const results = await Promise.allSettled(ids.map(runner));
      const okCount = results.filter((r) => r.status === "fulfilled").length;

      const labelMap = {
        approve: "onaylandı",
        reject: "reddedildi",
        spam: "spam işaretlendi",
        delete: "silindi",
      };
      showAdminToast(`${okCount} yorum ${labelMap[action]}.`, { type: "success" });
      await refreshAll();
      return true;
    } catch (err) {
      showAdminToast(err?.message || "Toplu işlem başarısız.", { type: "error" });
      return false;
    } finally {
      setBulkBusy(false);
    }
  }, [refreshAll]);

  const changeFilter = useCallback((newFilter) => {
    setStatusFilter(newFilter);
    setPage(1);
  }, []);

  const toggleSortOrder = useCallback(() => {
    setSortOrder((prev) => (prev === "-createdAt" ? "createdAt" : "-createdAt"));
    setPage(1);
  }, []);

  const changePage = useCallback((newPage) => {
    setPage(newPage);
  }, []);

  const changeLimit = useCallback((newLimit) => {
    setLimit(newLimit);
    setPage(1);
  }, []);

  return {
    comments,
    stats,
    loading,
    busyId,
    bulkBusy,
    error,
    page,
    limit,
    totalPages,
    total,
    statusFilter,
    sortOrder,
    setError,
    fetchComments,
    fetchStats,
    refreshAll,
    handleStatusChange,
    handleUpdateContent,
    handleReply,
    handleDelete,
    handleBulkAction,
    changeFilter,
    toggleSortOrder,
    changePage,
    changeLimit,
  };
};

export default useAdminComments;
