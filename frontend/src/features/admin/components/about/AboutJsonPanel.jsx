import RevisionCompare from "../common/RevisionCompare.jsx";
import { exportAboutJson, getAboutRevision, getAboutTemplate } from "../../services/aboutService.js";
import { Copy, Download, Eye, FileJson, FolderOpen, History, RotateCcw, Upload, Wand2, X } from "lucide-react";
import JsonEditor from "../common/JsonEditor.jsx";
import { useAboutTransfer, validateAboutJson } from "../../hooks/useAboutTransfer";

const REASON = { update: "Form kaydı", import: "JSON içe aktarma", restore: "Geri yükleme" };
const FIELD_LABEL = {
  header: "Başlık", profile: "Profil", bio: "Biyografi", principles: "İlkeler", experiences: "Deneyimler",
  skills: "Yetenekler", toolbox: "Araç kutusu", now: "Şu sıralar", certifications: "Sertifikalar", awards: "Ödüller",
  testimonials: "Referanslar", languages: "Diller", interests: "İlgi alanları", facts: "Bilgiler", faq: "SSS",
  socials: "Sosyal", cta: "Çağrı", sections: "Bölümler", github: "GitHub", stats: "İstatistikler",
  services: "Servisler", seo: "SEO", isActive: "Yayın durumu",
};
const fmtDate = (d) => new Date(d).toLocaleString("tr-TR", { dateStyle: "medium", timeStyle: "short" });

/**
 * Export → edit → import loop for the whole About document, with a dry-run
 * diff before anything is written and a restorable revision history.
 */
