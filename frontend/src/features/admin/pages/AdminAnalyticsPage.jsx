import { useCallback, useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
 
import { motion } from "motion/react";
import {
  Activity,
  BarChart3,
  Clock,
  Database,
  Download,
  FileSpreadsheet,
  ListFilter,
  RefreshCw,
  Server,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { ErrorMessage, LoadingSpinner } from "@shared";
import { getPosthogStatus } from "../../../core/analytics/analyticsClient.js";
import { getSentryClientStatus } from "../../../core/observability/sentry.js";
import {
  downloadAnalyticsCsv,
  getAnalyticsOverview,
} from "../services/analyticsService.js";
import PanelBoundary from "../components/common/PanelBoundary.jsx";
import OverviewStatsTab from "../components/analytics/OverviewStatsTab.jsx";
import ContentPerformanceTab from "../components/analytics/ContentPerformanceTab.jsx";
import VisitorLogsTab from "../components/analytics/VisitorLogsTab.jsx";
import SystemHealthTab from "../components/analytics/SystemHealthTab.jsx";
import AutomationOpsTab from "../components/analytics/AutomationOpsTab.jsx";
import "../styles/admin-shared.css";
import "../styles/analytics.css";

const PERIODS = [
  { days: 7, label: "7 Gün" },
  { days: 30, label: "30 Gün" },
  { days: 90, label: "90 Gün" },
  { days: 365, label: "1 Yıl" },
];

const TABS = [
  { id: "overview", label: "Genel Bakış", Icon: BarChart3, key: "1" },
  { id: "content", label: "İçerik & Sayfalar", Icon: FileSpreadsheet, key: "2" },
  { id: "logs", label: "Ziyaretçi Logları", Icon: ListFilter, key: "3" },
  { id: "system", label: "Sunucu & Teknik", Icon: Server, key: "4" },
  { id: "ops", label: "Otomasyon & Raporlar", Icon: Clock, key: "5" },
];

const VALID_TABS = new Set(TABS.map((t) => t.id));

const AdminAnalyticsPage = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const initialTab = VALID_TABS.has(searchParams.get("tab"))
    ? searchParams.get("tab")
    : "overview";

  const [activeTab, setActiveTab] = useState(initialTab);
  const [days, setDays] = useState(30);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [exportingDataset, setExportingDataset] = useState("");

  const phFront = getPosthogStatus();
  const sentryFront = getSentryClientStatus();

  const selectTab = useCallback((tabId) => {
    setActiveTab(tabId);
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev);
      if (tabId === "overview") next.delete("tab");
      else next.set("tab", tabId);
      return next;
    }, { replace: true });
  }, [setSearchParams]);

  const load = useCallback(
    async (span = days, { nocache = false } = {}) => {
      setLoading(true);
      setError("");
      try {
        const res = await getAnalyticsOverview(span, { nocache });
        setData(res);
      } catch (err) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    },
    [days],
  );

  useEffect(() => {
    load(days);
  }, [days, load]);

  // Zero-friction keyboard shortcuts: 1-5 tabs, R live refresh
  useEffect(() => {
    const onKey = (e) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (/^(INPUT|TEXTAREA|SELECT)$/.test(e.target?.tagName) || e.target?.isContentEditable) return;
      const tabMatch = TABS.find((t) => t.key === e.key);
      if (tabMatch) {
        e.preventDefault();
        selectTab(tabMatch.id);
      } else if (e.key === "r" || e.key === "R") {
        e.preventDefault();
        load(days, { nocache: true });
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [days, load, selectTab]);

  const handleExportCsv = async (dataset) => {
    setExportingDataset(dataset);
    setError("");
    try {
      await downloadAnalyticsCsv({ dataset, days });
    } catch (err) {
      setError(err.message);
    } finally {
      setExportingDataset("");
    }
  };

  const posthogActive = phFront.frontendConfigured || data?.posthog?.backendConfigured;
  const sentryActive = sentryFront.configured || data?.sentry?.configured;

  return (
    <div className="anx">
      {/* Editorial Masthead */}
      <header className="anx-head">
        <div>
          <span className="anx-eyebrow">
            <Sparkles size={11} /> GÖZLEM &amp; TELEMETRİ STÜDYOSU · {days} GÜNLÜK PENCERE
          </span>
          <h1>Analitik &amp; <em>İstatistik</em></h1>
          <p className="anx-sub">
            <code>simple-statistics</code> medyan/P95/regresyon motoru, <code>dayjs</code> dönem
            karşılaştırması, <code>prom-client</code> sunucu metrikleri ve <code>node-cron</code> otomasyonu.
          </p>
        </div>

        <div className="anx-controls">
          <div className="anx-periods" role="tablist" aria-label="Zaman aralığı">
            {PERIODS.map((p) => {
              const active = days === p.days;
              return (
                <button
                  key={p.days}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  className={active ? "is-on" : ""}
                  onClick={() => setDays(p.days)}
                >
                  {active && (
                    <motion.span
                      layoutId="anx-period-pill"
                      className="anx-period-pill"
                      transition={{ type: "spring", stiffness: 420, damping: 32 }}
                    />
                  )}
                  <span>{p.label}</span>
                </button>
              );
            })}
          </div>

          <button
            type="button"
            className="anx-soft-btn"
            onClick={() => handleExportCsv("daily")}
            disabled={exportingDataset === "daily"}
            title="Günlük zaman serisi CSV indir"
          >
            <Download size={14} /> {exportingDataset === "daily" ? "İndiriliyor…" : "CSV"}
          </button>

          <button
            type="button"
            className="anx-primary-btn"
            onClick={() => load(days, { nocache: true })}
            disabled={loading}
            title="Önbelleği atlayarak canlı yenile (R)"
          >
            <RefreshCw size={14} className={loading ? "anx-spin" : ""} /> Canlı Yenile
          </button>
        </div>
      </header>

      {/* Engine, Cache, Sentry & PostHog Status Strip */}
      <div className="anx-engines">
        <div className="anx-engine is-ok">
          <ShieldCheck size={16} />
          <div>
            <strong>Analitik &amp; İstatistik Motoru Aktif</strong>
            <span>
              simple-statistics · dayjs (TR) · prom-client · node-cron · json2csv · isbot
            </span>
          </div>
        </div>

        <div className="anx-engine is-ok">
          <Database size={16} />
          <div>
            <strong>
              RAM Önbellek{" "}
              {data?.cache ? (data.cache.hit ? "· HIT" : "· CANLI") : "Aktif"}
            </strong>
            <span>
              {data?.cache
                ? `İsabet: %${data.cache.hitRatePct} (${data.cache.hits} hit / ${data.cache.misses} miss) · TTL: ${data.cache.ttlSec} sn`
                : "node-cache ağır sorguları RAM'de önbelleğe alır"}
            </span>
          </div>
        </div>

        <div className={`anx-engine ${posthogActive || sentryActive ? "is-ok" : "is-standby"}`}>
          <Activity size={16} />
          <div>
            <strong>
              PostHog: {posthogActive ? "Bağlı" : "Hazır"} · Sentry:{" "}
              {sentryActive ? "Bağlı" : "Hazır"}
            </strong>
            <span>
              {posthogActive || sentryActive
                ? "Bulut gözlemlenebilirlik ve hata izleme aktif."
                : "İsteğe bağlı: .env içine VITE_POSTHOG_KEY / SENTRY_DSN / VITE_SENTRY_DSN eklenebilir."}
            </span>
          </div>
        </div>
      </div>

      {/* Silk Capsule 5-Tab Workspace Rail */}
      <nav className="anx-tabs" role="tablist" aria-label="Analitik sekmeleri">
        {TABS.map(({ id, label, Icon, key }) => {
          const TabIcon = Icon;
          const active = activeTab === id;
          return (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={active}
              className={`anx-tab ${active ? "is-on" : ""}`}
              onClick={() => selectTab(id)}
            >
              {active && (
                <motion.span
                  layoutId="anx-tab-pill"
                  className="anx-tab__pill"
                  transition={{ type: "spring", stiffness: 420, damping: 32 }}
                />
              )}
              <TabIcon size={14.5} />
              <span>{label}</span>
              <kbd className="anx-tab__kbd">{key}</kbd>
            </button>
          );
        })}
      </nav>

      {error && <ErrorMessage message={error} />}

      <PanelBoundary label="Bu sekme" resetKey={activeTab}>
      {activeTab === "overview" &&
        (loading && !data ? (
          <LoadingSpinner message="İstatistiksel analitik verileri hesaplanıyor..." />
        ) : data ? (
          <OverviewStatsTab data={data} />
        ) : null)}

      {activeTab === "content" &&
        (loading && !data ? (
          <LoadingSpinner message="İçerik ve sayfa performansı yükleniyor..." />
        ) : data ? (
          <ContentPerformanceTab
            data={data}
            onExportCsv={handleExportCsv}
            exportingDataset={exportingDataset}
          />
        ) : null)}

      {activeTab === "logs" && (
        <VisitorLogsTab
          days={days}
          onExportCsv={handleExportCsv}
          exportingDataset={exportingDataset}
        />
      )}

      {activeTab === "system" && <SystemHealthTab />}

      {activeTab === "ops" && (
        <AutomationOpsTab
          onExportCsv={handleExportCsv}
          exportingDataset={exportingDataset}
          onCacheFlushed={() => load(days, { nocache: true })}
        />
      )}
      </PanelBoundary>
    </div>
  );
};

export default AdminAnalyticsPage;
