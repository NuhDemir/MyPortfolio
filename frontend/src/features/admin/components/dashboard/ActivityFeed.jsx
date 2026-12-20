import { useState, useMemo } from "react";
import { Link } from "react-router-dom";
import { ChevronLeft, ChevronRight, Blocks, FileText, MessageSquare, History } from "lucide-react";
import { formatRelativeTime, formatDate, getActivityHeadline, getActivityRoute, getActivityIconKey } from "../../utils/dashboardFormatters.js";

const ICON_MAP = {
  Workspaces: Blocks,
  Article: FileText,
  Message: MessageSquare,
  Timeline: History,
};

const FILTERS = [
  { id: "all", label: "Tümü" },
  { id: "project", label: "Proje" },
  { id: "blog", label: "Blog" },
  { id: "comment", label: "Yorum" },
];

const ITEMS_PER_PAGE = 5;

const ActivityFeed = ({ activity }) => {
  const [page, setPage] = useState(1);
  const [filter, setFilter] = useState("all");

  const filtered = useMemo(() => {
    if (filter === "all") return activity;
    return activity.filter((item) => String(item.type || "").toLowerCase().includes(filter));
  }, [activity, filter]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / ITEMS_PER_PAGE));
  const safePage = Math.min(page, totalPages);

  const pageItems = useMemo(() => {
    const start = (safePage - 1) * ITEMS_PER_PAGE;
    return filtered.slice(start, start + ITEMS_PER_PAGE);
  }, [filtered, safePage]);

  return (
    <section className="db-section">
      <div className="db-section__header db-section__header--split">
        <div className="db-section__title">
          <History size={16} />
          <div>
            <h2>Son İşlemler</h2>
            <p>Stüdyo genelindeki son içerik ve moderasyon hareketleri</p>
          </div>
          {filtered.length > 0 && <span className="db-section__badge">{filtered.length}</span>}
        </div>

        <div className="db-filter-pills" role="tablist" aria-label="Aktivite filtresi">
          {FILTERS.map((f) => (
            <button
              key={f.id}
              type="button"
              role="tab"
              aria-selected={filter === f.id}
              className={filter === f.id ? "is-on" : ""}
              onClick={() => { setFilter(f.id); setPage(1); }}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {filtered.length === 0 ? (
        <p className="db-empty">Bu kategoride henüz aktivite bulunmuyor.</p>
      ) : (
        <ul className="db-activity">
          {pageItems.map((item) => {
            const Icon = ICON_MAP[getActivityIconKey(item.type)] || History;
            const occurred = item.occurredAt ?? item.updatedAt ?? item.createdAt;
            const relative = formatRelativeTime(occurred);
            const fallback = formatDate(occurred);
            const headline = getActivityHeadline(item);
            const meta = String(item.resourceTitle ?? item.meta ?? item.title ?? "—");
            const route = getActivityRoute(item);

            const content = (
              <>
                <span className="db-activity__icon">
                  <Icon size={15} />
                </span>
                <div className="db-activity__body">
                  <p className="db-activity__title">{headline}</p>
                  <p className="db-activity__meta">{meta}</p>
                </div>
                <time className="db-activity__time" dateTime={occurred ?? ""}>
                  {relative || fallback}
                </time>
              </>
            );

            return (
              <li key={item.id}>
                {route ? (
                  <Link to={route} className="db-activity__row">
                    {content}
                  </Link>
                ) : (
                  <div className="db-activity__row">
                    {content}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}

      {totalPages > 1 && (
        <div className="db-pagination">
          <button
            type="button"
            className="db-pagination__btn"
            disabled={safePage === 1}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            aria-label="Önceki sayfa"
          >
            <ChevronLeft size={16} />
          </button>
          <span className="db-pagination__info">{safePage} / {totalPages}</span>
          <button
            type="button"
            className="db-pagination__btn"
            disabled={safePage === totalPages}
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            aria-label="Sonraki sayfa"
          >
            <ChevronRight size={16} />
          </button>
        </div>
      )}
    </section>
  );
};

export default ActivityFeed;
