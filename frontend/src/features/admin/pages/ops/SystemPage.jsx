import { useState } from "react";
import { Link } from "react-router-dom";
import { API_BASE_URL } from "@core";
import { adminPath } from "@core/routing/adminPaths.js";
import OpsPage from "../../components/ops/OpsPage.jsx";
import QueryPanel from "../../components/common/QueryPanel.jsx";
import { useOpsAction } from "../../hooks/useOpsAction.js";
import { opsDelete, opsDownload, opsPatch, opsPost, opsPut } from "../../services/opsService.js";
import { showAdminToast } from "../../utils/adminToast.js";
import { fmtBytes, fmtDate } from "../../utils/format.js";

const Tag = ({ ok, children }) => <span className={`ops-tag ${ok === true ? "is-ok" : ok === false ? "is-bad" : ""}`}>{children}</span>;
const download = (path) => opsDownload(path).catch((error) => showAdminToast(error.message, "error"));

/** columns: [başlık, satır → hücre, sayısal mı] */
const Table = ({ columns, rows, empty = "Kayıt yok." }) =>
  rows.length === 0 ? <p>{empty}</p> : (
    <div className="ops-table">
      <table>
        <thead><tr>{columns.map(([title, , numeric]) => <th key={title} scope="col" className={numeric ? "is-num" : undefined}>{title}</th>)}</tr></thead>
        <tbody>{rows.map((row, index) => <tr key={row._id ?? row.name ?? index}>{columns.map(([title, cell, numeric]) => <td key={title} className={numeric ? "is-num" : undefined}>{cell(row)}</td>)}</tr>)}</tbody>
      </table>
    </div>
  );

const Health = () => (
  <div className="ops-grid">
    <QueryPanel title="Sistem sağlığı" hint="Güvenlik, yedek, bağlantı ve paket denetimlerinin toplamı (100 üzerinden)." path="health-score">
      {(data) => (
        <div className="ops-stack">
          <dl className="ops-facts"><div><dt>Puan</dt><dd>{data.score} / 100</dd></div></dl>
          <ul className="ops-list">{data.checks.map((check) => <li key={check.id}><div className="ops-list__main"><strong>{check.label}</strong><small>{check.detail}</small></div><Tag ok={check.ok}>{check.ok ? "Tamam" : "İlgilenin"}</Tag></li>)}</ul>
        </div>
      )}
    </QueryPanel>
    <QueryPanel title="Entegrasyonlar" hint="Devre açıksa servis geçici olarak atlanıyor demektir." path="integrations" refetchInterval={30_000}>
      {(items) => <ul className="ops-list">{items.map((item) => <li key={item.name}><div className="ops-list__main"><strong>{item.label}</strong>{item.lastError && <small>{item.lastError}</small>}</div><Tag ok={item.configured ? !item.open : undefined}>{!item.configured ? "Ayarlı değil" : !item.open ? "Çalışıyor" : "Devre açık"}</Tag></li>)}</ul>}
    </QueryPanel>
    <QueryPanel title="Ayakta kalma" hint="Dış izleyicinin yaptığı kontroller ve soğuk başlangıçlar." path="uptime">
      {(data) => (
        <div className="ops-stack">
          <dl className="ops-facts"><div><dt>Son kontrol</dt><dd style={{ fontSize: 14 }}>{fmtDate(data.lastPingAt)}</dd></div><div><dt>Soğuk başlangıç</dt><dd>{data.coldStarts}</dd></div></dl>
          {!data.lastPingAt && <p>Henüz kontrol gelmedi. UPTIME_PING_TOKEN ayarlayıp izleyicinizi bağlayın.</p>}
        </div>
      )}
    </QueryPanel>
    <QueryPanel title="Paket boyutları" hint="Her derlemede gönderilen gzip boyutları." path="build-metrics" isEmpty={(rows) => !rows.length} empty={{ title: "Henüz derleme kaydı yok", hint: "Derlemeye OPS_API_KEY tanımlayınca otomatik gelir." }}>
      {(rows) => <Table rows={rows} columns={[["Sürüm", (row) => row.commit.slice(0, 7)], ["Tarih", (row) => fmtDate(row.builtAt)], ["Giriş", (row) => `${row.entryGzipKb} KB`, true], ["Toplam", (row) => `${row.totalGzipKb} KB`, true], ["Parça", (row) => row.chunkCount, true]]} />}
    </QueryPanel>
  </div>
);

