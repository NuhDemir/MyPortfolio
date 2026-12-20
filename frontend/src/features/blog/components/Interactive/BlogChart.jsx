import { useState, memo, useMemo } from "react";
import { Maximize2, Minimize2, Table2 } from "lucide-react";
import {
  BarChart, Bar,
  LineChart, Line,
  AreaChart, Area,
  PieChart, Pie, Cell,
  RadarChart, Radar, PolarGrid, PolarAngleAxis, PolarRadiusAxis,
  ComposedChart,
  ScatterChart, Scatter,
  ResponsiveContainer,
  XAxis, YAxis, CartesianGrid, Tooltip, Legend,
} from "recharts";
import "./BlogChart.css";

const CHART_TYPES = [
  { key: "bar", label: "Bar" },
  { key: "line", label: "Çizgi" },
  { key: "area", label: "Alan" },
  { key: "composed", label: "Karma" },
  { key: "pie", label: "Pasta" },
  { key: "radar", label: "Radar" },
  { key: "scatter", label: "Dağılım" },
];

// Harmonized warm editorial palette anchored on the project's terracotta accent
const EDITORIAL_PALETTE = [
  "var(--bx-accent, #ff7a45)",
  "#2f6f5e",
  "#c98a2e",
  "#4c638c",
  "#8f5672",
  "#3e7c85",
  "#7a746c",
];

const CustomTooltip = ({ active, payload, label }) => {
  if (!active || !payload?.length) return null;
  return (
    <div className="bc-tooltip">
      {label != null && label !== "" && <p className="bc-tooltip__label">{label}</p>}
      {payload.map((p, i) => (
        <p key={i} className="bc-tooltip__item">
          <span className="bc-tooltip__dot" style={{ background: p.color || p.fill }} />
          <span className="bc-tooltip__name">{p.name || p.dataKey}</span>
          <strong className="bc-tooltip__val">{p.value}</strong>
        </p>
      ))}
    </div>
  );
};

