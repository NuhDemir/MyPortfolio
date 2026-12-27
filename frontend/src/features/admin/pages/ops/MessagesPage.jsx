import { useDeferredValue, useState } from "react";
import OpsPage from "../../components/ops/OpsPage.jsx";
import QueryPanel from "../../components/common/QueryPanel.jsx";
import { useOpsAction } from "../../hooks/useOpsAction.js";
import { useUrlState } from "../../hooks/useUrlState.js";
import { opsPatch, opsPost } from "../../services/opsService.js";
import { fmtDate } from "../../utils/format.js";

const STATUS = { new: "Yeni", read: "Okundu", replied: "Yanıtlandı", archived: "Arşiv", spam: "Spam" };

const MessageDetail = ({ message }) => {
  const [body, setBody] = useState("");
  const setStatus = useOpsAction((status) => opsPatch(`messages/${message._id}`, { status }), { success: (_data, status) => `Mesaj: ${STATUS[status]}`, invalidate: ["messages"] });
  const reply = useOpsAction(() => opsPost(`messages/${message._id}/reply`, { body }), { success: "Yanıt e-posta ile gönderildi.", invalidate: ["messages"] });

  return (
    <section className="ops-panel ops-stack" aria-label="Mesaj ayrıntısı">
      <header>
        <h2>{message.subject || "(Konu yok)"}</h2>
        <p>{message.name} · <a href={`mailto:${message.email}`}>{message.email}</a> · {fmtDate(message.createdAt)}</p>
      </header>
      <div className="ops-message">{message.message}</div>
      {message.replies?.map((item) => (
        <blockquote key={item.sentAt} className="ops-message"><small>{item.by} · {fmtDate(item.sentAt)}</small>{"\n"}{item.body}</blockquote>
      ))}
      <form className="ops-stack" onSubmit={(event) => { event.preventDefault(); reply.mutate(undefined, { onSuccess: () => setBody("") }); }}>
        <label className="ops-field">Yanıtınız<textarea rows={6} maxLength={5000} value={body} onChange={(event) => setBody(event.target.value)} required /></label>
        <div className="ops-row">
          <button className="admin-btn admin-btn--primary" disabled={reply.isPending || !body.trim()}>{reply.isPending ? "Gönderiliyor…" : "Yanıtı gönder"}</button>
          {["archived", "spam", "new"].filter((status) => status !== message.status).map((status) => (
            <button key={status} type="button" className="admin-btn" onClick={() => setStatus.mutate(status)}>{{ archived: "Arşivle", spam: "Spam işaretle", new: "Okunmadı yap" }[status]}</button>
          ))}
        </div>
      </form>
    </section>
  );
};

const MessagesPage = () => {
  const [status, setStatus] = useUrlState("status", "");
  const [search, setSearch] = useUrlState("q", "");
  const [page, setPage] = useState(1);
  const [selectedId, setSelectedId] = useState(null);
  const q = useDeferredValue(search);
  const markRead = useOpsAction((id) => opsPatch(`messages/${id}`, { status: "read" }), { invalidate: ["messages"] });

  return (
    <OpsPage title="Mesajlar" intro="İletişim formundan gelenler. Buradan yanıtlayın, arşivleyin ya da spam olarak işaretleyin.">
      <div className="ops-row">
        <input type="search" value={search} onChange={(event) => { setSearch(event.target.value); setPage(1); }} placeholder="Ad, e-posta veya metin ara" aria-label="Mesajlarda ara" />
        <select value={status} onChange={(event) => { setStatus(event.target.value); setPage(1); }} aria-label="Durum">
          <option value="">Gelen kutusu</option>
          {Object.entries(STATUS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select>
      </div>
      <QueryPanel
        title="Gelen kutusu"
        path="messages"
        params={{ status, q, page }}
        isEmpty={(data) => !data.items.length}
        empty={{ title: "Mesaj yok", hint: "Yeni mesaj geldiğinde burada ve bildirimlerde görünür." }}
      >
        {(data) => {
          const selected = data.items.find((item) => item._id === selectedId);
          return (
            <div className="ops-split">
              <div>
                <ul className="ops-list">
                  {data.items.map((item) => (
                    <li key={item._id} className={item.status === "new" ? "is-unread" : ""}>
                      <button type="button" className="ops-list__main" aria-pressed={item._id === selectedId} onClick={() => { setSelectedId(item._id); if (item.status === "new") markRead.mutate(item._id); }}>
                        <strong>{item.name}</strong>
                        <small>{item.subject || item.message.slice(0, 80)} · {fmtDate(item.createdAt)}</small>
                      </button>
                      <span className="ops-tag">{STATUS[item.status]}</span>
                    </li>
                  ))}
                </ul>
                {data.totalPages > 1 && (
                  <div className="ops-row">
                    <button type="button" className="admin-btn" disabled={page <= 1} onClick={() => setPage(page - 1)}>Önceki</button>
                    <span>{page} / {data.totalPages}</span>
                    <button type="button" className="admin-btn" disabled={page >= data.totalPages} onClick={() => setPage(page + 1)}>Sonraki</button>
                  </div>
                )}
              </div>
              {selected ? <MessageDetail key={selected._id} message={selected} /> : <p>Okumak için bir mesaj seçin.</p>}
            </div>
          );
        }}
      </QueryPanel>
    </OpsPage>
  );
};

export default MessagesPage;
