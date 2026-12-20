import { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  BarChart2,
  Code,
  Columns2,
  Eye,
  GitBranch,
  HelpCircle,
  Image,
  LayoutTemplate,
  Link2,
  Play,
  Plus,
  Save,
  Search,
  Sparkles,
  Upload,
  Wand2,
  X,
} from "lucide-react";
import BlogContentRenderer from "../../../blog/components/Interactive/BlogContentRenderer.jsx";
import { BLOCK_CATEGORIES, BLOG_BLOCK_CATALOG } from "../../../blog/components/Interactive/blocks/blockRegistry.js";
import { getBlogTemplate } from "../../services/blogService.js";
import { countBlogWords } from "../../hooks/useAdminBlogs.js";

const MARKDOWN_SNIPPETS = [
  { label: "H2", snippet: "\n## Yeni Bölüm\n\n" },
  { label: "Kod", snippet: "\n```javascript\nconst example = () => true;\n```\n" },
  {
    label: "Mermaid",
    Icon: GitBranch,
    snippet: "\n```mermaid\ngraph LR\n  A[İstemci] --> B[API]\n  B --> C[(Veritabanı)]\n```\n",
  },
  {
    label: "Grafik",
    Icon: BarChart2,
    snippet:
      '\n```chart\n{"type":"bar","title":"Karşılaştırma","data":[{"ad":"Önce","ms":320},{"ad":"Sonra","ms":45}]}\n```\n',
  },
  {
    label: "Quiz",
    Icon: HelpCircle,
    snippet:
      '\n```quiz\n{"question":"Örnek soru?","options":["Seçenek A","Seçenek B"],"answer":0,"explanation":"Kısa açıklama."}\n```\n',
  },
  {
    label: "Canlı JS",
    Icon: Play,
    snippet: '\n```js:live\nconsole.log("Merhaba!");\n```\n',
  },
];

