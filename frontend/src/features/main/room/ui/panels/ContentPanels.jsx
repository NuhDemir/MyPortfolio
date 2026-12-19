import { useEffect } from "react";
import { Link } from "react-router-dom";
import { fmtTime } from "@shared/hooks/useSoundCloudPlayer.js";
import { useContactForm } from "@features/contact/hooks/useContactForm.js";
import { roomActions } from "../../application/roomStore.js";
import PanelShell from "./PanelShell.jsx";
import { ArrowIcon, DiscIcon, PlayIcon, PauseIcon, PrevIcon, NextIcon } from "../../../v3/icons/DoodleIcons.jsx";

const Skeleton = ({ rows = 4 }) => (
  <ul className="rm-list" aria-busy="true">
    {Array.from({ length: rows }, (_, i) => <li key={i} className="rm-skel" />)}
  </ul>
);

const Empty = ({ children }) => <p className="rm-empty">{children}</p>;

/* ── Projects (desk computer) ───────────────────────────────────────────── */
export const ProjectsPanel = ({ ctx, onClose }) => {
  const { data, status } = ctx.projects;
  return (
    <PanelShell
      title="Projeler"
      subtitle="Masamdaki ekrandan — canlı liste"
      onClose={onClose}
      reduced={ctx.reduced}
      footer={<Link to="/projects" className="rm-btn rm-btn--primary">Tüm projeler <ArrowIcon size={16} /></Link>}
    >
      {status === "loading" && <Skeleton />}
      {(status === "empty" || status === "error") && <Empty>Projeler şu an yüklenemedi. Tüm listeyi proje sayfasında görebilirsin.</Empty>}
      <ul className="rm-list">
        {data.slice(0, 8).map((p) => (
          <li key={p.id}>
            <Link to={`/projects/${encodeURIComponent(p.slug)}`} className="rm-card">
              <span className="rm-card__thumb">{p.image ? <img src={p.image} alt="" loading="lazy" /> : <span aria-hidden="true">{p.title.slice(0, 1)}</span>}</span>
              <span className="rm-card__text">
                <strong>{p.title}</strong>
                {p.tagline && <span className="rm-card__desc">{p.tagline}</span>}
                {p.tags.length > 0 && <span className="rm-tags">{p.tags.map((t) => <em key={t}>{t}</em>)}</span>}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </PanelShell>
  );
};

/* ── Blog (bookshelf) ───────────────────────────────────────────────────── */
const fmtDate = (d) => {
  if (!d) return null;
  const date = new Date(d);
  return Number.isNaN(date.getTime()) ? null : date.toLocaleDateString("tr-TR", { day: "numeric", month: "short", year: "numeric" });
};

export const BlogPanel = ({ ctx, onClose }) => {
  const { data, status } = ctx.posts;
  return (
    <PanelShell
      title="Blog"
      subtitle="Kitaplıktaki her sırt bir yazı"
      onClose={onClose}
      reduced={ctx.reduced}
      footer={<Link to="/blog" className="rm-btn rm-btn--primary">Tüm yazılar <ArrowIcon size={16} /></Link>}
    >
      {status === "loading" && <Skeleton />}
      {(status === "empty" || status === "error") && <Empty>Yazılar şu an yüklenemedi.</Empty>}
      <ul className="rm-list">
        {data.slice(0, 8).map((b) => (
          <li key={b.id}>
            <Link to={`/blog/${encodeURIComponent(b.slug)}`} className="rm-card rm-card--text">
              <span className="rm-card__text">
                <span className="rm-meta">{[b.category, fmtDate(b.date), b.readingTime && `${b.readingTime} dk`].filter(Boolean).join(" · ")}</span>
                <strong>{b.title}</strong>
                {b.excerpt && <span className="rm-card__desc">{b.excerpt}</span>}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </PanelShell>
  );
};

/* ── About (corkboard) ──────────────────────────────────────────────────── */
export const AboutPanel = ({ ctx, onClose }) => (
  <PanelShell
    title="Hakkımda"
    subtitle="Panodaki notlar"
    onClose={onClose}
    reduced={ctx.reduced}
    footer={<Link to="/hakkimda" className="rm-btn rm-btn--primary">Tüm hikâye <ArrowIcon size={16} /></Link>}
  >
    <div className="rm-prose">
      <p><strong>Software Developer &amp; Musician.</strong> Ürün geliştiriyor, müzik üretiyorum; bu oda ikisinin buluştuğu yer.</p>
      <p>Yazılım Kıraathanesi'nde yazılım üzerine içerik üretiyorum. Masadaki ekranda projelerim, kitaplıkta yazılarım, konsolda çaldığım parçalar var.</p>
    </div>
    <div className="rm-chips">
      <a className="rm-chip" href="https://github.com/NuhDemir" target="_blank" rel="noopener noreferrer">GitHub ↗</a>
      <a className="rm-chip" href="https://www.linkedin.com/in/nuh-demir-69b737261/" target="_blank" rel="noopener noreferrer">LinkedIn ↗</a>
      <a className="rm-chip" href="https://www.youtube.com/@Yaz%C4%B1l%C4%B1mK%C4%B1raathanesi" target="_blank" rel="noopener noreferrer">YouTube ↗</a>
      <a className="rm-chip" href="/cv.pdf" target="_blank" rel="noopener noreferrer">CV (PDF) ↗</a>
    </div>
  </PanelShell>
);

/* ── Contact (mailbox) ──────────────────────────────────────────────────── */
export const ContactPanel = ({ ctx, onClose }) => {
  const { formData, status, handleChange, handleSubmit } = useContactForm();
  useEffect(() => {
    if (status === "success") roomActions.markContactSent(); // raises the 3D mailbox flag
  }, [status]);

  return (
    <PanelShell title="İletişim" subtitle="Posta kutusuna bir mektup bırak" onClose={onClose} reduced={ctx.reduced}>
      {status === "success" ? (
        <div className="rm-success" role="status">
          <p><strong>Mektubun ulaştı.</strong> Bayrak kalktı — en kısa sürede dönüş yapacağım.</p>
          <Link to="/iletisim" className="rm-btn">İletişim sayfası</Link>
        </div>
      ) : (
        <form className="rm-form" onSubmit={handleSubmit}>
          <label>
            <span>Adın</span>
            <input name="name" value={formData.name} onChange={handleChange} required autoComplete="name" />
          </label>
          <label>
            <span>E-posta</span>
            <input name="email" type="email" value={formData.email} onChange={handleChange} required autoComplete="email" />
          </label>
          <label>
            <span>Mesaj</span>
            <textarea name="message" rows={5} value={formData.message} onChange={handleChange} required />
          </label>
          {status === "error" && <p className="rm-error" role="alert">Gönderilemedi. Biraz sonra tekrar dene.</p>}
          <button type="submit" className="rm-btn rm-btn--primary" disabled={status === "submitting"}>
            {status === "submitting" ? "Gönderiliyor…" : "Mektubu bırak"}
          </button>
        </form>
      )}
    </PanelShell>
  );
};

/* ── Music (turntable console) ──────────────────────────────────────────── */
export const MusicPanel = ({ ctx, onClose }) => {
  const { sc, commands } = ctx;
  const art = sc.track?.artwork_url?.replace("-large", "-t300x300");
  return (
    <PanelShell title="Pikap" subtitle={`${sc.playlist.length} parça · SoundCloud`} onClose={onClose} reduced={ctx.reduced}>
      <div className="rm-now">
        <span className={`rm-now__art ${sc.isPlaying ? "is-spinning" : ""}`}>{art ? <img src={art} alt="" /> : <DiscIcon size={36} />}</span>
        <div className="rm-now__meta">
          <strong>{sc.track?.title || "Plak bekliyor"}</strong>
          <span>{sc.track?.user?.username || "Nuh Demir"}</span>
          <div className="rm-now__ctrl">
            <button type="button" className="rm-icon-btn" onClick={commands.prev} aria-label="Önceki"><PrevIcon size={18} /></button>
            <button type="button" className="rm-icon-btn rm-icon-btn--primary" onClick={commands.toggle} aria-label={sc.isPlaying ? "Duraklat" : "Oynat"}>
              {sc.isPlaying ? <PauseIcon size={20} /> : <PlayIcon size={20} />}
            </button>
            <button type="button" className="rm-icon-btn" onClick={commands.next} aria-label="Sonraki"><NextIcon size={18} /></button>
          </div>
        </div>
      </div>
      <ol className="rm-tracks">
        {sc.playlist.map((t, i) => (
          <li key={t.id || i}>
            <button type="button" className={`rm-track ${i === sc.index ? "is-active" : ""}`} onClick={() => commands.skip(i)} aria-current={i === sc.index ? "true" : undefined}>
              <span className="rm-track__n">{String(i + 1).padStart(2, "0")}</span>
              <span className="rm-track__t">{t.title || "Yükleniyor…"}</span>
              <span className="rm-track__d">{t.duration ? fmtTime(t.duration / 1000) : ""}</span>
            </button>
          </li>
        ))}
      </ol>
    </PanelShell>
  );
};
