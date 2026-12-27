import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import OpsPage from "../../components/ops/OpsPage.jsx";
import QueryPanel, { Skeleton } from "../../components/common/QueryPanel.jsx";
import { useOpsAction } from "../../hooks/useOpsAction.js";
import { useUrlState } from "../../hooks/useUrlState.js";
import { getProjects } from "../../services/projectService.js";
import { getAboutAdminContent } from "../../services/aboutService.js";
import { opsDelete, opsPost } from "../../services/opsService.js";
import { queryClient } from "../../utils/queryClient.js";
import { fmtDate } from "../../utils/format.js";

const Trash = () => {
  const restore = useOpsAction((item) => opsPost(`trash/${item.type}/${item.id}/restore`), { success: "Geri alındı.", invalidate: ["trash"] });
  const purge = useOpsAction((item) => opsDelete(`trash/${item.type}/${item.id}`), { success: "Kalıcı olarak silindi.", invalidate: ["trash"] });
  return (
    <QueryPanel title="Çöp kutusu" hint="Silinen içerik 30 gün saklanır, sonra otomatik temizlenir." path="trash" isEmpty={(items) => !items.length} empty={{ title: "Çöp kutusu boş", hint: "Sildiğiniz yazı, proje ve kaynaklar burada bekler." }}>
      {(items) => (
        <ul className="ops-list">
          {items.map((item) => (
            <li key={item.id}>
              <div className="ops-list__main"><strong>{item.title}</strong><small>{item.label} · {fmtDate(item.deletedAt)} silindi · {fmtDate(item.purgeAt)} temizlenecek</small></div>
              <button type="button" className="admin-btn" onClick={() => restore.mutate(item, { onSuccess: () => queryClient.removeQueries({ queryKey: ["list"] }) })}>Geri al</button>
              <button type="button" className="admin-btn admin-btn--danger" onClick={() => window.confirm(`"${item.title}" kalıcı olarak silinsin mi? Geri alınamaz.`) && purge.mutate(item)}>Kalıcı sil</button>
            </li>
          ))}
        </ul>
      )}
    </QueryPanel>
  );
};

