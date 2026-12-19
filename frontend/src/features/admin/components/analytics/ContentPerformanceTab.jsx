import { useMemo, useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import AdminDataTable from "../common/AdminDataTable.jsx";
import { BarList, fmtDur, fmtNum } from "./analyticsFormatters.jsx";

const TOOLTIP_STYLE = {
  background: "var(--ds-surface)",
  border: "1px solid var(--ds-border-soft)",
  borderRadius: 10,
  fontSize: 12.5,
};

const CONTENT_VIEWS = [
  { id: "projects", label: "Projeler", csvDataset: "projects" },
  { id: "blogs", label: "Blog Yazıları", csvDataset: "blogs" },
  { id: "resources", label: "Kaynaklar", csvDataset: "resources" },
];

const ContentPerformanceTab = ({ data, onExportCsv, exportingDataset }) => {
  const [contentKind, setContentKind] = useState("projects");

  const pageColumns = useMemo(
    () => [
      {
        accessorKey: "path",
        header: "Sayfa Yolu",
        cell: ({ getValue }) => <code>{getValue()}</code>,
      },
      {
        accessorKey: "views",
        header: "Görüntüleme",
        cell: ({ getValue }) => <strong>{fmtNum(getValue())}</strong>,
      },
      {
        accessorKey: "visitors",
        header: "Tekil",
        cell: ({ getValue }) => fmtNum(getValue()),
      },
      {
        accessorKey: "sharePct",
        header: "Pay",
        cell: ({ getValue }) => `%${getValue() ?? 0}`,
      },
      {
        accessorKey: "medianDurationSec",
        header: "Medyan Süre",
        cell: ({ getValue }) => fmtDur(getValue()),
      },
      {
        accessorKey: "p95DurationSec",
        header: "P95 Süre",
        cell: ({ getValue }) => fmtDur(getValue()),
      },
      {
        accessorKey: "avgScrollDepth",
        header: "Ort. Kaydırma",
        cell: ({ getValue }) => `%${getValue() ?? 0}`,
      },
    ],
    [],
  );

  const activeItems = useMemo(() => {
    const perf = data?.contentPerformance || {};
    return perf[contentKind] || [];
  }, [data, contentKind]);

  const chartData = useMemo(
    () =>
      activeItems.slice(0, 8).map((item) => ({
        name: item.title.length > 22 ? `${item.title.slice(0, 21)}…` : item.title,
        fullTitle: item.title,
        dbViews: item.dbViews || 0,
        periodViews: item.periodViews || 0,
        engagement: contentKind === "resources" ? (item.clicks || 0) + (item.upvotes || 0) : item.likes || 0,
      })),
    [activeItems, contentKind],
  );

  const contentColumns = useMemo(() => {
    if (contentKind === "resources") {
      return [
        { accessorKey: "title", header: "Kaynak", cell: ({ getValue }) => <strong>{getValue()}</strong> },
        { accessorKey: "type", header: "Tür" },
        { accessorKey: "rating", header: "Puan", cell: ({ getValue }) => (getValue() ? `${getValue()}/5` : "—") },
        { accessorKey: "dbViews", header: "Toplam Görüntüleme", cell: ({ getValue }) => fmtNum(getValue()) },
        { accessorKey: "clicks", header: "Dış Tıklama", cell: ({ getValue }) => fmtNum(getValue()) },
        { accessorKey: "upvotes", header: "Oy", cell: ({ getValue }) => fmtNum(getValue()) },
        { accessorKey: "periodViews", header: "Dönem Trafiği", cell: ({ getValue }) => fmtNum(getValue()) },
      ];
    }
    return [
      { accessorKey: "title", header: "Başlık", cell: ({ getValue }) => <strong>{getValue()}</strong> },
      { accessorKey: "category", header: "Kategori" },
      { accessorKey: "status", header: "Durum" },
      { accessorKey: "dbViews", header: "Toplam Görüntüleme", cell: ({ getValue }) => fmtNum(getValue()) },
      { accessorKey: "likes", header: "Beğeni", cell: ({ getValue }) => fmtNum(getValue()) },
      { accessorKey: "periodViews", header: "Dönem Trafiği", cell: ({ getValue }) => fmtNum(getValue()) },
    ];
  }, [contentKind]);

  const activeMeta = CONTENT_VIEWS.find((c) => c.id === contentKind) || CONTENT_VIEWS[0];

  return (
    <>
      {/* Sayfa Performansı — TanStack Table */}
      <section className="anx-panel">
        <header className="anx-panel__head">
          <h2>Sayfa Performans Tablosu (Medyan &amp; P95 Süre)</h2>
          <p>
            Tüm ziyaret edilen rotaları arama, sıralama ve sayfalama ile incele; tek tıkla CSV indir.
          </p>
        </header>
        <AdminDataTable
          data={data?.topPages || []}
          columns={pageColumns}
          searchPlaceholder="Sayfa yolu ara (/projects, /blog)..."
          defaultPageSize={10}
          emptyText="Henüz sayfa görüntüleme verisi yok."
          onExportCsv={() => onExportCsv("pages")}
          exportLabel="Sayfalar CSV"
          exporting={exportingDataset === "pages"}
        />
      </section>

      {/* Proje / Blog / Kaynak Karşılaştırma Grafiği + Tablosu */}
      <section className="anx-panel">
        <header className="anx-panel__head anx-panel__head--split">
          <div>
            <h2>İçerik Bazlı Etkileşim Karşılaştırması</h2>
            <p>Veritabanı toplam görüntüleme, beğeni/tıklama ve seçilen dönem trafiği</p>
          </div>
          <div className="anx-periods" role="tablist" aria-label="İçerik türü">
            {CONTENT_VIEWS.map((item) => (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={contentKind === item.id}
                className={contentKind === item.id ? "is-on" : ""}
                onClick={() => setContentKind(item.id)}
              >
                {item.label}
              </button>
            ))}
          </div>
        </header>

        {chartData.length > 0 ? (
          <div className="anx-chart-box" style={{ marginBottom: 18 }}>
            <ResponsiveContainer width="100%" height={270}>
              <BarChart data={chartData} margin={{ top: 8, right: 16, left: -10, bottom: 16 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(128,128,128,0.15)" />
                <XAxis dataKey="name" tick={{ fontSize: 11 }} interval={0} angle={-12} textAnchor="end" height={48} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                <Tooltip contentStyle={TOOLTIP_STYLE} />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Bar dataKey="dbViews" name="Toplam Görüntüleme" fill="#2563eb" radius={[4, 4, 0, 0]} />
                <Bar
                  dataKey="engagement"
                  name={contentKind === "resources" ? "Tıklama + Oy" : "Beğeni"}
                  fill="#16a34a"
                  radius={[4, 4, 0, 0]}
                />
                <Bar dataKey="periodViews" name="Dönem Sayfa Trafiği" fill="#f59e0b" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        ) : (
          <p className="anx-empty">Bu içerik kategorisinde henüz kayıt yok.</p>
        )}

        <AdminDataTable
          data={activeItems}
          columns={contentColumns}
          searchPlaceholder={`${activeMeta.label} içinde ara...`}
          facets={
            contentKind === "resources"
              ? [{ columnId: "type", label: "Tür" }]
              : [
                  { columnId: "category", label: "Kategori" },
                  { columnId: "status", label: "Durum" },
                ]
          }
          defaultPageSize={10}
          compact
          onExportCsv={() => onExportCsv(activeMeta.csvDataset)}
          exportLabel={`${activeMeta.label} CSV`}
          exporting={exportingDataset === activeMeta.csvDataset}
        />
      </section>

      {/* Referrers & Custom Events */}
      <div className="anx-grid-2">
        <section className="anx-panel">
          <header className="anx-panel__head">
            <h2>Trafik Kaynakları (Referrer)</h2>
          </header>
          <BarList items={data?.referrers} labelKey="source" valueKey="views" />
        </section>

        <section className="anx-panel">
          <header className="anx-panel__head">
            <h2>Özel Olaylar (Custom Events)</h2>
          </header>
          <BarList
            items={data?.customEvents}
            emptyText="Henüz özel etkileşim olayı kaydedilmedi."
          />
        </section>
      </div>
    </>
  );
};

export default ContentPerformanceTab;