const Security = () => (
  <div className="ops-stack">
    <QueryPanel title="Güvenlik panosu" hint="Sunucunun son açılışından beri hız sınırına takılanlar ve hatalı girişler." path="security" refetchInterval={60_000}>
      {(data) => (
        <div className="ops-stack">
          <h3>Kilitli hesaplar</h3>
          <Table rows={data.lockedAccounts} empty="Kilitli hesap yok." columns={[["Hesap", (row) => row.username], ["Kilit bitişi", (row) => fmtDate(row.lockUntil)]]} />
          <h3>Hatalı girişler</h3>
          <Table rows={data.failedLogins} empty="Hatalı giriş yok." columns={[["Zaman", (row) => fmtDate(row.createdAt)], ["IP", (row) => row.ip], ["Adım", (row) => row.action.replace("auth.", "")], ["Tarayıcı", (row) => row.userAgent?.slice(0, 60)]]} />
          <h3>Hız sınırına takılanlar</h3>
          <Table rows={data.rateLimited} empty="Takılan istek yok." columns={[["Zaman", (row) => fmtDate(row.at)], ["IP", (row) => row.ip], ["Sınır", (row) => row.limiter], ["Adres", (row) => row.path]]} />
        </div>
      )}
    </QueryPanel>
    <Audit />
  </div>
);

const Audit = () => {
  const [action, setAction] = useState("");
  const [page, setPage] = useState(1);
  return (
    <QueryPanel title="Denetim günlüğü" hint="Paneldeki her değişiklik; bir yıl saklanır." path="audit" params={{ page, action }}
      actions={<input type="search" value={action} onChange={(event) => { setAction(event.target.value); setPage(1); }} placeholder="İşlem ara (ör. DELETE, login)" aria-label="İşlem ara" />}>
      {(data) => (
        <div className="ops-stack">
          <Table rows={data.items} columns={[["Zaman", (row) => fmtDate(row.createdAt)], ["Kişi", (row) => row.actorName || "—"], ["İşlem", (row) => row.action], ["Sonuç", (row) => <Tag ok={row.success}>{row.statusCode}</Tag>], ["IP", (row) => row.ip]]} />
          <div className="ops-row"><button type="button" className="admin-btn" disabled={page <= 1} onClick={() => setPage(page - 1)}>Önceki</button><span>{page} / {Math.max(1, data.totalPages)}</span><button type="button" className="admin-btn" disabled={page >= data.totalPages} onClick={() => setPage(page + 1)}>Sonraki</button></div>
        </div>
      )}
    </QueryPanel>
  );
};

const Diagnostics = () => (
  <div className="ops-stack">
    <QueryPanel title="Tarayıcı hataları" hint="Ziyaretçilerde oluşan JavaScript hataları; 30 gün saklanır." path="client-errors" isEmpty={(rows) => !rows.length} empty={{ title: "Hata yok", hint: "Son 30 günde bildirilen istemci hatası bulunmuyor." }}>
      {(rows) => <ul className="ops-list">{rows.map((row) => <li key={row._id}><details className="ops-list__main"><summary><strong style={{ display: "inline" }}>{row.message}</strong></summary><small>{row.path} · {row.browser} · {row.release}</small><pre className="ops-preview">{row.stack}</pre></details><Tag>{row.count} kez</Tag><small>{fmtDate(row.lastSeenAt)}</small></li>)}</ul>}
    </QueryPanel>
    <QueryPanel title="Yavaş sorgular ve takılmalar" hint="Sunucunun son açılışından beri." path="diagnostics">
      {(data) => (
        <div className="ops-stack">
          <Table rows={data.slowQueries} empty="Eşiği aşan sorgu yok." columns={[["Zaman", (row) => fmtDate(row.at)], ["Koleksiyon", (row) => row.collection], ["Komut", (row) => row.command], ["Alanlar", (row) => row.fields.join(", ") || "—"], ["Süre", (row) => `${row.ms} ms`, true]]} />
          <Table rows={data.spikes} empty="Event-loop takılması yok." columns={[["Zaman", (row) => fmtDate(row.at)], ["Gecikme", (row) => `${row.lagMs} ms`, true], ["O sıradaki istekler", (row) => row.requests.join(", ") || "—"]]} />
        </div>
      )}
    </QueryPanel>
  </div>
);

