import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
 
import { motion, useReducedMotion } from "motion/react";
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
import { Area, AreaChart, ResponsiveContainer, Tooltip, XAxis } from "recharts";
import { ErrorMessage, LoadingSpinner } from "@shared";
import { adminPath } from "../../../core/routing/adminPaths.js";
import { useDashboardData } from "../hooks/useDashboardData.js";
import {
  downloadAnalyticsCsv,
  getAnalyticsOverview,
  getSystemMetrics,
} from "../services/analyticsService.js";
import { DeltaBadge, fmtDur, fmtNum, fmtUptime } from "../components/analytics/analyticsFormatters.jsx";
import DashboardHero from "../components/dashboard/DashboardHero.jsx";
import StatCards from "../components/dashboard/StatCards.jsx";
import ActivityFeed from "../components/dashboard/ActivityFeed.jsx";
import ContentChart from "../components/dashboard/ContentChart.jsx";
import QuickSummary from "../components/dashboard/QuickSummary.jsx";
import { EASE_OUT } from "@shared/editorial/motionTokens.js";
import PanelBoundary from "../components/common/PanelBoundary.jsx";
import { useOps } from "../components/common/QueryPanel.jsx";
import "../styles/dashboard.css";
import "../styles/analytics.css";

/** Sistem denetimlerinden geçmeyen varsa neyle ilgilenmek gerektiğini söyler. */
const HealthLink = () => {
  const { data } = useOps("health-score");
  if (!data) return null;
  const failing = data.checks.filter((check) => !check.ok);
  return (
    <Link to={adminPath("ops")} className="db-soft-btn" style={{ justifySelf: "start" }}>
      <Server size={13.5} /> Sistem sağlığı {data.score}/100{failing.length > 0 && ` · ${failing.slice(0, 2).map((check) => check.label).join(", ")}${failing.length > 2 ? ` ve ${failing.length - 2} konu daha` : ""}`}
    </Link>
  );
};

const AdminDashboardPage = () => {
  const reduced = Boolean(useReducedMotion());
  const { stats, activity, loading, error, distribution, summaryLines } = useDashboardData();
  const [telemetry, setTelemetry] = useState(null);
  const [sysHealth, setSysHealth] = useState(null);
  const [refreshing, setRefreshing] = useState(false);
  const [exporting, setExporting] = useState(false);

  const loadPulse = useCallback(async ({ nocache = false } = {}) => {
    setRefreshing(true);
    try {
      const [ov, sys] = await Promise.all([
        getAnalyticsOverview(7, { nocache }).catch(() => null),
        getSystemMetrics().catch(() => null),
      ]);
      if (ov) setTelemetry(ov);
      if (sys) setSysHealth(sys);
    } finally {
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadPulse();
  }, [loadPulse]);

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
        <LoadingSpinner message="Stüdyo verileri hazırlanıyor..." />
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
  const daily = telemetry?.dailySeries || [];

  return (
    <div className="db-page">
      <DashboardHero stats={stats} onRefresh={() => loadPulse({ nocache: true })} refreshing={refreshing} />
      <PanelBoundary label="Sayaçlar"><StatCards stats={stats} /></PanelBoundary>
      <HealthLink />

      {/* Editorial 7-Day Telemetry & Server Pulse Ribbon */}
      <motion.section
        className="db-pulse"
        initial={reduced ? { opacity: 0 } : { opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.45, delay: 0.14, ease: EASE_OUT }}
      >
        <div className="db-pulse__main">
          <div className="db-pulse__head">
            <div>
              <span className="db-eyebrow"><Activity size={11} /> SON 7 GÜN CANLI TELEMETRİ</span>
              <h2>Ziyaretçi Nabzı &amp; Sunucu Sağlığı</h2>
            </div>
            <div className="db-pulse__actions">
              <button type="button" className="db-soft-btn" onClick={handleQuickCsv} disabled={exporting}>
                <Download size={13.5} /> {exporting ? "Hazırlanıyor…" : "30g CSV"}
              </button>
              <Link to={`${adminPath("analytics")}?tab=system`} className="db-soft-btn">
                <Server size={13.5} /> Sunucu
              </Link>
              <Link to={adminPath("analytics")} className="db-primary-btn">
                Analitik <ArrowRight size={13.5} />
              </Link>
            </div>
          </div>

          <div className="db-pulse__metrics">
            <div className="db-pulse__stat is-live">
              <span><Radio size={13} /> Canlı (5 dk)</span>
              <strong>{fmtNum(kpis?.liveVisitors)}</strong>
            </div>
            <div className="db-pulse__stat">
              <span><Eye size={13} /> Görüntüleme</span>
              <div className="db-pulse__val-row">
                <strong>{fmtNum(kpis?.pageviews)}</strong>
                <DeltaBadge comparison={cmp?.pageviews} />
              </div>
            </div>
            <div className="db-pulse__stat">
              <span><Users size={13} /> Tekil Ziyaretçi</span>
              <div className="db-pulse__val-row">
                <strong>{fmtNum(kpis?.uniqueVisitors)}</strong>
                <DeltaBadge comparison={cmp?.uniqueVisitors} />
              </div>
            </div>
            <div className="db-pulse__stat">
              <span><Clock size={13} /> Medyan Kalış</span>
              <strong>{fmtDur(kpis?.medianDurationSec)}</strong>
            </div>
            {sysHealth?.process && (
              <div className="db-pulse__stat">
                <span><HardDrive size={13} /> RAM · Hata</span>
                <strong>
                  {sysHealth.process.rssMb} MB <em>· %{sysHealth.http?.errorRate ?? 0}</em>
                </strong>
                {sysHealth.process.uptimeSec != null && (
                  <small>Uptime: {fmtUptime(sysHealth.process.uptimeSec)}</small>
                )}
              </div>
            )}
          </div>
        </div>

        <div className="db-pulse__spark">
          <span className="db-eyebrow">7 Günlük Akış</span>
          <div className="db-pulse__spark-box">
            <ResponsiveContainer width="100%" height={116}>
              <AreaChart data={daily} margin={{ top: 8, right: 6, left: 6, bottom: 0 }}>
                <defs>
                  <linearGradient id="dbSparkGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#ff7a45" stopOpacity={0.4} />
                    <stop offset="95%" stopColor="#ff7a45" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <XAxis dataKey="label" tick={{ fontSize: 10, fill: "var(--adm-ink-2)" }} axisLine={false} tickLine={false} />
                <Tooltip
                  contentStyle={{
                    background: "var(--adm-surface, #f7f5f1)",
                    border: "1px solid var(--adm-line)",
                    borderRadius: 10,
                    fontSize: 12,
                  }}
                />
                <Area type="monotone" dataKey="views" name="Görüntüleme" stroke="#ff7a45" strokeWidth={2.2} fill="url(#dbSparkGrad)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>
      </motion.section>

      <div className="db-grid">
        <PanelBoundary label="Son hareketler"><ActivityFeed activity={activity} /></PanelBoundary>
        <div className="db-grid__aside">
          <PanelBoundary label="İçerik grafiği"><ContentChart distribution={distribution} /></PanelBoundary>
          <PanelBoundary label="Özet"><QuickSummary summaryLines={summaryLines} /></PanelBoundary>
        </div>
      </div>
    </div>
  );
};

export default AdminDashboardPage;
