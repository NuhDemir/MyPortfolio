import { Link } from "react-router-dom";
// eslint-disable-next-line no-unused-vars
import { motion, useReducedMotion } from "framer-motion";
import {
  BarChart3,
  Blocks,
  BookMarked,
  Clock,
  Contact,
  FileText,
  MessageSquare,
  RefreshCw,
  Sparkles,
} from "lucide-react";
import { formatDay } from "../../utils/dashboardFormatters.js";
import { adminPath } from "../../../../core/routing/adminPaths.js";
import { EASE_OUT } from "@shared/editorial/motionTokens.js";

const QUICK_LINKS = [
  { to: adminPath("projects"), Icon: Blocks, label: "Projeler" },
  { to: adminPath("blog"), Icon: FileText, label: "Blog" },
  { to: adminPath("resources"), Icon: BookMarked, label: "Kaynaklar" },
  { to: adminPath("comments"), Icon: MessageSquare, label: "Yorumlar" },
  { to: adminPath("about"), Icon: Contact, label: "Hakkımda" },
  { to: adminPath("analytics"), Icon: BarChart3, label: "Analitik" },
];

const getSalutation = () => {
  const h = new Date().getHours();
  if (h < 6) return "İyi geceler";
  if (h < 12) return "Günaydın";
  if (h < 18) return "İyi günler";
  return "İyi akşamlar";
};

const DashboardHero = ({ stats, onRefresh, refreshing }) => {
  const reduced = Boolean(useReducedMotion());
  const today = formatDay();
  const salutation = getSalutation();

  return (
    <motion.header
      className="db-hero"
      initial={reduced ? { opacity: 0 } : { opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.45, ease: EASE_OUT }}
    >
      <div className="db-hero__content">
        <span className="db-eyebrow">
          <Sparkles size={11} /> STÜDYO KONTROL MERKEZİ · {today.toUpperCase()}
        </span>
        <h1 className="db-hero__title">
          {salutation}, <em>Nuh</em>
        </h1>
        <p className="db-hero__desc">
          Portfolyonu besleyen projeler, editoryal yazılar, kaynak rafı ve canlı telemetrinin tek noktadan yönetimi.
        </p>

        <nav className="db-hero__links" aria-label="Hızlı erişim">
          {QUICK_LINKS.map(({ to, Icon, label }) => {
            const LinkIcon = Icon;
            return (
              <Link key={to} to={to} className="db-hero__link">
                <LinkIcon size={14} />
                <span>{label}</span>
              </Link>
            );
          })}
        </nav>
      </div>

      <div className="db-hero__meta">
        <div className="db-hero__status">
          <span className="db-pill is-live">
            <i aria-hidden="true" /> Sistem aktif
          </span>
          <span className="db-pill is-muted">
            <Clock size={12} /> {today}
          </span>
          {stats.pendingCommentCount > 0 && (
            <Link to={adminPath("comments")} className="db-pill is-warn">
              <MessageSquare size={12} /> {stats.pendingCommentCount} yorum onay bekliyor
            </Link>
          )}
        </div>

        <div className="db-hero__foot">
          <p className="db-hero__summary">
            <strong>{stats.projectCount + stats.blogCount + stats.resourceCount}</strong> toplam yayın ·{" "}
            <strong>{stats.commentCount}</strong> yorum ·{" "}
            <strong>{stats.subscriberCount}</strong> abone
          </p>
          {onRefresh && (
            <button type="button" className="db-soft-btn" onClick={onRefresh} disabled={refreshing}>
              <RefreshCw size={13.5} className={refreshing ? "db-spin" : ""} />
              <span>Yenile</span>
            </button>
          )}
        </div>
      </div>
    </motion.header>
  );
};

export default DashboardHero;
