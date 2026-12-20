import { axiosClient } from "@core";
import { readStoredUser } from "../../../core/auth/authStorage.js";

const extractErr = (error, fallback) =>
  new Error(error?.response?.data?.message || error?.message || fallback);

export const getAnalyticsOverview = async (days = 30, { nocache = false } = {}) => {
  try {
    const { data } = await axiosClient.get("/analytics/admin/overview", {
      params: { days, ...(nocache ? { nocache: 1 } : {}) },
    });
    return data;
  } catch (error) {
    throw extractErr(error, "Analitik verileri yüklenemedi.");
  }
};

export const getAnalyticsLogs = async ({ days = 30, limit = 300, includeBots = true } = {}) => {
  try {
    const { data } = await axiosClient.get("/analytics/admin/logs", {
      params: { days, limit, includeBots },
    });
    return data;
  } catch (error) {
    throw extractErr(error, "Ziyaretçi logları yüklenemedi.");
  }
};

export const getSystemMetrics = async () => {
  try {
    const { data } = await axiosClient.get("/analytics/admin/system");
    return data;
  } catch (error) {
    throw extractErr(error, "Sunucu teknik metrikleri alınamadı.");
  }
};

export const getOptimizationSnapshot = async () => {
  try {
    const { data } = await axiosClient.get("/analytics/admin/optimization");
    return data;
  } catch (error) {
    throw extractErr(error, "Optimizasyon performans verileri alınamadı.");
  }
};

export const getPrometheusMetricsText = async () => {
  try {
    const { data } = await axiosClient.get("/analytics/admin/metrics", {
      responseType: "text",
    });
    return data;
  } catch (error) {
    throw extractErr(error, "Prometheus metrikleri alınamadı.");
  }
};

export const getCronStatus = async () => {
  try {
    const { data } = await axiosClient.get("/analytics/admin/cron");
    return data;
  } catch (error) {
    throw extractErr(error, "Cron görev durumu yüklenemedi.");
  }
};

export const runCronJob = async (jobName) => {
  try {
    const { data } = await axiosClient.post(`/analytics/admin/cron/${encodeURIComponent(jobName)}/run`);
    return data;
  } catch (error) {
    throw extractErr(error, "Zamanlanmış görev çalıştırılamadı.");
  }
};

export const flushAnalyticsCache = async () => {
  try {
    const { data } = await axiosClient.post("/analytics/admin/cache/flush");
    return data;
  } catch (error) {
    throw extractErr(error, "Önbellek temizlenemedi.");
  }
};

export const downloadAnalyticsCsv = async ({ dataset = "events", days = 30 } = {}) => {
  try {
    const response = await axiosClient.get("/analytics/admin/export/csv", {
      params: { dataset, days },
      responseType: "blob",
    });

    const disposition = response.headers?.["content-disposition"] || "";
    const match = disposition.match(/filename="([^"]+)"/i);
    const filename = match?.[1] || `portfolio-${dataset}.csv`;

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
    throw extractErr(error, "CSV raporu indirilemedi.");
  }
};

export const getStatusMonitorUrl = () => {
  const base = (axiosClient.defaults.baseURL || "").replace(/\/$/, "");
  const token = readStoredUser()?.token || "";
  return `${base}/analytics/admin/status-page?token=${encodeURIComponent(token)}`;
};

export default {
  getAnalyticsOverview,
  getAnalyticsLogs,
  getSystemMetrics,
  getOptimizationSnapshot,
  getPrometheusMetricsText,
  getCronStatus,
  runCronJob,
  flushAnalyticsCache,
  downloadAnalyticsCsv,
  getStatusMonitorUrl,
};
