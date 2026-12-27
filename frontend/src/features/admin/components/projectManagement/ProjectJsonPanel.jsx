import RevisionCompare from "../common/RevisionCompare.jsx";
import { exportProjectEnvelope, getProjectRevision, getProjectTemplate } from "../../services/projectService.js";
import { useState } from "react";
import {
  AlertTriangle, ArrowUpCircle, Braces, Copy, Download, Eye, FileJson, FolderOpen, History,
  PlusCircle, RefreshCw, RotateCcw, Trash2, Upload, Wand2, X,
} from "lucide-react";
import JsonEditor from "../common/JsonEditor.jsx";
import JsonMediaUploaderPanel from "../common/JsonMediaUploaderPanel.jsx";
import { useProjectTransfer, validateProjectsJson } from "../../hooks/useProjectTransfer";
import "../../styles/about-management.css";
import "./ProjectJsonPanel.css";

const REASON = { update: "Form kaydı", import: "JSON içe aktarma", restore: "Geri yükleme", delete: "Silme öncesi", migrate: "v4 geçişi" };
const ACTION = {
  create: { label: "Yeni", Icon: PlusCircle },
  update: { label: "Güncellenecek", Icon: RefreshCw },
  unchanged: { label: "Değişmeyecek", Icon: Braces },
  invalid: { label: "Hatalı", Icon: AlertTriangle },
};
const fmtDate = (d) => new Date(d).toLocaleString("tr-TR", { dateStyle: "medium", timeStyle: "short" });

