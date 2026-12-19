import {
  CheckCircle2,
  Edit3,
  EyeOff,
  ImagePlus,
  Link2,
  Loader2,
  Radar,
  ShieldAlert,
  Sparkles,
} from "lucide-react";

/**
 * ResourceAuditTab — Link Health Scanner & Actionable Curation Quality Queues.
 * Surfaces broken links, missing covers, low curation scores, and zero-view items
 * with 1-click remediation actions.
 */
const ResourceAuditTab = ({
  resources = [],
  statsData,
  checkingLinks = false,
  onCheckAllLinks,
  onCheckSingleLink,
  onEditById,
  onQuickCoverById,
}) => {
  const audit = statsData?.needsAttention || {};
  const k = statsData?.kpis || {};
  const byId = new Map(resources.map((r) => [r._id || r.id, r]));

  const brokenLinks = audit.brokenLinks || [];
  const missingCover = audit.missingCover || [];
  const lowCuration = audit.lowCuration || [];
  const zeroViews = audit.zeroViews || [];

  return (
    <div className="rsx-audit">
      {/* Scanner Banner */}
      <section className="rsx-panel rsx-audit-banner">
        <div>
          <span className="rsx-eyebrow">CANLI BAĞLANTI &amp; KALİTE DENETİMİ</span>
          <h2>Link Sağlığı &amp; Kürasyon Eksikleri</h2>
          <p>
            Tüm dış kaynak URL&apos;lerini sunucu tarafından test et (HTTP kodu + gecikme ms),
            kapaksız veya eksik kürasyonlu kayıtları tek tıkla tamamla.
          </p>
        </div>

        <div className="rsx-audit-banner__right">
          <div className="rsx-audit-counters">
            <span className="rsx-pill-sm is-ok">
              <CheckCircle2 size={12} /> {k.healthyLinksCount ?? 0} Sağlıklı
            </span>
            <span className={`rsx-pill-sm ${(k.brokenLinksCount || 0) > 0 ? "is-danger" : ""}`}>
              <ShieldAlert size={12} /> {k.brokenLinksCount ?? 0} Kırık
            </span>
          </div>

          <button
            type="button"
            className="rsx-soft-btn is-primary"
            onClick={() => onCheckAllLinks?.()}
            disabled={checkingLinks}
          >
            {checkingLinks ? <Loader2 size={14} className="rsx-spin" /> : <Radar size={14} />}
            <span>{checkingLinks ? "Linkler Taranıyor…" : "Tüm Linkleri Tara"}</span>
          </button>
        </div>
      </section>

      <div className="rsx-grid-2">
        {/* Queue 1: Broken Links */}
        <section className="rsx-panel">
          <header className="rsx-panel__head">
            <h3>
              <ShieldAlert size={15} /> Kırık / Erişilemeyen Linkler ({brokenLinks.length})
            </h3>
            <p>HTTP 4xx/5xx veya zaman aşımı dönen dış kaynaklar</p>
          </header>

          {brokenLinks.length === 0 ? (
            <div className="rsx-audit-ok">
              <CheckCircle2 size={18} />
              <span>Harika! Tespit edilen kırık link yok.</span>
            </div>
          ) : (
            <ul className="rsx-audit-list">
              {brokenLinks.map((item) => (
                <li key={item.id}>
                  <div className="rsx-audit-list__copy">
                    <strong>{item.title}</strong>
                    <small>
                      {item.error || `HTTP ${item.statusCode}`} · {item.url}
                    </small>
                  </div>
                  <div className="rsx-audit-list__acts">
                    <button
                      type="button"
                      className="rsx-soft-btn"
                      onClick={() => onCheckSingleLink?.(item.id)}
                      disabled={checkingLinks}
                    >
                      <Link2 size={13} /> Test
                    </button>
                    <button
                      type="button"
                      className="rsx-soft-btn"
                      onClick={() => onEditById?.(byId.get(item.id))}
                    >
                      <Edit3 size={13} /> Düzelt
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* Queue 2: Missing Cover Images */}
        <section className="rsx-panel">
          <header className="rsx-panel__head">
            <h3>
              <ImagePlus size={15} /> Kapak Görseli Eksik ({missingCover.length})
            </h3>
            <p>3D kitap rafı ve detay sayfasında görsel bütünlük için kapak ekle</p>
          </header>

          {missingCover.length === 0 ? (
            <div className="rsx-audit-ok">
              <CheckCircle2 size={18} />
              <span>Tüm kaynakların kapak görseli mevcut (%100).</span>
            </div>
          ) : (
            <ul className="rsx-audit-list">
              {missingCover.map((item) => (
                <li key={item.id}>
                  <div className="rsx-audit-list__copy">
                    <strong>{item.title}</strong>
                    <small>/{item.slug}</small>
                  </div>
                  <button
                    type="button"
                    className="rsx-soft-btn"
                    onClick={() => onQuickCoverById?.(byId.get(item.id))}
                  >
                    <ImagePlus size={13} /> Kapak Yükle
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* Queue 3: Low Curation Score */}
        <section className="rsx-panel">
          <header className="rsx-panel__head">
            <h3>
              <Sparkles size={15} /> Kürasyon Zenginleştirme Önerileri ({lowCuration.length})
            </h3>
            <p>Kürasyon skoru 55&apos;in altında olan kaynaklara karar/alıntı/çıkarım ekle</p>
          </header>

          {lowCuration.length === 0 ? (
            <div className="rsx-audit-ok">
              <CheckCircle2 size={18} />
              <span>Tüm kaynaklar zengin kürasyon eşiğinin üzerinde.</span>
            </div>
          ) : (
            <ul className="rsx-audit-list">
              {lowCuration.map((item) => (
                <li key={item.id}>
                  <div className="rsx-audit-list__copy">
                    <strong>{item.title}</strong>
                    <small>Skor: {item.curationScore}/100</small>
                  </div>
                  <button
                    type="button"
                    className="rsx-soft-btn"
                    onClick={() => onEditById?.(byId.get(item.id))}
                  >
                    <Edit3 size={13} /> Zenginleştir
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* Queue 4: Zero Views */}
        <section className="rsx-panel">
          <header className="rsx-panel__head">
            <h3>
              <EyeOff size={15} /> Henüz Keşfedilmemiş ({zeroViews.length})
            </h3>
            <p>Yayında olup 0 görüntüleme alan kaynakları başucu rafına taşıyabilirsin</p>
          </header>

          {zeroViews.length === 0 ? (
            <div className="rsx-audit-ok">
              <CheckCircle2 size={18} />
              <span>Yayındaki her kaynak en az bir kez incelenmiş.</span>
            </div>
          ) : (
            <ul className="rsx-audit-list">
              {zeroViews.map((item) => (
                <li key={item.id}>
                  <div className="rsx-audit-list__copy">
                    <strong>{item.title}</strong>
                    <small>/{item.slug}</small>
                  </div>
                  <button
                    type="button"
                    className="rsx-soft-btn"
                    onClick={() => onEditById?.(byId.get(item.id))}
                  >
                    <Edit3 size={13} /> İncele
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
};

export default ResourceAuditTab;
