import { useState } from "react";
import OpsPage from "../../components/ops/OpsPage.jsx";
import QueryPanel, { useOps } from "../../components/common/QueryPanel.jsx";
import { useOpsAction } from "../../hooks/useOpsAction.js";
import { useDraftAutosave } from "../../hooks/useDraftAutosave.js";
import { useUrlState } from "../../hooks/useUrlState.js";
import { opsDelete, opsDownload, opsPost } from "../../services/opsService.js";
import { showAdminToast } from "../../utils/adminToast.js";
import { fmtDate, plural } from "../../utils/format.js";

const STATUS = { pending: "Onay bekliyor", subscribed: "Abone", unsubscribed: "Ayrıldı" };

const Subscribers = () => {
  const [status, setStatus] = useUrlState("status", "");
  const [q, setQ] = useUrlState("q", "");
  const [page, setPage] = useState(1);
  const remove = useOpsAction((id) => opsDelete(`newsletter/${id}`), { success: "Abone silindi.", invalidate: ["newsletter"] });
  const exportCsv = () => opsDownload("newsletter/export", { status, q }).catch((error) => showAdminToast(error.message, "error"));

  return (
    <QueryPanel
      title="Aboneler"
      hint="Kişisel veridir; yalnız gerektiğinde dışa aktarın."
      path="newsletter"
      params={{ status, q, page }}
      actions={<button type="button" className="admin-btn" onClick={exportCsv}>CSV indir</button>}
    >
      {(data) => (
        <div className="ops-stack">
          <div className="ops-row">
            <input type="search" value={q} onChange={(event) => { setQ(event.target.value); setPage(1); }} placeholder="E-posta ara" aria-label="Abone ara" />
            <select value={status} onChange={(event) => { setStatus(event.target.value); setPage(1); }} aria-label="Durum">
              <option value="">Tümü</option>
              {Object.entries(STATUS).map(([value, label]) => <option key={value} value={value}>{label} ({data.counts[value] ?? 0})</option>)}
            </select>
          </div>
          {data.items.length === 0 ? <p>Bu filtreye uyan abone yok.</p> : (
            <ul className="ops-list">
              {data.items.map((item) => (
                <li key={item._id}>
                  <div className="ops-list__main"><strong>{item.email}</strong><small>{item.source || "kaynak yok"} · {fmtDate(item.createdAt)}</small></div>
                  <span className={`ops-tag ${item.status === "subscribed" ? "is-ok" : ""}`}>{STATUS[item.status] ?? item.status}</span>
                  <button type="button" className="admin-btn" onClick={() => window.confirm("Abone kalıcı olarak silinsin mi?") && remove.mutate(item._id)}>Sil</button>
                </li>
              ))}
            </ul>
          )}
          {data.totalPages > 1 && (
            <div className="ops-row">
              <button type="button" className="admin-btn" disabled={page <= 1} onClick={() => setPage(page - 1)}>Önceki</button>
              <span>{page} / {data.totalPages}</span>
              <button type="button" className="admin-btn" disabled={page >= data.totalPages} onClick={() => setPage(page + 1)}>Sonraki</button>
            </div>
          )}
        </div>
      )}
    </QueryPanel>
  );
};

const EMPTY = { subject: "", markdown: "", source: "", since: "" };
const Campaign = () => {
  const [draft, setDraft] = useState(EMPTY);
  const [html, setHtml] = useState("");
  const info = useOps("newsletter", { limit: 1 });
  const autosave = useDraftAutosave({ key: "newsletter", active: true, data: draft, onRestore: setDraft });
  const field = (name) => ({ value: draft[name], onChange: (event) => setDraft((current) => ({ ...current, [name]: event.target.value })) });
  const payload = { subject: draft.subject, markdown: draft.markdown, segment: { ...(draft.source && { source: draft.source }), ...(draft.since && { since: draft.since }) } };

  const preview = useOpsAction(() => opsPost("newsletter/preview", { markdown: draft.markdown }));
  const test = useOpsAction(() => opsPost("newsletter/test", payload), { success: "Test e-postası kendi adresinize gönderildi." });
  const send = useOpsAction(() => opsPost("newsletter/send", payload), { success: "Gönderim kuyruğa alındı. İlerlemeyi Sistem → İşler'den izleyin.", invalidate: ["jobs"] });
  const ready = draft.subject.trim() && draft.markdown.trim().length >= 10;

  return (
    <section className="ops-panel ops-stack">
      <header className="ops-panel__head"><div><h2>Yeni bülten</h2><p>Yalnız e-postasını onaylamış aboneler alır. Önce kendinize test gönderin.</p></div></header>
      {autosave.recovery && (
        <div className="ops-recovery"><span>{fmtDate(autosave.recovery.at)} tarihli gönderilmemiş taslak bulundu.</span><span className="ops-row"><button type="button" className="admin-btn" onClick={autosave.restore}>Geri yükle</button><button type="button" className="admin-btn" onClick={autosave.discard}>Sil</button></span></div>
      )}
      {info.data && !info.data.mailConfigured && <p className="ops-error" role="status">E-posta servisi ayarlı değil (BREVO_API_KEY). Taslak hazırlayabilirsiniz ama gönderilemez.</p>}
      <label className="ops-field">Konu<input maxLength={150} {...field("subject")} /></label>
      <label className="ops-field">İçerik (Markdown)<textarea rows={12} {...field("markdown")} /></label>
      <div className="ops-row">
        <label className="ops-field">Kaynak<select {...field("source")}><option value="">Tüm kaynaklar</option>{info.data?.sources.filter(Boolean).map((source) => <option key={source}>{source}</option>)}</select></label>
        <label className="ops-field">Şu tarihten sonra katılanlar<input type="date" {...field("since")} /></label>
      </div>
      <div className="ops-row">
        <button type="button" className="admin-btn" disabled={!draft.markdown} onClick={() => preview.mutate(undefined, { onSuccess: (data) => setHtml(data.html) })}>Önizle</button>
        <button type="button" className="admin-btn" disabled={!ready || test.isPending} onClick={() => test.mutate()}>Bana test gönder</button>
        <button type="button" className="admin-btn admin-btn--primary" disabled={!ready || send.isPending} onClick={() => window.confirm(`"${draft.subject}" konulu bülten, seçili segmentteki onaylı abonelere gönderilsin mi? Geri alınamaz.\n\nToplam onaylı abone: ${plural(info.data?.counts.subscribed, "kişi")}`) && send.mutate(undefined, { onSuccess: () => { autosave.clear(); setDraft(EMPTY); setHtml(""); } })}>Abonelere gönder</button>
      </div>
      {/* HTML sunucuda sanitize-html ile temizlenir */}
      {html && <div className="ops-preview" dangerouslySetInnerHTML={{ __html: html }} />}
    </section>
  );
};

const NewsletterPage = () => (
  <OpsPage title="Bülten" intro="Aboneleri yönetin, bülten hazırlayın ve gönderin." tabs={[{ id: "subscribers", label: "Aboneler", Component: Subscribers }, { id: "campaign", label: "Bülten yaz", Component: Campaign }]} />
);

export default NewsletterPage;
