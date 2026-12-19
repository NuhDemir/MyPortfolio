// eslint-disable-next-line no-unused-vars
import { motion, useReducedMotion } from "framer-motion";
import {
  Activity,
  Award,
  BarChart3,
  BookOpen,
  CheckCircle2,
  Eye,
  EyeOff,
  FolderKanban,
  Gauge,
  Heart,
  Image as ImageIcon,
  Link2,
  MousePointerClick,
  Percent,
  Quote,
  RefreshCw,
  ShieldAlert,
  Sigma,
  Sparkles,
  Star,
  Tag,
  TrendingUp,
} from "lucide-react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { EASE_OUT } from "@shared/editorial/motionTokens.js";

const PIE_COLORS = ["#ff7a45", "#2f6f5e", "#3b6fd8", "#b5742c", "#7c5cbf", "#7a746c"];

const TOOLTIP_STYLE = {
  background: "var(--adm-surface, #f7f5f1)",
  border: "1px solid var(--adm-line, rgba(18,17,16,0.12))",
  borderRadius: 12,
  fontSize: 12.5,
};

const fmtNum = (n) => new Intl.NumberFormat("tr-TR").format(Number(n) || 0);

const MetricTile = ({ label, value, hint, Icon, tone = "default", delay = 0, reduced }) => {
  const TileIcon = Icon;
  return (
    <motion.article
      className={`rsx-stat-tile is-${tone}`}
      initial={reduced ? { opacity: 0 } : { opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.34, delay, ease: EASE_OUT }}
    >
      <div className="rsx-stat-tile__top">
        <span>{label}</span>
        {TileIcon && <TileIcon size={14} />}
      </div>
      <strong>{value}</strong>
      {hint && <small>{hint}</small>}
    </motion.article>
  );
};

const HorizontalBars = ({ items = [], emptyText = "Veri yok." }) => {
  if (!items.length) return <p className="rsx-muted-text">{emptyText}</p>;
  const max = Math.max(1, ...items.map((i) => Number(i.count) || 0));
  return (
    <ul className="rsx-hbar-list">
      {items.map((item) => {
        const pct = Math.round(((Number(item.count) || 0) / max) * 100);
        return (
          <li key={item.name}>
            <div className="rsx-hbar-row">
              <span>{item.name}</span>
              <strong>{fmtNum(item.count)}</strong>
            </div>
            <div className="rsx-hbar-track">
              <span style={{ width: `${pct}%` }} />
            </div>
          </li>
        );
      })}
    </ul>
  );
};

/**
 * ResourceAnalyticsStudio — Full 26-KPI Statistical & Recharts Analytics Hub.
 * Powered by backend simple-statistics + dayjs aggregations.
 */
