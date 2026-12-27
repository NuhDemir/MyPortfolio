import RevisionCompare from "../common/RevisionCompare.jsx";
import { exportResourceEnvelope, getResourceRevision, getResourceTemplate } from "../../services/resourceService.js";
import { useState } from "react";
import {
  AlertTriangle,
  Braces,
  Copy,
  Download,
  Eye,
  FileJson,
  FolderOpen,
  History,
  ImagePlus,
  PlusCircle,
  RefreshCw,
  RotateCcw,
  Trash2,
  Upload,
  Wand2,
  X,
} from "lucide-react";
import JsonEditor from "../common/JsonEditor.jsx";
import { useResourceTransfer, validateResourcesJson } from "../../hooks/useResourceTransfer.js";
import "../../styles/about-management.css";
import "../projectManagement/ProjectJsonPanel.css";

const REASON = {
  update: "Form kaydı",
  import: "JSON içe aktarma",
  restore: "Geri yükleme",
  delete: "Silme öncesi",
};

const ACTION = {
  create: { label: "Yeni", Icon: PlusCircle },
  update: { label: "Güncellenecek", Icon: RefreshCw },
  unchanged: { label: "Değişmeyecek", Icon: Braces },
  invalid: { label: "Hatalı", Icon: AlertTriangle },
};

const FIELD_LABEL = {
  title: "Başlık",
  slug: "Slug",
  url: "URL",
  type: "Tür",
  author: "Yazar / Üretici",
  description: "Açıklama",
  whyRecommend: "Neden Öneriyorum",
  rating: "Puan",
  language: "Dil",
  difficulty: "Zorluk",
  tags: "Etiketler",
  keyTakeaways: "Çıkarımlar",
  quotes: "Alıntılar",
  links: "Ek Bağlantılar",
  notes: "Kişisel Notlar",
  coverImage: "Kapak Görseli",
  coverImageFit: "Görsel Sığdırma",
  isFeatured: "Öne Çıkan",
  isActive: "Aktif",
  "curation.status": "Okuma Durumu",
  "curation.priceModel": "Ücret Modeli",
  "curation.estimatedTime": "Tahmini Süre",
  "curation.releaseYear": "Yayın Yılı",
  "curation.collection": "Koleksiyon",
  "audience.idealFor": "Kime Göre",
  "audience.skipIf": "Kime Göre Değil",
};

const fmtDate = (d) =>
  new Date(d).toLocaleString("tr-TR", { dateStyle: "medium", timeStyle: "short" });