const Insights = () => {
  const [days, setDays] = useState(30);
  const analytics = <select value={days} onChange={(event) => setDays(Number(event.target.value))} aria-label="Dönem">{[7, 30, 90].map((value) => <option key={value} value={value}>Son {value} gün</option>)}</select>;
  return (
    <QueryPanel title="İçgörüler" hint="Dönüşüm yolları, sayfa hızı ve bulunamayan adresler." path="/analytics/admin/insights" params={{ days }} actions={analytics}>
      {(data) => (
        <div className="ops-stack">
          {data.funnels.map((funnel) => (
            <div key={funnel.id} className="ops-stack">
              <h3>{funnel.label}</h3>
              <Table rows={funnel.steps} columns={[["Adım", (row) => row.name], ["Oturum", (row) => row.sessions, true], ["İlk adıma oranı", (row) => (funnel.steps[0].sessions ? `%${Math.round((row.sessions / funnel.steps[0].sessions) * 100)}` : "—"), true]]} />
            </div>
          ))}
          <h3>Sayfa hızı (ziyaretçilerin %75&apos;i bu değerin altında)</h3>
          <Table rows={data.vitalsMatrix} empty="Bu dönemde ölçüm yok." columns={[["Sayfa", (row) => row.route], ["Cihaz", (row) => row.device], ["Ölçüm", (row) => row.metric], ["Değer", (row) => (row.metric === "CLS" ? row.p75 : `${row.p75} ms`), true], ["Örnek", (row) => row.samples, true]]} />
          <h3>Bulunamayan adresler</h3>
          <Table rows={data.notFound} empty="404 kaydı yok." columns={[["Adres", (row) => row.path], ["Nereden", (row) => row.referrer || "—"], ["Kez", (row) => row.hits, true], ["", (row) => (row.redirected ? <Tag ok>Yönlendirildi</Tag> : <Link to={`${adminPath("tools")}?tab=redirects&from=${encodeURIComponent(row.path)}`}>Yönlendir</Link>)]]} />
        </div>
      )}
    </QueryPanel>
  );
};

