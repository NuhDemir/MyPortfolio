import { useQuery } from "@tanstack/react-query";
import { opsGet } from "../../services/opsService.js";
import PanelBoundary from "./PanelBoundary.jsx";

export const Skeleton = ({ rows = 4 }) => (
  <div className="ops-skeleton" aria-busy="true" aria-label="Yükleniyor">
    {Array.from({ length: rows }, (_, index) => <span key={index} />)}
  </div>
);

export const EmptyState = ({ title, hint, action }) => (
  <div className="ops-empty">
    <strong>{title}</strong>
    {hint && <p>{hint}</p>}
    {action}
  </div>
);

// eslint-disable-next-line react-refresh/only-export-components
export const useOps = (path, params, options) => useQuery({ queryKey: ["ops", path, params], queryFn: () => opsGet(path, params), ...options });

/** Başlık + yükleme/hata/boş durumları tek yerde olan panel. */
const QueryPanel = ({ title, hint, path, params, rows, actions, children, isEmpty, empty, refetchInterval }) => {
  const query = useOps(path, params, { refetchInterval });
  return (
    <section className="ops-panel">
      <header className="ops-panel__head">
        <div>
          <h2>{title}</h2>
          {hint && <p>{hint}</p>}
        </div>
        {actions && <div className="ops-row">{typeof actions === "function" ? actions(query) : actions}</div>}
      </header>
      <PanelBoundary label={title}>
        {query.isPending ? <Skeleton rows={rows} /> : query.isError ? (
          <div className="ops-boundary" role="alert">
            <strong>Veri alınamadı</strong>
            <span>{query.error.message}</span>
            <button type="button" className="admin-btn" onClick={() => query.refetch()}>Tekrar dene</button>
          </div>
        ) : isEmpty?.(query.data) ? <EmptyState {...empty} /> : children(query.data, query)}
      </PanelBoundary>
    </section>
  );
};

export default QueryPanel;
