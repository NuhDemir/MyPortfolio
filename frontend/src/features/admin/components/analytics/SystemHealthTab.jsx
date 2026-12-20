import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Activity,
  AlertTriangle,
  Cpu,
  ExternalLink,
  HardDrive,
  Radio,
  RefreshCw,
  Server,
  ShieldCheck,
  Terminal,
  Timer,
} from "lucide-react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { ErrorMessage, LoadingSpinner } from "@shared";
import {
  getPrometheusMetricsText,
  getStatusMonitorUrl,
  getSystemMetrics,
  getOptimizationSnapshot,
} from "../../services/analyticsService.js";
import AdminDataTable from "../common/AdminDataTable.jsx";
import { fmtNum, fmtTime, fmtUptime } from "./analyticsFormatters.jsx";

const TOOLTIP_STYLE = {
  background: "var(--ds-surface)",
  border: "1px solid var(--ds-border-soft)",
  borderRadius: 10,
  fontSize: 12.5,
};

const SystemHealthTab = () => {
  const [sys, setSys] = useState(null);
  const [optimization, setOptimization] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [livePoll, setLivePoll] = useState(true);
  const [promText, setPromText] = useState("");
  const [showProm, setShowProm] = useState(false);
  const [loadingProm, setLoadingProm] = useState(false);

  const load = useCallback(async ({ silent = false } = {}) => {
    if (!silent) setLoading(true);
    setError("");
    try {
      const [res, optimizationRes] = await Promise.all([
        getSystemMetrics(),
        getOptimizationSnapshot(),
      ]);
      setSys(res);
      setOptimization(optimizationRes);
    } catch (err) {
      setError(err.message);
    } finally {
      if (!silent) setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (!livePoll) return undefined;
    const id = window.setInterval(() => {
      load({ silent: true });
    }, 5000);
    return () => window.clearInterval(id);
  }, [livePoll, load]);

  const togglePrometheus = async () => {
    if (showProm) {
      setShowProm(false);
      return;
    }
    setLoadingProm(true);
    try {
      const txt = await getPrometheusMetricsText();
      setPromText(typeof txt === "string" ? txt : String(txt));
      setShowProm(true);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoadingProm(false);
    }
  };

  const endpointColumns = useMemo(
    () => [
      {
        accessorKey: "method",
        header: "Metot",
        cell: ({ getValue }) => {
          const m = getValue();
          return <span className={`anx-method is-${m.toLowerCase()}`}>{m}</span>;
        },
      },
      {
        accessorKey: "route",
        header: "Endpoint",
        cell: ({ getValue }) => <code>{getValue()}</code>,
      },
      {
        accessorKey: "count",
        header: "İstek",
        cell: ({ getValue }) => <strong>{fmtNum(getValue())}</strong>,
      },
      {
        accessorKey: "medianMs",
        header: "Medyan",
        cell: ({ getValue }) => `${getValue()} ms`,
      },
      {
        accessorKey: "p95Ms",
        header: "P95",
        cell: ({ getValue }) => (
          <strong className={getValue() > 400 ? "anx-warn-text" : ""}>{getValue()} ms</strong>
        ),
      },
      {
        accessorKey: "p99Ms",
        header: "P99",
        cell: ({ getValue }) => `${getValue()} ms`,
      },
      {
        accessorKey: "errorRate",
        header: "Hata %",
        cell: ({ getValue }) => (
          <span className={getValue() > 5 ? "anx-err-text" : ""}>%{getValue()}</span>
        ),
      },
      {
        accessorKey: "lastStatus",
        header: "Son Kod",
        cell: ({ getValue }) => <code>{getValue()}</code>,
      },
    ],
    [],
  );

  const proc = sys?.process || {};
  const http = sys?.http || {};
  const recentErrors = sys?.sentry?.recentErrors || [];

  return (
    <>
      <div className="anx-subbar">
        <div className="anx-subbar__left">
          <button
            type="button"
            className={`anx-toggle ${livePoll ? "is-on" : ""}`}
            onClick={() => setLivePoll((v) => !v)}
          >
            <Radio size={13} /> {livePoll ? "Canlı İzleme (5 sn)" : "Canlı İzleme Durduruldu"}
          </button>
          <button
            type="button"
            className="admin-btn admin-btn--secondary"
            onClick={() => load()}
            disabled={loading}
          >
            <RefreshCw size={13} className={loading ? "anx-spin" : ""} /> Şimdi Ölç
          </button>
        </div>
        <div className="anx-subbar__right">
          <button
            type="button"
            className="admin-btn admin-btn--secondary"
            onClick={togglePrometheus}
            disabled={loadingProm}
          >
            <Terminal size={13} />{" "}
            {showProm ? "Prometheus Gizle" : "Prometheus /metrics"}
          </button>
          <a
            href={getStatusMonitorUrl()}
            target="_blank"
            rel="noopener noreferrer"
            className="admin-btn admin-btn--primary"
            style={{ textDecoration: "none" }}
          >
            <ExternalLink size={13} /> Canlı Status Monitor
          </a>
        </div>
      </div>

      {error && <ErrorMessage message={error} />}

      {loading && !sys ? (
        <LoadingSpinner message="Sunucu teknik metrikleri okunuyor..." />
      ) : sys ? (
        <>
          {/* 6 Server Technical KPIs */}
          <section className="anx-kpis">
            <article className="anx-kpi">
              <div className="anx-kpi__top">
                <span>RAM (RSS / Heap)</span>
                <HardDrive size={16} />
              </div>
              <strong>{proc.rssMb} MB</strong>
              <small>
                Heap: {proc.heapUsedMb}/{proc.heapTotalMb} MB (%{proc.heapUsagePct})
              </small>
            </article>

            <article className="anx-kpi">
              <div className="anx-kpi__top">
                <span>CPU &amp; Çekirdek</span>
                <Cpu size={16} />
              </div>
              <strong>%{proc.cpuPct}</strong>
              <small>
                {proc.cpus} CPU · {proc.platform}
              </small>
            </article>

            <article className="anx-kpi">
              <div className="anx-kpi__top">
                <span>Event Loop Gecikme</span>
                <Timer size={16} />
              </div>
              <strong>{proc.eventLoopMeanMs} ms</strong>
              <small>P99 gecikme: {proc.eventLoopP99Ms} ms</small>
            </article>

            <article className="anx-kpi">
              <div className="anx-kpi__top">
                <span>HTTP Toplam İstek</span>
                <Activity size={16} />
              </div>
              <strong>{fmtNum(http.total)}</strong>
              <small>
                2xx: {fmtNum(http.status2xx)} · 3xx: {fmtNum(http.status3xx)}
              </small>
            </article>

            <article className="anx-kpi">
              <div className="anx-kpi__top">
                <span>4xx / 5xx Hata Oranı</span>
                <AlertTriangle size={16} />
              </div>
              <strong className={http.errorRate > 5 ? "anx-err-text" : ""}>
                %{http.errorRate}
              </strong>
              <small>
                4xx: {fmtNum(http.status4xx)} · 5xx: {fmtNum(http.status5xx)}
              </small>
            </article>

            <article className="anx-kpi">
              <div className="anx-kpi__top">
                <span>Çalışma Süresi</span>
                <Server size={16} />
              </div>
              <strong>{fmtUptime(proc.uptimeSec)}</strong>
              <small>
                Node {proc.nodeVersion} · PID {proc.pid}
              </small>
            </article>
          </section>

          {showProm && (
            <section className="anx-panel">
              <header className="anx-panel__head">
                <h2>Ham Prometheus Metrik Çıktısı (<code>prom-client</code>)</h2>
              </header>
              <pre className="anx-code-box">{promText}</pre>
            </section>
          )}

          {/* Live Memory / Event Loop + HTTP Status Breakdown */}
          <div className="anx-grid-2">
            <section className="anx-panel">
              <header className="anx-panel__head">
                <h2>Anlık Bellek Kullanımı (RSS &amp; Heap MB)</h2>
                <p>10 saniyelik periyotlarla canlı sunucu bellek profili</p>
              </header>
              <div className="anx-chart-box anx-chart-box--sm">
                <ResponsiveContainer width="100%" height={230}>
                  <AreaChart data={sys.series || []} margin={{ top: 8, right: 12, left: -10, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(128,128,128,0.15)" />
                    <XAxis dataKey="label" tick={{ fontSize: 10.5 }} />
                    <YAxis tick={{ fontSize: 10.5 }} />
                    <Tooltip contentStyle={TOOLTIP_STYLE} />
                    <Legend wrapperStyle={{ fontSize: 12 }} />
                    <Area
                      type="monotone"
                      dataKey="rssMb"
                      name="RSS (MB)"
                      stroke="#2563eb"
                      fill="rgba(37, 99, 235, 0.16)"
                      strokeWidth={2}
                    />
                    <Area
                      type="monotone"
                      dataKey="heapUsedMb"
                      name="Heap Used (MB)"
                      stroke="#16a34a"
                      fill="rgba(22, 163, 74, 0.16)"
                      strokeWidth={2}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </section>

            <section className="anx-panel">
              <header className="anx-panel__head">
                <h2>HTTP Durum Kodu Dağılımı</h2>
                <p>Başarılı yanıtlar ve 4xx/5xx hata dengesi</p>
              </header>
              <div className="anx-chart-box anx-chart-box--sm">
                <ResponsiveContainer width="100%" height={230}>
                  <BarChart
                    data={http.statusBreakdown || []}
                    margin={{ top: 8, right: 12, left: -12, bottom: 0 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(128,128,128,0.15)" />
                    <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                    <Tooltip contentStyle={TOOLTIP_STYLE} />
                    <Bar dataKey="count" name="İstek" radius={[6, 6, 0, 0]}>
                      {(http.statusBreakdown || []).map((entry) => (
                        <Cell key={entry.code} fill={entry.color} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </section>
          </div>

          {/* Build & Bundle Optimization Studio */}
          <section className="anx-panel">
            <header className="anx-panel__head">
              <h2>Bundle &amp; Kod Bölme Optimizasyonu</h2>
              <p>
                Son Vite üretim çıktısı; gzip boyutu, ağır chunk'lar, paket sürümleri ve kaynak haritası güvenliği.
              </p>
            </header>

            {optimization?.build ? (
              <>
                <div className="anx-kpis">
                  <article className="anx-kpi">
                    <div className="anx-kpi__top"><span>Toplam Chunk</span><Cpu size={16} /></div>
                    <strong>{optimization.build.chunkCount}</strong>
                    <small>JS/CSS üretim çıktısı</small>
                  </article>
                  <article className="anx-kpi">
                    <div className="anx-kpi__top"><span>Ham / Gzip</span><HardDrive size={16} /></div>
                    <strong>{optimization.build.totalGzipKb} KB</strong>
                    <small>{optimization.build.totalRawKb} KB ham çıktı</small>
                  </article>
                  <article className="anx-kpi">
                    <div className="anx-kpi__top"><span>Entry Gzip</span><Activity size={16} /></div>
                    <strong>{optimization.build.entryGzipKb} KB</strong>
                    <small>Bütçe: {optimization.budgets.entryGzipKb} KB</small>
                  </article>
                  <article className="anx-kpi">
                    <div className="anx-kpi__top"><span>Source Map</span><ShieldCheck size={16} /></div>
                    <strong>{optimization.runtimeChecks.hiddenSourceMaps ? "Hidden" : "Açık"}</strong>
                    <small>Sentry üretim haritası modu</small>
                  </article>
                </div>

                <div className="anx-grid-two">
                  <section className="anx-panel anx-panel--flush">
                    <header className="anx-panel__head">
                      <h2>En Ağır Chunklar</h2>
                      <p>Gzip boyutu 250 KB üzeri olanlar öncelikli bölme adaylarıdır.</p>
                    </header>
                    <AdminDataTable
                      data={(optimization.build.topChunks || []).map((chunk) => ({
                        file: chunk.file,
                        raw: `${chunk.rawKb} KB`,
                        gzip: `${chunk.gzipKb} KB`,
                        type: chunk.type.toUpperCase(),
                      }))}
                      columns={[
                        { accessorKey: "type", header: "Tür" },
                        { accessorKey: "file", header: "Dosya", cell: ({ getValue }) => <code>{getValue()}</code> },
                        { accessorKey: "raw", header: "Ham" },
                        { accessorKey: "gzip", header: "Gzip", cell: ({ getValue }) => <strong>{getValue()}</strong> },
                      ]}
                      defaultPageSize={8}
                      compact
                      emptyText="Build manifestinde chunk bulunamadı."
                    />
                  </section>

                  <section className="anx-panel anx-panel--flush">
                    <header className="anx-panel__head">
                      <h2>Bölme Önerileri</h2>
                      <p>Gerçek build boyutuna göre otomatik aksiyon sırası.</p>
                    </header>
                    {optimization.splitCandidates?.length ? (
                      <ul className="anx-feed">
                        {optimization.splitCandidates.map((item) => (
                          <li key={item.file}>
                            <span className="anx-feed__ico"><AlertTriangle size={14} /></span>
                            <div className="anx-feed__main">
                              <strong>{item.file}</strong>
                              <span>{item.gzipKb} KB gzip · {item.recommendation}</span>
                            </div>
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p className="anx-empty">Şu an 250 KB gzip üzeri kritik chunk bulunmuyor.</p>
                    )}
                  </section>
                </div>

                {optimization.packageVersions && (
                  <section className="anx-panel">
                    <header className="anx-panel__head">
                      <h2>Kritik Sürüm &amp; Tedarik Zinciri</h2>
                      <p>3D, render, diyagram ve chart motorlarının mevcut sürümleri.</p>
                    </header>
                    <div className="anx-kpis">
                      {Object.entries(optimization.packageVersions).map(([name, version]) => (
                        <article className="anx-kpi" key={name}>
                          <div className="anx-kpi__top"><span>{name}</span></div>
                          <strong><code>{version || "—"}</code></strong>
                        </article>
                      ))}
                    </div>
                  </section>
                )}
              </>
            ) : (
              <p className="anx-empty">Henüz build-metrics.json bulunmadı; frontend `npm run build` çalıştırılmalı.</p>
            )}
          </section>

          {/* API Endpoint Latency Table (@tanstack/react-table + simple-statistics P95/P99) */}
          <section className="anx-panel">
            <header className="anx-panel__head">
              <h2>API Endpoint Gecikme &amp; Hata Performansı</h2>
              <p>
                Her route için <code>prom-client</code> + <code>simple-statistics</code> ile
                hesaplanan Medyan, P95 ve P99 yanıt süreleri (ms).
              </p>
            </header>
            <AdminDataTable
              data={sys.endpoints || []}
              columns={endpointColumns}
              searchPlaceholder="Endpoint veya metot ara (/api/projects)..."
              facets={[{ columnId: "method", label: "Metot" }]}
              defaultPageSize={10}
              compact
              emptyText="Henüz kaydedilen HTTP isteği yok."
            />
          </section>

          {/* Recent Server Errors (Sentry / Local Ring Buffer) */}
          <section className="anx-panel">
            <header className="anx-panel__head">
              <h2>Son Sunucu Hataları (5xx · @sentry/node)</h2>
              <p>
                {sys.sentry?.configured
                  ? "Sentry DSN aktif — tüm 5xx hataları anlık olarak Sentry'ye iletiliyor."
                  : "Sentry DSN beklemede — hatalar yerel tamponda izleniyor (SENTRY_DSN ekleyerek anlık bildirim açabilirsin)."}
              </p>
            </header>
            {recentErrors.length ? (
              <ul className="anx-feed">
                {recentErrors.map((err) => (
                  <li key={err.id}>
                    <span className="anx-feed__ico">
                      <AlertTriangle size={14} style={{ color: "#dc2626" }} />
                    </span>
                    <div className="anx-feed__main">
                      <strong>{err.message}</strong>
                      <span>
                        {err.method} {err.path} · HTTP {err.statusCode}
                        {err.sentToSentry ? " · Sentry'ye iletildi" : " · Yerel kayıt"}
                      </span>
                    </div>
                    <time>{fmtTime(err.timestamp)}</time>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="anx-empty">Harika! Bu oturumda yakalanan 5xx sunucu hatası yok.</p>
            )}
          </section>
        </>
      ) : null}
    </>
  );
};

export default SystemHealthTab;
