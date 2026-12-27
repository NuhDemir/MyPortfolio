import { useState } from "react";
import { GitCompare } from "lucide-react";
import { diffLines, toComparable } from "../../utils/textDiff.js";
import { showAdminToast } from "../../utils/adminToast.js";
import Dialog from "./Dialog.jsx";

/** Sürüm ile canlı içeriği yan yana gösterir. */
const RevisionCompare = ({ label, loadRevision, loadCurrent }) => {
  const [rows, setRows] = useState(null);
  const [onlyChanges, setOnlyChanges] = useState(true);
  const [busy, setBusy] = useState(false);

  const open = async () => {
    setBusy(true);
    try {
      const snapshot = await loadRevision();
      // Silinmiş kaydın canlı hali yoktur
      const current = await loadCurrent(snapshot).catch((error) => {
        if (error.status === 404) return {};
        throw error;
      });
      setRows(diffLines(toComparable(snapshot), toComparable(current)));
    } catch (error) {
      showAdminToast(error.message, "error");
    } finally {
      setBusy(false);
    }
  };

  const changed = rows?.filter((row) => row.type !== "same") ?? [];
  const visible = onlyChanges ? changed : (rows ?? []);
  return (
    <>
      <button type="button" className="admin-btn admin-btn--secondary" onClick={open} disabled={busy} title="Canlı içerikle karşılaştır" aria-label={`${label} sürümünü canlı içerikle karşılaştır`}><GitCompare size={13} /></button>
      <Dialog open={Boolean(rows)} onClose={() => setRows(null)} title={`${label} ↔ canlı içerik`} wide>
        <div className="ops-stack">
          <label className="ops-check"><input type="checkbox" checked={onlyChanges} onChange={(event) => setOnlyChanges(event.target.checked)} />Yalnız farklı satırlar ({changed.length})</label>
          {visible.length === 0 ? <p>Bu sürüm canlı içerikle aynı.</p> : (
            <div className="ops-diff" tabIndex={0} role="region" aria-label="Farklar">
              <table>
                <thead><tr><th scope="col">Bu sürüm</th><th scope="col">Canlı</th></tr></thead>
                <tbody>{visible.map((row, index) => <tr key={index}><td className={row.type === "same" ? "" : "is-old"}>{row.left ?? ""}</td><td className={row.type === "same" ? "" : "is-new"}>{row.right ?? ""}</td></tr>)}</tbody>
              </table>
            </div>
          )}
        </div>
      </Dialog>
    </>
  );
};

export default RevisionCompare;
