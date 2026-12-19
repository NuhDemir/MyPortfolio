import { useMemo, useState } from "react";
import {
  Braces,
  ExternalLink,
  Eye,
  Heart,
  ImagePlus,
  Pencil,
  Sparkles,
  Star,
  Trash2,
} from "lucide-react";
import { LoadingSpinner } from "@shared";

const TYPE_LABELS = {
  kitap: "Kitap",
  video: "Video",
  makale: "Makale",
  kurs: "Kurs",
  arac: "Araç",
  diger: "Diğer",
};

const STATUS_LABELS = {
  okudum: "Okudum",
  okuyorum: "İnceliyorum",
  referans: "Başucu",
  sirada: "Sırada",
};

const PRICE_LABELS = {
  ucretsiz: "Ücretsiz",
  freemium: "Freemium",
  ucretli: "Ücretli",
};

const curationScore = (r) => {
  let score = 0;
  if (r.whyRecommend) score += 1;
  if (r.keyTakeaways?.length) score += 1;
  if (r.quotes?.length) score += 1;
  if (r.audience?.idealFor?.length || r.audience?.skipIf?.length) score += 1;
  if (r.curation?.status || r.curation?.collection) score += 1;
  return score;
};

const ResourcesTable = ({ resources, loading, onEdit, onJson, onQuickCover, onDelete }) => {
  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return resources.filter((r) => {
      if (q) {
        const hay = [r.title, r.author, r.curation?.collection, ...(r.tags || [])]
          .filter(Boolean)
          .join(" ")
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      if (typeFilter && r.type !== typeFilter) return false;
      if (statusFilter === "featured" && !r.isFeatured) return false;
      if (statusFilter === "inactive" && r.isActive !== false) return false;
      if (statusFilter === "curated" && curationScore(r) === 0) return false;
      if (statusFilter === "needs-curation" && curationScore(r) > 0) return false;
      return true;
    });
  }, [resources, search, typeFilter, statusFilter]);

  if (loading) {
    return (
      <div className="admin-list-container">
        <LoadingSpinner />
      </div>
    );
  }

  return (
    <div className="admin-list-container">
      <div className="admin-table-toolbar">
        <input
          type="text"
          className="admin-search-input"
          placeholder="Başlık, yazar, koleksiyon veya etiket ara…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <select
          className="admin-filter-select"
          value={typeFilter}
          onChange={(e) => setTypeFilter(e.target.value)}
        >
          <option value="">Tüm Türler</option>
          {Object.entries(TYPE_LABELS).map(([k, v]) => (
            <option key={k} value={k}>
              {v}
            </option>
          ))}
        </select>
        <select
          className="admin-filter-select"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
        >
          <option value="">Tüm Durumlar</option>
          <option value="featured">Başucu Rafı (Öne Çıkan)</option>
          <option value="curated">Kürasyonu Dolu</option>
          <option value="needs-curation">Kürasyon Bekleyen</option>
          <option value="inactive">Pasif / Gizli</option>
        </select>
      </div>

      {filtered.length === 0 ? (
        <div className="admin-empty-state">
          {resources.length === 0
            ? "Henüz kaynak eklenmemiş."
            : "Aramanızla eşleşen kaynak bulunamadı."}
        </div>
      ) : (
        <div className="admin-table-wrapper">
          <table className="admin-table res-admin__table">
            <thead>
              <tr>
                <th>Kaynak</th>
                <th>Tür & Kürasyon</th>
                <th>Puan</th>
                <th>Etkileşim</th>
                <th>Durum</th>
                <th>İşlem</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((r) => {
                const score = curationScore(r);
                const statusLabel = r.curation?.status ? STATUS_LABELS[r.curation.status] : "";
                const priceLabel = r.curation?.priceModel ? PRICE_LABELS[r.curation.priceModel] : "";

                return (
                  <tr key={r._id || r.id}>
                    <td>
                      <div className="res-admin__cell-main">
                        <div className="res-admin__thumb">
                          {r.coverImage ? (
                            <img src={r.coverImage} alt="" loading="lazy" />
                          ) : (
                            <span>{(TYPE_LABELS[r.type] || "K").slice(0, 3).toUpperCase()}</span>
                          )}
                        </div>
                        <div className="res-admin__cell-info">
                          <div className="res-admin__cell-title">
                            <span>{r.title}</span>
                            {r.isFeatured && (
                              <span className="res-admin__feat" title="Başucu Rafında öne çıkar">
                                <Sparkles size={11} /> Raf
                              </span>
                            )}
                            {r.url && (
                              <a
                                href={r.url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="admin-table-ext-link"
                                title="Kaynağa git"
                              >
                                <ExternalLink size={12} />
                              </a>
                            )}
                          </div>
                          <div className="res-admin__cell-sub">
                            {r.author && <span>{r.author}</span>}
                            {r.curation?.collection && <b>{r.curation.collection}</b>}
                            {r.slug && <code>/{r.slug}</code>}
                          </div>
                        </div>
                      </div>
                    </td>

                    <td>
                      <div className="res-admin__badges">
                        <span className="admin-badge">{TYPE_LABELS[r.type] || r.type}</span>
                        {statusLabel && <span className="res-admin__pill">{statusLabel}</span>}
                        {priceLabel && <span className="res-admin__pill">{priceLabel}</span>}
                        <span
                          className={`res-admin__pill ${score > 0 ? "is-ok" : "is-muted"}`}
                          title="Kürasyon doluluk puanı (5 alan üzerinden)"
                        >
                          {score}/5 kürasyon
                        </span>
                      </div>
                    </td>

                    <td>
                      <span className="admin-stars" title={`${r.rating || 0} / 5`}>
                        {Array.from({ length: 5 }, (_, i) => (
                          <Star
                            key={i}
                            size={12}
                            className={i < (r.rating || 0) ? "filled" : ""}
                          />
                        ))}
                      </span>
                    </td>

                    <td>
                      <div className="res-admin__stats">
                        <span title="Faydalı oyu">
                          <Heart size={12} /> {r.upvotes || 0}
                        </span>
                        <span title="Görüntülenme">
                          <Eye size={12} /> {r.views || 0}
                        </span>
                      </div>
                    </td>

                    <td>
                      <span
                        className={`admin-status-dot ${r.isActive !== false ? "active" : "inactive"}`}
                      />
                      {r.isActive !== false ? "Aktif" : "Pasif"}
                    </td>

                    <td>
                      <div className="admin-table-actions">
                        {onQuickCover && (
                          <button
                            type="button"
                            className="admin-btn-icon"
                            title="Hızlı kapak görseli yükle / değiştir"
                            onClick={() => onQuickCover(r)}
                          >
                            <ImagePlus size={14} />
                          </button>
                        )}
                        <button
                          type="button"
                          className="admin-btn-icon"
                          title="JSON editörde aç"
                          onClick={() => onJson?.(r)}
                        >
                          <Braces size={14} />
                        </button>
                        <button
                          type="button"
                          className="admin-btn-icon"
                          title="Düzenle"
                          onClick={() => onEdit(r)}
                        >
                          <Pencil size={14} />
                        </button>
                        <button
                          type="button"
                          className="admin-btn-icon admin-btn-icon--danger"
                          title="Sil"
                          onClick={() => onDelete(r)}
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};

export default ResourcesTable;