/** One project of the dry-run plan: action, changed fields, warnings, issues. */
const PlanItem = ({ item }) => {
  const [open, setOpen] = useState(item.action === "invalid");
  const { label, Icon } = ACTION[item.action] || ACTION.unchanged;
  const changes = item.changes || [];
  return (
    <li className={`pjx-plan__item is-${item.action}`}>
      <button type="button" className="pjx-plan__row" onClick={() => setOpen((o) => !o)} aria-expanded={open}>
        <Icon size={14} />
        <strong>{item.title || item.slug || `#${item.index + 1}`}</strong>
        <code>{item.slug}</code>
        <span className="pjx-plan__badge">{label}</span>
        {changes.length > 0 && <span className="pjx-plan__count">{changes.length} alan</span>}
      </button>
      {open && (
        <div className="pjx-plan__detail">
          {(item.issues || []).map((i, n) => <p key={`i${n}`} className="pjx-plan__issue"><code>{i.path || "(kök)"}</code> {i.message}</p>)}
          {(item.warnings || []).map((w) => <p key={w} className="pjx-plan__warn">{w}</p>)}
          {changes.length > 0 && (
            <table>
              <tbody>
                {changes.slice(0, 40).map((c) => (
                  <tr key={c.field}>
                    <th scope="row">{c.field}</th>
                    <td className="pjx-from">{c.from ?? "—"}</td>
                    <td aria-hidden="true">→</td>
                    <td className="pjx-to">{c.to ?? "silinecek"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          {changes.length > 40 && <p className="pjx-plan__more">+{changes.length - 40} alan daha</p>}
        </div>
      )}
    </li>
  );
};

/**
 * Export → edit → import loop for projects (single or bulk), with a per-project
 * dry-run plan, a restorable revision history (deletions included) and the
 * one-click v3 → v4 migration.
 */
export const ProjectJsonPanel = ({ projects = [], onApplied, transfer }) => {
  const own = useProjectTransfer({ onApplied });
  const t = transfer ?? own;
  const isBusy = (key) => t.busy === key;
  const canApply = t.plan && !t.plan.failed && t.plan.summary && (t.plan.summary.create + t.plan.summary.update) > 0 && !t.plan.summary.invalid;

  return (
    <div className="abt-json pjx">
      <section className="abt-json__bar" aria-label="Dışa aktar">
        <div>
          <h3>Dışa aktar</h3>
          <p>Tüm projeler v4 biçiminde: sunum bölümleri, zaman çizelgesi, kararlar, sonuçlar dahil.</p>
        </div>
        <div className="abt-json__actions">
          <button type="button" className="admin-btn admin-btn--primary" onClick={t.exportFile} disabled={!!t.busy}>
            <Download size={14} /> {isBusy("export") ? "Hazırlanıyor…" : "Tümünü indir"}
          </button>
          <button type="button" className="admin-btn admin-btn--secondary" onClick={t.copyExport} disabled={!!t.busy}><Copy size={14} /> Kopyala</button>
          <button type="button" className="admin-btn admin-btn--secondary" onClick={t.loadAll} disabled={!!t.busy}><FileJson size={14} /> Tümünü editörde aç</button>
          {projects.length > 0 && (
            <select className="admin-input pjx-pick" value="" onChange={(e) => e.target.value && t.loadOne(e.target.value)} aria-label="Tek projeyi editörde aç">
              <option value="">Tek proje aç…</option>
              {projects.map((p) => <option key={p.id || p.slug} value={p.slug || p.id}>{p.title}</option>)}
            </select>
          )}
        </div>
      </section>

      <section className="abt-json__import" aria-label="İçe aktar">
        <header className="abt-json__head">
          <div>
            <h3>Düzenle, ekle ve içe aktar</h3>
            <p>Projeler <code>slug</code> ile eşleşir: varsa güncellenir, yoksa eklenir. Önce önizle, sonra uygula. Taslak tarayıcıda saklanır.</p>
          </div>
          <div className="abt-json__actions">
            <label className="admin-btn admin-btn--secondary">
              <FolderOpen size={14} /> Dosya seç
              <input type="file" accept="application/json,.json" onChange={t.pickFile} hidden />
            </label>
            <button type="button" className="admin-btn admin-btn--secondary" onClick={t.loadTemplate} disabled={!!t.busy}><Wand2 size={14} /> Şablon</button>
            {t.validation.formatted && <button type="button" className="admin-btn admin-btn--secondary" onClick={t.format}><Braces size={14} /> Biçimlendir</button>}
            {t.json && <button type="button" className="admin-btn admin-btn--cancel" onClick={t.clear}><X size={14} /> Temizle</button>}
          </div>
        </header>

        <JsonEditor loadTemplate={getProjectTemplate} value={t.json} onChange={t.setJson} rows={24} validator={validateProjectsJson}
          placeholder='{"format":"nuhdemir.projects","items":[{"slug":"yeni-proje","title":"…","description":"…"}]}' />

        <div className="abt-json__mode" role="radiogroup" aria-label="Aktarma modu">
          <label className={t.mode === "merge" ? "is-on" : ""}>
            <input type="radio" name="pjx-mode" value="merge" checked={t.mode === "merge"} onChange={() => t.setMode("merge")} />
            <strong>Birleştir</strong>
            <span>Dosyadaki alanlar güncellenir, olmayanlar korunur. Diziler tamamen değişir.</span>
          </label>
          <label className={t.mode === "replace" ? "is-on is-danger" : ""}>
            <input type="radio" name="pjx-mode" value="replace" checked={t.mode === "replace"} onChange={() => t.setMode("replace")} />
            <strong>Tamamen değiştir</strong>
            <span>Eşleşen projede dosyada olmayan alanlar boşaltılır.</span>
          </label>
          <input className="admin-input abt-json__note" placeholder="Sürüm notu (isteğe bağlı)" value={t.note} maxLength={200}
            onChange={(e) => t.setNote(e.target.value)} onKeyDown={(e) => e.key === "Enter" && e.preventDefault()} />
        </div>

        {t.message && <div className={`abt-json__msg abt-json__msg--${t.message.tone}`} role="status">{t.message.text}</div>}
        {t.issues.length > 0 && (
          <ul className="abt-json__issues">
            {t.issues.slice(0, 20).map((i, n) => <li key={n}><code>{i.path || "(kök)"}</code> {i.message}</li>)}
          </ul>
        )}

        {t.plan?.items?.length > 0 && (
          <div className="pjx-plan">
            {t.plan.summary && (
              <p className="pjx-plan__summary">
                <span className="is-create">{t.plan.summary.create} yeni</span>
                <span className="is-update">{t.plan.summary.update} güncelleme</span>
                <span>{t.plan.summary.unchanged} değişmeyen</span>
                {t.plan.summary.invalid > 0 && <span className="is-invalid">{t.plan.summary.invalid} hatalı</span>}
              </p>
            )}
            <ol>{t.plan.items.map((item) => <PlanItem key={`${item.index}-${item.slug}`} item={item} />)}</ol>
          </div>
        )}

        {t.plan && !t.plan.failed && t.validation.valid && (
          <JsonMediaUploaderPanel
            domain="project"
            data={t.validation.data}
            onUploadMedia={t.uploadMedia}
            onPatchSlot={t.patchMediaSlot}
            onAppendMedia={t.appendMediaSlot}
          />
        )}

        <div className="abt-json__footer">
          <span className="pjx-count">{t.validation.count ? `${t.validation.count} proje` : ""}</span>
          <button type="button" className="admin-btn admin-btn--secondary" onClick={t.dryRun} disabled={!t.validation.valid || !!t.busy}>
            <Eye size={14} /> {isBusy("preview") ? "Kontrol ediliyor…" : "Önizle"}
          </button>
          <button type="button" className={`admin-btn ${t.mode === "replace" ? "admin-btn--danger" : "admin-btn--primary"}`} onClick={t.apply} disabled={!canApply || !!t.busy}>
            <Upload size={14} /> {isBusy("apply") ? "Uygulanıyor…" : "Uygula"}
          </button>
        </div>
      </section>

      <section className="pjx-migrate" aria-label="Şema geçişi">
        <div>
          <h3><ArrowUpCircle size={16} /> v4 sunum yapısına geçiş</h3>
          <p>Boş v4 alanlarını (anlatım bölümleri, sonuçlar, yıl, cihaz çerçevesi) mevcut vaka çalışmasından doldurur. Yazdığın içeriğin üzerine yazmaz; her proje öncesi sürüme kaydedilir.</p>
        </div>
        <div className="abt-json__actions">
          <button type="button" className="admin-btn admin-btn--secondary" onClick={t.checkMigration} disabled={!!t.busy}>
            <Eye size={14} /> {isBusy("migrate-check") ? "Kontrol ediliyor…" : "Kontrol et"}
          </button>
          {t.migration?.pending > 0 && (
            <button type="button" className="admin-btn admin-btn--primary" onClick={() => window.confirm(`${t.migration.pending} proje v4'e taşınsın mı?`) && t.runMigration()} disabled={!!t.busy}>
              <ArrowUpCircle size={14} /> {isBusy("migrate") ? "Taşınıyor…" : `${t.migration.pending} projeyi taşı`}
            </button>
          )}
        </div>
        {t.migration && (
          <p className="pjx-migrate__result">
            {t.migration.pending === 0 ? "Tüm projeler zaten v4." : t.migration.items.filter((i) => i.action === "update").map((i) => `${i.title} (${i.changes.length} alan)`).join(" · ")}
          </p>
        )}
      </section>

      <section className="abt-json__history" aria-label="Sürüm geçmişi">
        <header className="abt-json__head">
          <h3><History size={16} /> Sürüm geçmişi</h3>
          <select className="admin-input pjx-pick" value={t.revisionFilter} onChange={(e) => t.setRevisionFilter(e.target.value)} aria-label="Projeye göre süz">
            <option value="">Tüm projeler</option>
            {projects.map((p) => <option key={p.id} value={p.id}>{p.title}</option>)}
          </select>
        </header>
        {t.revisions.length === 0 ? (
          <p className="abt-json__empty">{isBusy("revisions") ? "Yükleniyor…" : "Henüz kayıtlı sürüm yok. Her güncelleme, içe aktarma ve silmeden önce otomatik oluşturulur."}</p>
        ) : (
          <ol>
            {t.revisions.map((r) => (
              <li key={r.id}>
                <span className="abt-json__ver">v{r.version}</span>
                <span className="abt-json__reason">
                  {r.reason === "delete" && <Trash2 size={12} />} <b>{r.title}</b> · {REASON[r.reason] || r.reason}{r.note ? ` · ${r.note}` : ""}
                </span>
                <time dateTime={r.createdAt}>{fmtDate(r.createdAt)}</time>
                <span className="abt-json__row-actions">
                  <RevisionCompare label={`${r.title} v${r.version}`} loadRevision={async () => (await getProjectRevision(r.id)).snapshot} loadCurrent={async (snapshot) => (await exportProjectEnvelope(snapshot.slug)).items[0]} />
                  <button type="button" className="admin-btn admin-btn--secondary" onClick={() => t.openRevision(r.id)} title="Editörde aç"><FileJson size={13} /></button>
                  <button type="button" className="admin-btn admin-btn--secondary" onClick={() => t.openRevision(r.id, { download: true })} title="İndir"><Download size={13} /></button>
                  <button type="button" className="admin-btn admin-btn--secondary" disabled={!!t.busy}
                    onClick={() => window.confirm(`"${r.title}" v${r.version} geri yüklensin mi? Mevcut hâl de geçmişe kaydedilir.`) && t.restore(r.id)}>
                    <RotateCcw size={13} /> {isBusy(`restore:${r.id}`) ? "…" : r.reason === "delete" ? "Geri getir" : "Geri yükle"}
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

export default ProjectJsonPanel;
