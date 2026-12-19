import { useCallback, useEffect, useMemo, useState } from "react";
import { RefreshCw } from "lucide-react";
import { ErrorMessage, LoadingSpinner } from "@shared";
import { getAnalyticsLogs } from "../../services/analyticsService.js";
import AdminDataTable from "../common/AdminDataTable.jsx";
import { DEVICE_LABELS, DeviceIcon } from "./analyticsFormatters.jsx";

const TYPE_LABELS = {
  pageview: "Sayfa",
  duration: "Kalış Süresi",
  vital: "Web Vital",
  event: "Özel Olay",
};

const VisitorLogsTab = ({ days, onExportCsv, exportingDataset }) => {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadLogs = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await getAnalyticsLogs({ days, limit: 400, includeBots: true });
      setRows(res?.rows || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [days]);

  useEffect(() => {
    loadLogs();
  }, [loadLogs]);

  const columns = useMemo(
    () => [
      {
        accessorKey: "localTime",
        header: "Zaman (TR)",
        cell: ({ getValue }) => <code className="anx-mono">{getValue()}</code>,
      },
      {
        accessorKey: "type",
        header: "Tip",
        cell: ({ getValue }) => {
          const val = getValue();
          return (
            <span className={`anx-tag is-${val}`}>
              {TYPE_LABELS[val] || val}
            </span>
          );
        },
      },
      {
        accessorKey: "path",
        header: "Sayfa",
        cell: ({ getValue }) => <code>{getValue()}</code>,
      },
      {
        accessorKey: "eventName",
        header: "Detay / Ölçüm",
        cell: ({ getValue }) => <span className="anx-log-detail">{getValue()}</span>,
      },
      {
        accessorKey: "deviceType",
        header: "Cihaz",
        cell: ({ row }) => (
          <span className="anx-inline-ico">
            <DeviceIcon type={row.original.deviceType} />
            {DEVICE_LABELS[row.original.deviceType] || row.original.deviceType}
          </span>
        ),
      },
      {
        accessorKey: "browser",
        header: "Tarayıcı / OS",
        cell: ({ row }) => (
          <span>
            {row.original.browser} · <small className="anx-muted">{row.original.os}</small>
          </span>
        ),
      },
      {
        accessorKey: "country",
        header: "Konum",
        cell: ({ row }) =>
          row.original.city
            ? `${row.original.city} (${row.original.country})`
            : row.original.country || "—",
      },
      {
        accessorKey: "referrerHost",
        header: "Kaynak",
      },
      {
        accessorKey: "trafficClass",
        header: "Trafik",
        cell: ({ getValue }) => {
          const v = getValue();
          return (
            <span className={`anx-tag ${v === "Bot" ? "is-bot" : "is-human"}`}>
              {v}
            </span>
          );
        },
      },
    ],
    [],
  );

  return (
    <section className="anx-panel">
      <header className="anx-panel__head anx-panel__head--split">
        <div>
          <h2>Ziyaretçi &amp; Olay Logları (@tanstack/react-table)</h2>
          <p>
            Son {days} gün içindeki en güncel 400 ham kayıt üzerinde anlık arama, çoklu filtreleme,
            sıralama ve sayfalama.
          </p>
        </div>
        <button
          type="button"
          className="admin-btn admin-btn--secondary"
          onClick={loadLogs}
          disabled={loading}
        >
          <RefreshCw size={14} className={loading ? "anx-spin" : ""} /> Logları Yenile
        </button>
      </header>

      {error && <ErrorMessage message={error} />}

      {loading && !rows.length ? (
        <LoadingSpinner message="Ziyaretçi logları yükleniyor..." />
      ) : (
        <AdminDataTable
          data={rows}
          columns={columns}
          searchPlaceholder="Sayfa, tarayıcı, şehir, olay veya referrer ara..."
          facets={[
            {
              columnId: "type",
              label: "Tip",
              options: [
                { value: "pageview", label: "Sayfa" },
                { value: "duration", label: "Kalış Süresi" },
                { value: "vital", label: "Web Vital" },
                { value: "event", label: "Özel Olay" },
              ],
            },
            {
              columnId: "deviceType",
              label: "Cihaz",
              options: [
                { value: "desktop", label: "Masaüstü" },
                { value: "mobile", label: "Mobil" },
                { value: "tablet", label: "Tablet" },
              ],
            },
            {
              columnId: "trafficClass",
              label: "Trafik",
              options: [
                { value: "İnsan", label: "İnsan" },
                { value: "Bot", label: "Bot" },
              ],
            },
            { columnId: "country", label: "Ülke" },
          ]}
          defaultPageSize={15}
          compact
          emptyText="Bu dönem için eşleşen ziyaretçi logu bulunamadı."
          onExportCsv={() => onExportCsv("events")}
          exportLabel="Logları CSV İndir"
          exporting={exportingDataset === "events"}
        />
      )}
    </section>
  );
};

export default VisitorLogsTab;