export const AboutJsonPanel = ({ onApplied }) => {
  const t = useAboutTransfer({ onApplied });
  const isBusy = (key) => t.busy === key;

  return (
    <div className="abt-json">
      <section className="abt-json__bar" aria-label="Dışa aktar">
        <div>
          <h3>Dışa aktar</h3>
          <p>Canlı içeriğin tamamı, sürüm bilgisiyle tek bir JSON dosyası olarak.</p>
        </div>
        <div className="abt-json__actions">
          <button type="button" className="admin-btn admin-btn--primary" onClick={t.exportFile} disabled={!!t.busy}>
            <Download size={14} /> {isBusy("export") ? "Hazırlanıyor…" : "JSON indir"}
          </button>
          <button type="button" className="admin-btn admin-btn--secondary" onClick={t.copyExport} disabled={!!t.busy}>
            <Copy size={14} /> Kopyala
          </button>
          <button type="button" className="admin-btn admin-btn--secondary" onClick={t.loadCurrent} disabled={!!t.busy}>
            <FileJson size={14} /> Editörde aç
          </button>
        </div>
      </section>

      <section className="abt-json__import" aria-label="İçe aktar">
        <header className="abt-json__head">
          <div>
            <h3>Düzenle ve içe aktar</h3>
            <p>Dosya seç, yapıştır ya da canlı içeriği aç. Önce önizle, sonra uygula. Taslak tarayıcıda saklanır.</p>
          </div>
          <div className="abt-json__actions">
            <label className="admin-btn admin-btn--secondary">
              <FolderOpen size={14} /> Dosya seç
              <input type="file" accept="application/json,.json" onChange={t.pickFile} hidden />
            </label>
            <button type="button" className="admin-btn admin-btn--secondary" onClick={t.loadTemplate} disabled={!!t.busy}>
              <Wand2 size={14} /> Şablon
            </button>
            {t.json && (
              <button type="button" className="admin-btn admin-btn--cancel" onClick={t.clear}>
                <X size={14} /> Temizle
              </button>
            )}
          </div>
        </header>

        <JsonEditor loadTemplate={getAboutTemplate} value={t.json} onChange={t.setJson} rows={22} validator={validateAboutJson}
          placeholder='{"format":"nuhdemir.about","content":{"profile":{"fullName":"…"}}}' />

        <div className="abt-json__mode" role="radiogroup" aria-label="Aktarma modu">
          <label className={t.mode === "merge" ? "is-on" : ""}>
            <input type="radio" name="abt-mode" value="merge" checked={t.mode === "merge"} onChange={() => t.setMode("merge")} />
            <strong>Birleştir</strong>
            <span>Dosyadaki alanlar güncellenir, olmayanlar korunur.</span>
          </label>
          <label className={t.mode === "replace" ? "is-on is-danger" : ""}>
            <input type="radio" name="abt-mode" value="replace" checked={t.mode === "replace"} onChange={() => t.setMode("replace")} />
            <strong>Tamamen değiştir</strong>
            <span>Dosyada olmayan alanlar boşaltılır.</span>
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

        {t.preview?.changed && (
          <div className="abt-json__preview">
            <h4>Önizleme: {t.preview.changes.length} alan değişecek ({t.mode === "replace" ? "tamamen değiştir" : "birleştir"})</h4>
            <ul>
              {t.preview.changes.map((c) => (
                <li key={c.field} className={`is-${c.type}`}>
                  <span>{FIELD_LABEL[c.field] || c.field}</span>
                  <em>{c.type === "added" ? "eklenecek" : c.type === "removed" ? "silinecek" : "değişecek"}</em>
                  {c.before !== undefined && <small>{c.before} → {c.after} öğe</small>}
                </li>
              ))}
            </ul>
            {t.preview.ignoredFields?.length > 0 && <p className="abt-json__ignored">Tanınmayan alanlar yok sayılacak: {t.preview.ignoredFields.join(", ")}</p>}
          </div>
        )}

        <div className="abt-json__footer">
          <button type="button" className="admin-btn admin-btn--secondary" onClick={t.dryRun} disabled={!t.validation.valid || !!t.busy}>
            <Eye size={14} /> {isBusy("preview") ? "Kontrol ediliyor…" : "Önizle"}
          </button>
          <button type="button" className={`admin-btn ${t.mode === "replace" ? "admin-btn--danger" : "admin-btn--primary"}`}
            onClick={t.apply} disabled={!t.preview?.changed || !!t.busy}>
            <Upload size={14} /> {isBusy("apply") ? "Uygulanıyor…" : "Uygula"}
          </button>
        </div>
      </section>

      <section className="abt-json__history" aria-label="Sürüm geçmişi">
        <h3><History size={16} /> Sürüm geçmişi</h3>
        {t.revisions.length === 0 ? (
          <p className="abt-json__empty">{isBusy("revisions") ? "Yükleniyor…" : "Henüz kayıtlı sürüm yok. Her kayıt ve içe aktarmadan önce otomatik oluşturulur."}</p>
        ) : (
          <ol>
            {t.revisions.map((r) => (
              <li key={r.id}>
                <span className="abt-json__ver">v{r.version}</span>
                <span className="abt-json__reason">{REASON[r.reason] || r.reason}{r.note ? ` · ${r.note}` : ""}</span>
                <time dateTime={r.createdAt}>{fmtDate(r.createdAt)}</time>
                <span className="abt-json__row-actions">
                  <RevisionCompare label={`v${r.version}`} loadRevision={async () => (await getAboutRevision(r.id)).snapshot} loadCurrent={async () => (await exportAboutJson()).content} />
                  <button type="button" className="admin-btn admin-btn--secondary" onClick={() => t.openRevisionInEditor(r.id)} title="Editörde aç"><FileJson size={13} /></button>
                  <button type="button" className="admin-btn admin-btn--secondary" onClick={() => t.downloadRevision(r.id)} title="İndir"><Download size={13} /></button>
                  <button type="button" className="admin-btn admin-btn--secondary" disabled={!!t.busy}
                    onClick={() => window.confirm(`v${r.version} geri yüklensin mi? Mevcut hâl de geçmişe kaydedilir.`) && t.restore(r.id)}>
                    <RotateCcw size={13} /> {isBusy(`restore:${r.id}`) ? "…" : "Geri yükle"}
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

export default AboutJsonPanel;
