import {
  Bot,
  Clock,
  Eye,
  Gauge,
  Globe,
  Radio,
  Sigma,
  TrendingUp,
  Users,
} from "lucide-react";
import {
  Area,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ComposedChart,
  Legend,
  Line,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  BarList,
  DEVICE_COLORS,
  DEVICE_LABELS,
  DeltaBadge,
  RATING_LABEL,
  VITAL_INFO,
  fmtDur,
  fmtNum,
} from "./analyticsFormatters.jsx";

const TOOLTIP_STYLE = {
  background: "var(--adm-surface, #f7f5f1)",
  border: "1px solid var(--adm-line, rgba(18,17,16,0.12))",
  borderRadius: 12,
  fontSize: 12.5,
  color: "var(--adm-ink)",
  boxShadow: "0 14px 30px rgba(0, 0, 0, 0.12)",
};

const TREND_LABEL = {
  up: "Yükseliş Eğiliminde",
  down: "Düşüş Eğiliminde",
  flat: "Durağan Seyir",
};

const OverviewStatsTab = ({ data }) => {
  const kpis = data?.kpis || {};
  const cmp = data?.comparisons || {};
  const dwell = data?.statistics?.dwell || {};
  const reg = data?.statistics?.regression || {};
  const temporal = data?.temporal || {};

  const deviceChartData = (data?.devices || []).map((d) => ({
    name: DEVICE_LABELS[d.name] || d.name,
    value: d.count,
  }));

  // Compute max cell intensity for 7x24 heatmap coloring
  const heatmapMax = Math.max(
    1,
    ...(temporal.weeklyHeatmap || []).flatMap((row) => row.hours || [0]),
  );

  return (
    <>
      {/* 6 KPI Cards with Period-over-Period Growth Deltas (dayjs) */}
      <section className="anx-kpis" aria-label="Temel metrikler">
        <article className="anx-kpi anx-kpi--live">
          <div className="anx-kpi__top">
            <span>Canlı (5 dk)</span>
            <Radio size={16} />
          </div>
          <strong>{fmtNum(kpis.liveVisitors)}</strong>
          <small>Anlık aktif ziyaretçi</small>
        </article>

        <article className="anx-kpi">
          <div className="anx-kpi__top">
            <span>Sayfa Görüntüleme</span>
            <Eye size={16} />
          </div>
          <div className="anx-kpi__row">
            <strong>{fmtNum(kpis.pageviews)}</strong>
            <DeltaBadge comparison={cmp.pageviews} />
          </div>
          <small>{fmtNum(kpis.sessions)} oturum · önceki döneme göre</small>
        </article>

        <article className="anx-kpi">
          <div className="anx-kpi__top">
            <span>Tekil Ziyaretçi</span>
            <Users size={16} />
          </div>
          <div className="anx-kpi__row">
            <strong>{fmtNum(kpis.uniqueVisitors)}</strong>
            <DeltaBadge comparison={cmp.uniqueVisitors} />
          </div>
          <small>Günlük anonim hash</small>
        </article>

        <article className="anx-kpi">
          <div className="anx-kpi__top">
            <span>Medyan Kalış Süresi</span>
            <Clock size={16} />
          </div>
          <div className="anx-kpi__row">
            <strong>{fmtDur(kpis.medianDurationSec)}</strong>
            <DeltaBadge comparison={cmp.medianDurationSec} />
          </div>
          <small>
            P95: {fmtDur(kpis.p95DurationSec)} · Kaydırma: %{kpis.avgScrollDepth || 0}
          </small>
        </article>

        <article className="anx-kpi">
          <div className="anx-kpi__top">
            <span>Hemen Çıkma</span>
            <TrendingUp size={16} />
          </div>
          <div className="anx-kpi__row">
            <strong>%{kpis.bounceRate || 0}</strong>
            <DeltaBadge comparison={cmp.bounceRate} />
          </div>
          <small>Tek sayfalık oturum oranı</small>
        </article>

        <article className="anx-kpi">
          <div className="anx-kpi__top">
            <span>Bot Filtresi</span>
            <Bot size={16} />
          </div>
          <div className="anx-kpi__row">
            <strong>{fmtNum(kpis.botHitsFiltered)}</strong>
            <DeltaBadge comparison={cmp.botHitsFiltered} />
          </div>
          <small>isbot ile ayrıştırılan istek</small>
        </article>
      </section>

      {/* Traffic Trend + OLS Linear Regression Trendline */}
      <section className="anx-panel">
        <header className="anx-panel__head anx-panel__head--split">
          <div>
            <h2>Ziyaretçi Trendi &amp; Doğrusal Regresyon (OLS)</h2>
            <p>
              <code>simple-statistics</code> ile günlük trafik eğilimi ve 7 günlük projeksiyon (
              {data?.period?.timezone || "Europe/Istanbul"})
            </p>
          </div>
          <div className="anx-reg-pills">
            <span className={`anx-pill is-${reg.direction || "flat"}`}>
              {TREND_LABEL[reg.direction] || "Durağan"}
            </span>
            <span className="anx-pill">
              Eğim: <strong>{reg.slopePerDay > 0 ? `+${reg.slopePerDay}` : reg.slopePerDay ?? 0}</strong> /gün
            </span>
            <span className="anx-pill">
              R²: <strong>{reg.rSquared ?? 0}</strong>
            </span>
            <span className="anx-pill">
              7g Tahmin: <strong>{fmtNum(reg.projected7dTotal)}</strong> görüntüleme
            </span>
          </div>
        </header>

        <div className="anx-chart-box">
          <ResponsiveContainer width="100%" height={290}>
            <ComposedChart
              data={data?.dailySeries || []}
              margin={{ top: 10, right: 16, left: -10, bottom: 0 }}
            >
              <defs>
                <linearGradient id="anxViews" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#ff7a45" stopOpacity={0.34} />
                  <stop offset="95%" stopColor="#ff7a45" stopOpacity={0} />
                </linearGradient>
                <linearGradient id="anxVisitors" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#2f6f5e" stopOpacity={0.28} />
                  <stop offset="95%" stopColor="#2f6f5e" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--adm-line, rgba(128,128,128,0.16))" />
              <XAxis dataKey="label" tick={{ fontSize: 11, fill: "var(--adm-ink-2)" }} />
              <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: "var(--adm-ink-2)" }} />
              <Tooltip contentStyle={TOOLTIP_STYLE} />
              <Legend wrapperStyle={{ fontSize: 12 }} />
              <Area
                type="monotone"
                dataKey="views"
                name="Görüntüleme"
                stroke="#ff7a45"
                strokeWidth={2.2}
                fillOpacity={1}
                fill="url(#anxViews)"
              />
              <Area
                type="monotone"
                dataKey="visitors"
                name="Tekil Ziyaretçi"
                stroke="#2f6f5e"
                strokeWidth={2}
                fillOpacity={1}
                fill="url(#anxVisitors)"
              />
              <Line
                type="linear"
                dataKey="trendViews"
                name="Regresyon Trendi"
                stroke="#c98a2e"
                strokeWidth={2}
                strokeDasharray="6 4"
                dot={false}
              />
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      </section>

      {/* Dwell Statistical Distribution (simple-statistics) + Hourly Intensity */}
      <div className="anx-grid-2">
        <section className="anx-panel">
          <header className="anx-panel__head">
            <h2><Sigma size={16} /> Kalış Süresi Dağılımı &amp; Aykırı Değer Analizi</h2>
            <p>
              Açık unutulan sekmeleri Tukey IQR (<code>Q3 + 1.5×IQR</code>) eşiğiyle ayıklayan
              gerçek okuma süresi istatistikleri
            </p>
          </header>

          <div className="anx-stat-grid">
            <div className="anx-stat-box is-highlight">
              <span>Medyan (P50)</span>
              <strong>{fmtDur(dwell.medianSec)}</strong>
              <small>En güvenilir merkez değer</small>
            </div>
            <div className="anx-stat-box">
              <span>Kırpılmış Ort.</span>
              <strong>{fmtDur(dwell.trimmedMeanSec)}</strong>
              <small>Aykırılar elendikten sonra</small>
            </div>
            <div className="anx-stat-box">
              <span>Ham Ortalama</span>
              <strong>{fmtDur(dwell.meanSec)}</strong>
              <small>Std. Sapma: ±{fmtDur(dwell.stdDevSec)}</small>
            </div>
            <div className="anx-stat-box">
              <span>P75 / P95</span>
              <strong>
                {fmtDur(dwell.p75Sec)} / {fmtDur(dwell.p95Sec)}
              </strong>
              <small>P99: {fmtDur(dwell.p99Sec)}</small>
            </div>
            <div className="anx-stat-box">
              <span>Çeyrekler Arası (IQR)</span>
              <strong>{fmtDur(dwell.iqrSec)}</strong>
              <small>
                Q1: {fmtDur(dwell.q1Sec)} · Q3: {fmtDur(dwell.q3Sec)}
              </small>
            </div>
            <div className="anx-stat-box">
              <span>Aykırı Sekme</span>
              <strong>{fmtNum(dwell.outlierCount)}</strong>
              <small>
                &gt;{fmtDur(dwell.outlierThresholdSec)} ({fmtNum(dwell.samples)} örnek)
              </small>
            </div>
          </div>
        </section>

        <section className="anx-panel">
          <header className="anx-panel__head anx-panel__head--split">
            <div>
              <h2>Saatlik Yoğunluk ({temporal.timezone || "Europe/Istanbul"})</h2>
              <p>
                Zirve saat: <strong>{temporal.peakHour || "—"}</strong> · En yoğun gün:{" "}
                <strong>{temporal.peakDay || "—"}</strong>
              </p>
            </div>
          </header>
          <div className="anx-chart-box anx-chart-box--sm">
            <ResponsiveContainer width="100%" height={220}>
              <BarChart
                data={temporal.hourlyDistribution || []}
                margin={{ top: 6, right: 6, left: -18, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(128,128,128,0.14)" />
                <XAxis dataKey="label" interval={2} tick={{ fontSize: 10.5 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 10.5 }} />
                <Tooltip contentStyle={TOOLTIP_STYLE} />
                <Bar
                  dataKey="views"
                  name="Görüntüleme"
                  fill="#ff7a45"
                  radius={[6, 6, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>
      </div>

      {/* 7x24 Weekday × Hour Intensity Heatmap */}
      <section className="anx-panel">
        <header className="anx-panel__head">
          <h2>Haftalık Trafik Isı Haritası (Gün × Saat · TR)</h2>
          <p>Hangi gün ve saatlerde ziyaretçilerin en aktif olduğunu tek bakışta gör</p>
        </header>
        <div className="anx-heatmap-wrap">
          <div className="anx-heatmap">
            <div className="anx-heatmap__row anx-heatmap__row--head">
              <span className="anx-heatmap__day" />
              {Array.from({ length: 24 }, (_, h) => (
                <span key={h} className="anx-heatmap__h">
                  {h % 2 === 0 ? String(h).padStart(2, "0") : ""}
                </span>
              ))}
            </div>
            {(temporal.weeklyHeatmap || []).map((row) => (
              <div key={row.dayLabel} className="anx-heatmap__row">
                <span className="anx-heatmap__day">{row.dayLabel}</span>
                {row.hours.map((count, hour) => {
                  const intensity = count > 0 ? Math.max(0.2, count / heatmapMax) : 0;
                  return (
                    <span
                      key={hour}
                      className="anx-heatmap__cell"
                      style={{
                        background:
                          count > 0
                            ? `rgba(255, 122, 69, ${intensity.toFixed(2)})`
                            : "var(--adm-paper, var(--ds-surface-2))",
                      }}
                      title={`${row.dayLabel} ${String(hour).padStart(2, "0")}:00 — ${count} görüntüleme`}
                    />
                  );
                })}
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Core Web Vitals (P75 + Median) */}
      <section className="anx-panel">
        <header className="anx-panel__head">
          <h2><Gauge size={16} /> Core Web Vitals (Gerçek Kullanıcı P75)</h2>
          <p>
            Ziyaretçi tarayıcılarından <code>web-vitals</code> ile toplanan gerçek performans
            ölçümleri
          </p>
        </header>

        <div className="anx-vitals">
          {(data?.webVitals || []).map((v) => {
            const total = Math.max(1, v.good + v.needsImprovement + v.poor);
            return (
              <article key={v.name} className={`anx-vital is-${v.rating}`}>
                <div className="anx-vital__head">
                  <strong>{v.name}</strong>
                  <span className={`anx-vital__badge is-${v.rating}`}>
                    {RATING_LABEL[v.rating] || v.rating}
                  </span>
                </div>
                <p className="anx-vital__desc">{VITAL_INFO[v.name]}</p>
                <div className="anx-vital__val">
                  {v.count > 0 ? `${v.p75}${v.unit ? ` ${v.unit}` : ""}` : "—"}
                </div>
                <div className="anx-vital__dist" aria-label="Dağılım">
                  <span className="is-good" style={{ width: `${(v.good / total) * 100}%` }} />
                  <span
                    className="is-mid"
                    style={{ width: `${(v.needsImprovement / total) * 100}%` }}
                  />
                  <span className="is-poor" style={{ width: `${(v.poor / total) * 100}%` }} />
                </div>
                <small>
                  {v.count > 0
                    ? `${fmtNum(v.count)} ölçüm · Medyan: ${v.median}${v.unit} · İyi: ${v.good}`
                    : "İlk ziyaretlerden sonra dolacak"}
                </small>
              </article>
            );
          })}
        </div>
      </section>

      {/* Devices, Browsers/OS, GeoIP */}
      <div className="anx-grid-3">
        <section className="anx-panel">
          <header className="anx-panel__head">
            <h2>Cihaz Dağılımı</h2>
          </header>
          {deviceChartData.length > 0 ? (
            <div className="anx-pie-wrap">
              <ResponsiveContainer width="100%" height={190}>
                <PieChart>
                  <Pie
                    data={deviceChartData}
                    dataKey="value"
                    nameKey="name"
                    innerRadius={52}
                    outerRadius={78}
                    paddingAngle={3}
                  >
                    {deviceChartData.map((entry, idx) => (
                      <Cell key={entry.name} fill={DEVICE_COLORS[idx % DEVICE_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip contentStyle={TOOLTIP_STYLE} />
                </PieChart>
              </ResponsiveContainer>
              <ul className="anx-legend">
                {deviceChartData.map((d, idx) => (
                  <li key={d.name}>
                    <i style={{ background: DEVICE_COLORS[idx % DEVICE_COLORS.length] }} />
                    <span>{d.name}</span>
                    <b>{fmtNum(d.value)}</b>
                  </li>
                ))}
              </ul>
            </div>
          ) : (
            <p className="anx-empty">Henüz cihaz verisi yok.</p>
          )}
        </section>

        <section className="anx-panel">
          <header className="anx-panel__head">
            <h2>Tarayıcılar &amp; İşletim Sistemi</h2>
          </header>
          <BarList items={data?.browsers} emptyText="Tarayıcı verisi bekleniyor." />
          <div className="anx-divider" />
          <BarList items={data?.operatingSystems} emptyText="OS verisi bekleniyor." />
        </section>

        <section className="anx-panel">
          <header className="anx-panel__head">
            <h2><Globe size={15} /> Coğrafi Konum (GeoIP)</h2>
          </header>
          <BarList
            items={data?.countries}
            labelKey="code"
            valueKey="count"
            emptyText="Ülke verisi bekleniyor."
          />
          {data?.cities?.length > 0 && (
            <>
              <div className="anx-divider" />
              <BarList
                items={data.cities.map((c) => ({
                  name: c.country ? `${c.city} (${c.country})` : c.city,
                  count: c.count,
                }))}
              />
            </>
          )}
        </section>
      </div>
    </>
  );
};

export default OverviewStatsTab;
