import PanelBoundary from "../common/PanelBoundary.jsx";
import { useUrlState } from "../../hooks/useUrlState.js";
import "../../styles/ops.css";

/** Sekmeli operasyon sayfası; seçili sekme adreste tutulur. */
const OpsPage = ({ title, intro, tabs, actions, children }) => {
  const [active, setActive] = useUrlState("tab", tabs?.[0].id ?? "");
  const current = tabs?.find((tab) => tab.id === active) ?? tabs?.[0];

  const onKeyDown = (event) => {
    const step = { ArrowRight: 1, ArrowLeft: -1 }[event.key];
    if (!step) return;
    const next = tabs[(tabs.indexOf(current) + step + tabs.length) % tabs.length];
    setActive(next.id);
    event.currentTarget.querySelector(`#tab-${next.id}`)?.focus();
  };

  return (
    <div className="ops-page">
      <header className="ops-page__head">
        <div>
          <h1>{title}</h1>
          <p>{intro}</p>
        </div>
        {actions}
      </header>
      {tabs && (
        <div className="ops-tabs" role="tablist" aria-label={title} onKeyDown={onKeyDown}>
          {tabs.map((tab) => (
            <button key={tab.id} id={`tab-${tab.id}`} type="button" role="tab" aria-selected={tab === current} aria-controls="ops-tabpanel" tabIndex={tab === current ? 0 : -1} onClick={() => setActive(tab.id)}>
              {tab.label}
            </button>
          ))}
        </div>
      )}
      <PanelBoundary label={current?.label ?? title} resetKey={current?.id}>
        {current ? <div id="ops-tabpanel" role="tabpanel" aria-labelledby={`tab-${current.id}`} className="ops-stack"><current.Component /></div> : children}
      </PanelBoundary>
    </div>
  );
};

export default OpsPage;
