import { useEffect, useState } from "react";
import { trackVersion, untrackVersion } from "@core";
import DraftRecovery from "../common/DraftRecovery.jsx";
import { useDraftAutosave } from "../../hooks/useDraftAutosave.js";
import { describeError, showFieldErrors } from "../../utils/formErrors.js";
import { optimizeImage } from "../../utils/imageTools.js";
import {
  ArrowLeft,
  Award,
  ImageIcon,
  Link2,
  Loader2,
  Plus,
  Trash2,
  Upload,
  Wand2,
  X,
} from "lucide-react";
import {
  createResource,
  fetchResourceUrlMetadata,
  updateResource,
} from "../../services/resourceService.js";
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
  progress: 0,
  priority: 5,
  verdict: "",
  isEssential: false,
  coverImageFit: "cover",
  isActive: true,
  isFeatured: false,
};

const ResourceForm = ({ editData, initialPrefill = null, onSuccess, onCancel }) => {
  const seed = editData || initialPrefill;
  const existingCover = seed?.coverImage || "";

  const [form, setForm] = useState(() => {
    if (seed) {
      return {
        title: seed.title || "",
        url: seed.url || "",
        description: seed.description || "",
        type: seed.type || "diger",
        tags: Array.isArray(seed.tags) ? seed.tags.join(", ") : (seed.tags || ""),
        author: seed.author || "",
        rating: seed.rating ?? 0,
        language: seed.language || "tr",
        difficulty: seed.difficulty || "",
        notes: seed.notes || "",
        whyRecommend: seed.whyRecommend || "",
        keyTakeawaysText: toLines(seed.keyTakeaways),
        idealForText: toLines(seed.audience?.idealFor),
        skipIfText: toLines(seed.audience?.skipIf),
        curationStatus: seed.curation?.status || "",
        priceModel: seed.curation?.priceModel || "",
        estimatedTime: seed.curation?.estimatedTime || "",
        releaseYear: seed.curation?.releaseYear ? String(seed.curation.releaseYear) : "",
        collection: seed.curation?.collection || "",
        progress: Number(seed.curation?.progress) || 0,
        priority: Number(seed.curation?.priority) || 5,
        verdict: seed.curation?.verdict || "",
        isEssential: Boolean(seed.curation?.isEssential),
        coverImageFit: seed.coverImageFit || "cover",
        isActive: seed.isActive !== false,
        isFeatured: seed.isFeatured === true,
      };
    }
    return { ...INITIAL_STATE };
  });

  const [quotes, setQuotes] = useState(() =>
    Array.isArray(seed?.quotes) ? seed.quotes.map((q) => ({ text: q.text || "", locator: q.locator || "", note: q.note || "" })) : [],
  );
  const [links, setLinks] = useState(() =>
    Array.isArray(seed?.links) ? seed.links.map((l) => ({ label: l.label || "", url: l.url || "" })) : [],
  );

  const [coverMode, setCoverMode] = useState(existingCover && !existingCover.startsWith("data:") ? "url" : "file");
  const [coverUrl, setCoverUrl] = useState(coverMode === "url" ? existingCover : "");
  const [coverFile, setCoverFile] = useState(null);
  const [coverPreview, setCoverPreview] = useState(existingCover || "");
  const [submitting, setSubmitting] = useState(false);
  const [fetchingMeta, setFetchingMeta] = useState(false);

  const recordId = editData?._id || editData?.id;
  const autosave = useDraftAutosave({
    key: `resource:${recordId ?? "yeni"}`,
    active: true,
    data: { form, quotes, links },
    onRestore: (draft) => {
      setForm(draft.form);
      setQuotes(draft.quotes);
      setLinks(draft.links);
    },
  });
  useEffect(() => {
    trackVersion(recordId, editData?.updatedAt);
    return () => untrackVersion(recordId);
  }, [recordId, editData?.updatedAt]);

  const handleAutoFetchMeta = async () => {
    if (!form.url?.trim()) {
      showAdminToast("Önce geçerli bir URL yapıştır.", { type: "info" });
      return;
    }
    setFetchingMeta(true);
    try {
      const meta = await fetchResourceUrlMetadata(form.url.trim());
      setForm((prev) => ({
        ...prev,
        title: prev.title || meta.title || "",
        description: prev.description || meta.description || "",
        author: prev.author || meta.author || "",
        type: prev.type === "diger" && meta.type ? meta.type : prev.type,
        language: meta.language || prev.language,
        estimatedTime: prev.estimatedTime || (meta.readingTimeMinutes ? `${meta.readingTimeMinutes} dk` : ""),
      }));
      if (meta.coverImage && !coverPreview) {
        setCoverMode("url");
        setCoverUrl(meta.coverImage);
        setCoverPreview(meta.coverImage);
      }
      const duplicate = meta.duplicate && String(meta.duplicate.id ?? meta.duplicate._id) !== String(recordId) ? meta.duplicate : null;
      showAdminToast(duplicate ? `Bu bağlantı zaten kayıtlı: "${duplicate.title}"` : "URL bilgileri dolduruldu.", { type: duplicate ? "error" : "success", durationMs: 5000 });
    } catch (err) {
      showAdminToast(err.message, { type: "error" });
    } finally {
      setFetchingMeta(false);
    }
  };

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

  const handleCoverFileChange = async (e) => {
    const picked = e.target.files?.[0];
    if (picked) {
      const file = await optimizeImage(picked);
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
          progress: Math.min(100, Math.max(0, Number(form.progress) || 0)),
          priority: Math.min(10, Math.max(1, Number(form.priority) || 5)),
          verdict: form.verdict.trim(),
          isEssential: Boolean(form.isEssential),
          lastReviewedAt: new Date().toISOString(),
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

      autosave.clear();
      onSuccess();
    } catch (err) {
      showAdminToast(describeError(err, "Kaynak kaydedilemedi."), { type: "error", durationMs: 6000 });
      showFieldErrors(err.issues);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="admin-form-container res-form">
      <div className="admin-form-header">
        <button type="button" className="admin-btn-icon" onClick={onCancel} title="Geri dön">
          <ArrowLeft size={18} />
        </button>
        <h2>{editData ? "Kaynağı Düzenle" : "Yeni Kaynak Ekle"}</h2>
      </div>

      <DraftRecovery autosave={autosave} />
      <form data-editor className="admin-form" onSubmit={handleSubmit}>
        {/* 1. Temel Kimlik */}
        <fieldset className="res-form__section">
          <legend>1 · Temel Bilgiler</legend>
          <div className="form-grid">
            <div className="form-group">
              <label>Başlık *</label>
              <input type="text" name="title" value={form.title} onChange={handleChange("title")} required />
            </div>
            <div className="form-group">
              <label>URL *</label>
              <div className="rsx-url-fetch">
                <input type="url" name="url" value={form.url} onChange={handleChange("url")} required placeholder="https://" />
                <button
                  type="button"
                  className="rsx-soft-btn"
                  onClick={handleAutoFetchMeta}
                  disabled={fetchingMeta || !form.url?.trim()}
                  title="URL'den başlık, açıklama ve kapak görselini otomatik çek"
                >
                  {fetchingMeta ? <Loader2 size={13.5} className="rsx-spin" /> : <Wand2 size={13.5} />}
                  <span>Otomatik Çek</span>
                </button>
              </div>
            </div>
            <div className="form-group">
              <label>Tür</label>
              <select value={form.type} onChange={handleChange("type")}>
                {TYPES.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
              </select>
            </div>
            <div className="form-group">
              <label>Yazar / Üretici</label>
              <input type="text" value={form.author} onChange={handleChange("author")} placeholder="Örn: Martin Kleppmann" />
            </div>
            <div className="form-group">
              <label>Dil</label>
              <select value={form.language} onChange={handleChange("language")}>
                {LANGUAGES.map((l) => <option key={l.value} value={l.value}>{l.label}</option>)}
              </select>
            </div>
            <div className="form-group">
              <label>Seviye</label>
              <select value={form.difficulty} onChange={handleChange("difficulty")}>
                {DIFFICULTIES.map((d) => <option key={d.value} value={d.value}>{d.label}</option>)}
              </select>
            </div>
            <div className="form-group">
              <label>Puan ({form.rating || 0} / 5)</label>
              <div className="res-form__stars" role="radiogroup" aria-label="Kaynak puanı">
                {[1, 2, 3, 4, 5].map((n) => (
                  <button
                    key={n}
                    type="button"
                    className={`res-form__star ${Number(form.rating) >= n ? "is-on" : ""}`}
                    onClick={() => setForm((prev) => ({ ...prev, rating: Number(prev.rating) === n ? 0 : n }))}
                    aria-label={`${n} yıldız`}
                  >
                    ★
                  </button>
                ))}
              </div>
            </div>
            <div className="form-group">
              <label>Etiketler (virgülle ayırın)</label>
              <input type="text" value={form.tags} onChange={handleChange("tags")} placeholder="mimari, react, backend" />
            </div>
            <div className="form-group form-group--full">
              <label>Kısa Açıklama</label>
              <textarea rows="2" value={form.description} onChange={handleChange("description")} placeholder="Kaynağın ne anlattığını 1-2 cümleyle özetle..." />
            </div>
          </div>
        </fieldset>

        {/* 2. Kürasyon & Kütüphane Meta */}
        <fieldset className="res-form__section">
          <legend>2 · Kürasyon & Kütüphane Bilgileri</legend>
          <div className="form-grid">
            <div className="form-group form-group--full">
              <label>Neden Öneriyorum? (Katalog Fişi ve Detay Sayfası Vurgusu)</label>
              <textarea rows="2" value={form.whyRecommend} onChange={handleChange("whyRecommend")} placeholder="Bu kaynağı rafıma alma nedenim ve bana kattığı bakış açısı..." />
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
              <input type="text" value={form.estimatedTime} onChange={handleChange("estimatedTime")} placeholder="Örn: ~14 saat, 45 dk, Sürekli referans" />
            </div>
            <div className="form-group">
              <label>Yayın Yılı</label>
              <input type="number" min="1950" max="2035" value={form.releaseYear} onChange={handleChange("releaseYear")} placeholder="2024" />
            </div>
            <div className="form-group">
              <label>Okuma / Tamamlama İlerlemesi (%{form.progress})</label>
              <input
                type="range"
                min="0"
                max="100"
                step="5"
                value={form.progress}
                onChange={handleChange("progress")}
              />
            </div>
            <div className="form-group">
              <label>Raf Önceliği ({form.priority} / 10)</label>
              <input
                type="range"
                min="1"
                max="10"
                step="1"
                value={form.priority}
                onChange={handleChange("priority")}
              />
            </div>
            <div className="form-group form-group--full">
              <label>Tek Cümlelik Küratör Kararı (Verdict)</label>
              <input
                type="text"
                maxLength={220}
                value={form.verdict}
                onChange={handleChange("verdict")}
                placeholder="Örn: Dağıtık sistemler konusunda okuduğum en net ve zamansız başucu kitabı."
              />
            </div>
          </div>
        </fieldset>

        {/* 3. Çıkarımlar & Kime Göre */}
        <fieldset className="res-form__section">
          <legend>3 · Çıkarımlar & Hedef Kitle</legend>
          <div className="form-grid">
            <div className="form-group form-group--full">
              <label>Aklımda Kalan Çıkarımlar (her satır 1 madde)</label>
              <textarea rows="3" value={form.keyTakeawaysText} onChange={handleChange("keyTakeawaysText")} placeholder="Her satıra bir temel ders yaz..." />
            </div>
            <div className="form-group">
              <label>Tam Sana Göre, Eğer… (her satır 1 madde)</label>
              <textarea rows="3" value={form.idealForText} onChange={handleChange("idealForText")} placeholder="Örn: Dağıtık sistem tasarlayan backend geliştiriciler" />
            </div>
            <div className="form-group">
              <label>Atlayabilirsin, Eğer… (her satır 1 madde)</label>
              <textarea rows="3" value={form.skipIfText} onChange={handleChange("skipIfText")} placeholder="Örn: Hızlı başlangıç tutorial'ı arayanlar" />
            </div>
          </div>
        </fieldset>

        {/* 4. Alıntılar & Ek Bağlantılar & Notlar */}
        <fieldset className="res-form__section">
          <legend>4 · Alıntılar, Ek Bağlantılar & Detaylı Notlar</legend>
          <div className="form-grid">
            <div className="form-group form-group--full">
              <div className="res-form__repeat-head">
                <label>Altını Çizdiğim Alıntılar</label>
                <button type="button" className="admin-btn admin-btn--secondary" onClick={addQuote}>
                  <Plus size={14} /> Alıntı Ekle
                </button>
              </div>
              {quotes.map((q, i) => (
                <div key={i} className="res-form__repeat-card">
                  <textarea rows="2" value={q.text} onChange={(e) => updateQuote(i, "text", e.target.value)} placeholder="Alıntı metni..." />
                  <div className="res-form__repeat-row">
                    <input type="text" value={q.locator} onChange={(e) => updateQuote(i, "locator", e.target.value)} placeholder="Bölüm / Sayfa / Dakika (ör. Bölüm 3 · s. 84)" />
                    <input type="text" value={q.note} onChange={(e) => updateQuote(i, "note", e.target.value)} placeholder="Kısa kenar notu (opsiyonel)" />
                    <button type="button" className="admin-btn-icon admin-btn-icon--danger" onClick={() => removeQuote(i)} aria-label="Alıntıyı sil">
                      <Trash2 size={15} />
                    </button>
                  </div>
                </div>
              ))}
            </div>

            <div className="form-group form-group--full">
              <div className="res-form__repeat-head">
                <label>Ek Bağlantılar (GitHub, Özet, Çeviri vb.)</label>
                <button type="button" className="admin-btn admin-btn--secondary" onClick={addLink}>
                  <Plus size={14} /> Link Ekle
                </button>
              </div>
              {links.map((l, i) => (
                <div key={i} className="res-form__repeat-row">
                  <input type="text" value={l.label} onChange={(e) => updateLink(i, "label", e.target.value)} placeholder="Etiket (ör. GitHub)" />
                  <input type="url" value={l.url} onChange={(e) => updateLink(i, "url", e.target.value)} placeholder="https://..." />
                  <button type="button" className="admin-btn-icon admin-btn-icon--danger" onClick={() => removeLink(i)} aria-label="Linki sil">
                    <Trash2 size={15} />
                  </button>
                </div>
              ))}
            </div>

            <div className="form-group form-group--full">
              <label>Kişisel İnceleme Notları (Markdown destekli)</label>
              <textarea rows="4" value={form.notes} onChange={handleChange("notes")} placeholder="Markdown destekli uzun inceleme notların..." />
            </div>
          </div>
        </fieldset>

        {/* 5. Kapak & Yayın Ayarları */}
        <fieldset className="res-form__section">
          <legend>5 · Kapak Görseli & Yayın Ayarları</legend>
          <div className="form-grid">
            <div className="form-group form-group--full">
              <label>Kapak Görseli</label>

              {coverPreview && (
                <div className="res-cover-preview">
                  <img src={coverPreview} alt="Önizleme" />
                  <button type="button" className="res-cover-clear" onClick={clearCover} aria-label="Görseli kaldır">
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
                  <Upload size={14} /> Dosya Yükle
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
              <label>Görsel Sığdırma (Kitap kapakları için Sığdır önerilir)</label>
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
                  Sığdır
                </button>
                <button
                  type="button"
                  className={`res-cover-mode-btn ${form.coverImageFit === "auto" ? "res-cover-mode-btn--active" : ""}`}
                  onClick={() => setForm((prev) => ({ ...prev, coverImageFit: "auto" }))}
                >
                  Orijinal
                </button>
              </div>
            </div>

            <div className="form-group res-form__checks">
              <label>
                <input type="checkbox" checked={form.isActive} onChange={handleChange("isActive")} />
                Yayında (Aktif)
              </label>
              <label>
                <input type="checkbox" checked={form.isFeatured} onChange={handleChange("isFeatured")} />
                Başucu Rafında Öne Çıkar
              </label>
              <label>
                <input type="checkbox" checked={form.isEssential} onChange={handleChange("isEssential")} />
                <Award size={13} /> Altın Raf (Olmazsa Olmaz)
              </label>
            </div>
          </div>
        </fieldset>

        <div className="form-actions">
          <button type="submit" className="admin-btn admin-btn--primary" disabled={submitting}>
            {submitting ? "Kaydediliyor…" : editData ? "Güncelle" : "Oluştur"}
          </button>
          <button type="button" className="admin-btn admin-btn--cancel" onClick={onCancel}>
            İptal
          </button>
        </div>
      </form>
    </div>
  );
};

export default ResourceForm;
