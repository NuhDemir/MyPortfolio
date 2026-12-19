import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowUpRight,
  Bookmark,
  Check,
  Copy,
  Dices,
  ExternalLink,
  Heart,
  Trash2,
  X,
} from "lucide-react";
import { EASE_OUT } from "@shared/editorial/motionTokens.js";
import { BookObject3D, MagneticPill, RatingStars, ResourceTypeIcon } from "./parts.jsx";
import { fmtNumber } from "./resource.js";

/* ═══════════════════════════════════════════════════════════════════════════
   1. BookshelfHero — Signature 3D Interactive Bedside Shelf ("Başucu Rafı")
      Standing clothbound spines pull forward on hover/tap while the adjacent
      Reading Stand presents the selected resource & tints the page palette.
   ═══════════════════════════════════════════════════════════════════════════ */

const shortAuthor = (author = "") => {
  const first = String(author || "").split(/[&,]/)[0].trim();
  if (!first) return "";
  const parts = first.split(/\s+/);
  return parts.length > 1 ? parts[parts.length - 1] : first;
};

export const BookshelfHero = ({
  resources,
  activeId,
  onSelect,
  onOpen,
  isSaved,
  onToggleSave,
  isUpvoted,
  onToggleUpvote,
  onExternalClick,
  reduced,
}) => {
  const shelfItems = resources.slice(0, 9);
  const active = shelfItems.find((r) => r.id === activeId) || shelfItems[0];
  if (!active) return null;

  const saved = isSaved(active.id);
  const upvoted = isUpvoted(active.id);

  return (
    <section className="rx-shelf" aria-label="Başucu rafı">
      <div className="rx-shelf__head">
        <span className="ed-eyebrow">Başucu Rafı — Seçilmiş {shelfItems.length} Kaynak</span>
        <span className="ed-eyebrow">Bir cilde dokun, raftan öne çek</span>
      </div>

      <div className="rx-shelf__layout">
        {/* Left: Open architectural walnut bookshelf with realistic clothbound spines */}
        <div className="rx-rack">
          <div className="rx-rack__books" role="listbox" aria-label="Öne çıkan kaynak sırtları">
            {shelfItems.map((item, i) => {
              const isOn = item.id === active.id;
              const isLastLean = i === shelfItems.length - 1 && shelfItems.length >= 5 && !isOn;
              const spineStyle = item.spine.style || "cloth";
              const authorLast = shortAuthor(item.author);

              return (
                <motion.button
                  key={item.id}
                  type="button"
                  role="option"
                  aria-selected={isOn}
                  className={`rx-spine rx-spine--${spineStyle} ${isOn ? "is-on" : ""} ${isLastLean ? "is-lean" : ""}`}
                  style={{
                    "--spine-bg": item.spine.bg,
                    "--spine-fg": item.spine.fg,
                    "--spine-accent": item.spine.accent,
                    "--spine-h": `${item.spineHeight}%`,
                    "--spine-w": `${item.spine.width || 50}px`,
                  }}
                  initial={{ opacity: 0, y: reduced ? 0 : 30 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.7, ease: EASE_OUT, delay: reduced ? 0 : i * 0.045 }}
                  onMouseEnter={() => onSelect(item)}
                  onFocus={() => onSelect(item)}
                  onClick={() => {
                    if (isOn) onOpen(item);
                    else onSelect(item);
                  }}
                >
                  {/* Top cream page-block edge + tiny silk headband */}
                  <span className="rx-spine__top-pages" aria-hidden="true" />
                  {/* Subtle cover-art edge peek revealed when pulled forward */}
                  {item.cover && (
                    <span
                      className="rx-spine__cover-peek"
                      style={{ backgroundImage: `url(${item.cover})` }}
                      aria-hidden="true"
                    />
                  )}
                  {/* Cloth linen grain & cylindrical spine shading */}
                  <span className="rx-spine__cloth" aria-hidden="true" />

                  {/* Raised binding ribs or dust-jacket band */}
                  {spineStyle === "ribbed" && (
                    <span className="rx-spine__ribs" aria-hidden="true">
                      <i />
                      <i />
                    </span>
                  )}
                  {spineStyle === "jacket" && (
                    <span className="rx-spine__jacket-top" aria-hidden="true" />
                  )}

                  <span className="rx-spine__title">{item.title}</span>

                  <span className="rx-spine__foot">
                    {authorLast && <span className="rx-spine__author">{authorLast}</span>}
                    <span className="rx-spine__mark" aria-hidden="true">
                      {item.number}
                    </span>
                  </span>
                </motion.button>
              );
            })}
          </div>

          {/* Sculpted floating walnut shelf plank */}
          <div className="rx-rack__ledge" aria-hidden="true">
            <span className="rx-rack__bevel" />
            <span className="rx-rack__shadow" />
          </div>
        </div>

        {/* Right: Borderless Gallery Reading Stand */}
        <div className="rx-stand">
          <AnimatePresence mode="wait">
            <motion.article
              key={active.id}
              className="rx-stand__card"
              initial={{ opacity: 0, y: reduced ? 0 : 18 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: reduced ? 0 : -14 }}
              transition={{ duration: 0.42, ease: EASE_OUT }}
            >
              <div className="rx-stand__visual">
                {active.cover && (
                  <span
                    className="rx-spotlight"
                    style={{ backgroundImage: `url(${active.cover})` }}
                    aria-hidden="true"
                  />
                )}
                <a
                  href={`/kaynaklar/${active.slug}`}
                  className="rx-stand__coverlink"
                  onClick={(e) => {
                    if (e.metaKey || e.ctrlKey || e.shiftKey || e.button === 1) return;
                    e.preventDefault();
                    onOpen(active, e.currentTarget);
                  }}
                  aria-label={`${active.title} incelemesini aç`}
                >
                  <BookObject3D resource={active} size="sm" reduced={reduced} eager />
                </a>
              </div>

              <div className="rx-stand__copy">
                <div className="rx-stand__eyebrow">
                  <span className="rx-code-badge">{active.catalogCode}</span>
                  <span className="rx-type-pill">
                    <ResourceTypeIcon type={active.type} size={12} />
                    {active.typeLabel}
                  </span>
                  {active.curation.isEssential && (
                    <span className="rx-meta-pill is-gold">★ Altın Raf</span>
                  )}
                  {active.curation.priceLabel && (
                    <span className="rx-meta-pill">{active.curation.priceLabel}</span>
                  )}
                  {active.curation.statusLabel && (
                    <span className="rx-meta-pill is-accent">{active.curation.statusLabel}</span>
                  )}
                </div>

                <h2 className="rx-stand__title">
                  <Link to={`/kaynaklar/${active.slug}`}>{active.title}</Link>
                </h2>

                {active.author && <p className="rx-stand__author">— {active.author}</p>}

                {(active.curation.verdict || active.whyRecommend || active.description) && (
                  <p className="rx-stand__excerpt">
                    {active.curation.verdict || active.whyRecommend || active.description}
                  </p>
                )}

                {active.curation.progress > 0 && active.curation.progress < 100 && (
                  <div className="rx-reading-progress" aria-label={`Okuma ilerlemesi yüzde ${active.curation.progress}`}>
                    <div className="rx-reading-progress__meta">
                      <span>Okuma İlerlemesi</span>
                      <strong>%{active.curation.progress}</strong>
                    </div>
                    <div className="rx-reading-progress__bar">
                      <span style={{ width: `${active.curation.progress}%` }} />
                    </div>
                  </div>
                )}

                <div className="rx-stand__stats">
                  <RatingStars rating={active.rating} showValue />
                  {active.difficultyLabel && <span>{active.difficultyLabel}</span>}
                  {active.curation.estimatedTime && <span>{active.curation.estimatedTime}</span>}
                  {active.language && <span>{active.language.toUpperCase()}</span>}
                </div>

                <div className="rx-stand__actions">
                  <MagneticPill
                    reduced={reduced}
                    className="is-primary"
                    onClick={() => onOpen(active)}
                  >
                    Dosyayı İncele <span aria-hidden="true">→</span>
                  </MagneticPill>

                  {active.url && (
                    <MagneticPill
                      href={active.url}
                      reduced={reduced}
                      onClick={() => onExternalClick(active.id)}
                    >
                      Kaynağa Git <ArrowUpRight size={14} aria-hidden="true" />
                    </MagneticPill>
                  )}

                  <button
                    type="button"
                    className={`rx-icon-btn ${saved ? "is-on" : ""}`}
                    onClick={() => onToggleSave(active.id)}
                    aria-pressed={saved}
                    title={saved ? "Okuma listesinden çıkar" : "Okuma listeme ekle"}
                    aria-label={saved ? "Okuma listesinden çıkar" : "Okuma listeme ekle"}
                  >
                    <Bookmark size={16} fill={saved ? "currentColor" : "none"} />
                  </button>

                  <button
                    type="button"
                    className={`rx-icon-btn rx-icon-btn--count ${upvoted ? "is-on" : ""}`}
                    onClick={() => onToggleUpvote(active)}
                    aria-pressed={upvoted}
                    title="Faydalı buldum"
                    aria-label={`Faydalı buldum (${active.upvotes})`}
                  >
                    <Heart size={15} fill={upvoted ? "currentColor" : "none"} />
                    <span>{fmtNumber(active.upvotes)}</span>
                  </button>
                </div>
              </div>
            </motion.article>
          </AnimatePresence>
        </div>
      </div>
    </section>
  );
};

