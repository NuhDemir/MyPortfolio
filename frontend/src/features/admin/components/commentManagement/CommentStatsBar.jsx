// eslint-disable-next-line no-unused-vars
import { motion, useReducedMotion } from "framer-motion";
import {
  CheckCircle2,
  Clock,
  MessageSquare,
  ShieldAlert,
  XCircle,
} from "lucide-react";
import { EASE_OUT } from "@shared/editorial/motionTokens.js";

const STAT_ITEMS = [
  { key: "total", filter: "all", Icon: MessageSquare, label: "Toplam", tone: "neutral" },
  { key: "pending", filter: "pending", Icon: Clock, label: "Beklemede", tone: "pending" },
  { key: "approved", filter: "approved", Icon: CheckCircle2, label: "Onaylı", tone: "approved" },
  { key: "rejected", filter: "rejected", Icon: XCircle, label: "Reddedildi", tone: "rejected" },
  { key: "spam", filter: "spam", Icon: ShieldAlert, label: "Spam", tone: "spam" },
];

/**
 * CommentStatsBar — Interactive 5-card Atelier bento ribbon.
 * Clicking any card filters the moderation stream directly.
 */
const CommentStatsBar = ({ stats, activeFilter = "all", onSelectFilter }) => {
  const reduced = Boolean(useReducedMotion());
  const totalCount = Number(stats?.total) || 0;

  return (
    <section className="cmt-bento" aria-label="Yorum durumu özeti">
      {STAT_ITEMS.map(({ key, filter, Icon, label, tone }, idx) => {
        const ItemIcon = Icon;
        const val = Number(stats?.[key]) || 0;
        const pct = totalCount > 0 && key !== "total" ? Math.round((val / totalCount) * 100) : null;
        const active = activeFilter === filter;

        return (
          <motion.button
            key={key}
            type="button"
            className={`cmt-bento__card is-${tone} ${active ? "is-active" : ""}`}
            onClick={() => onSelectFilter?.(filter)}
            initial={reduced ? { opacity: 0 } : { opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4, delay: idx * 0.045, ease: EASE_OUT }}
            whileHover={reduced ? undefined : { y: -2 }}
            whileTap={reduced ? undefined : { scale: 0.985 }}
          >
            <div className="cmt-bento__top">
              <span className="cmt-bento__label">{label}</span>
              <span className="cmt-bento__ico" aria-hidden="true">
                <ItemIcon size={14.5} strokeWidth={1.85} />
              </span>
            </div>

            <div className="cmt-bento__num">
              <strong>{String(val).padStart(2, "0")}</strong>
              {pct !== null && <span className="cmt-bento__pct">%{pct}</span>}
            </div>

            <span className="cmt-bento__hint">
              {key === "pending" && val > 0
                ? "Onay bekliyor"
                : key === "pending"
                  ? "Kuyruk temiz"
                  : key === "total"
                    ? "Tüm konuşmalar"
                    : active
                      ? "Aktif filtre"
                      : "Filtrelemek için tıkla"}
            </span>
          </motion.button>
        );
      })}
    </section>
  );
};

export default CommentStatsBar;