const Redirects = () => {
  const [initial] = useUrlState("from", "");
  const [form, setForm] = useState({ from: initial, to: "" });
  const save = useOpsAction(() => opsPost("redirects", form), { success: "Yönlendirme kaydedildi.", invalidate: ["redirects"] });
  const remove = useOpsAction((id) => opsDelete(`redirects/${id}`), { success: "Yönlendirme silindi.", invalidate: ["redirects"] });
  return (
    <QueryPanel title="Yönlendirmeler" hint="Slug değişince eski adres için otomatik eklenir. Elle de ekleyebilirsiniz." path="redirects">
      {(items) => (
        <div className="ops-stack">
          <form className="ops-row" onSubmit={(event) => { event.preventDefault(); save.mutate(undefined, { onSuccess: () => setForm({ from: "", to: "" }) }); }}>
            <input value={form.from} onChange={(event) => setForm({ ...form, from: event.target.value })} placeholder="/blog/eski-adres" aria-label="Eski adres" pattern="/.+" required />
            <span aria-hidden="true">→</span>
            <input value={form.to} onChange={(event) => setForm({ ...form, to: event.target.value })} placeholder="/blog/yeni-adres" aria-label="Yeni adres" pattern="/.*" required />
            <button className="admin-btn admin-btn--primary" disabled={save.isPending}>Ekle</button>
          </form>
          {items.length === 0 ? <p>Henüz yönlendirme yok.</p> : (
            <ul className="ops-list">
              {items.map((item) => (
                <li key={item._id}>
                  <div className="ops-list__main"><strong>{item.from}</strong><small>→ {item.to} · {item.hits} kullanım{item.auto ? " · otomatik" : ""}</small></div>
                  <button type="button" className="admin-btn" onClick={() => window.confirm("Yönlendirme silinsin mi? Eski adres 404 verir.") && remove.mutate(item._id)}>Sil</button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </QueryPanel>
  );
};

const Taxonomy = () => {
  const [field, setField] = useState("tags");
  const [selected, setSelected] = useState([]);
  const [target, setTarget] = useState("");
  const change = useOpsAction((to) => opsPost(`taxonomy/${field}`, { from: selected, to }), { success: (data) => `${data.affected} içerik güncellendi.`, invalidate: ["taxonomy/tags", "taxonomy/category"] });
  const apply = (to) => change.mutate(to, { onSuccess: () => { setSelected([]); setTarget(""); queryClient.removeQueries({ queryKey: ["list"] }); } });
  const pick = (names) => { setSelected(names); setTarget(names[0] ?? ""); };

  return (
    <QueryPanel
      title="Etiket ve kategoriler"
      hint="Seçtiklerinizi tek adda birleştirin veya yeniden adlandırın; tüm yazı, proje ve kaynaklar güncellenir."
      path={`taxonomy/${field}`}
      actions={<select value={field} onChange={(event) => { setField(event.target.value); pick([]); }} aria-label="Alan"><option value="tags">Etiketler</option><option value="category">Kategoriler</option></select>}
      isEmpty={(data) => !data.items.length}
      empty={{ title: "Kayıt yok" }}
    >
      {(data) => (
        <div className="ops-stack">
          {data.duplicates.length > 0 && (
            <div className="ops-row"><strong>Olası tekrarlar:</strong>{data.duplicates.map((group) => <button key={group.join()} type="button" className="admin-btn" onClick={() => pick(group)}>{group.join(" / ")}</button>)}</div>
          )}
          <div className="ops-row">
            <input value={target} onChange={(event) => setTarget(event.target.value)} placeholder="Yeni ad" aria-label="Yeni ad" maxLength={80} />
            <button type="button" className="admin-btn admin-btn--primary" disabled={!selected.length || !target.trim() || change.isPending} onClick={() => apply(target.trim())}>{selected.length > 1 ? "Birleştir" : "Yeniden adlandır"}</button>
            {field === "tags" && <button type="button" className="admin-btn admin-btn--danger" disabled={!selected.length || change.isPending} onClick={() => window.confirm(`${selected.join(", ")} tüm içeriklerden kaldırılsın mı?`) && apply("")}>Etiketi kaldır</button>}
          </div>
          <div className="ops-row">
            {data.items.map((item) => (
              <label key={item.name} className="ops-tag ops-check">
                <input type="checkbox" checked={selected.includes(item.name)} onChange={() => pick(selected.includes(item.name) ? selected.filter((name) => name !== item.name) : [...selected, item.name])} />
                {item.name} · {item.total}
              </label>
            ))}
          </div>
        </div>
      )}
    </QueryPanel>
  );
};

const ABOUT_LISTS = { experiences: "Deneyimler", services: "Hizmetler", skills: "Yetenekler", principles: "İlkeler", toolbox: "Araçlar", certifications: "Sertifikalar", awards: "Ödüller", testimonials: "Referanslar", facts: "Kısa bilgiler", faq: "Sık sorulanlar", socials: "Sosyal bağlantılar", sections: "Sayfa bölümleri" };
const labelOf = (item) => {
  const value = item?.title ?? item?.name ?? item?.label ?? item?.role ?? item?.question ?? item?.author ?? item?.platform ?? item?.company ?? item?.key ?? item?.id ?? item;
  return typeof value === "object" ? (value?.tr ?? value?.en ?? "Kayıt") : String(value ?? "Kayıt");
};

const SortableList = ({ items, onSave, saving }) => {
  const [order, setOrder] = useState(items);
  const [dragged, setDragged] = useState(null);
  useEffect(() => setOrder(items), [items]);
  const move = (from, to) => {
    if (to < 0 || to >= order.length || from === to) return;
    const next = [...order];
    next.splice(to, 0, ...next.splice(from, 1));
    setOrder(next);
  };
  const changed = order.some((item, index) => item !== items[index]);
  return (
    <div className="ops-stack">
      <ol className="ops-list ops-sort">
        {order.map((item, index) => (
          <li
            key={item.key}
            draggable
            className={dragged !== null && dragged !== index ? "" : dragged === index ? "is-over" : ""}
            onDragStart={(event) => { event.dataTransfer.effectAllowed = "move"; setDragged(index); }}
            onDragEnter={() => { if (dragged !== null) { move(dragged, index); setDragged(index); } }}
            onDragOver={(event) => event.preventDefault()}
            onDrop={(event) => event.preventDefault()}
            onDragEnd={() => setDragged(null)}
          >
            <div className="ops-list__main"><strong>{index + 1}. {item.label}</strong></div>
            <button type="button" className="admin-btn" disabled={index === 0} onClick={() => move(index, index - 1)} aria-label={`${item.label} yukarı`}>↑</button>
            <button type="button" className="admin-btn" disabled={index === order.length - 1} onClick={() => move(index, index + 1)} aria-label={`${item.label} aşağı`}>↓</button>
          </li>
        ))}
      </ol>
      <div className="ops-row">
        <button type="button" className="admin-btn admin-btn--primary" disabled={!changed || saving} onClick={() => onSave(order)}>Sıralamayı kaydet</button>
        <button type="button" className="admin-btn" disabled={!changed} onClick={() => setOrder(items)}>Geri al</button>
      </div>
    </div>
  );
};

const Ordering = () => {
  const [list, setList] = useState("projects");
  const query = useQuery({
    queryKey: ["order", list],
    queryFn: async () => {
      if (list === "projects") return (await getProjects()).map((project) => ({ key: project._id, label: project.title ?? project.metadata?.title ?? project.slug }));
      const about = await getAboutAdminContent();
      return (about?.[list] ?? []).map((item, index) => ({ key: index, label: labelOf(item) }));
    },
  });
  const save = useOpsAction(
    (order) => (list === "projects" ? opsPost("order/projects", { ids: order.map((item) => item.key) }) : opsPost(`order/about/${list}`, { order: order.map((item) => item.key) })),
    { success: "Sıralama yayında." },
  );
  return (
    <section className="ops-panel">
      <header className="ops-panel__head">
        <div><h2>Sıralama</h2><p>Sürükleyin ya da okları kullanın; kaydedince sitede bu sırayla görünür.</p></div>
        <select value={list} onChange={(event) => setList(event.target.value)} aria-label="Liste">
          <option value="projects">Projeler</option>
          {Object.entries(ABOUT_LISTS).map(([id, label]) => <option key={id} value={id}>Hakkımda · {label}</option>)}
        </select>
      </header>
      {query.isPending ? <Skeleton /> : query.isError ? <p className="ops-error" role="alert">{query.error.message}</p> : query.data.length < 2 ? <p>Sıralanacak en az iki kayıt gerekli.</p> : <SortableList items={query.data} saving={save.isPending} onSave={(order) => save.mutate(order, { onSettled: () => query.refetch() })} />}
    </section>
  );
};

const ContentToolsPage = () => (
  <OpsPage
    title="İçerik araçları"
    intro="Çöp kutusu, yönlendirmeler, etiketler ve sıralama."
    tabs={[
      { id: "trash", label: "Çöp kutusu", Component: Trash },
      { id: "redirects", label: "Yönlendirmeler", Component: Redirects },
      { id: "taxonomy", label: "Etiketler", Component: Taxonomy },
      { id: "order", label: "Sıralama", Component: Ordering },
    ]}
  />
);

export default ContentToolsPage;