const ResourceAnalyticsStudio = ({ statsData, loading, onRefresh, onOpenResource }) => {
  const reduced = Boolean(useReducedMotion());
  const k = statsData?.kpis || {};
  const dist = statsData?.distributions || {};
  const monthly = statsData?.monthlyAdditions || [];
  const topPerformers = statsData?.topPerformers || [];

  const groups = [
    {
      title: "01 · Envanter & Yayın Sağlığı",
      items: [
        { label: "Toplam Kaynak", value: fmtNum(k.total), hint: "Tüm arşiv", Icon: BookOpen },
        { label: "Yayında", value: fmtNum(k.activeCount), hint: "Kamusal kütüphane", Icon: CheckCircle2, tone: "ok" },
        { label: "Gizli / Taslak", value: fmtNum(k.draftCount), hint: "Yayın bekliyor", Icon: EyeOff },
        { label: "Başucu Rafı", value: fmtNum(k.featuredCount), hint: "3D rafta öne çıkan", Icon: Star, tone: "accent" },
        { label: "Altın Raf", value: fmtNum(k.essentialCount), hint: "Olmazsa olmaz", Icon: Award, tone: "accent" },
        { label: "Son 30 Gün", value: fmtNum(k.addedLast30Days), hint: `Büyüme: ${k.addedGrowthPct >= 0 ? "+" : ""}${k.addedGrowthPct ?? 0}%`, Icon: TrendingUp, tone: k.addedGrowthPct >= 0 ? "ok" : "default" },
        { label: "Kapak Kapsamı", value: `%${k.coverCoveragePct ?? 0}`, hint: "Görselli kaynak oranı", Icon: ImageIcon },
      ],
    },
    {
      title: "02 · Etkileşim & Dönüşüm Metrikleri",
      items: [
        { label: "Toplam İnceleme", value: fmtNum(k.totalViews), hint: "Dosya görüntüleme", Icon: Eye },
        { label: "Dış Tıklama", value: fmtNum(k.totalClicks), hint: "Kaynağa gidiş", Icon: MousePointerClick, tone: "accent" },
        { label: "Faydalı Oy", value: fmtNum(k.totalUpvotes), hint: "Topluluk oyu", Icon: Heart, tone: "ok" },
        { label: "Ort. CTR Oranı", value: `%${k.avgCtrPct ?? 0}`, hint: "Tıklama / İnceleme", Icon: Percent, tone: "accent" },
        { label: "Oy Dönüşümü", value: `%${k.upvoteRatePct ?? 0}`, hint: "Oy / İnceleme", Icon: Activity },
        { label: "Sağlıklı Link", value: fmtNum(k.healthyLinksCount), hint: `${fmtNum(k.checkedLinksCount)} tarandı`, Icon: Link2, tone: "ok" },
        { label: "Kırık Link", value: fmtNum(k.brokenLinksCount), hint: "Acil kontrol", Icon: ShieldAlert, tone: k.brokenLinksCount > 0 ? "danger" : "ok" },
      ],
    },
    {
      title: "03 · Kürasyon Derinliği & Zenginlik",
      items: [
        { label: "Tam Kürasyonlu", value: fmtNum(k.curatedCount), hint: "Not/alıntı/çıkarımlı", Icon: Sparkles },
        { label: "Ort. Kürasyon Skoru", value: `${k.curationScoreAvg ?? 0}/100`, hint: "Kütüphane kalite ort.", Icon: Gauge, tone: "accent" },
        { label: "Toplam Alıntı", value: fmtNum(k.totalQuotes), hint: "Altı çizili satırlar", Icon: Quote },
        { label: "Toplam Çıkarım", value: fmtNum(k.totalTakeaways), hint: "Anahtar ders maddesi", Icon: BarChart3 },
        { label: "Koleksiyonlar", value: fmtNum(k.uniqueCollections), hint: "Kürasyon patikası", Icon: FolderKanban },
        { label: "Benzersiz Etiket", value: fmtNum(k.uniqueTags), hint: "Taksonomi genişliği", Icon: Tag },
      ],
    },
    {
      title: "04 · İstatistiksel Dağılım (simple-statistics)",
      items: [
        { label: "Ortalama Puan", value: `${k.avgRating ?? 0} ★`, hint: "Puanlanan kaynaklar", Icon: Star },
        { label: "Medyan Puan", value: `${k.medianRating ?? 0} ★`, hint: "Aykırıya dayanıklı", Icon: Sigma },
        { label: "Medyan Kürasyon", value: `${k.curationScoreMedian ?? 0}/100`, hint: "P50 kalite skoru", Icon: Sigma },
        { label: "P90 İnceleme", value: fmtNum(k.p90Views), hint: "En üst %10 eşiği", Icon: TrendingUp },
        { label: "İnceleme Std. Sapma", value: `±${fmtNum(k.viewsStdDev)}`, hint: "Trafik dağılım genişliği", Icon: Sigma },
        { label: "Ücretsiz Oranı", value: `%${k.freeSharePct ?? 0}`, hint: `Ort. ilerleme: %${k.avgProgressPct ?? 0}`, Icon: Percent },
      ],
    },
  ];

  const topChartData = topPerformers.slice(0, 8).map((item) => ({
    name: item.title.length > 20 ? `${item.title.slice(0, 19)}…` : item.title,
    views: item.views,
    clicks: item.clicks,
    upvotes: item.upvotes,
  }));

  return (
    <div className="rsx-analytics">
      <div className="rsx-analytics__bar">
        <div>
          <span className="rsx-eyebrow">26 CANLI İSTATİSTİK · SIMPLE-STATISTICS &amp; RECHARTS</span>
          <h2>Kütüphane Performans &amp; Kürasyon Analitiği</h2>
        </div>
        <button
          type="button"
          className="rsx-soft-btn"
          onClick={onRefresh}
          disabled={loading}
        >
          <RefreshCw size={14} className={loading ? "rsx-spin" : ""} />
          <span>İstatistikleri Yenile</span>
        </button>
      </div>

      {/* 4 Categorized Metric Bands (26 Stats total) */}
      {groups.map((group) => (
        <section key={group.title} className="rsx-panel">
          <h3 className="rsx-panel__eyebrow">{group.title}</h3>
          <div className="rsx-stat-grid">
            {group.items.map((item, idx) => (
              <MetricTile
                key={item.label}
                {...item}
                delay={idx * 0.025}
                reduced={reduced}
              />
            ))}
          </div>
        </section>
      ))}

      {/* Row 1 Charts: Monthly Additions + Type Donut */}
      <div className="rsx-grid-2">
        <section className="rsx-panel">
          <header className="rsx-panel__head">
            <h3>6 Aylık Arşiv Büyümesi</h3>
            <p>Aylara göre eklenen yeni kaynak sayısı ve birikimli inceleme</p>
          </header>
          <div className="rsx-chart-box">
            <ResponsiveContainer width="100%" height={240}>
              <AreaChart data={monthly} margin={{ top: 8, right: 12, left: -14, bottom: 0 }}>
                <defs>
                  <linearGradient id="rsxAddedGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#ff7a45" stopOpacity={0.35} />
                    <stop offset="95%" stopColor="#ff7a45" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(128,128,128,0.16)" />
                <XAxis dataKey="label" tick={{ fontSize: 11 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                <Tooltip contentStyle={TOOLTIP_STYLE} />
                <Area
                  type="monotone"
                  dataKey="added"
                  name="Eklenen Kaynak"
                  stroke="#ff7a45"
                  strokeWidth={2.2}
                  fill="url(#rsxAddedGrad)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="rsx-panel">
          <header className="rsx-panel__head">
            <h3>Format Dağılımı</h3>
            <p>Kitap, video, makale, kurs ve araç dengesi</p>
          </header>
          {(dist.byType || []).length > 0 ? (
            <div className="rsx-pie-layout">
              <div className="rsx-pie-box">
                <ResponsiveContainer width="100%" height={200}>
                  <PieChart>
                    <Pie
                      data={dist.byType}
                      dataKey="count"
                      nameKey="name"
                      innerRadius={52}
                      outerRadius={80}
                      paddingAngle={3}
                    >
                      {dist.byType.map((entry, idx) => (
                        <Cell key={entry.key} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip contentStyle={TOOLTIP_STYLE} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <ul className="rsx-pie-legend">
                {dist.byType.map((d, idx) => (
                  <li key={d.key}>
                    <i style={{ background: PIE_COLORS[idx % PIE_COLORS.length] }} />
                    <span>{d.name}</span>
                    <strong>{fmtNum(d.count)}</strong>
                  </li>
                ))}
              </ul>
            </div>
          ) : (
            <p className="rsx-muted-text">Henüz kaynak verisi yok.</p>
          )}
        </section>
      </div>

      {/* Row 2: Top Performers Engagement BarChart */}
      <section className="rsx-panel">
        <header className="rsx-panel__head">
          <h3>En Çok Etkileşim Alan Kaynaklar</h3>
          <p>İnceleme, dış tıklama ve faydalı oy karşılaştırması</p>
        </header>
        {topChartData.length > 0 ? (
          <div className="rsx-chart-box">
            <ResponsiveContainer width="100%" height={270}>
              <BarChart data={topChartData} margin={{ top: 8, right: 14, left: -12, bottom: 20 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(128,128,128,0.16)" />
                <XAxis dataKey="name" tick={{ fontSize: 11 }} interval={0} angle={-12} textAnchor="end" height={50} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                <Tooltip contentStyle={TOOLTIP_STYLE} />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Bar dataKey="views" name="İnceleme" fill="#3b6fd8" radius={[4, 4, 0, 0]} />
                <Bar dataKey="clicks" name="Dış Tıklama" fill="#ff7a45" radius={[4, 4, 0, 0]} />
                <Bar dataKey="upvotes" name="Faydalı Oy" fill="#2f6f5e" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        ) : (
          <p className="rsx-muted-text">Etkileşim verisi biriktikçe grafik oluşacak.</p>
        )}

        {topPerformers.length > 0 && (
          <div className="rsx-top-list">
            {topPerformers.slice(0, 6).map((item, idx) => (
              <button
                key={item.id}
                type="button"
                className="rsx-top-row"
                onClick={() => onOpenResource?.(item.id)}
              >
                <span className="rsx-top-rank">{String(idx + 1).padStart(2, "0")}</span>
                <strong className="rsx-top-title">{item.title}</strong>
                <span className="rsx-pill-sm">{item.typeLabel}</span>
                <span className="rsx-top-metric">{fmtNum(item.views)} gör.</span>
                <span className="rsx-top-metric">{fmtNum(item.clicks)} tık</span>
                <span className="rsx-top-metric is-accent">CTR %{item.ctr}</span>
                <span className="rsx-top-metric">{item.curationScore}/100</span>
              </button>
            ))}
          </div>
        )}
      </section>

      {/* Row 3: Collections, Status/Difficulty/Price, Top Tags */}
      <div className="rsx-grid-3">
        <section className="rsx-panel">
          <header className="rsx-panel__head">
            <h3>Koleksiyonlar</h3>
          </header>
          <HorizontalBars items={dist.byCollection} emptyText="Henüz koleksiyon tanımlanmadı." />
        </section>

        <section className="rsx-panel">
          <header className="rsx-panel__head">
            <h3>Okuma Durumu &amp; Zorluk</h3>
          </header>
          <HorizontalBars items={dist.byStatus} />
          <div className="rsx-divider" />
          <HorizontalBars items={dist.byDifficulty} />
        </section>

        <section className="rsx-panel">
          <header className="rsx-panel__head">
            <h3>Ücret, Dil &amp; Etiket Bulutu</h3>
          </header>
          <HorizontalBars items={dist.byPrice} />
          <div className="rsx-divider" />
          <div className="rsx-tag-cloud">
            {(dist.topTags || []).map((t) => (
              <span key={t.name} className="rsx-tag-chip">
                #{t.name} <b>{t.count}</b>
              </span>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
};

export default ResourceAnalyticsStudio;
