// eslint-disable-next-line no-unused-vars
import { motion, useReducedMotion } from "framer-motion";
import {
  Archive,
  BarChart3,
  BookOpen,
  CalendarClock,
  CheckCircle2,
  Clock,
  Eye,
  EyeOff,
  FileText,
  FolderKanban,
  Gauge,
  Heart,
  Image as ImageIcon,
  Layers,
  MessageSquare,
  Percent,
  RefreshCw,
  Share2,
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
      className={`blg-stat-tile is-${tone}`}
      initial={reduced ? { opacity: 0 } : { opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.34, delay, ease: EASE_OUT }}
    >
      <div className="blg-stat-tile__top">
        <span>{label}</span>
        {TileIcon && <TileIcon size={14} />}
      </div>
      <strong>{value}</strong>
      {hint && <small>{hint}</small>}
    </motion.article>
  );
};

const HorizontalBars = ({ items = [], emptyText = "Veri yok." }) => {
  if (!items.length) return <p className="blg-muted-text">{emptyText}</p>;
  const max = Math.max(1, ...items.map((i) => Number(i.count) || 0));
  return (
    <ul className="blg-hbar-list">
      {items.map((item) => {
        const pct = Math.round(((Number(item.count) || 0) / max) * 100);
        return (
          <li key={item.name}>
            <div className="blg-hbar-row">
              <span>{item.name}</span>
              <strong>{fmtNum(item.count)}</strong>
            </div>
            <div className="blg-hbar-track">
              <span style={{ width: `${pct}%` }} />
            </div>
          </li>
        );
      })}
    </ul>
  );
};

/**
 * BlogAnalyticsStudio — 28-KPI Editorial Analytics & Recharts Dashboard.
 */
