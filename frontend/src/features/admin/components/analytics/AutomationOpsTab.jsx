import { useCallback, useEffect, useMemo, useState } from "react";
import {
  CheckCircle2,
  Clock,
  Database,
  Download,
  Play,
  RefreshCw,
  ShieldAlert,
  Trash2,
} from "lucide-react";
import { ErrorMessage, LoadingSpinner } from "@shared";
import { getPosthogStatus } from "../../../../core/analytics/analyticsClient.js";
import { getSentryClientStatus } from "../../../../core/observability/sentry.js";
import {
  flushAnalyticsCache,
  getCronStatus,
  runCronJob,
} from "../../services/analyticsService.js";
import AdminDataTable from "../common/AdminDataTable.jsx";
import { fmtDur, fmtNum, fmtTime } from "./analyticsFormatters.jsx";

const CSV_DATASETS = [
  { id: "events", title: "Ziyaretçi Olay Logları", desc: "Son dönem ham ziyaret, süre ve web-vitals logları" },
  { id: "pages", title: "Sayfa Performansı", desc: "Rota bazlı görüntüleme, medyan/P95 süre ve kaydırma" },
  { id: "daily", title: "Günlük Zaman Serisi", desc: "Günlük görüntüleme, tekil ziyaretçi ve regresyon trendi" },
  { id: "projects", title: "Projeler Envanteri", desc: "Tüm projelerin kategori, durum, görüntüleme ve beğenileri" },
  { id: "blogs", title: "Blog Yazıları", desc: "Yazıların yayın durumu, görüntüleme ve beğeni metrikleri" },
  { id: "resources", title: "Kütüphane Kaynakları", desc: "Kaynak puanları, görüntüleme, oy ve dış link tıklamaları" },
  { id: "subscribers", title: "Bülten Aboneleri", desc: "Kayıtlı e-posta aboneleri, durum ve kaynak bilgisi" },
];

