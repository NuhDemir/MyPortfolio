// eslint-disable-next-line no-unused-vars
import { motion, useReducedMotion } from "framer-motion";
import { RefreshCw, Sparkles } from "lucide-react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ComposedChart,
  Legend,
  Line,
  Pie,
  PieChart,
  PolarAngleAxis,
  PolarGrid,
  PolarRadiusAxis,
  Radar,
  RadarChart,
  ResponsiveContainer,
  Scatter,
  ScatterChart,
  Tooltip,
  XAxis,
  YAxis,
  ZAxis,
} from "recharts";
import { EASE_OUT } from "@shared/editorial/motionTokens.js";

const ART_PALETTE = [
  "#ff7a45", // editorial terracotta accent
  "#2f6f5e", // deep sage
  "#c98a2e", // warm ochre
  "#4c638c", // slate blue
  "#8f5672", // muted plum
  "#7a746c", // stone ink
  "#d4604a", // coral clay
  "#3e7c85", // mineral teal
];

const TOOLTIP_STYLE = {
  background: "var(--adm-surface, #f7f5f1)",
  border: "1px solid var(--adm-line, rgba(18,17,16,0.12))",
  borderRadius: 12,
  fontSize: 12.5,
  color: "var(--adm-ink, #121110)",
  boxShadow: "0 14px 32px rgba(0, 0, 0, 0.12)",
};

const fmtNum = (n) => new Intl.NumberFormat("tr-TR").format(Number(n) || 0);

const ChartFrame = ({ number, title, subtitle, span = 1, delay = 0, reduced, children }) => (
  <motion.section
    className={`prj-chart-card ${span === 2 ? "is-wide" : ""}`}
    initial={reduced ? { opacity: 0 } : { opacity: 0, y: 14 }}
    animate={{ opacity: 1, y: 0 }}
    transition={{ duration: 0.48, delay, ease: EASE_OUT }}
  >
    <header className="prj-chart-card__head">
      <div className="prj-chart-card__title-wrap">
        <span className="prj-chart-card__num">{number}</span>
        <div>
          <h3>{title}</h3>
          {subtitle && <p>{subtitle}</p>}
        </div>
      </div>
    </header>
    <div className="prj-chart-card__body">{children}</div>
  </motion.section>
);

const ScatterTip = ({ active, payload }) => {
  if (!active || !payload?.length) return null;
  const d = payload[0]?.payload;
  if (!d) return null;
  return (
    <div className="prj-scatter-tip">
      <strong>{d.fullTitle}</strong>
      <span>Görüntülenme: {fmtNum(d.views)}</span>
      <span>Beğeni: {fmtNum(d.likes)}</span>
      <span>Teknoloji: {d.techCount} · Hazırlık: {d.readiness}/100</span>
    </div>
  );
};

/**
 * ProjectChartsStudio — artistic, chart-first visual exhibition for /admin/projects.
 * Deliberately minimizes raw KPI boxes in favor of 8 rich Recharts compositions.
 */
