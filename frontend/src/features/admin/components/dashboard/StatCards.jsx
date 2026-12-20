import { Link } from "react-router-dom";
// eslint-disable-next-line no-unused-vars
import { motion, useReducedMotion } from "framer-motion";
import { ArrowUpRight, Blocks, BookMarked, Contact, FileText, Mail, MessageSquare } from "lucide-react";
import { adminPath } from "../../../../core/routing/adminPaths.js";
import { EASE_OUT } from "@shared/editorial/motionTokens.js";

const STAT_CARDS = [
  { id: "projects", to: adminPath("projects"), Icon: Blocks, label: "Projeler", valueFn: (s) => s.projectCount, noteFn: () => "Vitrin & vaka analizleri", tone: "accent" },
  { id: "blogs", to: adminPath("blog"), Icon: FileText, label: "Blog Yazıları", valueFn: (s) => s.blogCount, noteFn: () => "48-blok editoryal yayınlar" },
  { id: "resources", to: adminPath("resources"), Icon: BookMarked, label: "Kaynak Rafı", valueFn: (s) => s.resourceCount, noteFn: () => "Kürasyon arşivi" },
  {
    id: "comments",
    to: adminPath("comments"),
    Icon: MessageSquare,
    label: "Yorumlar",
    valueFn: (s) => s.commentCount,
    noteFn: (s) => (s.pendingCommentCount > 0 ? `${s.pendingCommentCount} onay bekliyor` : "Tümü güncel"),
    warnFn: (s) => s.pendingCommentCount > 0,
  },
  {
    id: "subscribers",
    to: adminPath("analytics"),
    Icon: Mail,
    label: "Bülten & Mesaj",
    valueFn: (s) => s.subscriberCount,
    noteFn: (s) => `${s.messageCount} iletişim mesajı`,
  },
  { id: "about", to: adminPath("about"), Icon: Contact, label: "Hakkımda CMS", valueFn: () => "CMS", noteFn: () => "Profil, servisler & SEO" },
];

const StatCards = ({ stats }) => {
  const reduced = Boolean(useReducedMotion());

  return (
    <section className="db-cards" aria-label="İçerik özeti">
      {STAT_CARDS.map(({ id, to, Icon, label, valueFn, noteFn, warnFn, tone }, idx) => {
        const CardIcon = Icon;
        const isWarn = warnFn ? warnFn(stats) : false;
        return (
          <motion.div
            key={id}
            initial={reduced ? { opacity: 0 } : { opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.38, delay: idx * 0.04, ease: EASE_OUT }}
          >
            <Link to={to} className={`db-card ${tone ? `is-${tone}` : ""} ${isWarn ? "is-warn" : ""}`}>
              <div className="db-card__top">
                <span className="db-card__label">{label}</span>
                <span className="db-card__icon">
                  <CardIcon size={16} />
                </span>
              </div>
              <strong className="db-card__value">{valueFn(stats)}</strong>
              <div className="db-card__foot">
                <span className="db-card__note">{noteFn(stats)}</span>
                <span className="db-card__arrow" aria-hidden="true">
                  <ArrowUpRight size={14} />
                </span>
              </div>
            </Link>
          </motion.div>
        );
      })}
    </section>
  );
};

export default StatCards;
