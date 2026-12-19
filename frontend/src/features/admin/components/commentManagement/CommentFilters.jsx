// eslint-disable-next-line no-unused-vars
import { motion } from "framer-motion";
import { ArrowDownWideNarrow, ArrowUpNarrowWide, Search, X } from "lucide-react";

const STATUS_TABS = [
  { value: "all", label: "Tümü", countKey: "total" },
  { value: "pending", label: "Beklemede", countKey: "pending" },
  { value: "approved", label: "Onaylı", countKey: "approved" },
  { value: "rejected", label: "Reddedildi", countKey: "rejected" },
  { value: "spam", label: "Spam", countKey: "spam" },
];

const RESOURCE_PILLS = [
  { value: "all", label: "Tümü" },
  { value: "Blog", label: "Blog" },
  { value: "Project", label: "Proje" },
];

const SPRING_TAB = { type: "spring", stiffness: 420, damping: 32, mass: 0.72 };

const CommentFilters = ({
  statusFilter,
  resourceFilter = "all",
  searchQuery,
  sortOrder = "-createdAt",
  stats,
  onStatusChange,
  onResourceChange,
  onSearchChange,
  onToggleSort,
}) => {
  const newestFirst = sortOrder === "-createdAt";

  return (
    <div className="cmt-controls">
      {/* Silk Segmented Status Rail */}
      <nav className="cmt-rail" role="tablist" aria-label="Durum filtresi">
        {STATUS_TABS.map((tab) => {
          const active = statusFilter === tab.value;
          const count = stats?.[tab.countKey];
          return (
            <button
              key={tab.value}
              type="button"
              role="tab"
              aria-selected={active}
              className={`cmt-rail__btn ${active ? "is-active" : ""}`}
              onClick={() => onStatusChange(tab.value)}
            >
              {active && (
                <motion.span
                  layoutId="cmt-status-capsule"
                  className="cmt-rail__capsule"
                  transition={SPRING_TAB}
                />
              )}
              <span>{tab.label}</span>
              {typeof count === "number" && (
                <span className={`cmt-rail__count ${tab.value === "pending" && count > 0 ? "is-urgent" : ""}`}>
                  {count}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* Search + Resource Type + Sort Cluster */}
      <div className="cmt-tools">
        <label className="cmt-search">
          <Search size={14.5} aria-hidden="true" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Yazar, e-posta, içerik veya yazı ara..."
            aria-label="Yorumlarda ara"
          />
          {searchQuery && (
            <button
              type="button"
              className="cmt-search__clear"
              onClick={() => onSearchChange("")}
              aria-label="Aramayı temizle"
            >
              <X size={13} />
            </button>
          )}
        </label>

        <div className="cmt-source-seg" role="group" aria-label="Kaynak türü">
          {RESOURCE_PILLS.map((pill) => (
            <button
              key={pill.value}
              type="button"
              className={resourceFilter === pill.value ? "is-on" : ""}
              onClick={() => onResourceChange?.(pill.value)}
            >
              {pill.label}
            </button>
          ))}
        </div>

        <button
          type="button"
          className="cmt-soft-btn cmt-sort-btn"
          onClick={onToggleSort}
          title={newestFirst ? "En yeniden eskiye" : "En eskiden yeniye"}
        >
          {newestFirst ? <ArrowDownWideNarrow size={14} /> : <ArrowUpNarrowWide size={14} />}
          <span>{newestFirst ? "En Yeni" : "En Eski"}</span>
        </button>
      </div>
    </div>
  );
};

export default CommentFilters;
