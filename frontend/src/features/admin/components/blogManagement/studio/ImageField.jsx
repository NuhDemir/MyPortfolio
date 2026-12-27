import { useState } from "react";
import { Loader2, Upload } from "lucide-react";
import { uploadImage } from "../../../utils/uploadImage.js";

/** Görsel adresi + yükleme + sürükle-bırak + küçük önizleme. */
const ImageField = ({ label, value, onChange }) => {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const upload = async (file) => {
    if (!file) return;
    setBusy(true);
    setError("");
    try {
      onChange(await uploadImage(file));
    } catch (failure) {
      setError(failure.message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="ws-field" onDragOver={(event) => event.preventDefault()} onDrop={(event) => { event.preventDefault(); upload(event.dataTransfer.files[0]); }}>
      <span>{label}</span>
      <div className="ws-image">
        {value ? <img src={value} alt="" onError={() => setError("Bu adresteki görsel açılmıyor.")} onLoad={() => setError("")} /> : <i aria-hidden="true" />}
        <input aria-label={`${label} adresi`} value={value ?? ""} onChange={(event) => onChange(event.target.value)} placeholder="https://… ya da görseli buraya sürükleyin" />
        <label className="blg-soft-btn">
          {busy ? <Loader2 size={14} className="jmu-spin" /> : <Upload size={14} />} {busy ? "Yükleniyor…" : "Yükle"}
          <input type="file" accept="image/*" hidden disabled={busy} onChange={(event) => { upload(event.target.files[0]); event.target.value = ""; }} />
        </label>
      </div>
      {error && <small role="alert" className="ws-error">{error}</small>}
    </div>
  );
};

export default ImageField;