const BlogForm = ({
  editingId,
  loading,
  formData,
  categories,
  coverPreview,
  coverMode,
  coverUrl,
  coverFile,
  onInputChange,
  onCoverFileChange,
  onCoverUrlChange,
  onCoverModeChange,
  onClearCover,
  onSubmit,
  onCancel,
  setFormData,
}) => {
  const [viewMode, setViewMode] = useState("form"); // form | split | json
  const [jsonInput, setJsonInput] = useState("");
  const [jsonError, setJsonError] = useState("");
  const [loadingTpl, setLoadingTpl] = useState(false);
  const [showSeo, setShowSeo] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [paletteCat, setPaletteCat] = useState("all");
  const [paletteQuery, setPaletteQuery] = useState("");
  const textareaRef = useRef(null);

  const filteredBlocks = useMemo(() => {
    const q = paletteQuery.trim().toLowerCase();
    return BLOG_BLOCK_CATALOG.filter((b) => {
      if (paletteCat !== "all" && b.category !== paletteCat) return false;
      if (!q) return true;
      return `${b.id} ${b.label} ${b.desc}`.toLowerCase().includes(q);
    });
  }, [paletteCat, paletteQuery]);

  useEffect(() => {
    if (viewMode === "json") {
      setJsonInput(JSON.stringify(formData, null, 2));
      setJsonError("");
    }
  }, [viewMode, formData]);

  const wordCount = useMemo(() => countBlogWords(formData.content), [formData.content]);
  const estMinutes = Math.max(1, Math.ceil(wordCount / 200));

  const insertSnippet = (snippet) => {
    const el = textareaRef.current;
    const current = String(formData.content || "");
    if (!el || !setFormData) {
      setFormData?.((prev) => ({ ...prev, content: `${current}${snippet}` }));
      return;
    }
    const start = el.selectionStart ?? current.length;
    const end = el.selectionEnd ?? current.length;
    const next = `${current.slice(0, start)}${snippet}${current.slice(end)}`;
    setFormData((prev) => ({ ...prev, content: next }));
    window.requestAnimationFrame(() => {
      el.focus();
      const pos = start + snippet.length;
      el.setSelectionRange(pos, pos);
    });
  };

  const updateSeoField = (key, val) => {
    setFormData?.((prev) => ({
      ...prev,
      seo: {
        ...(prev.seo || {}),
        [key]: val,
      },
    }));
  };

  const handleLoadDetailedTemplate = async () => {
    setLoadingTpl(true);
    setJsonError("");
    try {
      const tpl = await getBlogTemplate();
      const sample = Array.isArray(tpl?.items) ? tpl.items[0] : tpl;
      if (sample) {
        setJsonInput(JSON.stringify(sample, null, 2));
        if (setFormData) setFormData(sample);
        if (sample.thumbnail && onCoverModeChange && onCoverUrlChange) {
          onCoverModeChange("url");
          onCoverUrlChange({ target: { value: sample.thumbnail } });
        }
      }
    } catch {
      setJsonError("Şablon yüklenemedi.");
    } finally {
      setLoadingTpl(false);
    }
  };

  const handleJsonChange = (e) => {
    const val = e.target.value;
    setJsonInput(val);
    try {
      const parsed = JSON.parse(val);
      setJsonError("");
      if (setFormData) {
        setFormData(parsed);
      }
    } catch {
      setJsonError("Geçersiz JSON formatı");
    }
  };

  const seo = formData.seo || {};
  const seoKeywordsText = Array.isArray(seo.keywords)
    ? seo.keywords.join(", ")
    : String(seo.keywords || "");

  return (
    <div className="blg-form-shell">
      <div className="blg-form-head">
        <div className="blg-form-head__left">
          <button type="button" className="blg-icon-btn" onClick={onCancel} title="Geri dön">
            <ArrowLeft size={16} />
          </button>
          <div>
            <span className="blg-eyebrow">
              <Sparkles size={10.5} /> {editingId ? "YAZI DÜZENLEME" : "YENİ YAYIN"}
            </span>
            <h2>{editingId ? "Blog Yazısını Düzenle" : "Yeni Blog Yazısı Oluştur"}</h2>
          </div>
        </div>

        <div className="blg-form-modes" role="tablist" aria-label="Editör görünümü">
          <button
            type="button"
            role="tab"
            aria-selected={viewMode === "form"}
            className={viewMode === "form" ? "is-on" : ""}
            onClick={() => setViewMode("form")}
          >
            <LayoutTemplate size={13.5} /> Form
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={viewMode === "split"}
            className={viewMode === "split" ? "is-on" : ""}
            onClick={() => setViewMode("split")}
          >
            <Columns2 size={13.5} /> Canlı Önizleme
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={viewMode === "json"}
            className={viewMode === "json" ? "is-on" : ""}
            onClick={() => setViewMode("json")}
          >
            <Code size={13.5} /> JSON
          </button>
        </div>
      </div>

      {viewMode !== "json" ? (
        <form onSubmit={onSubmit} className="admin-form">
          <div className="form-grid">
            <div className="form-group">
              <label htmlFor="title">Başlık *</label>
              <input
                id="title"
                type="text"
                name="title"
                value={formData.title || ""}
                onChange={onInputChange}
                placeholder="Örn: Modern React Performans Rehberi"
                required
              />
            </div>

            <div className="form-group">
              <label htmlFor="category">Kategori</label>
              <input
                id="category"
                name="category"
                list="blog-categories"
                value={formData.category || ""}
                onChange={onInputChange}
                placeholder="Örn: mimari, react, backend"
              />
              <datalist id="blog-categories">
                {categories.map((option) => (
                  <option key={option} value={option} />
                ))}
              </datalist>
            </div>

            <div className="form-group">
              <label htmlFor="slug">Slug (boş bırakılırsa otomatik)</label>
              <input
                id="slug"
                type="text"
                name="slug"
                value={formData.slug || ""}
                onChange={onInputChange}
                placeholder="modern-react-performans-rehberi"
              />
            </div>

            <div className="form-group">
              <label htmlFor="tags">Etiketler (virgülle ayırın)</label>
              <input
                id="tags"
                type="text"
                name="tags"
                value={Array.isArray(formData.tags) ? formData.tags.join(", ") : formData.tags || ""}
                onChange={onInputChange}
                placeholder="react, performans, mimari"
              />
            </div>
          </div>

          <div className="form-group">
            <label htmlFor="excerpt">
              Kısa Özet / Standfirst ({(formData.excerpt || "").length}/300)
            </label>
            <textarea
              id="excerpt"
              name="excerpt"
              rows="2"
              maxLength={300}
              value={formData.excerpt || ""}
              onChange={onInputChange}
              placeholder="Listeleme kartlarında ve makale girişinde görünecek 1–2 cümlelik özet..."
            />
          </div>

          {/* Markdown Toolbar + Content (or Split Live Preview) */}
          <div className="form-group">
            <div className="blg-md-bar">
              <label htmlFor="content" style={{ margin: 0 }}>
                İçerik (Markdown) · <strong>{wordCount}</strong> kelime (~{estMinutes} dk)
              </label>
              <div className="blg-md-tools">
                {MARKDOWN_SNIPPETS.map((s) => {
                  const SnipIcon = s.Icon;
                  return (
                    <button
                      key={s.label}
                      type="button"
                      className="blg-snip-btn"
                      onClick={() => insertSnippet(s.snippet)}
                    >
                      {SnipIcon && <SnipIcon size={11.5} />}
                      <span>{s.label}</span>
                    </button>
                  );
                })}
                <button
                  type="button"
                  className={`blg-snip-btn is-palette ${paletteOpen ? "is-on" : ""}`}
                  onClick={() => setPaletteOpen((v) => !v)}
                >
                  <Plus size={11.5} />
                  <span>48 Blok Kütüphanesi</span>
                </button>
              </div>
            </div>

            {paletteOpen && (
              <div className="blg-block-palette">
                <div className="blg-block-palette__top">
                  <label className="blg-block-palette__search">
                    <Search size={13} />
                    <input
                      type="search"
                      value={paletteQuery}
                      onChange={(e) => setPaletteQuery(e.target.value)}
                      placeholder="48 blok içinde ara (callout, timeline, calculator, api-spec…)"
                    />
                  </label>
                  <div className="blg-block-palette__cats">
                    <button type="button" className={paletteCat === "all" ? "is-on" : ""} onClick={() => setPaletteCat("all")}>
                      Tümü ({BLOG_BLOCK_CATALOG.length})
                    </button>
                    {BLOCK_CATEGORIES.map((c) => (
                      <button
                        key={c.id}
                        type="button"
                        className={paletteCat === c.id ? "is-on" : ""}
                        onClick={() => setPaletteCat(c.id)}
                      >
                        {c.label}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="blg-block-palette__grid">
                  {filteredBlocks.map((b) => (
                    <button
                      key={b.id}
                      type="button"
                      className="blg-block-item"
                      onClick={() => {
                        insertSnippet(b.snippet);
                        setPaletteOpen(false);
                      }}
                    >
                      <div className="blg-block-item__top">
                        <strong>{b.label}</strong>
                        <code>{b.id}</code>
                      </div>
                      <span>{b.desc}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className={`blg-md-stage ${viewMode === "split" ? "is-split" : ""}`}>
              <textarea
                ref={textareaRef}
                id="content"
                name="content"
                rows={viewMode === "split" ? 18 : 11}
                value={formData.content || ""}
                onChange={onInputChange}
                required
                placeholder="## Giriş&#10;&#10;Markdown içeriğini buraya yaz..."
              />

              {viewMode === "split" && (
                <div className="blg-md-preview">
                  <div className="blg-md-preview__head">
                    <Eye size={12.5} /> Canlı Editoryal Önizleme
                  </div>
                  <div className="blg-md-preview__body">
                    <BlogContentRenderer content={formData.content || "*İçerik yazmaya başla...*"} />
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Cover & Publish Controls */}
          <div className="form-grid">
            <div className="form-group">
              <label>
                Kapak Görseli {editingId ? "(değiştirmek için yeni görsel seçin)" : "*"}
              </label>

              {coverPreview && (
                <div className="res-cover-preview">
                  <img src={coverPreview} alt="Önizleme" />
                  <button
                    type="button"
                    className="res-cover-clear"
                    onClick={onClearCover}
                    aria-label="Görseli kaldır"
                  >
                    <X size={14} />
                  </button>
                </div>
              )}

              <div className="res-cover-mode-tabs">
                <button
                  type="button"
                  className={`res-cover-mode-btn ${coverMode === "url" ? "res-cover-mode-btn--active" : ""}`}
                  onClick={() => onCoverModeChange("url")}
                >
                  <Link2 size={14} /> URL
                </button>
                <button
                  type="button"
                  className={`res-cover-mode-btn ${coverMode === "file" ? "res-cover-mode-btn--active" : ""}`}
                  onClick={() => onCoverModeChange("file")}
                >
                  <Upload size={14} /> Dosya Yükle
                </button>
              </div>

              {coverMode === "url" ? (
                <input
                  type="url"
                  value={coverUrl}
                  onChange={onCoverUrlChange}
                  placeholder="https://example.com/image.jpg"
                  className="res-cover-url-input"
                />
              ) : (
                <div className="form-file-field">
                  <Image size={16} />
                  <input
                    id="thumbnail"
                    type="file"
                    name="thumbnail"
                    accept="image/*"
                    onChange={onCoverFileChange}
                  />
                  {coverFile && <span className="res-cover-file-name">{coverFile.name}</span>}
                </div>
              )}
            </div>

            <div className="form-group">
              <label htmlFor="status">Yayın Durumu &amp; Ayarlar</label>
              <div className="blg-form-meta-stack">
                <select
                  id="status"
                  name="status"
                  value={formData.status || (formData.isPublished ? "published" : "draft")}
                  onChange={(e) => {
                    const nextStatus = e.target.value;
                    setFormData?.((prev) => ({
                      ...prev,
                      status: nextStatus,
                      isPublished: nextStatus === "published",
                    }));
                  }}
                >
                  <option value="draft">Taslak</option>
                  <option value="published">Yayında</option>
                  <option value="scheduled">Zamanlı</option>
                  <option value="archived">Arşiv</option>
                </select>

                <div className="blg-form-checks">
                  <label>
                    <input
                      type="checkbox"
                      name="featured"
                      checked={Boolean(formData.featured)}
                      onChange={onInputChange}
                    />
                    Öne Çıkar
                  </label>
                  <label>
                    <input
                      type="checkbox"
                      name="allowComments"
                      checked={formData.allowComments !== false}
                      onChange={onInputChange}
                    />
                    Yorumlara Açık
                  </label>
                </div>

                <label className="blg-priority-row">
                  <span>Öncelik ({formData.priority ?? 5}/10)</span>
                  <input
                    type="range"
                    name="priority"
                    min="1"
                    max="10"
                    value={formData.priority ?? 5}
                    onChange={onInputChange}
                  />
                </label>
              </div>
            </div>
          </div>

          {/* Collapsible SEO Metadata Block */}
          <div className="blg-seo-collapse">
            <button
              type="button"
              className="blg-soft-btn"
              onClick={() => setShowSeo((v) => !v)}
            >
              {showSeo ? "SEO Alanlarını Gizle" : "SEO & Meta Etiketlerini Düzenle"}
            </button>

            {showSeo && (
              <div className="form-grid" style={{ marginTop: 12 }}>
                <div className="form-group">
                  <label>SEO Başlık ({(seo.title || "").length}/60)</label>
                  <input
                    type="text"
                    maxLength={60}
                    value={seo.title || ""}
                    onChange={(e) => updateSeoField("title", e.target.value)}
                    placeholder="Arama sonuç başlığı"
                  />
                </div>
                <div className="form-group">
                  <label>Odak Anahtar Kelime</label>
                  <input
                    type="text"
                    value={seo.focusKeyword || ""}
                    onChange={(e) => updateSeoField("focusKeyword", e.target.value)}
                    placeholder="Örn: react performans"
                  />
                </div>
                <div className="form-group form-group--full">
                  <label>SEO Açıklama ({(seo.description || "").length}/160)</label>
                  <textarea
                    rows="2"
                    maxLength={160}
                    value={seo.description || ""}
                    onChange={(e) => updateSeoField("description", e.target.value)}
                    placeholder="150–160 karakter arası meta açıklama..."
                  />
                </div>
                <div className="form-group form-group--full">
                  <label>SEO Anahtar Kelimeler (virgülle)</label>
                  <input
                    type="text"
                    value={seoKeywordsText}
                    onChange={(e) =>
                      updateSeoField(
                        "keywords",
                        e.target.value
                          .split(",")
                          .map((s) => s.trim())
                          .filter(Boolean),
                      )
                    }
                    placeholder="react, node, mimari"
                  />
                </div>
              </div>
            )}
          </div>

          <div className="form-actions">
            <button type="submit" disabled={loading} className="blg-soft-btn is-primary">
              <Save size={14.5} />
              {loading ? "Kaydediliyor..." : editingId ? "Güncelle" : "Yayınla / Kaydet"}
            </button>
            <button type="button" onClick={onCancel} className="blg-soft-btn">
              <X size={14.5} />
              İptal
            </button>
          </div>
        </form>
      ) : (
        <form onSubmit={onSubmit} className="admin-form" style={{ marginTop: "1rem" }}>
          <div className="form-group">
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "0.75rem", marginBottom: "0.5rem" }}>
              <label htmlFor="json-editor" style={{ margin: 0 }}>
                JSON Düzenleyici
              </label>
              <div style={{ display: "flex", alignItems: "center", gap: "0.75rem" }}>
                <button
                  type="button"
                  className="blg-soft-btn"
                  onClick={handleLoadDetailedTemplate}
                  disabled={loadingTpl}
                >
                  <Wand2 size={13} /> {loadingTpl ? "Yükleniyor..." : "Detaylı Şablonu Doldur"}
                </button>
                {jsonError && (
                  <span style={{ color: "#ef4444", fontSize: "0.85rem", fontWeight: "500", display: "flex", alignItems: "center", gap: "4px" }}>
                    <X size={14} /> {jsonError}
                  </span>
                )}
              </div>
            </div>
            <textarea
              id="json-editor"
              rows="18"
              value={jsonInput}
              onChange={handleJsonChange}
              spellCheck={false}
              style={{
                fontFamily: "var(--ed-mono, monospace)",
                border: `1px solid ${jsonError ? "#ef4444" : "var(--ds-border)"}`,
                borderRadius: "14px",
                padding: "1rem",
                fontSize: "0.85rem",
                lineHeight: "1.55",
              }}
            />
          </div>

          <div className="form-actions">
            <button type="submit" disabled={loading || !!jsonError} className="blg-soft-btn is-primary">
              <Save size={14.5} />
              {loading ? "Kaydediliyor..." : editingId ? "Güncelle" : "Kaydet"}
            </button>
            <button type="button" onClick={onCancel} className="blg-soft-btn">
              <X size={14.5} />
              İptal
            </button>
          </div>
        </form>
      )}
    </div>
  );
};

export default BlogForm;
