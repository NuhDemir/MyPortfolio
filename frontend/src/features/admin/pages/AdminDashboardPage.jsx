import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  Activity,
  ArrowRight,
  Clock,
  Download,
  Eye,
  HardDrive,
  Radio,
  Server,
  Users,
} from "lucide-react";
import { ErrorMessage, LoadingSpinner } from "@shared";
import { adminPath } from "../../../core/routing/adminPaths.js";
import { useDashboardData } from "../hooks/useDashboardData.js";
import {
  downloadAnalyticsCsv,
  getAnalyticsOverview,
  getSystemMetrics,
} from "../services/analyticsService.js";
import { DeltaBadge, fmtDur, fmtNum } from "../components/analytics/analyticsFormatters.jsx";
import DashboardHero from "../components/dashboard/DashboardHero.jsx";
import StatCards from "../components/dashboard/StatCards.jsx";
import ActivityFeed from "../components/dashboard/ActivityFeed.jsx";
import ContentChart from "../components/dashboard/ContentChart.jsx";
import QuickSummary from "../components/dashboard/QuickSummary.jsx";
import "../styles/dashboard.css";
import "../styles/analytics.css";

const AdminDashboardPage = () => {
  const { stats, activity, loading, error, distribution, summaryLines } = useDashboardData();
  const [telemetry, setTelemetry] = useState(null);
  const [sysHealth, setSysHealth] = useState(null);
  const [exporting, setExporting] = useState(false);

  useEffect(() => {
    let alive = true;
    Promise.all([
      getAnalyticsOverview(7).catch(() => null),
      getSystemMetrics().catch(() => null),
    ]).then(([ov, sys]) => {
      if (!alive) return;
      if (ov) setTelemetry(ov);
      if (sys) setSysHealth(sys);
    });
    return () => {
      alive = false;
    };
  }, []);

  const handleQuickCsv = async () => {
    setExporting(true);
    try {
      await downloadAnalyticsCsv({ dataset: "daily", days: 30 });
    } catch {
      /* ignore */
    } finally {
      setExporting(false);
    }
  };

  if (loading) {
    return (
      <div className="db-page">
        <LoadingSpinner message="İstatistikler yükleniyor..." />
      </div>
    );
  }

  if (error) {
    return (
      <div className="db-page">
        <ErrorMessage title="Hata" message={error} />
      </div>
    );
  }

  const kpis = telemetry?.kpis;
  const cmp = telemetry?.comparisons;

  return (
    <div className="db-page">
      <DashboardHero stats={stats} />
      <StatCards stats={stats} />

      <section
        className="anx-panel"
        style={{
          display: "flex",
          flexWrap: "wrap",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 16,
        }}
      >
        <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 18 }}>
          <div style={{ display: "inline-flex", alignItems: "center", gap: 8, fontWeight: 650 }}>
            <Activity size={17} /> Son 7 Gün Telemetri
          </div>
          <span style={{ display: "inline-flex", alignItems: "center", gap: 6, fontSize: 13.5 }}>
            <Radio size={14} style={{ color: "#16a34a" }} />{" "}
            <strong>{fmtNum(kpis?.liveVisitors)}</strong> canlı
          </span>
          <span style={{ display: "inline-flex", alignItems: "center", gap: 6, fontSize: 13.5 }}>
            <Eye size={14} /> <strong>{fmtNum(kpis?.pageviews)}</strong> görüntüleme
            <DeltaBadge comparison={cmp?.pageviews} />
          </span>
          <span style={{ display: "inline-flex", alignItems: "center", gap: 6, fontSize: 13.5 }}>
            <Users size={14} /> <strong>{fmtNum(kpis?.uniqueVisitors)}</strong> tekil
          </span>
          <span style={{ display: "inline-flex", alignItems: "center", gap: 6, fontSize: 13.5 }}>
            <Clock size={14} /> Medyan: <strong>{fmtDur(kpis?.medianDurationSec)}</strong>
          </span>
          {sysHealth?.process && (
            <span style={{ display: "inline-flex", alignItems: "center", gap: 6, fontSize: 13 }}>
              <HardDrive size={14} /> RAM: <strong>{sysHealth.process.rssMb} MB</strong> · Hata:{" "}
              <strong>%{sysHealth.http?.errorRate ?? 0}</strong>
            </span>
          )}
        </div>

        <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
          <button
            type="button"
            className="admin-btn admin-btn--secondary"
            onClick={handleQuickCsv}
            disabled={exporting}
          >
            <Download size={14} /> {exporting ? "Hazırlanıyor..." : "30g CSV"}
          </button>
          <Link
            to={`${adminPath("analytics")}?tab=system`}
            className="admin-btn admin-btn--secondary"
            style={{ textDecoration: "none" }}
          >
            <Server size={14} /> Sunucu Sağlığı
          </Link>
          <Link
            to={adminPath("analytics")}
            className="admin-btn admin-btn--secondary"
            style={{ textDecoration: "none" }}
          >
            Analitik &amp; İstatistik <ArrowRight size={14} />
          </Link>
        </div>
      </section>

      <div className="db-grid">
        <ActivityFeed activity={activity} />
        <div className="db-grid__aside">
          <ContentChart distribution={distribution} />
          <QuickSummary summaryLines={summaryLines} />
        </div>
      </div>
    </div>
  );
};

export default AdminDashboardPage;