const DataAndBackup = () => {
  const [plan, setPlan] = useState(null);
  const run = useOpsAction(() => opsPost("backup/run"), { success: "Yedek alındı.", invalidate: ["backup"] });
  const restore = useOpsAction((input) => opsPost("backup/restore", input), { success: (_data, input) => (input.dryRun ? null : "Yedek geri yüklendi."), invalidate: ["backup"] });
  return (
    <div className="ops-stack">
      <QueryPanel title="Yedekler" hint="Haftalık şifreli yedek otomatik alınır." path="backup"
        actions={<><button type="button" className="admin-btn" onClick={() => download("backup/export")}>Tüm veriyi ZIP indir</button><button type="button" className="admin-btn admin-btn--primary" disabled={run.isPending} onClick={() => run.mutate()}>{run.isPending ? "Alınıyor…" : "Şimdi yedekle"}</button></>}>
        {(data) => (
          <div className="ops-stack">
            {!data.configured && <p className="ops-error" role="status">Bulut yedeği ayarlı değil (BACKUP_ENCRYPTION_KEY). ZIP indirme yine çalışır.</p>}
            <Table rows={data.items} empty="Bulutta yedek yok." columns={[["Tarih", (row) => fmtDate(row.createdAt)], ["Boyut", (row) => fmtBytes(row.bytes), true], ["", (row) => <span className="ops-row"><button type="button" className="admin-btn" onClick={() => download(`backup/download/${row._id}`)}>İndir</button><button type="button" className="admin-btn" onClick={() => restore.mutate({ id: row._id, dryRun: true }, { onSuccess: (result) => setPlan({ id: row._id, at: row.createdAt, result }) })}>Geri yüklemeyi dene</button></span>]]} />
            {plan && (
              <div className="ops-recovery">
                <div><strong>{fmtDate(plan.at)} yedeği geri yüklenecek</strong><br />{Object.entries(plan.result.collections).map(([name, count]) => `${name}: ${count}`).join(" · ")}</div>
                <div className="ops-row"><button type="button" className="admin-btn admin-btn--danger" disabled={restore.isPending} onClick={() => window.confirm("Mevcut veriler yedekteki halleriyle değiştirilecek. Devam edilsin mi?") && restore.mutate({ id: plan.id, dryRun: false }, { onSuccess: () => setPlan(null) })}>Geri yükle</button><button type="button" className="admin-btn" onClick={() => setPlan(null)}>Vazgeç</button></div>
              </div>
            )}
          </div>
        )}
      </QueryPanel>
      <QueryPanel title="Veritabanı" path="database">
        {(data) => {
          const unused = data.collections.flatMap((item) => (item.indexes ?? []).filter((index) => index.uses === 0 && index.name !== "_id_").map((index) => ({ ...index, collection: item.name })));
          return (
            <div className="ops-stack">
              <p>{fmtBytes(data.usedBytes)} / {fmtBytes(data.quotaBytes)} kullanılıyor</p>
              <div className="ops-bar"><i style={{ width: `${Math.min(100, (data.usedBytes / data.quotaBytes) * 100)}%` }} /></div>
              <Table rows={data.collections} columns={[["Koleksiyon", (row) => row.name], ["Kayıt", (row) => row.count.toLocaleString("tr-TR"), true], ["Veri", (row) => fmtBytes(row.dataBytes), true], ["İndeks", (row) => fmtBytes(row.indexBytes), true]]} />
              <details><summary>Son sunucu açılışından beri kullanılmayan indeksler ({unused.length})</summary><Table rows={unused.map((row) => ({ ...row, _id: `${row.collection}.${row.name}` }))} columns={[["Koleksiyon", (row) => row.collection], ["İndeks", (row) => row.name], ["Ölçüm başlangıcı", (row) => fmtDate(row.since)]]} /></details>
            </div>
          );
        }}
      </QueryPanel>
    </div>
  );
};

const JOB_STATUS = { queued: "Sırada", running: "Çalışıyor", done: "Bitti", failed: "Başarısız" };
const Jobs = () => (
  <QueryPanel title="İşler" hint="İçe aktarma, bağlantı tarama ve bülten gibi uzun işler. Zamanlanmış görevler Analitik → Otomasyon'da." path="jobs" refetchInterval={5000} isEmpty={(rows) => !rows.length} empty={{ title: "İş yok" }}>
    {(rows) => <ul className="ops-list">{rows.map((job) => <li key={job._id}><div className="ops-list__main"><strong>{job.type}</strong><small>{fmtDate(job.createdAt)} · {job.error || job.message || "—"}</small>{job.status === "running" && <div className="ops-bar"><i style={{ width: `${job.progress}%` }} /></div>}</div><Tag ok={{ done: true, failed: false }[job.status]}>{JOB_STATUS[job.status]}</Tag></li>)}</ul>}
  </QueryPanel>
);

