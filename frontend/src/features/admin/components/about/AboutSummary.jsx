// eslint-disable-next-line no-unused-vars
import { motion, useReducedMotion } from "framer-motion";
import { BarChart3, Globe, Layers, Radio } from "lucide-react";
import { EASE_OUT } from "@shared/editorial/motionTokens.js";

export const AboutSummary = ({ formData, activeTab, onSelectTab }) => {
  const reduced = Boolean(useReducedMotion());
  const statCount = formData.stats?.length ?? 0;
  const serviceCount = formData.services?.length ?? 0;
  const seoScore =
    (formData.seoTitle?.trim() ? 50 : 0) +
    (formData.seoDescription?.trim() ? 50 : 0);

  const items = [
    {
      tab: "general",
      label: "Yayın Durumu",
      value: formData.isActive ? "Yayında" : "Taslak",
      hint: formData.githubUsername ? `@${formData.githubUsername}` : "GitHub ekle",
      Icon: Radio,
      tone: formData.isActive ? "live" : "muted",
    },
    {
      tab: "services",
      label: "Servis Kartı",
      value: String(serviceCount).padStart(2, "0"),
      hint: serviceCount ? "Aktif uzmanlık alanı" : "İlk servisi ekle",
      Icon: Layers,
    },
    {
      tab: "stats",
      label: "İstatistikler",
      value: String(statCount).padStart(2, "0"),
      hint: statCount ? "Canlı & statik sayaç" : "Metrik tanımla",
      Icon: BarChart3,
    },
    {
      tab: "seo",
      label: "SEO Hazırlık",
      value: `%${seoScore}`,
      hint: formData.seoTitle ? "Meta etiketleri tanımlı" : "Arama optimizasyonu",
      Icon: Globe,
    },
  ];

  return (
    <section className="abt-bento" aria-label="Künye özeti">
      {items.map((item, idx) => {
        const Icon = item.Icon;
        const selected = activeTab === item.tab;
        return (
          <motion.button
            key={item.label}
            type="button"
            className={`abt-bento__card ${selected ? "is-active" : ""} ${
              item.tone ? `is-${item.tone}` : ""
            }`}
            onClick={() => onSelectTab?.(item.tab)}
            initial={reduced ? { opacity: 0 } : { opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.42, delay: idx * 0.05, ease: EASE_OUT }}
            whileHover={reduced ? undefined : { y: -2 }}
            whileTap={reduced ? undefined : { scale: 0.985 }}
          >
            <div className="abt-bento__top">
              <span className="abt-bento__label">{item.label}</span>
              <span className="abt-bento__ico" aria-hidden="true">
                <Icon size={15} strokeWidth={1.75} />
              </span>
            </div>
            <strong className="abt-bento__val">{item.value}</strong>
            <span className="abt-bento__hint">{item.hint}</span>
          </motion.button>
        );
      })}
    </section>
  );
};