const AutomationOpsTab = ({ onExportCsv, exportingDataset, onCacheFlushed }) => {
  const [status, setStatus] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [runningJob, setRunningJob] = useState("");
  const [flushing, setFlushing] = useState(false);
  const [notice, setNotice] = useState("");

  const phFront = getPosthogStatus();
  const sentryFront = getSentryClientStatus();

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await getCronStatus();
      setStatus(res);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const handleRunJob = async (jobName, dryRun = false) => {
    setRunningJob(jobName);
    setError("");
    setNotice("");
    try {
      const res = await runCronJob(jobName, { dryRun });
      setStatus((prev) => ({
        ...res.status,
        cache: prev?.cache,
        sentry: prev?.sentry,
      }));
      setNotice((dryRun ? "Deneme (hiçbir şey değişmedi): " : "") + (res?.log?.summary || "Görev başarıyla tamamlandı."));
      onCacheFlushed?.();
    } catch (err) {
      setError(err.message);
    } finally {
      setRunningJob("");
    }
  };

  const handleFlushCache = async () => {
    setFlushing(true);
    setError("");
    setNotice("");
    try {
      const res = await flushAnalyticsCache();
      setStatus((prev) => (prev ? { ...prev, cache: res.cache } : prev));
      setNotice(`RAM önbelleğinden ${res.flushedKeys} anahtar temizlendi.`);
      onCacheFlushed?.();
    } catch (err) {
      setError(err.message);
    } finally {
      setFlushing(false);
    }
  };

  const logColumns = useMemo(
    () => [
      {
        accessorKey: "finishedAt",
        header: "Tarih",
        cell: ({ getValue }) => fmtTime(getValue()),
      },
      {
        accessorKey: "jobName",
        header: "Görev",
        cell: ({ getValue }) => <code>{getValue()}</code>,
      },
      {
        accessorKey: "triggeredBy",
        header: "Tetikleme",
        cell: ({ getValue }) => (
          <span className="anx-tag">{getValue() === "manual" ? "Manuel" : "Cron"}</span>
        ),
      },
      {
        accessorKey: "status",
        header: "Durum",
        cell: ({ getValue }) => (
          <span className={`anx-tag ${getValue() === "success" ? "is-human" : "is-bot"}`}>
            {getValue() === "success" ? "Başarılı" : "Hata"}
          </span>
        ),
      },
      {
        accessorKey: "durationMs",
        header: "Süre",
        cell: ({ getValue }) => `${getValue() || 0} ms`,
      },
      {
        accessorKey: "summary",
        header: "Özet",
      },
    ],
    [],
  );

  const rollupColumns = useMemo(
    () => [
      { accessorKey: "date", header: "Tarih (TR)", cell: ({ getValue }) => <code>{getValue()}</code> },
      { accessorKey: "views", header: "Görüntüleme", cell: ({ getValue }) => <strong>{fmtNum(getValue())}</strong> },
      { accessorKey: "uniqueVisitors", header: "Tekil", cell: ({ getValue }) => fmtNum(getValue()) },
      { accessorKey: "sessions", header: "Oturum", cell: ({ getValue }) => fmtNum(getValue()) },
      { accessorKey: "medianDurationSec", header: "Medyan Süre", cell: ({ getValue }) => fmtDur(getValue()) },
      { accessorKey: "p95DurationSec", header: "P95 Süre", cell: ({ getValue }) => fmtDur(getValue()) },
      { accessorKey: "bounceRate", header: "Hemen Çıkma", cell: ({ getValue }) => `%${getValue()}` },
      { accessorKey: "botHits", header: "Bot", cell: ({ getValue }) => fmtNum(getValue()) },
    ],
    [],
  );

  const cache = status?.cache || {};

  return (
    <>
      {error && <ErrorMessage message={error} />}
      {notice && (
        <div className="anx-notice">
          <CheckCircle2 size={15} />
          <span>{notice}</span>
        </div>
      )}

      {loading && !status ? (
        <LoadingSpinner message="Otomasyon ve önbellek durumu yükleniyor..." />
      ) : status ? (
        <>
          {/* Scheduled Cron Jobs (node-cron) */}
          <section className="anx-panel">
            <header className="anx-panel__head anx-panel__head--split">
              <div>
                <h2><Clock size={16} /> Zamanlanmış Görevler (<code>node-cron</code>)</h2>
                <p>
                  Zaman dilimi: <strong>{status.timezone}</strong> · Saklama süresi:{" "}
                  <strong>{status.retentionDays} gün</strong> · Özetlenen gün:{" "}
                  <strong>{fmtNum(status.rollupDaysStored)}</strong>
                </p>
              </div>
              <button
                type="button"
                className="admin-btn admin-btn--secondary"
                onClick={load}
                disabled={loading}
              >
                <RefreshCw size={13} className={loading ? "anx-spin" : ""} /> Yenile
              </button>
            </header>

            <div className="anx-cron-grid">
              {(status.jobs || []).map((job) => (
                <article key={job.name} className="anx-cron-card">
                  <div className="anx-cron-card__top">
                    <div>
                      <strong>{job.label}</strong>
                      <span className="anx-cron-card__sched">
                        <code>{job.schedule}</code> · {job.scheduleText}
                      </span>
                    </div>
                    <span
                      className={`anx-tag ${
                        job.lastStatus === "success"
                          ? "is-human"
                          : job.lastStatus === "error"
                            ? "is-bot"
                            : ""
                      }`}
                    >
                      {job.isRunning
                        ? "Çalışıyor..."
                        : job.lastStatus === "success"
                          ? "Hazır"
                          : job.lastStatus === "error"
                            ? "Hata"
                            : "Beklemede"}
                    </span>
                  </div>
                  <p className="anx-cron-card__desc">{job.description}</p>
                  <div className="anx-cron-card__meta">
                    <small>
                      Son çalışma: <strong>{fmtTime(job.lastRunAt)}</strong>
                      {job.lastDurationMs ? ` (${job.lastDurationMs} ms)` : ""}
                    </small>
                    <small className="anx-cron-card__summary">{job.lastSummary}</small>
                  </div>
                  <button type="button" className="admin-btn admin-btn--secondary" onClick={() => handleRunJob(job.name, true)} disabled={Boolean(runningJob) || job.isRunning}>Dene</button>
                  <button
                    type="button"
                    className="admin-btn admin-btn--secondary"
                    onClick={() => handleRunJob(job.name)}
                    disabled={Boolean(runningJob) || job.isRunning}
                  >
                    <Play size={13} />{" "}
                    {runningJob === job.name ? "Çalıştırılıyor..." : "Şimdi Çalıştır"}
                  </button>
                </article>
              ))}
            </div>
          </section>

          {/* RAM Cache Control (node-cache) + Sentry / PostHog Status */}
          <div className="anx-grid-2">
            <section className="anx-panel">
              <header className="anx-panel__head anx-panel__head--split">
                <div>
                  <h2><Database size={16} /> RAM Önbellek (<code>node-cache</code>)</h2>
                  <p>Ağır analitik sorgularını RAM&apos;de tutarak MongoDB kotasını korur</p>
                </div>
                <button
                  type="button"
                  className="admin-btn admin-btn--secondary"
                  onClick={handleFlushCache}
                  disabled={flushing}
                >
                  <Trash2 size={13} /> {flushing ? "Temizleniyor..." : "Önbelleği Temizle"}
                </button>
              </header>
              <div className="anx-stat-grid">
                <div className="anx-stat-box">
                  <span>Aktif Anahtar</span>
                  <strong>{fmtNum(cache.keys)}</strong>
                  <small>TTL: {cache.ttlSec || 60} sn</small>
                </div>
                <div className="anx-stat-box is-highlight">
                  <span>İsabet Oranı</span>
                  <strong>%{cache.hitRatePct ?? 0}</strong>
                  <small>
                    Hit: {fmtNum(cache.hits)} · Miss: {fmtNum(cache.misses)}
                  </small>
                </div>
              </div>
            </section>

            <section className="anx-panel">
              <header className="anx-panel__head">
                <h2><ShieldAlert size={16} /> Hata &amp; Telemetri Entegrasyonları</h2>
                <p>Opsiyonel bulut gözlemlenebilirlik anahtarlarının anlık durumu</p>
              </header>
              <ul className="anx-diag-list">
                <li>
                  <span>Sentry Backend (<code>@sentry/node</code>)</span>
                  <strong className={status.sentry?.configured ? "is-ok" : "is-wait"}>
                    {status.sentry?.configured ? "Bağlı" : "SENTRY_DSN bekliyor"}
                  </strong>
                </li>
                <li>
                  <span>Sentry Frontend (<code>@sentry/react</code>)</span>
                  <strong className={sentryFront.configured ? "is-ok" : "is-wait"}>
                    {sentryFront.configured ? "Bağlı" : "VITE_SENTRY_DSN bekliyor"}
                  </strong>
                </li>
                <li>
                  <span>PostHog Frontend (<code>posthog-js</code>)</span>
                  <strong className={phFront.frontendConfigured ? "is-ok" : "is-wait"}>
                    {phFront.frontendConfigured ? "Bağlı" : "VITE_POSTHOG_KEY bekliyor"}
                  </strong>
                </li>
                <li>
                  <span>Haftalık Özet Webhook</span>
                  <strong className={status.webhookConfigured ? "is-ok" : "is-wait"}>
                    {status.webhookConfigured ? "Bağlı" : "WEEKLY_DIGEST_WEBHOOK_URL bekliyor"}
                  </strong>
                </li>
              </ul>
            </section>
          </div>

          {/* CSV Report Center (@json2csv/plainjs) */}
          <section className="anx-panel">
            <header className="anx-panel__head">
              <h2><Download size={16} /> Tek Tıkla CSV Rapor Merkezi (<code>@json2csv/plainjs</code>)</h2>
              <p>Excel uyumlu UTF-8 (BOM) Türkçe karakter destekli dışa aktarım</p>
            </header>
            <div className="anx-csv-grid">
              {CSV_DATASETS.map((ds) => (
                <div key={ds.id} className="anx-csv-card">
                  <div>
                    <strong>{ds.title}</strong>
                    <p>{ds.desc}</p>
                  </div>
                  <button
                    type="button"
                    className="admin-btn admin-btn--secondary"
                    onClick={() => onExportCsv(ds.id)}
                    disabled={exportingDataset === ds.id}
                  >
                    <Download size={13} />{" "}
                    {exportingDataset === ds.id ? "İndiriliyor..." : "CSV"}
                  </button>
                </div>
              ))}
            </div>
          </section>

          {/* Daily Rollup Table (AnalyticsDailySummary) */}
          <section className="anx-panel">
            <header className="anx-panel__head">
              <h2>Günlük Özet Arşivi (<code>AnalyticsDailySummary</code>)</h2>
              <p>
                Gece 00:05 cron göreviyle oluşturulan kalıcı günlük istatistik özetleri
              </p>
            </header>
            <AdminDataTable
              data={status.latestRollups || []}
              columns={rollupColumns}
              searchPlaceholder="Tarihe göre ara (YYYY-MM-DD)..."
              defaultPageSize={10}
              compact
              emptyText='Henüz günlük özet oluşturulmadı. Yukarıdan "Günlük Özet Agregasyonu → Şimdi Çalıştır" ile hemen üretebilirsin.'
            />
          </section>

          {/* Cron Execution History */}
          <section className="anx-panel">
            <header className="anx-panel__head">
              <h2>Cron Çalışma Geçmişi</h2>
            </header>
            <AdminDataTable
              data={status.recentLogs || []}
              columns={logColumns}
              searchPlaceholder="Görev veya özet ara..."
              facets={[
                { columnId: "jobName", label: "Görev" },
                { columnId: "status", label: "Durum" },
              ]}
              defaultPageSize={10}
              compact
              emptyText="Henüz zamanlanmış görev kaydı yok."
            />
          </section>
        </>
      ) : null}
    </>
  );
};

export default AutomationOpsTab;
