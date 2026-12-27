import { Link } from "react-router-dom";
import { useOpsAction } from "../../hooks/useOpsAction.js";
import { opsPost } from "../../services/opsService.js";
import { fmtDate } from "../../utils/format.js";
import Dialog from "./Dialog.jsx";
import { EmptyState, Skeleton } from "./QueryPanel.jsx";

const NotificationDrawer = ({ open, onClose, query, metrics }) => {
  const read = useOpsAction((id) => opsPost("notifications/read", id ? { id } : {}), {
    invalidate: ["notifications"],
    optimisticKey: ["notifications"],
    optimistic: (current, id) => {
      const items = current.items.map((item) => (!id || item._id === id ? { ...item, readAt: item.readAt ?? new Date().toISOString() } : item));
      return { items, unread: items.filter((item) => !item.readAt).length };
    },
  });
  const items = query.data?.items ?? [];
  return (
    <Dialog open={open} onClose={onClose} title="Bildirimler" side>
      <div className="ops-stack">
        {metrics && (
          <dl className="ops-facts" aria-label="Canlı sunucu durumu">
            <div><dt>CPU</dt><dd>%{metrics.cpuPct}</dd></div>
            <div><dt>Bellek</dt><dd>{metrics.rssMb} MB</dd></div>
            <div><dt>Sunucu hatası</dt><dd>{metrics.errors}</dd></div>
          </dl>
        )}
        {query.data?.unread > 0 && <button type="button" className="admin-btn" onClick={() => read.mutate()}>Tümünü okundu yap</button>}
        {query.isPending ? <Skeleton /> : query.isError ? <p className="ops-error" role="alert">{query.error.message}</p> : items.length === 0 ? (
          <EmptyState title="Bildirim yok" hint="Yeni yorum, mesaj, kırık link ve sistem uyarıları burada görünür." />
        ) : (
          <ul className="ops-list">
            {items.map((item) => (
              <li key={item._id} className={item.readAt ? "" : "is-unread"}>
                <Link to={item.link || "#"} className="ops-list__main" style={{ color: "inherit", textDecoration: "none" }} onClick={() => { if (!item.readAt) read.mutate(item._id); onClose(); }}>
                  <strong>{item.title}</strong>
                  <small>{item.body} · {fmtDate(item.createdAt)}</small>
                </Link>
                {item.severity === "critical" && <span className="ops-tag is-bad">Kritik</span>}
              </li>
            ))}
          </ul>
        )}
      </div>
    </Dialog>
  );
};

export default NotificationDrawer;
