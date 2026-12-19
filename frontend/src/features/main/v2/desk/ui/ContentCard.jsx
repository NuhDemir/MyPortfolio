/**
 * ContentCard — one card for every shelf item (blog post, resource, …).
 * Consumes the shared view-model from library.js:
 *   { kind, kindLabel, title, meta, excerpt, image, imageFit, tags, author,
 *     href, externalUrl?, ctaLabel }
 *
 * variant "slot" – the page's card slot: left/above-centre on wide screens,
 *                  bottom sheet on narrow ones (pure CSS, one DOM)
 */
const initials = (name) =>
  String(name || "")
    .split(/\s|&/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toLocaleUpperCase("tr"))
    .join("");

const ContentCard = ({ item, onOpen, onClose, onHold, onRelease, variant = "slot" }) => {
  if (!item) return null;
  const portrait = item.kind === "resource" && item.imageFit !== "cover";

  return (
    <article
      className={`cc cc--${variant} cc--${item.kind}`}
      onMouseEnter={onHold}
      onMouseLeave={onRelease}
      aria-label={`${item.kindLabel}: ${item.title}`}
    >
      <div className={`cc__media ${portrait ? "cc__media--portrait" : ""}`}>
        {item.image
          ? <img src={item.image} alt="" loading="lazy" draggable={false} onLoad={(e) => e.currentTarget.classList.add("is-loaded")} />
          : <span className="cc__media-fallback" aria-hidden="true">{item.title.slice(0, 1)}</span>}
        <span className="cc__kind">{item.kindLabel}</span>
        {onClose && (
          <button type="button" className="cc__close" onClick={onClose} aria-label="Kartı kapat">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
          </button>
        )}
      </div>

      <div className="cc__body">
        {item.meta && <p className="cc__meta">{item.meta}</p>}
        <h3 className="cc__title" title={item.title}>{item.title}</h3>
        {item.excerpt && <p className="cc__excerpt">{item.excerpt}</p>}

        {item.tags?.length > 0 && (
          <ul className="cc__tags" aria-label="Etiketler">
            {item.tags.slice(0, 3).map((t) => <li key={t} title={t}>#{t}</li>)}
            {item.tags.length > 3 && <li className="cc__more">+{item.tags.length - 3}</li>}
          </ul>
        )}

        <div className="cc__foot">
          {item.author && (
            <span className="cc__author">
              <span className="cc__avatar" aria-hidden="true">{initials(item.author)}</span>
              <span className="cc__author-name" title={item.author}>{item.author}</span>
            </span>
          )}
          <div className="cc__actions">
            {item.externalUrl && (
              <a className="cc__btn cc__btn--ghost" href={item.externalUrl} target="_blank" rel="noopener noreferrer" aria-label="Dış bağlantıyı yeni sekmede aç">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M14 4h6v6M20 4l-9 9M18 14v5H5V6h5" /></svg>
              </a>
            )}
            <a
              className="cc__btn"
              href={item.href}
              onClick={(e) => {
                if (e.metaKey || e.ctrlKey || e.button !== 0) return;
                e.preventDefault();
                onOpen(item.href);
              }}
            >
              {item.ctaLabel}
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6" /></svg>
            </a>
          </div>
        </div>
      </div>
    </article>
  );
};

export default ContentCard;
