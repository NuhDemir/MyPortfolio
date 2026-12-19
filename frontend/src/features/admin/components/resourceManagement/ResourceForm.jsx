import { useState } from "react";
import { ArrowLeft, Upload, Link2, ImageIcon, X, Plus, Trash2 } from "lucide-react";
import { createResource, updateResource } from "../../services/resourceService.js";
import { showAdminToast } from "../../utils/adminToast.js";

const TYPES = [
  { value: "kitap", label: "Kitap" },
  { value: "video", label: "Video" },
  { value: "makale", label: "Makale" },
  { value: "kurs", label: "Kurs" },
  { value: "arac", label: "Araç" },
  { value: "diger", label: "Diğer" },
];

const DIFFICULTIES = [
  { value: "", label: "Yok" },
  { value: "baslangic", label: "Başlangıç" },
  { value: "orta", label: "Orta" },
  { value: "ileri", label: "İleri" },
  { value: "uzman", label: "Uzman" },
];

const LANGUAGES = [
  { value: "tr", label: "Türkçe" },
  { value: "en", label: "İngilizce" },
  { value: "de", label: "Almanca" },
  { value: "fr", label: "Fransızca" },
  { value: "es", label: "İspanyolca" },
];

const CURATION_STATUSES = [
  { value: "", label: "Belirtilmedi" },
  { value: "okudum", label: "Okudum / Tamamladım" },
  { value: "okuyorum", label: "Şu An İnceliyorum" },
  { value: "referans", label: "Başucu Referansı" },
  { value: "sirada", label: "Sırada" },
];

const PRICE_MODELS = [
  { value: "", label: "Belirtilmedi" },
  { value: "ucretsiz", label: "Ücretsiz" },
  { value: "freemium", label: "Freemium" },
  { value: "ucretli", label: "Ücretli" },
];

const toLines = (arr) => (Array.isArray(arr) ? arr.join("\n") : "");
const fromLines = (text) =>
  String(text || "")
    .split(/\r?\n/)
    .map((s) => s.trim())
    .filter(Boolean);

const INITIAL_STATE = {
  title: "",
  url: "",
  description: "",
  type: "diger",
  tags: "",
  author: "",
  rating: 0,
  language: "tr",
  difficulty: "",
  notes: "",
  whyRecommend: "",
  keyTakeawaysText: "",
  idealForText: "",
  skipIfText: "",
  curationStatus: "",
  priceModel: "",
  estimatedTime: "",
  releaseYear: "",
  collection: "",
  coverImageFit: "cover",
  isActive: true,
  isFeatured: false,
};