const GROUPS = { flag: "Özellik bayrakları", analytics: "Analitik", ops: "İzleme eşikleri", alert: "Alarmlar" };
const SettingInput = ({ item, onSave }) => {
  const [value, setValue] = useState(Array.isArray(item.value) ? item.value.join("\n") : item.value);
  if (typeof item.value === "boolean") return <input type="checkbox" role="switch" checked={item.value} onChange={(event) => onSave(event.target.checked)} aria-label={item.label} />;
  const parsed = Array.isArray(item.value) ? String(value).split(/[\s,]+/).filter(Boolean) : Number(value);
  return (
    <form className="ops-row" onSubmit={(event) => { event.preventDefault(); onSave(parsed); }}>
      {Array.isArray(item.value) ? <textarea rows={3} value={value} onChange={(event) => setValue(event.target.value)} aria-label={item.label} /> : <input type="number" step="any" value={value} onChange={(event) => setValue(event.target.value)} aria-label={item.label} style={{ width: 110 }} />}
      <button className="admin-btn">Kaydet</button>
    </form>
  );
};
const Settings = () => {
  const save = useOpsAction(({ key, value }) => opsPut(`settings/${key}`, { value }), { success: "Ayar kaydedildi.", invalidate: ["settings"] });
  const exclude = useOpsAction(() => opsPost("exclude-my-ip"), { success: (data) => (data.ipExcluded ? "Ziyaretleriniz artık sayılmıyor." : "Ziyaretleriniz yeniden sayılıyor."), invalidate: ["settings"] });
  return (
    <QueryPanel title="Çalışma ayarları" hint="Yeniden yayınlamadan geçerli olur (en geç 30 saniyede)." path="settings"
      actions={(query) => <button type="button" className="admin-btn" onClick={() => exclude.mutate()}>{query.data?.ipExcluded ? "Bu ağı yeniden say" : "Bu ağı istatistikten çıkar"}</button>}>
      {(data) => Object.entries(GROUPS).map(([group, title]) => (
        <div key={group}>
          <h3>{title}</h3>
          <ul className="ops-list">{data.items.filter((item) => item.group === group).map((item) => (
            <li key={item.key}>
              <div className="ops-list__main"><strong>{item.label}</strong><small>{item.overridden ? `Varsayılan: ${String(item.defaultValue) || "boş"}` : "Varsayılan değer"}</small></div>
              <SettingInput key={JSON.stringify(item.value)} item={item} onSave={(value) => save.mutate({ key: item.key, value })} />
              {item.overridden && <button type="button" className="admin-btn" onClick={() => save.mutate({ key: item.key, value: null })}>Varsayılana dön</button>}
            </li>
          ))}</ul>
        </div>
      ))}
    </QueryPanel>
  );
};

const ApiKeys = () => {
  const [form, setForm] = useState({ name: "", scopes: [], expiresInDays: 90 });
  const [created, setCreated] = useState(null);
  const create = useOpsAction(() => opsPost("api-keys", form), { invalidate: ["api-keys"] });
  const revoke = useOpsAction((id) => opsDelete(`api-keys/${id}`), { success: "Anahtar iptal edildi.", invalidate: ["api-keys"] });
  return (
    <QueryPanel title="API anahtarları" hint="Otomasyonlar için, yalnız seçtiğiniz işlere izin veren anahtarlar." path="api-keys"
      actions={<a className="admin-btn" href={`${API_BASE_URL}/ops/docs/`} target="_blank" rel="noreferrer">API dokümanı</a>}>
      {(data) => (
        <div className="ops-stack">
          {created && <div className="ops-recovery"><div><strong>Anahtarı şimdi kopyalayın; bir daha gösterilmez.</strong><br /><code>{created.secret}</code></div><div className="ops-row"><button type="button" className="admin-btn" onClick={() => navigator.clipboard.writeText(created.secret)}>Kopyala</button><button type="button" className="admin-btn" onClick={() => setCreated(null)}>Kapat</button></div></div>}
          <form className="ops-stack" onSubmit={(event) => { event.preventDefault(); create.mutate(undefined, { onSuccess: (key) => { setCreated(key); setForm({ name: "", scopes: [], expiresInDays: 90 }); } }); }}>
            <div className="ops-row">
              <input value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} placeholder="Ad (ör. Netlify derlemesi)" aria-label="Anahtar adı" maxLength={80} required />
              <select value={form.expiresInDays} onChange={(event) => setForm({ ...form, expiresInDays: Number(event.target.value) })} aria-label="Geçerlilik">{[30, 90, 180, 365].map((day) => <option key={day} value={day}>{day} gün geçerli</option>)}</select>
            </div>
            <div className="ops-row">{data.scopes.map((scope) => <label key={scope.id} className="ops-check"><input type="checkbox" checked={form.scopes.includes(scope.id)} onChange={(event) => setForm({ ...form, scopes: event.target.checked ? [...form.scopes, scope.id] : form.scopes.filter((id) => id !== scope.id) })} />{scope.label}</label>)}</div>
            <div><button className="admin-btn admin-btn--primary" disabled={!form.name.trim() || !form.scopes.length || create.isPending}>Anahtar oluştur</button></div>
          </form>
          <Table rows={data.keys} empty="Henüz anahtar yok." columns={[["Ad", (row) => row.name], ["Anahtar", (row) => `${row.prefix}…`], ["Kapsam", (row) => row.scopes.join(", ")], ["Son kullanım", (row) => fmtDate(row.lastUsedAt)], ["Bitiş", (row) => fmtDate(row.expiresAt)], ["", (row) => (row.revokedAt ? <Tag>İptal</Tag> : <button type="button" className="admin-btn" onClick={() => window.confirm("Bu anahtarı kullanan otomasyonlar durur. İptal edilsin mi?") && revoke.mutate(row._id)}>İptal et</button>)]]} />
        </div>
      )}
    </QueryPanel>
  );
};