const BlogAnalyticsStudio = ({ statsData, loading, onRefresh, onOpenPost }) => {
  const reduced = Boolean(useReducedMotion());
  const k = statsData?.kpis || {};
  const dist = statsData?.distributions || {};
  const monthly = statsData?.monthlyPublishing || [];
  const topPerformers = statsData?.topPerformers || [];

  const groups = [
    {
      title: "01 · Yayın Envanteri & Akış",
      items: [
        { label: "Toplam Yazı", value: fmtNum(k.total), hint: "Tüm arşiv", Icon: FileText },
        { label: "Yayında", value: fmtNum(k.publishedCount), hint: "Okuyuculara açık", Icon: CheckCircle2, tone: "ok" },
        { label: "Taslak", value: fmtNum(k.draftCount), hint: "Hazırlanıyor", Icon: EyeOff },
        { label: "Zamanlı", value: fmtNum(k.scheduledCount), hint: "Planlanmış yayın", Icon: CalendarClock },
        { label: "Arşiv", value: fmtNum(k.archivedCount), hint: "Arşivlenmiş", Icon: Archive },
        { label: "Öne Çıkan", value: fmtNum(k.featuredCount), hint: "Vitrin yazıları", Icon: Star, tone: "accent" },
        { label: "Son 30 Gün", value: fmtNum(k.publishedLast30Days), hint: `Büyüme: ${k.publishGrowthPct >= 0 ? "+" : ""}${k.publishGrowthPct ?? 0}%`, Icon: TrendingUp, tone: k.publishGrowthPct >= 0 ? "ok" : "default" },
      ],
    },
    {
      title: "02 · Okunma & Etkileşim (simple-statistics)",
      items: [
        { label: "Toplam Okunma", value: fmtNum(k.totalViews), hint: "Tüm zamanlar", Icon: Eye, tone: "accent" },
        { label: "Toplam Beğeni", value: fmtNum(k.totalLikes), hint: "Okuyucu alkışı", Icon: Heart, tone: "ok" },
        { label: "Beğeni Oranı", value: `%${k.likeRatePct ?? 0}`, hint: "Beğeni / Okunma", Icon: Percent, tone: "accent" },
        { label: "Ort. Okunma", value: fmtNum(k.avgViews), hint: `Medyan: ${fmtNum(k.medianViews)}`, Icon: Sigma },
        { label: "P90 Okunma", value: fmtNum(k.p90Views), hint: "En üst %10 eşiği", Icon: TrendingUp },
        { label: "Okunma Std. Sapma", value: `±${fmtNum(k.viewsStdDev)}`, hint: "Trafik dağılımı", Icon: Sigma },
        { label: "Paylaşım / Yorum", value: `${fmtNum(k.totalShares)} / ${fmtNum(k.commentsEnabledCount)}`, hint: "Paylaşım & yorum açık", Icon: Share2 },
      ],
    },
    {
      title: "03 · Editoryal Derinlik & İnteraktif Zenginlik",
      items: [
        { label: "Toplam Kelime", value: fmtNum(k.totalWords), hint: "Yayımlanan külliyat", Icon: BookOpen },
        { label: "Ort. Kelime", value: fmtNum(k.avgWords), hint: `Medyan: ${fmtNum(k.medianWords)}`, Icon: Sigma },
        { label: "Toplam Okuma", value: `${fmtNum(k.totalReadingMinutes)} dk`, hint: "Tüm arşiv süresi", Icon: Clock },
        { label: "Ort. Okuma Süresi", value: `${k.avgReadingTime ?? 0} dk`, hint: `Medyan: ${k.medianReadingTime ?? 0} dk`, Icon: Clock },
        { label: "İnteraktif Blok", value: fmtNum(k.interactiveBlocksCount), hint: `${fmtNum(k.interactivePostsCount)} yazıda aktif`, Icon: Sparkles, tone: "accent" },
        { label: "Kategori & Etiket", value: `${fmtNum(k.uniqueCategories)} / ${fmtNum(k.uniqueTags)}`, hint: "Taksonomi genişliği", Icon: Tag },
      ],
    },
    {
      title: "04 · SEO & Görsel Sağlığı",
      items: [
        { label: "Ort. SEO Skoru", value: `${k.avgSeoScore ?? 0}/100`, hint: "Editoryal kalite ort.", Icon: Gauge, tone: (k.avgSeoScore || 0) >= 70 ? "ok" : "accent" },
        { label: "Medyan SEO", value: `${k.medianSeoScore ?? 0}/100`, hint: "P50 SEO puanı", Icon: Sigma },
        { label: "Kapak Kapsamı", value: `%${k.coverCoveragePct ?? 0}`, hint: "Kapaklı yazı oranı", Icon: ImageIcon, tone: (k.coverCoveragePct || 0) >= 85 ? "ok" : "default" },
        { label: "Yorumlar Açık", value: fmtNum(k.commentsEnabledCount), hint: "Etkileşime açık yazı", Icon: MessageSquare },
        { label: "Kategoriler", value: fmtNum(k.uniqueCategories), hint: "Konu başlıkları", Icon: FolderKanban },
        { label: "0 Okunmalı Yayın", value: fmtNum(k.zeroViewsPublished), hint: "Tanıtım bekleyen", Icon: Layers, tone: (k.zeroViewsPublished || 0) > 0 ? "danger" : "ok" },
      ],
    },
  ];

  const topChartData = topPerformers.slice(0, 8).map((item) => ({
    name: item.title.length > 20 ? `${item.title.slice(0, 19)}…` : item.title,
    views: item.views,
    likes: item.likes,
  }));

  return (
    <div className="blg-analytics">
      <div className="blg-analytics__bar">
        <div>
          <span className="blg-eyebrow">28 CANLI İSTATİSTİK · SIMPLE-STATISTICS &amp; RECHARTS</span>
          <h2>Yayın Performansı &amp; Editoryal Analitik</h2>
        </div>
        <button type="button" className="blg-soft-btn" onClick={onRefresh} disabled={loading}>
          <RefreshCw size={14} className={loading ? "blg-spin" : ""} />
          <span>İstatistikleri Yenile</span>
        </button>
      </div>

      {groups.map((group) => (
        <section key={group.title} className="blg-panel">
          <h3 className="blg-panel__eyebrow">{group.title}</h3>
          <div className="blg-stat-grid">
            {group.items.map((item, idx) => (
              <MetricTile key={item.label} {...item} delay={idx * 0.025} reduced={reduced} />
            ))}
          </div>
        </section>
      ))}

      {/* Charts Row 1 */}
      <div className="blg-grid-2">
        <section className="blg-panel">
          <header className="blg-panel__head">
            <h3>6 Aylık Yayın Hızı</h3>
            <p>Aylara göre yayımlanan yazı adedi</p>
          </header>
          <div className="blg-chart-box">
            <ResponsiveContainer width="100%" height={240}>
              <AreaChart data={monthly} margin={{ top: 8, right: 12, left: -14, bottom: 0 }}>
                <defs>
                  <linearGradient id="blgPostsGrad" x1="0" y1="0" x2="0" y2="1">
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
                  dataKey="posts"
                  name="Yazı"
                  stroke="#ff7a45"
                  strokeWidth={2.2}
                  fill="url(#blgPostsGrad)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="blg-panel">
          <header className="blg-panel__head">
            <h3>Kategori Dağılımı</h3>
            <p>Yazıların konu alanlarına göre yoğunluğu</p>
          </header>
          {(dist.byCategory || []).length > 0 ? (
            <div className="blg-pie-layout">
              <div>
                <ResponsiveContainer width="100%" height={200}>
                  <PieChart>
                    <Pie
                      data={dist.byCategory.slice(0, 6)}
                      dataKey="count"
                      nameKey="name"
                      innerRadius={52}
                      outerRadius={80}
                      paddingAngle={3}
                    >
                      {dist.byCategory.slice(0, 6).map((entry, idx) => (
                        <Cell key={entry.name} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip contentStyle={TOOLTIP_STYLE} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <ul className="blg-pie-legend">
                {dist.byCategory.slice(0, 6).map((d, idx) => (
                  <li key={d.name}>
                    <i style={{ background: PIE_COLORS[idx % PIE_COLORS.length] }} />
                    <span>{d.name}</span>
                    <strong>{fmtNum(d.count)}</strong>
                  </li>
                ))}
              </ul>
            </div>
          ) : (
            <p className="blg-muted-text">Henüz kategori verisi yok.</p>
          )}
        </section>
      </div>

      {/* Top Performers */}
      <section className="blg-panel">
        <header className="blg-panel__head">
          <h3><BarChart3 size={16} /> En Çok Okunan &amp; Beğenilen Yazılar</h3>
          <p>Okunma, beğeni ve SEO kalite skoru karşılaştırması</p>
        </header>
        {topChartData.length > 0 ? (
          <div className="blg-chart-box">
            <ResponsiveContainer width="100%" height={265}>
              <BarChart data={topChartData} margin={{ top: 8, right: 14, left: -12, bottom: 20 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(128,128,128,0.16)" />
                <XAxis dataKey="name" tick={{ fontSize: 11 }} interval={0} angle={-12} textAnchor="end" height={50} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                <Tooltip contentStyle={TOOLTIP_STYLE} />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Bar dataKey="views" name="Okunma" fill="#3b6fd8" radius={[4, 4, 0, 0]} />
                <Bar dataKey="likes" name="Beğeni" fill="#ff7a45" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        ) : (
          <p className="blg-muted-text">Veri biriktikçe grafik oluşacak.</p>
        )}

        {topPerformers.length > 0 && (
          <div className="blg-top-list">
            {topPerformers.slice(0, 6).map((item, idx) => (
              <button
                key={item.id}
                type="button"
                className="blg-top-row"
                onClick={() => onOpenPost?.(item.id)}
              >
                <span className="blg-top-rank">{String(idx + 1).padStart(2, "0")}</span>
                <strong className="blg-top-title">{item.title}</strong>
                <span className="blg-pill-sm">{item.category}</span>
                <span className="blg-top-metric">{fmtNum(item.views)} ok.</span>
                <span className="blg-top-metric">{fmtNum(item.likes)} beğ.</span>
                <span className="blg-top-metric">{item.readingTime} dk</span>
                <span className="blg-top-metric is-accent">SEO {item.seoScore}%</span>
              </button>
            ))}
          </div>
        )}
      </section>

      {/* Reading Buckets, Interactive Widgets & Tag Cloud */}
      <div className="blg-grid-3">
        <section className="blg-panel">
          <header className="blg-panel__head">
            <h3>Okuma Süresi Dağılımı</h3>
          </header>
          <HorizontalBars items={dist.byReadingBucket} />
        </section>

        <section className="blg-panel">
          <header className="blg-panel__head">
            <h3>İnteraktif Blok Kullanımı</h3>
          </header>
          <HorizontalBars items={dist.interactiveUsage} />
        </section>

        <section className="blg-panel">
          <header className="blg-panel__head">
            <h3>Popüler Etiketler</h3>
          </header>
          <div className="blg-tag-cloud">
            {(dist.topTags || []).map((t) => (
              <span key={t.name} className="blg-tag-chip">
                #{t.name} <b>{t.count}</b>
              </span>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
};

export default BlogAnalyticsStudio;
