import { useLocation, useNavigate } from "react-router-dom";
import { useOpsAction } from "../../hooks/useOpsAction.js";
import { opsPatch } from "../../services/opsService.js";
import { useOps } from "./QueryPanel.jsx";

/** Geçerli filtreleri adıyla saklar; tercihler sunucuda, her cihazda aynı. */
const SavedViews = ({ page }) => {
  const location = useLocation();
  const navigate = useNavigate();
  const preferences = useOps("preferences");
  const save = useOpsAction((admin) => opsPatch("preferences", { admin }), { success: "Görünüm kaydedildi.", invalidate: ["preferences"] });
  if (!preferences.data) return null;
  const all = preferences.data.admin?.savedViews ?? [];
  const views = all.filter((view) => view.page === page);
  const add = () => {
    const name = window.prompt("Bu görünümün adı:")?.trim();
    if (name) save.mutate({ ...preferences.data.admin, savedViews: [...all, { id: crypto.randomUUID(), page, name: name.slice(0, 60), query: location.search }] });
  };
  return (
    <div className="ops-row">
      {views.length > 0 && (
        <select value={views.find((view) => view.query === location.search)?.id ?? ""} onChange={(event) => navigate({ search: views.find((view) => view.id === event.target.value)?.query ?? "" }, { replace: true })} aria-label="Kayıtlı görünümler">
          <option value="">Kayıtlı görünümler</option>
          {views.map((view) => <option key={view.id} value={view.id}>{view.name}</option>)}
        </select>
      )}
      {location.search && <button type="button" className="admin-btn" onClick={add}>Görünümü kaydet</button>}
    </div>
  );
};

export default SavedViews;
