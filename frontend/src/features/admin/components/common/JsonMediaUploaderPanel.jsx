import { useMemo, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  ImagePlus,
  Link2,
  Loader2,
  Plus,
  Sparkles,
  Upload,
} from "lucide-react";
import { scanJsonMediaSlots } from "../../utils/jsonMediaSlots.js";
import { showAdminToast } from "../../utils/adminToast.js";
import "./JsonMediaUploaderPanel.css";

const STATUS_META = {
  missing: { label: "Eksik", cls: "is-missing" },
  placeholder: { label: "Örnek URL", cls: "is-placeholder" },
  ready: { label: "Hazır", cls: "is-ready" },
};

const SlotRow = ({ slot, domain, uploadingId, onUploadFile, onApplyUrl }) => {
  const [urlOpen, setUrlOpen] = useState(false);
  const [urlDraft, setUrlDraft] = useState(slot.url || "");
  const [syncCover, setSyncCover] = useState(Boolean(slot.isCover));
  const isUploading = uploadingId === slot.id;
  const st = STATUS_META[slot.status] || STATUS_META.ready;

  const handleFile = (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    onUploadFile(slot, file, { syncCover });
  };

  const submitUrl = (e) => {
    e.preventDefault();
    const clean = urlDraft.trim();
    if (!clean) return;
    onApplyUrl(slot, clean, { syncCover });
    setUrlOpen(false);
  };

  return (
    <li className={`jmu-slot is-${slot.status}`}>
      <div className="jmu-slot__thumb">
        {slot.url ? (
          <img src={slot.url} alt={slot.label} loading="lazy" decoding="async" />
        ) : (
          <ImagePlus size={18} />
        )}
      </div>

      <div className="jmu-slot__info">
        <div className="jmu-slot__head">
          <span className="jmu-slot__group">{slot.group}</span>
          <strong>{slot.label}</strong>
          <span className={`jmu-badge ${st.cls}`}>{st.label}</span>
        </div>
        <p className="jmu-slot__hint">{slot.hint}</p>
        {slot.url && <code className="jmu-slot__url" title={slot.url}>{slot.url}</code>}

        {slot.isCover && (
          <label className="jmu-sync-check">
            <input
              type="checkbox"
              checked={syncCover}
              onChange={(e) => setSyncCover(e.target.checked)}
            />
            <span>
              {domain === "project"
                ? "Hero ve OG görsellerini de eşitle"
                : "SEO OG görselini de eşitle"}
            </span>
          </label>
        )}

        {urlOpen && (
          <form className="jmu-url-form" onSubmit={submitUrl}>
            <input
              type="url"
              value={urlDraft}
              onChange={(e) => setUrlDraft(e.target.value)}
              placeholder="https://res.cloudinary.com/..."
              required
            />
            <button type="submit" className="admin-btn admin-btn--primary">Uygula</button>
          </form>
        )}
      </div>

      <div className="jmu-slot__actions">
        <label className={`admin-btn admin-btn--primary jmu-upload-btn ${isUploading ? "is-busy" : ""}`}>
          {isUploading ? <Loader2 size={13.5} className="jmu-spin" /> : <Upload size={13.5} />}
          <span>{isUploading ? "Yükleniyor…" : slot.url ? "Değiştir" : "Yükle"}</span>
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp,image/gif"
            disabled={isUploading}
            onChange={handleFile}
            hidden
          />
        </label>
        <button
          type="button"
          className="admin-btn admin-btn--secondary"
          onClick={() => { setUrlDraft(slot.url || ""); setUrlOpen((v) => !v); }}
          title="Harici görsel URL'i yapıştır"
        >
          <Link2 size={13.5} /> URL
        </button>
      </div>
    </li>
  );
};

/**
 * JsonMediaUploaderPanel — Rendered right inside the "Önizle" flow of both
 * BlogJsonPanel and ProjectJsonPanel. Scans every cover, hero, OG, gallery,
 * Markdown inline image, Before/After slider, and interactive block image slot,
 * uploads files to Cloudinary, and patches the JSON draft live before "Uygula".
 */