const PlanItem = ({ item }) => {
  const [open, setOpen] = useState(item.action === "invalid" || item.action === "update");
  const { label, Icon } = ACTION[item.action] || ACTION.unchanged;
  const changes = item.changes || [];

  return (
    <li className={`pjx-plan__item is-${item.action}`}>
      <button
        type="button"
        className="pjx-plan__row"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
      >
        <Icon size={14} />
        <strong>{item.title || item.slug || `#${item.index + 1}`}</strong>
        <code>{item.slug}</code>
        <span className="pjx-plan__badge">{label}</span>
        {changes.length > 0 && <span className="pjx-plan__count">{changes.length} alan</span>}
      </button>
      {open && (
        <div className="pjx-plan__detail">
          {(item.issues || []).map((i, n) => (
            <p key={`i${n}`} className="pjx-plan__issue">
              <code>{i.path || "(kök)"}</code> {i.message}
            </p>
          ))}
          {changes.length > 0 && (
            <table>
              <tbody>
                {changes.slice(0, 40).map((c) => (
                  <tr key={c.field}>
                    <th scope="row">{FIELD_LABEL[c.field] || c.field}</th>
                    <td className="pjx-from">{c.from ?? "—"}</td>
                    <td aria-hidden="true">→</td>
                    <td className="pjx-to">{c.to ?? "silinecek"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          {changes.length > 40 && (
            <p className="pjx-plan__more">+{changes.length - 40} alan daha</p>
          )}
        </div>
      )}
    </li>
  );
};

/**
 * ResourceJsonPanel — Export → Edit → Dry-Run Diff → Import + Revision History.
 * Built directly on the Admin About / Projects transfer architecture.
 */
export const ResourceJsonPanel = ({ resources = [], onApplied, transfer, onQuickCover }) => {
  const own = useResourceTransfer({ onApplied });
  const t = transfer ?? own;
  const isBusy = (key) => t.busy === key;
  const canApply =
    t.plan &&
    !t.plan.failed &&
    t.plan.summary &&
    t.plan.summary.create + t.plan.summary.update > 0 &&
    !t.plan.summary.invalid;

  return (
    <div className="abt-json pjx">
      <section className="abt-json__bar" aria-label="Dışa aktar">
        <div>
          <h3>Dışa aktar</h3>
          <p>
            Tüm kütüphane kürasyon alanlarıyla (neden öneriyorum, çıkarımlar, alıntılar, kime göre,
            koleksiyon) tek bir JSON dosyası olarak.
          </p>
        </div>
        <div className="abt-json__actions">
          <button
            type="button"
            className="admin-btn admin-btn--primary"
            onClick={t.exportFile}
            disabled={!!t.busy}
          >
            <Download size={14} /> {isBusy("export") ? "Hazırlanıyor…" : "Tümünü indir"}
          </button>
          <button
            type="button"
            className="admin-btn admin-btn--secondary"
            onClick={t.copyExport}
            disabled={!!t.busy}
          >
            <Copy size={14} /> Kopyala
          </button>
          <button
            type="button"
            className="admin-btn admin-btn--secondary"
            onClick={t.loadAll}
            disabled={!!t.busy}
          >
            <FileJson size={14} /> Tümünü editörde aç
          </button>
          {resources.length > 0 && (
            <select
              className="admin-input pjx-pick"
              value=""
              onChange={(e) => e.target.value && t.loadOne(e.target.value)}
              aria-label="Tek kaynağı editörde aç"
            >
              <option value="">Tek kaynak aç…</option>
              {resources.map((r) => (
                <option key={r.id || r._id || r.slug} value={r.slug || r.id || r._id}>
                  {r.title}
                </option>
              ))}
            </select>
          )}
        </div>
      </section>

      <section className="abt-json__import" aria-label="İçe aktar">
        <header className="abt-json__head">
          <div>
            <h3>Düzenle, ekle ve içe aktar</h3>
            <p>
              Kaynaklar <code>slug</code> ile eşleşir: varsa güncellenir, yoksa yeni kaynak olarak
              eklenir. Önce <strong>Önizle</strong> ile farkları gör, sonra uygula. Taslak tarayıcıda
              otomatik saklanır.
            </p>
          </div>
          <div className="abt-json__actions">
            <label className="admin-btn admin-btn--secondary">
              <FolderOpen size={14} /> Dosya seç
              <input type="file" accept="application/json,.json" onChange={t.pickFile} hidden />
            </label>
            <button
              type="button"
              className="admin-btn admin-btn--secondary"
              onClick={t.loadTemplate}
              disabled={!!t.busy}
            >
              <Wand2 size={14} /> Şablon
            </button>
            {t.validation.formatted && (
              <button type="button" className="admin-btn admin-btn--secondary" onClick={t.format}>
                <Braces size={14} /> Biçimlendir
              </button>
            )}
            {t.json && (
              <button type="button" className="admin-btn admin-btn--cancel" onClick={t.clear}>
                <X size={14} /> Temizle
              </button>
            )}
          </div>
        </header>

        <JsonEditor loadTemplate={getResourceTemplate}
          value={t.json}
          onChange={t.setJson}
          rows={24}
          validator={validateResourcesJson}
          placeholder='{"format":"nuhdemir.resources","items":[{"slug":"yeni-kaynak","title":"…","url":"https://…"}]}'
        />

        <div className="abt-json__mode" role="radiogroup" aria-label="Aktarma modu">
          <label className={t.mode === "merge" ? "is-on" : ""}>
            <input
              type="radio"
              name="rx-mode"
              value="merge"
              checked={t.mode === "merge"}
              onChange={() => t.setMode("merge")}
            />
            <strong>Birleştir</strong>
            <span>Dosyadaki alanlar güncellenir, dosyada olmayan alanlar korunur.</span>
          </label>
          <label className={t.mode === "replace" ? "is-on is-danger" : ""}>
            <input
              type="radio"
              name="rx-mode"
              value="replace"
              checked={t.mode === "replace"}
              onChange={() => t.setMode("replace")}
            />
            <strong>Tamamen değiştir</strong>
            <span>Eşleşen kaynakta dosyada yer almayan opsiyonel alanlar sıfırlanır.</span>
          </label>
          <input
            className="admin-input abt-json__note"
            placeholder="Sürüm notu (isteğe bağlı)"
            value={t.note}
            maxLength={200}
            onChange={(e) => t.setNote(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && e.preventDefault()}
          />
        </div>

        {t.message && (
          <div className={`abt-json__msg abt-json__msg--${t.message.tone}`} role="status">
            {t.message.text}
          </div>
        )}

        {t.lastApplied?.length > 0 && onQuickCover && (
          <div className="qcm-post-import">
            <h4>Hızlı Kapak Görseli Ekle / Güncelle (Az önce içe aktarılan kaynaklar)</h4>
            <ul>
              {t.lastApplied.map((item) => (
                <li key={item.id || item.slug}>
                  <div>
                    <span>{item.title}</span>
                    <small>{item.hasCover ? "Kapak mevcut" : "Kapak görseli eksik"}</small>
                  </div>
                  <button
                    type="button"
                    className="admin-btn admin-btn--secondary"
                    style={{ padding: "5px 12px", fontSize: 12 }}
                    onClick={() => onQuickCover(item)}
                  >
                    <ImagePlus size={13} /> {item.hasCover ? "Görseli Değiştir" : "Görsel Yükle"}
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}

        {t.issues.length > 0 && (
          <ul className="abt-json__issues">
            {t.issues.slice(0, 20).map((i, n) => (
              <li key={n}>
                <code>{i.path || "(kök)"}</code> {i.message}
              </li>
            ))}
          </ul>
        )}

        {t.plan?.items?.length > 0 && (
          <div className="pjx-plan">
            {t.plan.summary && (
              <p className="pjx-plan__summary">
                <span className="is-create">{t.plan.summary.create} yeni</span>
                <span className="is-update">{t.plan.summary.update} güncelleme</span>
                <span>{t.plan.summary.unchanged} değişmeyen</span>
                {t.plan.summary.invalid > 0 && (
                  <span className="is-invalid">{t.plan.summary.invalid} hatalı</span>
                )}
              </p>
            )}
            <ol>
              {t.plan.items.map((item) => (
                <PlanItem key={`${item.index}-${item.slug}`} item={item} />
              ))}
            </ol>
          </div>
        )}

        <div className="abt-json__footer">
          <span className="pjx-count">
            {t.validation.count ? `${t.validation.count} kaynak` : ""}
          </span>
          <button
            type="button"
            className="admin-btn admin-btn--secondary"
            onClick={t.dryRun}
            disabled={!t.validation.valid || !!t.busy}
          >
            <Eye size={14} /> {isBusy("preview") ? "Kontrol ediliyor…" : "Önizle"}
          </button>
          <button
            type="button"
            className={`admin-btn ${t.mode === "replace" ? "admin-btn--danger" : "admin-btn--primary"}`}
            onClick={t.apply}
            disabled={!canApply || !!t.busy}
          >
            <Upload size={14} /> {isBusy("apply") ? "Uygulanıyor…" : "Uygula"}
          </button>
        </div>
      </section>

      <section className="abt-json__history" aria-label="Sürüm geçmişi">
        <header className="abt-json__head">
          <h3>
            <History size={16} /> Sürüm geçmişi
          </h3>
          <select
            className="admin-input pjx-pick"
            value={t.revisionFilter}
            onChange={(e) => t.setRevisionFilter(e.target.value)}
            aria-label="Kaynağa göre süz"
          >
            <option value="">Tüm kaynaklar</option>
            {resources.map((r) => (
              <option key={r.id || r._id} value={r.id || r._id}>
                {r.title}
              </option>
            ))}
          </select>
        </header>
        {t.revisions.length === 0 ? (
          <p className="abt-json__empty">
            {isBusy("revisions")
              ? "Yükleniyor…"
              : "Henüz kayıtlı sürüm yok. Her güncelleme, JSON içe aktarma ve silme öncesinde otomatik anlık görüntü alınır."}
          </p>
        ) : (
          <ol>
            {t.revisions.map((r) => (
              <li key={r.id}>
                <span className="abt-json__ver">v{r.version}</span>
                <span className="abt-json__reason">
                  {r.reason === "delete" && <Trash2 size={12} />} <b>{r.title}</b> ·{" "}
                  {REASON[r.reason] || r.reason}
                  {r.note ? ` · ${r.note}` : ""}
                </span>
                <time dateTime={r.createdAt}>{fmtDate(r.createdAt)}</time>
                <span className="abt-json__row-actions">
                  <RevisionCompare label={`${r.title} v${r.version}`} loadRevision={async () => (await getResourceRevision(r.id)).snapshot} loadCurrent={async (snapshot) => (await exportResourceEnvelope(snapshot.slug)).items[0]} />
                  <button
                    type="button"
                    className="admin-btn admin-btn--secondary"
                    onClick={() => t.openRevision(r.id)}
                    title="Editörde aç"
                  >
                    <FileJson size={13} />
                  </button>
                  <button
                    type="button"
                    className="admin-btn admin-btn--secondary"
                    onClick={() => t.openRevision(r.id, { download: true })}
                    title="İndir"
                  >
                    <Download size={13} />
                  </button>
                  <button
                    type="button"
                    className="admin-btn admin-btn--secondary"
                    disabled={!!t.busy}
                    onClick={() =>
                      window.confirm(
                        `"${r.title}" v${r.version} geri yüklensin mi? Mevcut hâl de geçmişe kaydedilir.`,
                      ) && t.restore(r.id)
                    }
                  >
                    <RotateCcw size={13} />{" "}
                    {isBusy(`restore:${r.id}`)
                      ? "…"
                      : r.reason === "delete"
                        ? "Geri getir"
                        : "Geri yükle"}
                  </button>
                </span>
              </li>
            ))}
          </ol>
        )}
      </section>
    </div>
  );
};

export default ResourceJsonPanel;
