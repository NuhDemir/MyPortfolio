import { useCallback, useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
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
} from "lucide-react";
import { ErrorMessage, LoadingSpinner } from "@shared";
import { getPosthogStatus } from "../../../core/analytics/analyticsClient.js";
import { getSentryClientStatus } from "../../../core/observability/sentry.jsx";
import {
  downloadAnalyticsCsv,
  getAnalyticsOverview,
} from "../services/analyticsService.js";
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
  { id: "overview", label: "Genel Bakış & İstatistik", Icon: BarChart3 },
  { id: "content", label: "İçerik & Sayfalar", Icon: FileSpreadsheet },
  { id: "logs", label: "Ziyaretçi Logları", Icon: ListFilter },
  { id: "system", label: "Sunucu & Teknik", Icon: Server },
  { id: "ops", label: "Otomasyon & Raporlar", Icon: Clock },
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

  const selectTab = (tabId) => {
    setActiveTab(tabId);
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev);
      if (tabId === "overview") next.delete("tab");
      else next.set("tab", tabId);
      return next;
    }, { replace: true });
  };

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
    <div className="admin-management-page anx">
      <header className="anx-head">
        <div>
          <h1>Analitik, İstatistik &amp; Sistem Kontrolü</h1>
          <p className="anx-sub">
            <code>simple-statistics</code> medyan/P95/regresyon motoru, <code>dayjs</code> dönem
            karşılaştırması, <code>prom-client</code> sunucu metrikleri, <code>node-cron</code>{" "}
            otomasyonu ve <code>@tanstack/react-table</code> veri gezgini.
          </p>
        </div>

        <div className="anx-controls">
          <div className="anx-periods" role="tablist" aria-label="Zaman aralığı">
            {PERIODS.map((p) => (
              <button
                key={p.days}
                type="button"
                role="tab"
                aria-selected={days === p.days}
                className={days === p.days ? "is-on" : ""}
                onClick={() => setDays(p.days)}
              >
                {p.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            className="admin-btn admin-btn--secondary"
            onClick={() => handleExportCsv("daily")}
            disabled={exportingDataset === "daily"}
            title="Günlük zaman serisi CSV indir"
          >
            <Download size={14} /> {exportingDataset === "daily" ? "İndiriliyor..." : "CSV"}
          </button>

          <button
            type="button"
            className="admin-btn admin-btn--secondary"
            onClick={() => load(days, { nocache: true })}
            disabled={loading}
            title="Önbelleği atlayarak canlı yenile"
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

      {/* 5-Tab Workspace Navigation */}
      <nav className="anx-tabs" role="tablist" aria-label="Analitik sekmeleri">
        {TABS.map(({ id, label, Icon }) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={activeTab === id}
            className={`anx-tab ${activeTab === id ? "is-on" : ""}`}
            onClick={() => selectTab(id)}
          >
            <Icon size={15} />
            <span>{label}</span>
          </button>
        ))}
      </nav>

      {error && <ErrorMessage message={error} />}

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
    </div>
  );
};

export default AdminAnalyticsPage;
