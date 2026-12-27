import { fmtDate } from "../../utils/format.js";
import "../../styles/ops.css";

const DraftRecovery = ({ autosave }) => (
  <>
    {autosave.recovery && (
      <div className="ops-recovery" role="status">
        <span>Kaydedilmemiş yerel taslak bulundu ({fmtDate(autosave.recovery.at)}).</span>
        <span className="ops-row">
          <button type="button" className="admin-btn admin-btn--primary" onClick={autosave.restore}>Geri yükle</button>
          <button type="button" className="admin-btn" onClick={autosave.discard}>Taslağı sil</button>
        </span>
      </div>
    )}
    {autosave.savedAt && <small role="status">Yerel taslak {new Date(autosave.savedAt).toLocaleTimeString("tr-TR", { hour: "2-digit", minute: "2-digit", second: "2-digit" })} itibarıyla saklandı.</small>}
  </>
);

export default DraftRecovery;