/* ═══════════════════════════════════════════════════════════════════════════
   2. IndexCard — Punched Archival Library Catalog Card ("Katalog Fişi")
   ═══════════════════════════════════════════════════════════════════════════ */

export const IndexCard = ({
  resource,
  index,
  onOpen,
  onHover,
  onTagClick,
  isSaved,
  onToggleSave,
  isUpvoted,
  onToggleUpvote,
  onExternalClick,
  reduced,
}) => {
  const saved = isSaved(resource.id);
  const upvoted = isUpvoted(resource.id);
  const snippet = resource.curation.verdict || resource.whyRecommend || resource.description;

  return (
    <motion.li
      layout={!reduced}
      className="rx-icard__item"
      initial={{ opacity: 0, y: reduced ? 0 : 28 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.96, transition: { duration: 0.2 } }}
      transition={{ duration: 0.65, ease: EASE_OUT, delay: reduced ? 0 : Math.min(index, 9) * 0.04 }}
      onPointerEnter={() => onHover?.(resource)}
      onPointerLeave={() => onHover?.(null)}
    >
      <article className={`rx-icard ${resource.featured ? "is-featured" : ""} ${resource.curation.isEssential ? "is-essential" : ""}`}>
        {/* Top archival catalog header with punched binder hole */}
        <header className="rx-icard__head">
          <span className="rx-icard__hole" aria-hidden="true" />
          <span className="rx-icard__code">{resource.catalogCode}</span>
          <span className="rx-icard__type">
            <ResourceTypeIcon type={resource.type} size={12} />
            {resource.typeLabel}
          </span>
          {resource.curation.isEssential && (
            <span className="rx-icard__badge is-gold">★ Altın</span>
          )}
          {resource.curation.priceLabel && (
            <span className="rx-icard__badge">{resource.curation.priceLabel}</span>
          )}
          <button
            type="button"
            className={`rx-icard__save ${saved ? "is-on" : ""}`}
            onClick={() => onToggleSave(resource.id)}
            aria-pressed={saved}
            title={saved ? "Okuma listesinden çıkar" : "Okuma listeme ekle"}
            aria-label={saved ? "Okuma listesinden çıkar" : "Okuma listeme ekle"}
          >
            <Bookmark size={15} fill={saved ? "currentColor" : "none"} />
          </button>
        </header>

        {/* Clickable main body */}
        <a
          href={`/kaynaklar/${resource.slug}`}
          className="rx-icard__main"
          onClick={(e) => {
            if (e.metaKey || e.ctrlKey || e.shiftKey || e.button === 1) return;
            e.preventDefault();
            onOpen(resource, e.currentTarget);
          }}
        >
          <div className="rx-icard__media">
            <BookObject3D resource={resource} size="xs" interactive={false} reduced={reduced} />
          </div>

          <div className="rx-icard__copy">
            <div className="rx-icard__submeta">
              {resource.curation.collection && (
                <span className="rx-icard__col">{resource.curation.collection}</span>
              )}
              {resource.curation.statusLabel && (
                <span className="rx-icard__status">{resource.curation.statusLabel}</span>
              )}
            </div>

            <h3 className="rx-icard__title">{resource.title}</h3>
            {resource.author && <p className="rx-icard__author">{resource.author}</p>}
            {snippet && (
              <p className={`rx-icard__note ${resource.whyRecommend || resource.curation.verdict ? "is-quote" : ""}`}>
                {snippet}
              </p>
            )}
            {resource.curation.progress > 0 && resource.curation.progress < 100 && (
              <div className="rx-icard__progress" title={`Okuma ilerlemesi: %${resource.curation.progress}`}>
                <span style={{ width: `${resource.curation.progress}%` }} />
              </div>
            )}
          </div>
        </a>

        {/* Tags */}
        {resource.tags.length > 0 && (
          <div className="rx-icard__tags">
            {resource.tags.slice(0, 4).map((t) => (
              <button
                key={t}
                type="button"
                className="rx-icard__tag"
                onClick={() => onTagClick?.(t)}
              >
                #{t}
              </button>
            ))}
          </div>
        )}

        {/* Archival footer bar: Rating, Upvote, Meta, External link */}
        <footer className="rx-icard__foot">
          <div className="rx-icard__foot-left">
            <RatingStars rating={resource.rating} />
            {resource.difficultyLabel && (
              <span className="rx-icard__diff">{resource.difficultyLabel}</span>
            )}
            {resource.language && (
              <span className="rx-icard__lang">{resource.language.toUpperCase()}</span>
            )}
          </div>

          <div className="rx-icard__foot-right">
            <button
              type="button"
              className={`rx-icard__upvote ${upvoted ? "is-on" : ""}`}
              onClick={() => onToggleUpvote(resource)}
              aria-pressed={upvoted}
              title="Faydalı buldum"
              aria-label={`Faydalı buldum (${resource.upvotes})`}
            >
              <Heart size={13} fill={upvoted ? "currentColor" : "none"} />
              <span>{fmtNumber(resource.upvotes)}</span>
            </button>

            {resource.url && (
              <a
                href={resource.url}
                target="_blank"
                rel="noopener noreferrer"
                className="rx-icard__ext"
                onClick={() => onExternalClick(resource.id)}
                title={`Doğrudan aç: ${resource.host}`}
                aria-label={`${resource.title} kaynağını yeni sekmede aç`}
              >
                <ExternalLink size={14} />
              </a>
            )}
          </div>
        </footer>
      </article>
    </motion.li>
  );
};

