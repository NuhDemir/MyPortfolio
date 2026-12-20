/* eslint-disable react-refresh/only-export-components */
import { ArrowDownRight, ArrowUpRight, Minus, Monitor, Smartphone, Tablet } from "lucide-react";

export const DEVICE_LABELS = { desktop: "Masaüstü", mobile: "Mobil", tablet: "Tablet" };
export const DEVICE_COLORS = ["#ff7a45", "#2f6f5e", "#c98a2e", "#4c638c"];

export const VITAL_INFO = {
  LCP: "En Büyük İçerik Boyama",
  INP: "Etkileşim Gecikmesi",
  CLS: "Düzen Kayması",
  FCP: "İlk İçerik Boyama",
  TTFB: "İlk Bayta Süre",
};

export const RATING_LABEL = {
  good: "İyi",
  "needs-improvement": "Geliştirilmeli",
  poor: "Zayıf",
  empty: "Veri bekleniyor",
};

export const fmtNum = (n) => new Intl.NumberFormat("tr-TR").format(Number(n) || 0);

export const fmtDur = (sec) => {
  const s = Math.max(0, Math.round(Number(sec) || 0));
  if (s < 60) return `${s} sn`;
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return rem ? `${m} dk ${rem} sn` : `${m} dk`;
};

export const fmtUptime = (sec) => {
  const s = Math.max(0, Math.floor(Number(sec) || 0));
  const d = Math.floor(s / 86400);
  const h = Math.floor((s % 86400) / 3600);
  const m = Math.floor((s % 3600) / 60);
  if (d > 0) return `${d}g ${h}s ${m}d`;
  if (h > 0) return `${h}s ${m}d`;
  return `${m} dk ${s % 60} sn`;
};

export const fmtTime = (d) => {
  if (!d) return "—";
  try {
    return new Date(d).toLocaleString("tr-TR", {
      day: "2-digit",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return "";
  }
};

export const DeviceIcon = ({ type }) => {
  if (type === "mobile") return <Smartphone size={14} />;
  if (type === "tablet") return <Tablet size={14} />;
  return <Monitor size={14} />;
};

export const DeltaBadge = ({ comparison, suffix = "%" }) => {
  if (!comparison) return null;
  const { deltaPct, trend, positive, previous } = comparison;
  const cls =
    trend === "flat" ? "is-flat" : positive ? "is-positive" : "is-negative";
  const sign = deltaPct > 0 ? "+" : "";

  return (
    <span
      className={`anx-delta ${cls}`}
      title={`Önceki dönem: ${fmtNum(previous)}`}
    >
      {trend === "up" ? (
        <ArrowUpRight size={12} />
      ) : trend === "down" ? (
        <ArrowDownRight size={12} />
      ) : (
        <Minus size={12} />
      )}
      {sign}
      {deltaPct}
      {suffix}
    </span>
  );
};

export const BarList = ({
  items,
  emptyText = "Henüz veri yok.",
  labelKey = "name",
  valueKey = "count",
}) => {
  if (!items?.length) return <p className="anx-empty">{emptyText}</p>;
  const max = Math.max(1, ...items.map((i) => Number(i[valueKey]) || 0));
  return (
    <ul className="anx-bars">
      {items.map((item, idx) => {
        const val = Number(item[valueKey]) || 0;
        const pct = Math.round((val / max) * 100);
        return (
          <li key={`${item[labelKey]}-${idx}`}>
            <div className="anx-bars__row">
              <span className="anx-bars__label">{item[labelKey]}</span>
              <strong className="anx-bars__val">{fmtNum(val)}</strong>
            </div>
            <div className="anx-bars__track">
              <span style={{ width: `${pct}%` }} />
            </div>
          </li>
        );
      })}
    </ul>
  );
};
