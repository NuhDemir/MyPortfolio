import { useEffect, useState } from "react";
import { Check, ImagePlus, Link2, Upload, X } from "lucide-react";
import { optimizeImage } from "../../utils/imageTools.js";
import "./QuickCoverModal.css";

/**
 * QuickCoverModal — One-click cover image updater usable right after JSON
 * import or directly from Blog, Project, and Resource lists without opening
 * the full edit form. Supports drag & drop file upload (Cloudinary) or URL.
 */
const QuickCoverModal = ({
  isOpen,
  title = "",
  currentUrl = "",
  currentFit = "cover",
  showFitSelector = false,
  showSyncHero = false,
  onClose,
  onSave,
}) => {
  const [mode, setMode] = useState("file"); // "file" | "url"
  const [file, setFile] = useState(null);
  const [url, setUrl] = useState(currentUrl || "");
  const [preview, setPreview] = useState(currentUrl || "");
  const [fit, setFit] = useState(currentFit || "cover");
  const [syncHero, setSyncHero] = useState(true);
  const [dragging, setDragging] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [crop, setCrop] = useState(false);
  const [focal, setFocal] = useState({ x: 0.5, y: 0.5 });

  useEffect(() => {
    if (!isOpen) return;
    setFile(null);
    setUrl(currentUrl || "");
    setPreview(currentUrl || "");
    setFit(currentFit || "cover");
    setSyncHero(true);
    setCrop(false);
    setFocal({ x: 0.5, y: 0.5 });
    setError("");
    setMode(currentUrl ? "url" : "file");
  }, [isOpen, currentUrl, currentFit]);

  useEffect(() => {
    if (!isOpen) return undefined;
    const onKey = (e) => {
      if (e.key === "Escape" && !saving) onClose?.();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [isOpen, saving, onClose]);

  if (!isOpen) return null;

  const acceptFile = (picked) => {
    if (!picked) return;
    if (!picked.type.startsWith("image/")) {
      setError("Lütfen geçerli bir görsel dosyası seçin.");
      return;
    }
    setError("");
    setFile(picked);
    setMode("file");
    setPreview(URL.createObjectURL(picked));
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setDragging(false);
    acceptFile(e.dataTransfer?.files?.[0]);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (mode === "file" && !file) {
      setError("Lütfen bir görsel dosyası seçin veya URL sekmesine geçin.");
      return;
    }
    if (mode === "url" && !url.trim()) {
      setError("Lütfen geçerli bir görsel URL'i girin.");
      return;
    }

    setSaving(true);
    setError("");
    try {
      await onSave({
        // Tarayıcıda küçültülüp WebP yapılır; kırpma odak noktasını korur
        file: mode === "file" ? await optimizeImage(file, { ratio: crop ? 16 / 9 : null, focal }) : null,
        url: mode === "url" ? url.trim() : "",
        fit,
        syncHero,
      });
      onClose?.();
    } catch (err) {
      setError(err?.message || "Görsel güncellenirken bir hata oluştu.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="qcm-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Hızlı kapak görseli güncelle"
      onClick={() => !saving && onClose?.()}
    >
      <form
        className="qcm-modal"
        onClick={(e) => e.stopPropagation()}
        onSubmit={handleSubmit}
      >
        <header className="qcm-head">
          <div>
            <span className="qcm-eyebrow">Hızlı Medya Güncelle</span>
            <h3>{title || "Kapak Görseli"}</h3>
          </div>
          <button
            type="button"
            className="admin-btn-icon"
            onClick={onClose}
            disabled={saving}
            aria-label="Kapat"
          >
            <X size={16} />
          </button>
        </header>

        <div className="qcm-body">
          <div className="qcm-tabs" role="tablist">
            <button
              type="button"
              role="tab"
              aria-selected={mode === "file"}
              className={`qcm-tab ${mode === "file" ? "is-on" : ""}`}
              onClick={() => setMode("file")}
            >
              <Upload size={14} /> Dosya Yükle (Cloudinary)
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === "url"}
              className={`qcm-tab ${mode === "url" ? "is-on" : ""}`}
              onClick={() => setMode("url")}
            >
              <Link2 size={14} /> Görsel URL Yapıştır
            </button>
          </div>

          {mode === "file" ? (
            <label
              className={`qcm-dropzone ${dragging ? "is-drag" : ""}`}
              onDragOver={(e) => {
                e.preventDefault();
                setDragging(true);
              }}
              onDragLeave={() => setDragging(false)}
              onDrop={handleDrop}
            >
              <input
                type="file"
                accept="image/*"
                hidden
                onChange={(e) => acceptFile(e.target.files?.[0])}
              />
              <ImagePlus size={26} />
              <strong>
                {file ? file.name : "Görseli buraya sürükle veya tıkla"}
              </strong>
              <span>PNG, JPG, WebP — Cloudinary&apos;ye otomatik yüklenir</span>
            </label>
          ) : (
            <label className="qcm-url-field">
              <span>Görsel Bağlantısı</span>
              <input
                type="url"
                value={url}
                onChange={(e) => {
                  setUrl(e.target.value);
                  setPreview(e.target.value);
                  setError("");
                }}
                placeholder="https://res.cloudinary.com/..."
                autoFocus
              />
            </label>
          )}

          {preview && (
            <div className={`qcm-preview qcm-preview--${fit}`}>
              <img
                src={preview}
                alt="Kapak önizleme"
                style={crop && mode === "file" ? { aspectRatio: "16 / 9", objectFit: "cover", objectPosition: `${focal.x * 100}% ${focal.y * 100}%` } : undefined}
              />
            </div>
          )}

          {mode === "file" && file && (
            <fieldset className="qcm-check" style={{ border: 0, padding: 0, display: "grid", gap: 8 }}>
              <label><input type="checkbox" checked={crop} onChange={(e) => setCrop(e.target.checked)} /> 16:9 kırp (odak noktasını seç)</label>
              {crop && [["x", "Yatay odak"], ["y", "Dikey odak"]].map(([axis, label]) => (
                <label key={axis}>{label} <input type="range" min="0" max="1" step="0.01" value={focal[axis]} onChange={(e) => setFocal({ ...focal, [axis]: Number(e.target.value) })} /></label>
              ))}
            </fieldset>
          )}

          {showFitSelector && (
            <div className="qcm-fit">
              <span>Görsel Sığdırma</span>
              <div className="qcm-fit__opts">
                {[
                  ["cover", "Kapla"],
                  ["contain", "Sığdır (Kitap)"],
                  ["auto", "Orijinal"],
                ].map(([val, label]) => (
                  <button
                    key={val}
                    type="button"
                    className={`qcm-fit__btn ${fit === val ? "is-on" : ""}`}
                    onClick={() => setFit(val)}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
          )}

          {showSyncHero && (
            <label className="qcm-check">
              <input
                type="checkbox"
                checked={syncHero}
                onChange={(e) => setSyncHero(e.target.checked)}
              />
              <span>Proje detay sahne görselini (heroImageUrl) de eşzamanlı güncelle</span>
            </label>
          )}

          {error && <p className="qcm-err" role="alert">{error}</p>}
        </div>

        <footer className="qcm-foot">
          <button
            type="button"
            className="admin-btn admin-btn--cancel"
            onClick={onClose}
            disabled={saving}
          >
            İptal
          </button>
          <button
            type="submit"
            className="admin-btn admin-btn--primary"
            disabled={saving}
          >
            <Check size={14} /> {saving ? "Yükleniyor…" : "Görseli Kaydet"}
          </button>
        </footer>
      </form>
    </div>
  );
};

export default QuickCoverModal;