const ProjectChartsStudio = ({ statsData, loading, onRefresh, onOpenProject }) => {
  const reduced = Boolean(useReducedMotion());
  const summary = statsData?.summary || {};
  const charts = statsData?.charts || {};

  const monthly = charts.monthlyVelocity || [];
  const radar = charts.maturityRadar || [];
  const topEngagement = charts.topEngagement || [];
  const scatter = charts.scatterPoints || [];
  const byCategory = charts.byCategory || [];
  const byStatus = charts.byStatus || [];
  const topTechs = charts.topTechnologies || [];
  const readinessDist = charts.readinessDistribution || [];
  const yearly = charts.yearlyTimeline || [];
  const topTags = charts.topTags || [];

  return (
    <div className="prj-studio">
      {/* Whisper Header — minimal numbers, maximum chart focus */}
      <div className="prj-studio__bar">
        <div>
          <span className="prj-eyebrow">
            <Sparkles size={11} /> GÖRSEL PORTFOLYO ATÖLYESİ · 8 SANATSAL GRAFİK
          </span>
          <h2>Portfolyo Nabzı &amp; Teknoloji Haritası</h2>
        </div>

        <div className="prj-studio__whispers">
          <span><strong>{fmtNum(summary.total)}</strong> eser</span>
          <i aria-hidden="true" />
          <span><strong>{fmtNum(summary.totalViews)}</strong> okunma</span>
          <i aria-hidden="true" />
          <span><strong>{summary.avgReadiness ?? 0}/100</strong> olgunluk</span>
          <i aria-hidden="true" />
          <span><strong>{fmtNum(summary.uniqueTechs)}</strong> teknoloji</span>
          <button type="button" className="prj-soft-btn" onClick={onRefresh} disabled={loading}>
            <RefreshCw size={13.5} className={loading ? "prj-spin" : ""} />
            <span>Yenile</span>
          </button>
        </div>
      </div>

      <div className="prj-charts-mosaic">
        {/* 01 · Portfolio Maturity Radar */}
        <ChartFrame
          number="01"
          title="Portfolyo Olgunluk Radarı"
          subtitle="6 eksende mevcut ortalama (turuncu) vs. hedef stüdyo eşiği"
          delay={0.04}
          reduced={reduced}
        >
          <ResponsiveContainer width="100%" height={280}>
            <RadarChart data={radar} cx="50%" cy="50%" outerRadius="72%">
              <PolarGrid stroke="var(--adm-line, rgba(18,17,16,0.14))" />
              <PolarAngleAxis dataKey="axis" tick={{ fontSize: 11.5, fill: "var(--adm-ink-2)" }} />
              <PolarRadiusAxis angle={30} domain={[0, 100]} tick={{ fontSize: 10, fill: "var(--adm-ink-2)" }} />
              <Radar name="Hedef" dataKey="target" stroke="#7a746c" fill="#7a746c" fillOpacity={0.08} strokeDasharray="4 4" />
              <Radar name="Portfolyo" dataKey="score" stroke="#ff7a45" fill="#ff7a45" fillOpacity={0.34} strokeWidth={2.2} />
              <Tooltip contentStyle={TOOLTIP_STYLE} />
              <Legend wrapperStyle={{ fontSize: 11.5 }} />
            </RadarChart>
          </ResponsiveContainer>
        </ChartFrame>

        {/* 02 · Concentric Status & Category Donut */}
        <ChartFrame
          number="02"
          title="Kategori &amp; Durum Kompozisyonu"
          subtitle="İç halka durum dağılımı · dış halka proje kategorileri"
          delay={0.08}
          reduced={reduced}
        >
          <ResponsiveContainer width="100%" height={280}>
            <PieChart>
              <Pie
                data={byStatus}
                dataKey="count"
                nameKey="name"
                cx="50%"
                cy="48%"
                innerRadius={28}
                outerRadius={56}
                paddingAngle={2}
              >
                {byStatus.map((e, i) => (
                  <Cell key={e.key} fill={ART_PALETTE[(i + 1) % ART_PALETTE.length]} />
                ))}
              </Pie>
              <Pie
                data={byCategory}
                dataKey="count"
                nameKey="name"
                cx="50%"
                cy="48%"
                innerRadius={68}
                outerRadius={96}
                paddingAngle={3}
              >
                {byCategory.map((e, i) => (
                  <Cell key={e.key} fill={ART_PALETTE[i % ART_PALETTE.length]} />
                ))}
              </Pie>
              <Tooltip contentStyle={TOOLTIP_STYLE} />
              <Legend wrapperStyle={{ fontSize: 11.5 }} />
            </PieChart>
          </ResponsiveContainer>
        </ChartFrame>

        {/* 03 · Composed Engagement Symphony (Wide) */}
        <ChartFrame
          number="03"
          title="Etkileşim Senfonisi — Görüntülenme, Beğeni &amp; Hazırlık"
          subtitle="En yüksek etki yaratan projelerin karşılaştırmalı performans grafiği"
          span={2}
          delay={0.12}
          reduced={reduced}
        >
          <ResponsiveContainer width="100%" height={275}>
            <ComposedChart data={topEngagement} margin={{ top: 10, right: 16, left: -10, bottom: 6 }}>
              <defs>
                <linearGradient id="prjBarGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#ff7a45" stopOpacity={0.95} />
                  <stop offset="100%" stopColor="#ff7a45" stopOpacity={0.42} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--adm-line)" />
              <XAxis dataKey="name" tick={{ fontSize: 11, fill: "var(--adm-ink-2)" }} />
              <YAxis yAxisId="left" tick={{ fontSize: 11, fill: "var(--adm-ink-2)" }} />
              <YAxis yAxisId="right" orientation="right" domain={[0, 100]} tick={{ fontSize: 11, fill: "var(--adm-ink-2)" }} />
              <Tooltip contentStyle={TOOLTIP_STYLE} />
              <Legend wrapperStyle={{ fontSize: 11.5 }} />
              <Bar yAxisId="left" dataKey="views" name="Görüntülenme" fill="url(#prjBarGrad)" radius={[8, 8, 0, 0]} maxBarSize={42} />
              <Bar yAxisId="left" dataKey="likes" name="Beğeni" fill="#2f6f5e" radius={[8, 8, 0, 0]} maxBarSize={26} />
              <Line yAxisId="right" type="monotone" dataKey="readiness" name="Hazırlık Skoru" stroke="#4c638c" strokeWidth={2.5} dot={{ r: 4 }} />
            </ComposedChart>
          </ResponsiveContainer>
        </ChartFrame>

        {/* 04 · Views vs Likes vs Tech Depth Bubble Matrix */}
        <ChartFrame
          number="04"
          title="Etki &amp; Teknoloji Derinliği Matrisi"
          subtitle="X: Görüntülenme · Y: Beğeni · Daire boyutu: kullanılan teknoloji sayısı"
          delay={0.16}
          reduced={reduced}
        >
          <ResponsiveContainer width="100%" height={270}>
            <ScatterChart margin={{ top: 12, right: 16, bottom: 8, left: -12 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--adm-line)" />
              <XAxis type="number" dataKey="views" name="Görüntülenme" tick={{ fontSize: 11, fill: "var(--adm-ink-2)" }} />
              <YAxis type="number" dataKey="likes" name="Beğeni" tick={{ fontSize: 11, fill: "var(--adm-ink-2)" }} />
              <ZAxis type="number" dataKey="techCount" range={[70, 520]} name="Teknoloji" />
              <Tooltip content={<ScatterTip />} cursor={{ strokeDasharray: "3 3" }} />
              <Scatter
                name="Projeler"
                data={scatter}
                onClick={(pt) => pt?.id && onOpenProject?.(pt.id)}
                cursor="pointer"
              >
                {scatter.map((entry, idx) => (
                  <Cell
                    key={entry.id || idx}
                    fill={entry.featured ? "#ff7a45" : ART_PALETTE[(idx + 1) % ART_PALETTE.length]}
                    fillOpacity={0.78}
                  />
                ))}
              </Scatter>
            </ScatterChart>
          </ResponsiveContainer>
        </ChartFrame>

        {/* 05 · Top Technologies Horizontal Bar */}
        <ChartFrame
          number="05"
          title="Teknoloji Ekosistemi"
          subtitle="Projelerde en sık kullanılan araçlar ve kütüphaneler"
          delay={0.2}
          reduced={reduced}
        >
          <ResponsiveContainer width="100%" height={270}>
            <BarChart data={topTechs.slice(0, 9)} layout="vertical" margin={{ top: 4, right: 20, left: 16, bottom: 4 }}>
              <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="var(--adm-line)" />
              <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11, fill: "var(--adm-ink-2)" }} />
              <YAxis type="category" dataKey="name" width={88} tick={{ fontSize: 11.5, fill: "var(--adm-ink)" }} />
              <Tooltip contentStyle={TOOLTIP_STYLE} />
              <Bar dataKey="count" name="Proje Sayısı" radius={[0, 8, 8, 0]} maxBarSize={20}>
                {topTechs.slice(0, 9).map((t, i) => (
                  <Cell key={t.name} fill={ART_PALETTE[i % ART_PALETTE.length]} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </ChartFrame>

        {/* 06 · 12-Month Studio Velocity Area */}
        <ChartFrame
          number="06"
          title="12 Aylık Üretim &amp; Trafik Ritmi"
          subtitle="Son bir yılda eklenen projelerin zaman çizelgesi"
          delay={0.24}
          reduced={reduced}
        >
          <ResponsiveContainer width="100%" height={250}>
            <AreaChart data={monthly} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
              <defs>
                <linearGradient id="prjVelGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#2f6f5e" stopOpacity={0.38} />
                  <stop offset="95%" stopColor="#2f6f5e" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--adm-line)" />
              <XAxis dataKey="label" tick={{ fontSize: 10.5, fill: "var(--adm-ink-2)" }} />
              <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: "var(--adm-ink-2)" }} />
              <Tooltip contentStyle={TOOLTIP_STYLE} />
              <Area type="monotone" dataKey="projects" name="Yeni Proje" stroke="#2f6f5e" strokeWidth={2.2} fill="url(#prjVelGrad)" />
            </AreaChart>
          </ResponsiveContainer>
        </ChartFrame>

        {/* 07 · Readiness Quality Histogram & Yearly Archive */}
        <ChartFrame
          number="07"
          title="Vitrin Hazırlık Dağılımı"
          subtitle="0–100 kalite puanına göre proje katmanları"
          delay={0.28}
          reduced={reduced}
        >
          <ResponsiveContainer width="100%" height={250}>
            <BarChart data={readinessDist} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--adm-line)" />
              <XAxis dataKey="bucket" tick={{ fontSize: 10.5, fill: "var(--adm-ink-2)" }} />
              <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: "var(--adm-ink-2)" }} />
              <Tooltip contentStyle={TOOLTIP_STYLE} />
              <Bar dataKey="count" name="Proje" radius={[8, 8, 0, 0]} maxBarSize={44}>
                {readinessDist.map((b, i) => (
                  <Cell key={b.bucket} fill={["#2f6f5e", "#4c638c", "#c98a2e", "#d4604a"][i] || "#ff7a45"} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </ChartFrame>

        {/* 08 · Yearly Archive & Tag Constellation (Wide) */}
        <ChartFrame
          number="08"
          title="Yıllara Göre Arşiv &amp; Etiket Takımyıldızı"
          subtitle="Yıllık üretim dağılımı ve öne çıkan proje etiketleri"
          span={2}
          delay={0.32}
          reduced={reduced}
        >
          <div className="prj-constellation">
            <div className="prj-constellation__years">
              <ResponsiveContainer width="100%" height={180}>
                <BarChart data={yearly} margin={{ top: 6, right: 8, left: -20, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--adm-line)" />
                  <XAxis dataKey="year" tick={{ fontSize: 11, fill: "var(--adm-ink-2)" }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: "var(--adm-ink-2)" }} />
                  <Tooltip contentStyle={TOOLTIP_STYLE} />
                  <Bar dataKey="count" name="Proje" fill="#c98a2e" radius={[6, 6, 0, 0]} maxBarSize={36} />
                </BarChart>
              </ResponsiveContainer>
            </div>
            <div className="prj-constellation__tags">
              {topTags.length === 0 ? (
                <p className="prj-muted-text">Henüz etiket eklenmemiş.</p>
              ) : (
                topTags.map((tag, i) => (
                  <span
                    key={tag.name}
                    className="prj-tag-pill"
                    style={{
                      "--pill-scale": Math.min(1.22, 0.88 + tag.count * 0.08),
                      "--pill-accent": ART_PALETTE[i % ART_PALETTE.length],
                    }}
                  >
                    #{tag.name} <em>{tag.count}</em>
                  </span>
                ))
              )}
            </div>
          </div>
        </ChartFrame>
      </div>
    </div>
  );
};

export default ProjectChartsStudio;