const ResourceForm = ({ editData, onSuccess, onCancel }) => {
  const existingCover = editData?.coverImage || "";

  const [form, setForm] = useState(() => {
    if (editData) {
      return {
        title: editData.title || "",
        url: editData.url || "",
        description: editData.description || "",
        type: editData.type || "diger",
        tags: Array.isArray(editData.tags) ? editData.tags.join(", ") : (editData.tags || ""),
        author: editData.author || "",
        rating: editData.rating ?? 0,
        language: editData.language || "tr",
        difficulty: editData.difficulty || "",
        notes: editData.notes || "",
        whyRecommend: editData.whyRecommend || "",
        keyTakeawaysText: toLines(editData.keyTakeaways),
        idealForText: toLines(editData.audience?.idealFor),
        skipIfText: toLines(editData.audience?.skipIf),
        curationStatus: editData.curation?.status || "",
        priceModel: editData.curation?.priceModel || "",
        estimatedTime: editData.curation?.estimatedTime || "",
        releaseYear: editData.curation?.releaseYear ? String(editData.curation.releaseYear) : "",
        collection: editData.curation?.collection || "",
        coverImageFit: editData.coverImageFit || "cover",
        isActive: editData.isActive !== false,
        isFeatured: editData.isFeatured === true,
      };
    }
    return { ...INITIAL_STATE };
  });

  const [quotes, setQuotes] = useState(() =>
    Array.isArray(editData?.quotes) ? editData.quotes.map((q) => ({ text: q.text || "", locator: q.locator || "", note: q.note || "" })) : [],
  );
  const [links, setLinks] = useState(() =>
    Array.isArray(editData?.links) ? editData.links.map((l) => ({ label: l.label || "", url: l.url || "" })) : [],
  );

  const [coverMode, setCoverMode] = useState(existingCover && !existingCover.startsWith("data:") ? "url" : "file");
  const [coverUrl, setCoverUrl] = useState(coverMode === "url" ? existingCover : "");
  const [coverFile, setCoverFile] = useState(null);
  const [coverPreview, setCoverPreview] = useState(existingCover || "");
  const [submitting, setSubmitting] = useState(false);

  const handleChange = (field) => (e) => {
    const value = e.target.type === "checkbox" ? e.target.checked : e.target.value;
    setForm((prev) => ({ ...prev, [field]: value }));
  };

  const addQuote = () => setQuotes((prev) => [...prev, { text: "", locator: "", note: "" }]);
  const updateQuote = (i, key, val) =>
    setQuotes((prev) => prev.map((q, idx) => (idx === i ? { ...q, [key]: val } : q)));
  const removeQuote = (i) => setQuotes((prev) => prev.filter((_, idx) => idx !== i));

  const addLink = () => setLinks((prev) => [...prev, { label: "", url: "" }]);
  const updateLink = (i, key, val) =>
    setLinks((prev) => prev.map((l, idx) => (idx === i ? { ...l, [key]: val } : l)));
  const removeLink = (i) => setLinks((prev) => prev.filter((_, idx) => idx !== i));

  const handleCoverFileChange = (e) => {
    const file = e.target.files?.[0];
    if (file) {
      setCoverFile(file);
      setCoverPreview(URL.createObjectURL(file));
    }
  };

  const handleCoverUrlChange = (e) => {
    const url = e.target.value;
    setCoverUrl(url);
    if (url) {
      setCoverPreview(url);
    } else if (existingCover && coverMode === "url") {
      setCoverPreview(existingCover);
    } else {
      setCoverPreview("");
    }
  };

  const clearCover = () => {
    setCoverFile(null);
    setCoverUrl("");
    setCoverPreview("");
  };

  const switchCoverMode = (mode) => {
    setCoverMode(mode);
    setCoverFile(null);
    if (mode === "url") {
      setCoverUrl(existingCover || "");
      setCoverPreview(existingCover || "");
    } else {
      setCoverUrl("");
      setCoverPreview(existingCover && coverMode === "file" ? existingCover : "");
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);

    try {
      const formData = new FormData();
      formData.append("title", form.title);
      formData.append("url", form.url);
      formData.append("description", form.description);
      formData.append("type", form.type);
      formData.append("tags", form.tags);
      formData.append("author", form.author);
      formData.append("rating", String(form.rating));
      formData.append("language", form.language);
      formData.append("difficulty", form.difficulty || "");
      formData.append("notes", form.notes);
      formData.append("whyRecommend", form.whyRecommend);
      formData.append("keyTakeaways", JSON.stringify(fromLines(form.keyTakeawaysText)));
      formData.append(
        "quotes",
        JSON.stringify(quotes.filter((q) => q.text.trim())),
      );
      formData.append(
        "audience",
        JSON.stringify({
          idealFor: fromLines(form.idealForText),
          skipIf: fromLines(form.skipIfText),
        }),
      );
      formData.append(
        "curation",
        JSON.stringify({
          status: form.curationStatus || null,
          priceModel: form.priceModel || null,
          estimatedTime: form.estimatedTime.trim(),
          releaseYear: form.releaseYear ? Number(form.releaseYear) : null,
          collection: form.collection.trim(),
        }),
      );
      formData.append(
        "links",
        JSON.stringify(links.filter((l) => l.label.trim() && l.url.trim())),
      );
      formData.append("isActive", String(form.isActive));
      formData.append("isFeatured", String(form.isFeatured));
      formData.append("coverImageFit", form.coverImageFit || "cover");

      if (coverMode === "file" && coverFile) {
        formData.append("coverImage", coverFile);
      } else if (coverMode === "url" && coverUrl) {
        formData.append("coverImage", coverUrl);
      }

      if (editData) {
        await updateResource(editData._id || editData.id, formData);
        showAdminToast("Kaynak güncellendi.", { type: "success" });
      } else {
        await createResource(formData);
        showAdminToast("Kaynak oluşturuldu.", { type: "success" });
      }

      onSuccess();
    } catch (err) {
      showAdminToast(err.message, { type: "error" });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="admin-form-container">
      <div className="admin-form-header">
        <button type="button" className="admin-btn-icon" onClick={onCancel} title="Geri don">
          <ArrowLeft size={18} />
        </button>
        <h2>{editData ? "Kaynagi Duzenle" : "Yeni Kaynak Ekle"}</h2>
      </div>
      <form className="admin-form" onSubmit={handleSubmit}>
        <div className="form-grid">
          <div className="form-group">
            <label>Baslik *</label>
            <input type="text" value={form.title} onChange={handleChange("title")} required />
          </div>
          <div className="form-group">
            <label>URL *</label>
            <input type="url" value={form.url} onChange={handleChange("url")} required placeholder="https://" />
          </div>
          <div className="form-group">
            <label>Tur</label>
            <select value={form.type} onChange={handleChange("type")}>
              {TYPES.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
            </select>
          </div>
          <div className="form-group">
            <label>Yazar / Kaynak</label>
            <input type="text" value={form.author} onChange={handleChange("author")} />
          </div>
          <div className="form-group">
            <label>Dil</label>
            <select value={form.language} onChange={handleChange("language")}>
              {LANGUAGES.map((l) => <option key={l.value} value={l.value}>{l.label}</option>)}
            </select>
          </div>
          <div className="form-group">
            <label>Zorluk</label>
            <select value={form.difficulty} onChange={handleChange("difficulty")}>
              {DIFFICULTIES.map((d) => <option key={d.value} value={d.value}>{d.label}</option>)}
            </select>
          </div>
          <div className="form-group">
            <label>Puan (0-5)</label>
            <input type="number" min="0" max="5" step="1" value={form.rating} onChange={handleChange("rating")} />
          </div>
          <div className="form-group">
            <label>Etiketler (virgulle ayirin)</label>
            <input type="text" value={form.tags} onChange={handleChange("tags")} placeholder="react, frontend" />
          </div>
          <div className="form-group form-group--full">
            <label>Açıklama</label>
            <textarea rows="3" value={form.description} onChange={handleChange("description")} />
          </div>
          <div className="form-group form-group--full">
            <label>Neden Öneriyorum? (Kısa Küratör Gerekçesi)</label>
            <textarea rows="2" value={form.whyRecommend} onChange={handleChange("whyRecommend")} placeholder="Bu kaynağı rafıma alma nedenim..." />
          </div>

          <div className="form-group">
            <label>Okuma / İnceleme Durumu</label>
            <select value={form.curationStatus} onChange={handleChange("curationStatus")}>
              {CURATION_STATUSES.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
            </select>
          </div>
          <div className="form-group">
            <label>Erişim / Ücret Modeli</label>
            <select value={form.priceModel} onChange={handleChange("priceModel")}>
              {PRICE_MODELS.map((p) => <option key={p.value} value={p.value}>{p.label}</option>)}
            </select>
          </div>
          <div className="form-group">
            <label>Koleksiyon / Patika</label>
            <input type="text" value={form.collection} onChange={handleChange("collection")} placeholder="Örn: Mimari Temeller" />
          </div>
          <div className="form-group">
            <label>Tahmini Süre</label>
            <input type="text" value={form.estimatedTime} onChange={handleChange("estimatedTime")} placeholder="Örn: ~10 saat, 45 dk, Sürekli referans" />
          </div>
          <div className="form-group">
            <label>Yayın Yılı</label>
            <input type="number" min="1950" max="2035" value={form.releaseYear} onChange={handleChange("releaseYear")} placeholder="2024" />
          </div>

          <div className="form-group form-group--full">
            <label>Öne Çıkan Çıkarımlar (her satır 1 madde)</label>
            <textarea rows="3" value={form.keyTakeawaysText} onChange={handleChange("keyTakeawaysText")} placeholder="Her satıra bir temel ders yazın..." />
          </div>
          <div className="form-group">
            <label>Kime Göre? (her satır 1 madde)</label>
            <textarea rows="3" value={form.idealForText} onChange={handleChange("idealForText")} placeholder="Örn: Dağıtık sistem tasarlayan backend geliştiriciler" />
          </div>
          <div className="form-group">
            <label>Kime Göre Değil? (her satır 1 madde)</label>
            <textarea rows="3" value={form.skipIfText} onChange={handleChange("skipIfText")} placeholder="Örn: Hızlı başlangıç arayan yeni başlayanlar" />
          </div>

          <div className="form-group form-group--full">
            <label style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <span>Altını Çizdiğim Alıntılar</span>
              <button type="button" className="admin-btn admin-btn--cancel" onClick={addQuote} style={{ padding: "4px 10px", fontSize: 12 }}>
                <Plus size={14} /> Alıntı Ekle
              </button>
            </label>
            {quotes.map((q, i) => (
              <div key={i} style={{ display: "grid", gap: 8, padding: 10, border: "1px solid rgba(128,128,128,0.25)", borderRadius: 8, marginTop: 8 }}>
                <textarea rows="2" value={q.text} onChange={(e) => updateQuote(i, "text", e.target.value)} placeholder="Alıntı metni..." />
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr auto", gap: 8 }}>
                  <input type="text" value={q.locator} onChange={(e) => updateQuote(i, "locator", e.target.value)} placeholder="Sayfa / Dakika (ör. Bölüm 3 · s. 84)" />
                  <input type="text" value={q.note} onChange={(e) => updateQuote(i, "note", e.target.value)} placeholder="Kısa kenar notu (opsiyonel)" />
                  <button type="button" className="admin-btn-icon" onClick={() => removeQuote(i)} aria-label="Alıntıyı sil">
                    <Trash2 size={15} />
                  </button>
                </div>
              </div>
            ))}
          </div>

          <div className="form-group form-group--full">
            <label style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <span>Ek Bağlantılar (GitHub, Çeviri, Özet vb.)</span>
              <button type="button" className="admin-btn admin-btn--cancel" onClick={addLink} style={{ padding: "4px 10px", fontSize: 12 }}>
                <Plus size={14} /> Link Ekle
              </button>
            </label>
            {links.map((l, i) => (
              <div key={i} style={{ display: "grid", gridTemplateColumns: "1fr 2fr auto", gap: 8, marginTop: 8 }}>
                <input type="text" value={l.label} onChange={(e) => updateLink(i, "label", e.target.value)} placeholder="Etiket (ör. GitHub)" />
                <input type="url" value={l.url} onChange={(e) => updateLink(i, "url", e.target.value)} placeholder="https://..." />
                <button type="button" className="admin-btn-icon" onClick={() => removeLink(i)} aria-label="Linki sil">
                  <Trash2 size={15} />
                </button>
              </div>
            ))}
          </div>

          <div className="form-group form-group--full">
            <label>Kişisel Notlar (Markdown destekli)</label>
            <textarea rows="4" value={form.notes} onChange={handleChange("notes")} />
          </div>

          <div className="form-group form-group--full">
            <label>Kapak Gorseli</label>

            {coverPreview && (
              <div className="res-cover-preview">
                <img src={coverPreview} alt="Onizleme" />
                <button type="button" className="res-cover-clear" onClick={clearCover} aria-label="Gorseli kaldir">
                  <X size={14} />
                </button>
              </div>
            )}

            <div className="res-cover-mode-tabs">
              <button
                type="button"
                className={`res-cover-mode-btn ${coverMode === "url" ? "res-cover-mode-btn--active" : ""}`}
                onClick={() => switchCoverMode("url")}
              >
                <Link2 size={14} /> URL
              </button>
              <button
                type="button"
                className={`res-cover-mode-btn ${coverMode === "file" ? "res-cover-mode-btn--active" : ""}`}
                onClick={() => switchCoverMode("file")}
              >
                <Upload size={14} /> Dosya Yukle
              </button>
            </div>

            {coverMode === "url" ? (
              <input
                type="url"
                value={coverUrl}
                onChange={handleCoverUrlChange}
                placeholder="https://example.com/image.jpg"
                className="res-cover-url-input"
              />
            ) : (
              <div className="form-file-field">
                <ImageIcon size={16} />
                <input type="file" accept="image/*" onChange={handleCoverFileChange} />
                {coverFile && <span className="res-cover-file-name">{coverFile.name}</span>}
              </div>
            )}
          </div>

          <div className="form-group">
            <label>Gorsel Boyutlandirma</label>
            <div className="res-cover-mode-tabs">
              <button
                type="button"
                className={`res-cover-mode-btn ${form.coverImageFit === "cover" ? "res-cover-mode-btn--active" : ""}`}
                onClick={() => setForm((prev) => ({ ...prev, coverImageFit: "cover" }))}
              >
                Kapla
              </button>
              <button
                type="button"
                className={`res-cover-mode-btn ${form.coverImageFit === "contain" ? "res-cover-mode-btn--active" : ""}`}
                onClick={() => setForm((prev) => ({ ...prev, coverImageFit: "contain" }))}
              >
                Sigdir
              </button>
              <button
                type="button"
                className={`res-cover-mode-btn ${form.coverImageFit === "auto" ? "res-cover-mode-btn--active" : ""}`}
                onClick={() => setForm((prev) => ({ ...prev, coverImageFit: "auto" }))}
              >
                Orjinal
              </button>
            </div>
          </div>

          <div className="form-group form-group--checkbox">
            <label>
              <input type="checkbox" checked={form.isActive} onChange={handleChange("isActive")} />
              Aktif
            </label>
          </div>
          <div className="form-group form-group--checkbox">
            <label>
              <input type="checkbox" checked={form.isFeatured} onChange={handleChange("isFeatured")} />
              One Cikan
            </label>
          </div>
        </div>

        <div className="form-actions">
          <button type="submit" className="admin-btn admin-btn--primary" disabled={submitting}>
            {submitting ? "Kaydediliyor..." : editData ? "Guncelle" : "Olustur"}
          </button>
          <button type="button" className="admin-btn admin-btn--cancel" onClick={onCancel}>
            Iptal
          </button>
        </div>
      </form>
    </div>
  );
};

export default ResourceForm;
