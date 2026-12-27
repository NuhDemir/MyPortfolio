import { useState, useCallback, useEffect } from "react";
import {
  bulkUpdateResources,
  checkResourceLinks,
  deleteResource,
  downloadResourcesCsv,
  duplicateResource,
  getResourceAdminStats,
  getResources,
  updateResource,
} from "../services/resourceService.js";
import { showAdminToast } from "../utils/adminToast.js";
import { waitForJob } from "../services/opsService.js";
import { useCachedList } from "./useCachedList.js";

export const computeLocalCurationScore = (r) => {
  if (!r) return 0;
  let score = 0;
  if (r.coverImage) score += 15;
  if (r.description?.trim()) score += 10;
  if (r.whyRecommend?.trim()) score += 15;
  if (r.curation?.verdict?.trim()) score += 10;
  if (Array.isArray(r.keyTakeaways) && r.keyTakeaways.length > 0) score += 15;
  if (Array.isArray(r.quotes) && r.quotes.length > 0) score += 10;
  if (r.notes?.trim()) score += 10;
  if (Number(r.rating) > 0) score += 5;
  if (r.curation?.collection?.trim()) score += 5;
  if (r.author?.trim()) score += 5;
  return Math.min(100, score);
};

export const useAdminResources = () => {
  const [resources, setResources] = useCachedList("resources");
  const [statsData, setStatsData] = useState(null);
  const [loading, setLoading] = useState(resources.length === 0);
  const [statsLoading, setStatsLoading] = useState(false);
  const [busyId, setBusyId] = useState(null);
  const [bulkBusy, setBulkBusy] = useState(false);
  const [checkingLinks, setCheckingLinks] = useState(false);
  const [exportingCsv, setExportingCsv] = useState(false);
  const [error, setError] = useState(null);

  const fetchStats = useCallback(async () => {
    setStatsLoading(true);
    try {
      const data = await getResourceAdminStats();
      setStatsData(data);
    } catch {
      /* non-blocking */
    } finally {
      setStatsLoading(false);
    }
  }, []);

  const fetchResources = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await getResources();
      const list = Array.isArray(data) ? data : [];
      setResources(list);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [setResources]);

  const refreshAll = useCallback(async () => {
    await Promise.all([fetchResources(), fetchStats()]);
  }, [fetchResources, fetchStats]);

  useEffect(() => {
    refreshAll();
  }, [refreshAll]);

  const handleQuickPatch = useCallback(
    async (resource, patch, toastText = "Kaynak güncellendi.") => {
      const id = resource?._id || resource?.id;
      if (!id) return null;
      setBusyId(id);
      // İyimser: ekran hemen değişir, hata olursa eski kayıt döner
      setResources((prev) => prev.map((item) => ((item._id || item.id) === id ? { ...item, ...patch } : item)));
      try {
        const updated = await updateResource(id, patch);
        setResources((prev) =>
          prev.map((item) => ((item._id || item.id) === id ? updated : item)),
        );
        if (toastText) showAdminToast(toastText, { type: "success" });
        fetchStats();
        return updated;
      } catch (err) {
        setResources((prev) => prev.map((item) => ((item._id || item.id) === id ? resource : item)));
        showAdminToast(err.message, { type: "error" });
        return null;
      } finally {
        setBusyId(null);
      }
    },
    [fetchStats, setResources],
  );

  const handleDelete = useCallback(
    async (id) => {
      if (!id) return false;
      setBusyId(id);
      try {
        await deleteResource(id);
        setResources((prev) => prev.filter((r) => (r._id || r.id) !== id));
        showAdminToast("Kaynak çöp kutusuna taşındı.", { type: "success" });
        fetchStats();
        return true;
      } catch (err) {
        showAdminToast(err.message, { type: "error" });
        return false;
      } finally {
        setBusyId(null);
      }
    },
    [fetchStats, setResources],
  );

  const handleDuplicate = useCallback(
    async (resource) => {
      const id = resource?._id || resource?.id;
      if (!id) return null;
      setBusyId(id);
      try {
        const cloned = await duplicateResource(id);
        setResources((prev) => [cloned, ...prev]);
        showAdminToast(`"${resource.title}" taslak olarak kopyalandı.`, { type: "success" });
        fetchStats();
        return cloned;
      } catch (err) {
        showAdminToast(err.message, { type: "error" });
        return null;
      } finally {
        setBusyId(null);
      }
    },
    [fetchStats, setResources],
  );

  const handleBulkAction = useCallback(
    async (ids, action, payload = {}) => {
      if (!ids?.length) return false;
      setBulkBusy(true);
      try {
        const res = await bulkUpdateResources({ ids, action, payload });
        showAdminToast(`${res.affected || ids.length} kaynak güncellendi.`, { type: "success" });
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

  const handleCheckLinks = useCallback(
    async (ids = []) => {
      setCheckingLinks(true);
      try {
        const started = await checkResourceLinks(ids);
        const res = started.job ? await waitForJob(started.job._id ?? started.job.id) : started;
        showAdminToast(
          `${res.checked} link tarandı: ${res.ok} sağlıklı, ${res.broken} kırık.`,
          { type: res.broken > 0 ? "info" : "success" },
        );
        await refreshAll();
        return res;
      } catch (err) {
        showAdminToast(err.message, { type: "error" });
        return null;
      } finally {
        setCheckingLinks(false);
      }
    },
    [refreshAll],
  );

  const handleExportCsv = useCallback(async () => {
    setExportingCsv(true);
    try {
      const { filename } = await downloadResourcesCsv();
      showAdminToast(`${filename} indirildi.`, { type: "success" });
    } catch (err) {
      showAdminToast(err.message, { type: "error" });
    } finally {
      setExportingCsv(false);
    }
  }, []);

  return {
    resources,
    statsData,
    loading,
    statsLoading,
    busyId,
    bulkBusy,
    checkingLinks,
    exportingCsv,
    error,
    fetchResources,
    fetchStats,
    refreshAll,
    handleQuickPatch,
    handleDelete,
    handleDuplicate,
    handleBulkAction,
    handleCheckLinks,
    handleExportCsv,
    setError,
    setLoading,
  };
};

export default useAdminResources;