const Preferences = () => {
  const save = useOpsAction((patch) => opsPatch("preferences", patch), { success: "Tercih kaydedildi.", invalidate: ["preferences"] });
  return (
    <QueryPanel title="Tercihler" hint="Yalnız sizin panel görünümünüz." path="preferences">
      {(data) => (
        <div className="ops-stack">
          <label className="ops-field">Tablo yoğunluğu<select value={data.admin?.density ?? "comfortable"} onChange={(event) => { localStorage.setItem("admin-density", event.target.value); save.mutate({ admin: { ...data.admin, density: event.target.value } }); }}><option value="comfortable">Rahat</option><option value="compact">Sıkı</option></select></label>
          <label className="ops-field">Saat dilimi<select value={data.timezone ?? "Europe/Istanbul"} onChange={(event) => save.mutate({ timezone: event.target.value })}>{["Europe/Istanbul", "UTC", "Europe/London", "Europe/Berlin", "America/New_York"].map((zone) => <option key={zone}>{zone}</option>)}</select></label>
          {[["email", "Önemli olaylarda e-posta"], ["browser", "Açık panelde masaüstü bildirimi"]].map(([key, label]) => (
            <label key={key} className="ops-check"><input type="checkbox" checked={data.notifications?.[key] ?? false} onChange={async (event) => {
              const { checked } = event.target;
              if (key === "browser" && checked && (await Notification.requestPermission()) !== "granted") return showAdminToast("Tarayıcı bildirim izni verilmedi.", "error");
              localStorage.setItem(`admin-notify-${key}`, String(checked));
              return save.mutate({ notifications: { email: data.notifications?.email ?? false, browser: data.notifications?.browser ?? false, [key]: checked } });
            }} />{label}</label>
          ))}
          <h3>Kayıtlı görünümler</h3>
          {data.admin?.savedViews?.length ? <ul className="ops-list">{data.admin.savedViews.map((view) => <li key={view.id}><span className="ops-list__main">{view.name}</span><button type="button" className="admin-btn" onClick={() => save.mutate({ admin: { ...data.admin, savedViews: data.admin.savedViews.filter((item) => item.id !== view.id) } })}>Sil</button></li>)}</ul> : <p>Yazı, proje veya kaynak listesinde filtre seçip “Görünümü kaydet” deyin.</p>}
        </div>
      )}
    </QueryPanel>
  );
};

const SystemPage = () => (
    <OpsPage
      title="Sistem"
      intro="Sağlık, güvenlik, yedek ve ayarlar tek yerde."
      tabs={[
        { id: "health", label: "Sağlık", Component: Health },
        { id: "security", label: "Güvenlik", Component: Security },
        { id: "insights", label: "İçgörüler", Component: Insights },
        { id: "errors", label: "Hatalar", Component: Diagnostics },
        { id: "data", label: "Veri ve yedek", Component: DataAndBackup },
        { id: "jobs", label: "İşler", Component: Jobs },
        { id: "settings", label: "Ayarlar", Component: Settings },
        { id: "keys", label: "API anahtarları", Component: ApiKeys },
        { id: "preferences", label: "Tercihler", Component: Preferences },
      ]}
    />
);

export default SystemPage;