/* ═══════════════════════════════════════════════════════════════════════════
   3. LuckyDrawModal — "Şansına Bir Fiş Çek" (Random Resource Card Deal)
   ═══════════════════════════════════════════════════════════════════════════ */

export const LuckyDrawModal = ({
  isOpen,
  resource,
  poolSize,
  onDrawAgain,
  onClose,
  onOpenResource,
  isSaved,
  onToggleSave,
  onExternalClick,
  reduced,
}) => {
  useEffect(() => {
    if (!isOpen) return undefined;
    const onKey = (e) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [isOpen, onClose]);

  const saved = resource ? isSaved(resource.id) : false;

  return (
    <AnimatePresence>
      {isOpen && resource && (
        <motion.div
          className="rx-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="Şansına çekilen katalog fişi"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
        >
          <motion.div
            className="rx-lucky"
            onClick={(e) => e.stopPropagation()}
            initial={reduced ? { opacity: 0 } : { opacity: 0, y: 40, scale: 0.92 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={reduced ? { opacity: 0 } : { opacity: 0, y: 24, scale: 0.95 }}
            transition={{ type: "spring", stiffness: 320, damping: 28 }}
          >
            <div className="rx-lucky__bar">
              <span className="ed-eyebrow">
                <Dices size={13} aria-hidden="true" /> Şansına Çekilen Fiş · {poolSize} kaynak arasından
              </span>
              <button type="button" className="rx-close-btn" onClick={onClose} aria-label="Kapat">
                <X size={18} />
              </button>
            </div>

            <AnimatePresence mode="wait">
              <motion.div
                key={resource.id}
                className="rx-lucky__body"
                initial={reduced ? { opacity: 0 } : { opacity: 0, rotateY: -22, x: 24 }}
                animate={{ opacity: 1, rotateY: 0, x: 0 }}
                exit={reduced ? { opacity: 0 } : { opacity: 0, rotateY: 22, x: -24 }}
                transition={{ duration: 0.45, ease: EASE_OUT }}
              >
                <div className="rx-lucky__cover">
                  <BookObject3D resource={resource} size="sm" reduced={reduced} eager />
                </div>
                <div className="rx-lucky__copy">
                  <div className="rx-stand__eyebrow">
                    <span className="rx-code-badge">{resource.catalogCode}</span>
                    <span className="rx-type-pill">
                      <ResourceTypeIcon type={resource.type} size={12} />
                      {resource.typeLabel}
                    </span>
                    {resource.difficultyLabel && (
                      <span className="rx-meta-pill">{resource.difficultyLabel}</span>
                    )}
                  </div>

                  <h3 className="rx-lucky__title">{resource.title}</h3>
                  {resource.author && <p className="rx-stand__author">— {resource.author}</p>}
                  {(resource.whyRecommend || resource.description) && (
                    <p className="rx-lucky__desc">{resource.whyRecommend || resource.description}</p>
                  )}
                  <RatingStars rating={resource.rating} showValue />
                </div>
              </motion.div>
            </AnimatePresence>

            <div className="rx-lucky__actions">
              {poolSize > 1 && (
                <button type="button" className="rx-pill" onClick={onDrawAgain}>
                  <Dices size={14} /> Başka Fiş Çek
                </button>
              )}
              <button
                type="button"
                className={`rx-pill ${saved ? "is-on" : ""}`}
                onClick={() => onToggleSave(resource.id)}
              >
                <Bookmark size={14} fill={saved ? "currentColor" : "none"} />
                {saved ? "Listede" : "Listeye Ekle"}
              </button>
              <button
                type="button"
                className="rx-pill is-primary"
                onClick={() => {
                  onClose();
                  onOpenResource(resource);
                }}
              >
                İncelemeyi Aç →
              </button>
              {resource.url && (
                <a
                  href={resource.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="rx-pill"
                  onClick={() => onExternalClick(resource.id)}
                >
                  Kaynağa Git <ArrowUpRight size={14} />
                </a>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

/* ═══════════════════════════════════════════════════════════════════════════
   4. ReadingListDrawer — Personal Bookmark Shelf ("Okuma Listem")
   ═══════════════════════════════════════════════════════════════════════════ */

export const ReadingListDrawer = ({
  isOpen,
  onClose,
  resources,
  readingList,
  onOpenResource,
  onExternalClick,
  reduced,
}) => {
  const [copiedMd, setCopiedMd] = useState(false);

  useEffect(() => {
    if (!isOpen) return undefined;
    const onKey = (e) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [isOpen, onClose]);

  const byId = new Map(resources.map((r) => [r.id, r]));
  const savedResources = readingList.savedIds.map((id) => byId.get(id)).filter(Boolean);
  const progressPct =
    savedResources.length > 0
      ? Math.round((readingList.doneCount / savedResources.length) * 100)
      : 0;

  const copyMarkdown = async () => {
    try {
      await navigator.clipboard.writeText(readingList.formatMarkdown(resources));
      setCopiedMd(true);
      setTimeout(() => setCopiedMd(false), 1800);
    } catch {
      /* ignore */
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          className="rx-drawer-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="Kişisel okuma listem"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
        >
          <motion.aside
            className="rx-drawer"
            data-lenis-prevent
            onClick={(e) => e.stopPropagation()}
            initial={reduced ? { opacity: 0 } : { x: "100%" }}
            animate={reduced ? { opacity: 1 } : { x: 0 }}
            exit={reduced ? { opacity: 0 } : { x: "100%" }}
            transition={{ type: "spring", stiffness: 320, damping: 32 }}
          >
            <header className="rx-drawer__head">
              <div>
                <span className="ed-eyebrow">Kişisel Çalışma Rafı</span>
                <h2>Okuma Listem</h2>
              </div>
              <button type="button" className="rx-close-btn" onClick={onClose} aria-label="Kapat">
                <X size={18} />
              </button>
            </header>

            {savedResources.length > 0 && (
              <div className="rx-drawer__progress">
                <div className="rx-drawer__progress-row">
                  <span>
                    {readingList.doneCount} / {savedResources.length} tamamlandı
                  </span>
                  <span>%{progressPct}</span>
                </div>
                <div className="rx-drawer__bar">
                  <span style={{ width: `${progressPct}%` }} />
                </div>
              </div>
            )}

            <div className="rx-drawer__list">
              {savedResources.length === 0 ? (
                <div className="rx-drawer__empty">
                  <Bookmark size={28} strokeWidth={1.4} />
                  <p>Henüz okuma listene kaynak eklemedin.</p>
                  <small>
                    Beğendiğin katalog fişlerindeki yer imi ikonuna tıklayarak kendi çalışma listeni
                    oluşturabilir, sonra Markdown olarak dışa aktarabilirsin.
                  </small>
                </div>
              ) : (
                <ul>
                  {savedResources.map((item) => {
                    const done = readingList.isDone(item.id);
                    return (
                      <li key={item.id} className={done ? "is-done" : ""}>
                        <button
                          type="button"
                          className={`rx-drawer__check ${done ? "is-on" : ""}`}
                          onClick={() => readingList.toggleDone(item.id)}
                          aria-pressed={done}
                          aria-label={done ? "Tamamlanmadı olarak işaretle" : "Tamamlandı olarak işaretle"}
                        >
                          {done && <Check size={12} strokeWidth={2.8} />}
                        </button>

                        <div className="rx-drawer__info">
                          <span className="rx-drawer__code">
                            {item.catalogCode} · {item.typeLabel}
                          </span>
                          <a
                            href={`/kaynaklar/${item.slug}`}
                            className="rx-drawer__title"
                            onClick={(e) => {
                              e.preventDefault();
                              onClose();
                              onOpenResource(item);
                            }}
                          >
                            {item.title}
                          </a>
                          {item.author && <span className="rx-drawer__author">{item.author}</span>}
                        </div>

                        <div className="rx-drawer__item-actions">
                          {item.url && (
                            <a
                              href={item.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              onClick={() => onExternalClick(item.id)}
                              title="Kaynağa git"
                              aria-label={`${item.title} kaynağını aç`}
                            >
                              <ExternalLink size={14} />
                            </a>
                          )}
                          <button
                            type="button"
                            onClick={() => readingList.toggleSave(item.id)}
                            title="Listeden çıkar"
                            aria-label={`${item.title} kaynağını listeden çıkar`}
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>

            {savedResources.length > 0 && (
              <footer className="rx-drawer__foot">
                <button type="button" className="rx-pill is-primary" onClick={copyMarkdown}>
                  {copiedMd ? <Check size={14} /> : <Copy size={14} />}
                  {copiedMd ? "Markdown Kopyalandı" : "Markdown Kopyala"}
                </button>
                <button type="button" className="rx-link" onClick={readingList.clearList}>
                  Listeyi temizle
                </button>
              </footer>
            )}
          </motion.aside>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