const JsonMediaUploaderPanel = ({
  domain = "blog",
  data,
  onUploadMedia,
  onPatchSlot,
  onAppendMedia,
}) => {
  const [uploadingId, setUploadingId] = useState("");
  const [filter, setFilter] = useState("all"); // all | attention
  const [addCaption, setAddCaption] = useState("");
  const [addTarget, setAddTarget] = useState(domain === "blog" ? "content" : "gallery");

  const scan = useMemo(() => scanJsonMediaSlots(data, domain), [data, domain]);

  if (!data || !scan.groups.length) return null;

  const handleUploadFile = async (slot, file, options) => {
    if (file.size > 5 * 1024 * 1024) {
      showAdminToast("Görsel en fazla 5 MB olabilir.", { type: "error" });
      return;
    }
    setUploadingId(slot.id);
    try {
      const res = await onUploadMedia(file);
      if (!res?.url) throw new Error("Yükleme sonrası görsel URL'i dönmedi.");
      onPatchSlot(slot, res.url, options);
      showAdminToast(`${slot.label} yüklendi ve JSON güncellendi.`, { type: "success" });
    } catch (err) {
      showAdminToast(err?.message || "Görsel yüklenemedi.", { type: "error" });
    } finally {
      setUploadingId("");
    }
  };

  const handleApplyUrl = (slot, url, options) => {
    onPatchSlot(slot, url, options);
    showAdminToast(`${slot.label} URL'i JSON'a işlendi.`, { type: "success" });
  };

  const handleAppendFile = async (itemIndex, e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      showAdminToast("Görsel en fazla 5 MB olabilir.", { type: "error" });
      return;
    }
    const key = `append-${itemIndex}`;
    setUploadingId(key);
    try {
      const res = await onUploadMedia(file);
      if (!res?.url) throw new Error("Yükleme sonrası görsel URL'i dönmedi.");
      onAppendMedia(itemIndex, {
        url: res.url,
        caption: addCaption || file.name.replace(/\.[^.]+$/, ""),
        target: addTarget,
      });
      setAddCaption("");
      showAdminToast(
        addTarget === "content"
          ? "Görsel Cloudinary'ye yüklendi ve Markdown içeriğine eklendi."
          : "Görsel Cloudinary'ye yüklendi ve galeriye eklendi.",
        { type: "success" },
      );
    } catch (err) {
      showAdminToast(err?.message || "Görsel eklenemedi.", { type: "error" });
    } finally {
      setUploadingId("");
    }
  };

  return (
    <section className="jmu-panel" aria-label="İçerik ve kapak görsellerini yükle">
      <header className="jmu-head">
        <div>
          <span className="jmu-eyebrow">
            <Sparkles size={11} /> ÖNİZLEME MEDYA STÜDYOSU · {scan.total} GÖRSEL ALANI
          </span>
          <h4>Kapak &amp; İçerik Görsellerini Yükle (Uygula öncesi JSON&apos;a otomatik işlenir)</h4>
          <p>
            JSON içindeki kapak, SEO/OG, galeri, Markdown <code>![alt](url)</code>, Önce/Sonra ve
            interaktif blok görselleri otomatik tarandı. Dosya yüklediğinde Cloudinary URL&apos;i
            JSON&apos;a anında yazılır.
          </p>
        </div>

        <div className="jmu-summary">
          {scan.needsAttentionCount > 0 ? (
            <span className="jmu-stat is-warn">
              <AlertTriangle size={13} /> {scan.needsAttentionCount} bekliyor
            </span>
          ) : (
            <span className="jmu-stat is-ok">
              <CheckCircle2 size={13} /> Tümü hazır
            </span>
          )}
          <div className="jmu-filter" role="tablist" aria-label="Görsel filtresi">
            <button
              type="button"
              role="tab"
              aria-selected={filter === "all"}
              className={filter === "all" ? "is-on" : ""}
              onClick={() => setFilter("all")}
            >
              Tümü ({scan.total})
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={filter === "attention"}
              className={filter === "attention" ? "is-on" : ""}
              onClick={() => setFilter("attention")}
            >
              Eksik / Örnek ({scan.needsAttentionCount})
            </button>
          </div>
        </div>
      </header>

      <div className="jmu-groups">
        {scan.groups.map((group) => {
          const visibleSlots =
            filter === "attention"
              ? group.slots.filter((s) => s.status !== "ready")
              : group.slots;
          const appendKey = `append-${group.itemIndex}`;
          const isAppending = uploadingId === appendKey;

          return (
            <div key={`${group.itemIndex}-${group.slug}`} className="jmu-group">
              <div className="jmu-group__head">
                <div>
                  <strong>{group.title}</strong>
                  {group.slug && <code>/{group.slug}</code>}
                </div>
                <span>{group.slots.length} görsel slotu</span>
              </div>

              {visibleSlots.length === 0 ? (
                <p className="jmu-empty">Bu öğede eksik veya örnek görsel kalmadı.</p>
              ) : (
                <ul className="jmu-slots">
                  {visibleSlots.map((slot) => (
                    <SlotRow
                      key={slot.id}
                      slot={slot}
                      domain={domain}
                      uploadingId={uploadingId}
                      onUploadFile={handleUploadFile}
                      onApplyUrl={handleApplyUrl}
                    />
                  ))}
                </ul>
              )}

              {/* Extra image append bar (insert new in-content Markdown image or gallery item) */}
              <div className="jmu-append">
                <input
                  type="text"
                  className="admin-input"
                  value={addCaption}
                  onChange={(e) => setAddCaption(e.target.value)}
                  placeholder="Yeni görsel açıklaması / alt metin (isteğe bağlı)"
                />
                {domain === "blog" && (
                  <select
                    className="admin-input jmu-append__sel"
                    value={addTarget}
                    onChange={(e) => setAddTarget(e.target.value)}
                    aria-label="Görsel eklenecek yer"
                  >
                    <option value="content">İçeriğe ekle (Markdown)</option>
                    <option value="gallery">Galeriye ekle</option>
                  </select>
                )}
                <label className="admin-btn admin-btn--secondary">
                  {isAppending ? <Loader2 size={13.5} className="jmu-spin" /> : <Plus size={13.5} />}
                  <span>
                    {isAppending
                      ? "Yükleniyor…"
                      : domain === "blog" && addTarget === "content"
                        ? "İçeriğe Görsel Yükle"
                        : "Galeriye Görsel Yükle"}
                  </span>
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp,image/gif"
                    disabled={isAppending}
                    onChange={(e) => handleAppendFile(group.itemIndex, e)}
                    hidden
                  />
                </label>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
};

export default JsonMediaUploaderPanel;
