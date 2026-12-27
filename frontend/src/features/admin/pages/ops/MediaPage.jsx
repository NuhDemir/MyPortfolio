import { useState } from "react";
import OpsPage from "../../components/ops/OpsPage.jsx";
import QueryPanel from "../../components/common/QueryPanel.jsx";
import { useOpsAction } from "../../hooks/useOpsAction.js";
import { opsDelete, opsPost, waitForJob } from "../../services/opsService.js";
import { fmtBytes, plural } from "../../utils/format.js";

const thumb = (url) => url.replace("/upload/", "/upload/c_fill,w_320,h_240,f_auto,q_auto/");

const MediaGrid = ({ items, selected, onToggle }) => (
  <ul className="ops-media">
    {items.map((item) => {
      const name = item.publicId.split("/").pop();
      return (
        <li key={item.publicId}>
          <img src={thumb(item.url)} alt={name} width="320" height="240" loading="lazy" />
          {!item.inUse && <input type="checkbox" checked={selected.has(item.publicId)} onChange={() => onToggle(item.publicId)} aria-label={`${name} dosyasını seç`} />}
          <span title={item.publicId}>{name}</span>
          <span>{fmtBytes(item.bytes)} · {item.width}×{item.height}</span>
          <span className={`ops-tag ${item.inUse ? "is-ok" : ""}`}>{item.inUse ? "Kullanımda" : "Kullanılmıyor"}</span>
          <button type="button" className="admin-btn" onClick={() => navigator.clipboard.writeText(item.url)}>Adresi kopyala</button>
        </li>
      );
    })}
  </ul>
);

const MediaPage = () => {
  const [cursors, setCursors] = useState([undefined]);
  const [selected, setSelected] = useState(new Set());
  const [progress, setProgress] = useState("");
  const [report, setReport] = useState(null);
  const toggle = (id) => setSelected((current) => {
    const next = new Set(current);
    if (!next.delete(id)) next.add(id);
    return next;
  });

  const scan = useOpsAction(async () => waitForJob((await opsPost("jobs/media-orphans"))._id, (job) => setProgress(job.message)));
  const remove = useOpsAction(() => opsDelete("media", { publicIds: [...selected] }), { success: (data) => `${data.deleted} dosya silindi.`, invalidate: ["media"] });
  const onDelete = () => {
    if (!window.confirm(`${selected.size} dosya Cloudinary'den kalıcı olarak silinsin mi? Geri alınamaz.`)) return;
    remove.mutate(undefined, {
      onSuccess: () => {
        setReport((current) => current && { ...current, orphans: current.orphans.filter((item) => !selected.has(item.publicId)) });
        setSelected(new Set());
      },
    });
  };

  return (
    <OpsPage
      title="Medya"
      intro="Cloudinary'deki görseller. Kullanımda olan dosyalar silinemez; çöp kutusu ve sürüm geçmişi de kullanım sayılır."
      actions={
        <div className="ops-row">
          <button type="button" className="admin-btn" disabled={scan.isPending} onClick={() => scan.mutate(undefined, { onSuccess: setReport })}>{scan.isPending ? progress || "Taranıyor…" : "Sahipsiz dosyaları tara"}</button>
          {selected.size > 0 && <button type="button" className="admin-btn admin-btn--danger" disabled={remove.isPending} onClick={onDelete}>{selected.size} dosyayı sil</button>}
        </div>
      }
    >
      {report && (
        <section className="ops-panel">
          <header className="ops-panel__head">
            <div><h2>Sahipsiz dosyalar</h2><p>{plural(report.scanned, "dosya")} tarandı; {report.orphanCount} sahipsiz ({fmtBytes(report.orphanBytes)}).</p></div>
            {report.orphans.length > 0 && <button type="button" className="admin-btn" onClick={() => setSelected(new Set(report.orphans.map((item) => item.publicId).slice(0, 100)))}>Listeyi seç</button>}
          </header>
          {report.orphans.length ? <MediaGrid items={report.orphans} selected={selected} onToggle={toggle} /> : <p>Silinecek dosya yok.</p>}
        </section>
      )}
      <QueryPanel title="Kütüphane" path="media" params={{ cursor: cursors.at(-1) }} isEmpty={(data) => !data.items.length} empty={{ title: "Henüz görsel yok", hint: "Bir yazıya veya projeye kapak eklediğinizde burada görünür." }}>
        {(data) => (
          <div className="ops-stack">
            <MediaGrid items={data.items} selected={selected} onToggle={toggle} />
            <div className="ops-row">
              <button type="button" className="admin-btn" disabled={cursors.length < 2} onClick={() => setCursors(cursors.slice(0, -1))}>Önceki</button>
              <button type="button" className="admin-btn" disabled={!data.nextCursor} onClick={() => setCursors([...cursors, data.nextCursor])}>Sonraki</button>
            </div>
          </div>
        )}
      </QueryPanel>
    </OpsPage>
  );
};

export default MediaPage;