const BlogChart = memo(({ chartData }) => {
  const parsed = useMemo(() => {
    try {
      return typeof chartData === "string" ? JSON.parse(chartData) : chartData;
    } catch {
      return null;
    }
  }, [chartData]);

  const defaultType = parsed?.type && CHART_TYPES.find((t) => t.key === parsed.type)
    ? parsed.type
    : "bar";

  const [activeType, setActiveType] = useState(defaultType);
  const [showTable, setShowTable] = useState(false);
  const [expanded, setExpanded] = useState(false);

  if (!parsed || !Array.isArray(parsed.data) || parsed.data.length === 0) {
    return (
      <div className="bc-error">
        <span>Geçersiz grafik verisi. JSON formatını ve <code>data</code> dizisini kontrol edin.</span>
      </div>
    );
  }

  const { data, title, description, source, unit = "", xKey, dataKeys } = parsed;
  const x = xKey || Object.keys(data[0])[0];
  const keys = dataKeys || Object.keys(data[0]).filter((k) => k !== x);

  const primarySeries = keys[0];
  const numericVals = primarySeries ? data.map((d) => Number(d[primarySeries])).filter(Number.isFinite) : [];
  const maxVal = numericVals.length ? Math.max(...numericVals) : null;
  const avgVal = numericVals.length ? Number((numericVals.reduce((a, b) => a + b, 0) / numericVals.length).toFixed(1)) : null;

  const renderChart = () => {
    const commonProps = { data, margin: { top: 8, right: 18, left: -6, bottom: 4 } };
    const axis = (
      <>
        <CartesianGrid strokeDasharray="3 3" stroke="var(--bx-hair, var(--ds-border-soft))" />
        <XAxis dataKey={x} tick={{ fontSize: 11.5, fill: "var(--bx-ink-2, var(--ds-muted))" }} />
        <YAxis tick={{ fontSize: 11.5, fill: "var(--bx-ink-2, var(--ds-muted))" }} />
        <Tooltip content={<CustomTooltip />} />
        <Legend wrapperStyle={{ fontSize: 11.5, paddingTop: 10 }} />
      </>
    );

    if (activeType === "pie") {
      const pieData = data.map((d) => ({ name: d[x], value: Number(d[primarySeries]) || 0 }));
      return (
        <PieChart>
          <Pie
            data={pieData}
            dataKey="value"
            nameKey="name"
            cx="50%"
            cy="50%"
            innerRadius="42%"
            outerRadius="76%"
            paddingAngle={2.5}
            label={({ name, percent }) => `${name} (${(percent * 100).toFixed(0)}%)`}
            labelLine
          >
            {pieData.map((_, i) => <Cell key={i} fill={EDITORIAL_PALETTE[i % EDITORIAL_PALETTE.length]} />)}
          </Pie>
          <Tooltip content={<CustomTooltip />} />
          <Legend wrapperStyle={{ fontSize: 11.5 }} />
        </PieChart>
      );
    }

    if (activeType === "radar") {
      return (
        <RadarChart data={data} cx="50%" cy="50%" outerRadius="70%">
          <PolarGrid stroke="var(--bx-hair, var(--ds-border-soft))" />
          <PolarAngleAxis dataKey={x} tick={{ fontSize: 11.5, fill: "var(--bx-ink-2, var(--ds-muted))" }} />
          <PolarRadiusAxis tick={{ fontSize: 10, fill: "var(--bx-ink-2, var(--ds-muted))" }} />
          {keys.map((k, i) => (
            <Radar
              key={k}
              name={k}
              dataKey={k}
              stroke={EDITORIAL_PALETTE[i % EDITORIAL_PALETTE.length]}
              fill={EDITORIAL_PALETTE[i % EDITORIAL_PALETTE.length]}
              fillOpacity={0.28}
              strokeWidth={2}
            />
          ))}
          <Tooltip content={<CustomTooltip />} />
          <Legend wrapperStyle={{ fontSize: 11.5 }} />
        </RadarChart>
      );
    }

    if (activeType === "scatter") {
      const yKey = keys[1] || keys[0];
      return (
        <ScatterChart {...commonProps}>
          <CartesianGrid strokeDasharray="3 3" stroke="var(--bx-hair, var(--ds-border-soft))" />
          <XAxis dataKey={keys[0]} name={keys[0]} type="number" tick={{ fontSize: 11.5, fill: "var(--bx-ink-2, var(--ds-muted))" }} />
          <YAxis dataKey={yKey} name={yKey} type="number" tick={{ fontSize: 11.5, fill: "var(--bx-ink-2, var(--ds-muted))" }} />
          <Tooltip content={<CustomTooltip />} cursor={{ strokeDasharray: "3 3" }} />
          <Scatter name={title || yKey} data={data} fill={EDITORIAL_PALETTE[0]} />
        </ScatterChart>
      );
    }

    if (activeType === "composed") {
      return (
        <ComposedChart {...commonProps}>
          {axis}
          {keys.map((k, i) =>
            i === keys.length - 1 && keys.length > 1 ? (
              <Line key={k} type="monotone" dataKey={k} stroke={EDITORIAL_PALETTE[i % EDITORIAL_PALETTE.length]} strokeWidth={2.4} dot={{ r: 4 }} />
            ) : (
              <Bar key={k} dataKey={k} fill={EDITORIAL_PALETTE[i % EDITORIAL_PALETTE.length]} radius={[6, 6, 0, 0]} maxBarSize={48} />
            ),
          )}
        </ComposedChart>
      );
    }

    if (activeType === "line") {
      return (
        <LineChart {...commonProps}>
          {axis}
          {keys.map((k, i) => (
            <Line key={k} type="monotone" dataKey={k} stroke={EDITORIAL_PALETTE[i % EDITORIAL_PALETTE.length]} strokeWidth={2.4} dot={{ r: 3.5 }} activeDot={{ r: 6 }} />
          ))}
        </LineChart>
      );
    }

    if (activeType === "area") {
      return (
        <AreaChart {...commonProps}>
          {axis}
          {keys.map((k, i) => (
            <Area key={k} type="monotone" dataKey={k} stroke={EDITORIAL_PALETTE[i % EDITORIAL_PALETTE.length]} fill={EDITORIAL_PALETTE[i % EDITORIAL_PALETTE.length]} fillOpacity={0.18} strokeWidth={2.2} />
          ))}
        </AreaChart>
      );
    }

    return (
      <BarChart {...commonProps}>
        {axis}
        {keys.map((k, i) => (
          <Bar key={k} dataKey={k} fill={EDITORIAL_PALETTE[i % EDITORIAL_PALETTE.length]} radius={[7, 7, 0, 0]} maxBarSize={52} />
        ))}
      </BarChart>
    );
  };

  return (
    <figure className={`bc-wrap ${expanded ? "is-expanded" : ""}`}>
      <div className="bc-header">
        <div className="bc-header__text">
          <span className="bc-eyebrow">VERİ GRAFİĞİ · {data.length} KAYIT</span>
          {title && <h3 className="bc-title">{title}</h3>}
          {description && <p className="bc-desc">{description}</p>}
        </div>

        <div className="bc-controls">
          <div className="bc-type-tabs" role="tablist" aria-label="Grafik Türü">
            {CHART_TYPES.map((t) => (
              <button
                key={t.key}
                type="button"
                role="tab"
                aria-selected={!showTable && activeType === t.key}
                className={`bc-tab ${!showTable && activeType === t.key ? "bc-tab--active" : ""}`}
                onClick={() => { setShowTable(false); setActiveType(t.key); }}
              >
                {t.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            className={`bc-util-btn ${showTable ? "is-on" : ""}`}
            onClick={() => setShowTable((v) => !v)}
            title="Veri tablosunu göster"
            aria-label="Veri tablosu"
          >
            <Table2 size={14} />
          </button>

          <button
            type="button"
            className="bc-util-btn"
            onClick={() => setExpanded((v) => !v)}
            title={expanded ? "Küçült" : "Genişlet"}
            aria-label={expanded ? "Grafiği küçült" : "Grafiği genişlet"}
          >
            {expanded ? <Minimize2 size={14} /> : <Maximize2 size={14} />}
          </button>
        </div>
      </div>

      {showTable ? (
        <div className="bc-table-wrap">
          <table className="bc-table">
            <thead>
              <tr>
                <th>{x}</th>
                {keys.map((k) => <th key={k}>{k}</th>)}
              </tr>
            </thead>
            <tbody>
              {data.map((row, idx) => (
                <tr key={idx}>
                  <td>{row[x]}</td>
                  {keys.map((k) => <td key={k}>{row[k]}{unit}</td>)}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="bc-chart-area">
          <ResponsiveContainer width="100%" height={expanded ? 420 : 300}>
            {renderChart()}
          </ResponsiveContainer>
        </div>
      )}

      {(maxVal != null || source) && (
        <figcaption className="bc-foot">
          <div className="bc-foot__stats">
            {maxVal != null && <span>Zirve: <strong>{maxVal}{unit}</strong></span>}
            {avgVal != null && <span>Ortalama: <strong>{avgVal}{unit}</strong></span>}
          </div>
          {source && <span className="bc-foot__source">Kaynak: {source}</span>}
        </figcaption>
      )}
    </figure>
  );
});

BlogChart.displayName = "BlogChart";
export default BlogChart;
