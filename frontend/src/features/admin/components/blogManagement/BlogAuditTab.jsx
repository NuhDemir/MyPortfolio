import {
  CheckCircle2,
  Clock,
  Edit3,
  EyeOff,
  FileText,
  ImagePlus,
  Sparkles,
} from "lucide-react";
import { resolveBlogId } from "../../utils/blogManagement.js";

const fmtDate = (d) => {
  if (!d) return "—";
  try {
    return new Date(d).toLocaleDateString("tr-TR", { day: "2-digit", month: "short", year: "numeric" });
  } catch {
    return "—";
  }
};

/**
 * BlogAuditTab — Actionable SEO & Editorial Readiness Queues.
 */
const BlogAuditTab = ({
  blogs = [],
  statsData,
  onEditBlog,
  onQuickCoverBlog,
}) => {
  const audit = statsData?.needsAttention || {};
  const byId = new Map(blogs.map((b) => [resolveBlogId(b), b]));

  const missingCover = audit.missingCover || [];
  const lowSeo = audit.lowSeo || [];
  const missingExcerpt = audit.missingExcerpt || [];
  const staleDrafts = audit.staleDrafts || [];

  return (
    <div className="blg-audit">
      <div className="blg-grid-2">
        <section className="blg-panel">
          <header className="blg-panel__head">
            <h3><ImagePlus size={15} /> Kapak Görseli Eksik ({missingCover.length})</h3>
            <p>Sosyal paylaşım (OG) ve liste kartları için kapak görseli yükle</p>
          </header>
          {missingCover.length === 0 ? (
            <div className="blg-audit-ok">
              <CheckCircle2 size={17} /> Tüm yazıların kapak görseli mevcut (%100).
            </div>
          ) : (
            <ul className="blg-audit-list">
              {missingCover.map((item) => (
                <li key={item.id}>
                  <div>
                    <strong>{item.title}</strong>
                    <small>/{item.slug}</small>
                  </div>
                  <button
                    type="button"
                    className="blg-soft-btn"
                    onClick={() => onQuickCoverBlog?.(byId.get(item.id))}
                  >
                    <ImagePlus size={13} /> Kapak Yükle
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="blg-panel">
          <header className="blg-panel__head">
            <h3><Sparkles size={15} /> SEO Skoru Düşük Yazılar ({lowSeo.length})</h3>
            <p>SEO skoru 60&apos;ın altında kalan yazılara meta başlık/açıklama ekle</p>
          </header>
          {lowSeo.length === 0 ? (
            <div className="blg-audit-ok">
              <CheckCircle2 size={17} /> Tüm yazılar SEO kalite eşiğinin üzerinde.
            </div>
          ) : (
            <ul className="blg-audit-list">
              {lowSeo.map((item) => (
                <li key={item.id}>
                  <div>
                    <strong>{item.title}</strong>
                    <small>Skor: {item.seoScore}/100</small>
                  </div>
                  <button
                    type="button"
                    className="blg-soft-btn"
                    onClick={() => onEditBlog?.(byId.get(item.id))}
                  >
                    <Edit3 size={13} /> İyileştir
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="blg-panel">
          <header className="blg-panel__head">
            <h3><FileText size={15} /> Özet / Standfirst Eksik ({missingExcerpt.length})</h3>
            <p>Liste kartlarında ve makale açılışında güçlü bir giriş cümlesi ekle</p>
          </header>
          {missingExcerpt.length === 0 ? (
            <div className="blg-audit-ok">
              <CheckCircle2 size={17} /> Her yazının özel özet metni tanımlı.
            </div>
          ) : (
            <ul className="blg-audit-list">
              {missingExcerpt.map((item) => (
                <li key={item.id}>
                  <div>
                    <strong>{item.title}</strong>
                    <small>/{item.slug}</small>
                  </div>
                  <button
                    type="button"
                    className="blg-soft-btn"
                    onClick={() => onEditBlog?.(byId.get(item.id))}
                  >
                    <Edit3 size={13} /> Özet Yaz
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="blg-panel">
          <header className="blg-panel__head">
            <h3><Clock size={15} /> Bekleyen Eski Taslaklar ({staleDrafts.length})</h3>
            <p>14 günden uzun süredir güncellenmemiş taslak yazılar</p>
          </header>
          {staleDrafts.length === 0 ? (
            <div className="blg-audit-ok">
              <CheckCircle2 size={17} /> Uzun süredir unutulmuş taslak yok.
            </div>
          ) : (
            <ul className="blg-audit-list">
              {staleDrafts.map((item) => (
                <li key={item.id}>
                  <div>
                    <strong>{item.title}</strong>
                    <small>Son güncelleme: {fmtDate(item.updatedAt)}</small>
                  </div>
                  <button
                    type="button"
                    className="blg-soft-btn"
                    onClick={() => onEditBlog?.(byId.get(item.id))}
                  >
                    <EyeOff size={13} /> Tamamla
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

export default BlogAuditTab;
