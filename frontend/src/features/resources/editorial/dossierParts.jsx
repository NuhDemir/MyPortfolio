import { useState } from "react";
import { Link } from "react-router-dom";
import { AnimatePresence, motion, useScroll, useSpring, useTransform } from "framer-motion";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import {
  ArrowLeft,
  ArrowUpRight,
  Bookmark,
  Check,
  Copy,
  ExternalLink,
  Heart,
  Share2,
  X,
} from "lucide-react";
import { EASE_OUT } from "@shared/editorial/motionTokens.js";
import { SplitTitle } from "@features/blog/editorial/parts.jsx";
import {
  BookObject3D,
  Credits,
  Hair,
  InkSeal,
  MagneticPill,
  RatingStars,
  ResourceTypeIcon,
  ScrollWords,
  SectionHead,
} from "./parts.jsx";
import { IndexCard } from "./shelfParts.jsx";
import { fmtNumber } from "./resource.js";

const LinkOut = ({ href, title, children }) => (
  <a href={href} title={title} target="_blank" rel="noopener noreferrer">
    {children}
  </a>
);

const Md = ({ children }) => (
  <ReactMarkdown remarkPlugins={[remarkGfm]} components={{ a: LinkOut }}>
    {String(children || "")}
  </ReactMarkdown>
);

/* ═══════════════════════════════════════════════════════════════════════════
   1. DossierSpread — Open Archival Book/File Spread (Distinct from Projects)
   ═══════════════════════════════════════════════════════════════════════════ */

export const DossierSpread = ({
  resource,
  total,
  engagement,
  isSaved,
  onToggleSave,
  onShare,
  copied,
  reduced,
}) => (
  <header className="rx-spread">
    <div className="rx-spread__bar">
      <Link to="/kaynaklar" className="rx-back">
        <ArrowLeft size={16} aria-hidden="true" />
        <span>Kütüphane</span>
      </Link>
      <span className="ed-eyebrow">
        {resource.catalogCode}
        {total > 0 ? ` · ${resource.number} / ${String(total).padStart(2, "0")}` : ""}
        {resource.curation.collection ? ` · ${resource.curation.collection}` : ""}
      </span>
    </div>

    <motion.span
      className="rx-rule"
      initial={{ scaleX: 0 }}
      animate={{ scaleX: 1 }}
      transition={{ duration: 1.2, ease: EASE_OUT }}
    />

    <div className="rx-spread__grid">
      {/* Left page: Open borderless gallery studio stage + 3D Book + Hand-stamped Ink Seal */}
      <motion.div
        className="rx-spread__left"
        initial={{ opacity: 0, y: reduced ? 0 : 28 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.9, ease: EASE_OUT, delay: 0.1 }}
      >
        <div className="rx-spread__stage">
          {resource.cover && (
            <span
              className="rx-spotlight rx-spotlight--lg"
              style={{ backgroundImage: `url(${resource.cover})` }}
              aria-hidden="true"
            />
          )}
          <BookObject3D resource={resource} size="lg" reduced={reduced} eager />
          <InkSeal
            rating={resource.rating}
            statusLabel={resource.curation.statusLabel}
            reduced={reduced}
            className="rx-spread__seal"
          />
        </div>
      </motion.div>

      {/* Right page: Editorial Title, Author, Badges & Tactile Actions */}
      <div className="rx-spread__right">
        <div className="rx-stand__eyebrow">
          <span className="rx-code-badge">{resource.catalogCode}</span>
          <span className="rx-type-pill">
            <ResourceTypeIcon type={resource.type} size={13} />
            {resource.typeLabel}
          </span>
          {resource.curation.isEssential && (
            <span className="rx-meta-pill is-gold">★ Altın Raf</span>
          )}
          {resource.curation.priceLabel && (
            <span className="rx-meta-pill">{resource.curation.priceLabel}</span>
          )}
          {resource.difficultyLabel && (
            <span className="rx-meta-pill">{resource.difficultyLabel}</span>
          )}
          {resource.curation.estimatedTime && (
            <span className="rx-meta-pill">{resource.curation.estimatedTime}</span>
          )}
        </div>

        <SplitTitle text={resource.title} className="rx-spread__title" reduced={reduced} delay={0.18} />

        {resource.author && (
          <motion.p
            className="rx-spread__author"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.55, duration: 0.8, ease: EASE_OUT }}
          >
            — {resource.author}
            {resource.curation.releaseYear ? ` (${resource.curation.releaseYear})` : ""}
          </motion.p>
        )}

        <motion.div
          className="rx-spread__rating-row"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.7, duration: 0.7 }}
        >
          <RatingStars rating={resource.rating} showValue />
          {resource.host && (
            <span className="rx-spread__host">{resource.host}</span>
          )}
          {engagement.views > 0 && (
            <span className="rx-spread__host">{fmtNumber(engagement.views)} inceleme</span>
          )}
          {resource.linkHealth?.status === "ok" && (
            <span className="rx-meta-pill is-verified" title="Dış bağlantı doğrulandı">
              ✓ Bağlantı aktif
            </span>
          )}
        </motion.div>

        {resource.curation.verdict && (
          <motion.blockquote
            className="rx-spread__verdict"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.74, duration: 0.7, ease: EASE_OUT }}
          >
            “{resource.curation.verdict}”
          </motion.blockquote>
        )}

        {resource.curation.progress > 0 && resource.curation.progress < 100 && (
          <div className="rx-reading-progress rx-reading-progress--detail">
            <div className="rx-reading-progress__meta">
              <span>Okuma / İnceleme İlerlemesi</span>
              <strong>%{resource.curation.progress}</strong>
            </div>
            <div className="rx-reading-progress__bar">
              <span style={{ width: `${resource.curation.progress}%` }} />
            </div>
          </div>
        )}

        <motion.div
          className="rx-spread__actions"
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.8, duration: 0.8, ease: EASE_OUT }}
        >
          {resource.url && (
            <MagneticPill
              href={resource.url}
              reduced={reduced}
              className="is-primary"
              onClick={engagement.onExternalClick}
            >
              Kaynağa Git <ArrowUpRight size={15} aria-hidden="true" />
            </MagneticPill>
          )}

          <MagneticPill
            reduced={reduced}
            className={engagement.upvoted ? "is-on" : ""}
            onClick={engagement.toggleUpvote}
            aria-pressed={engagement.upvoted}
          >
            <Heart size={14} fill={engagement.upvoted ? "currentColor" : "none"} />
            <span>{engagement.upvoted ? "Faydalı Bulundu" : "Faydalı Buldum"}</span>
            <small>{fmtNumber(engagement.upvotes)}</small>
          </MagneticPill>

          <MagneticPill
            reduced={reduced}
            className={isSaved ? "is-on" : ""}
            onClick={onToggleSave}
            aria-pressed={isSaved}
          >
            <Bookmark size={14} fill={isSaved ? "currentColor" : "none"} />
            <span>{isSaved ? "Listemde" : "Listeme Ekle"}</span>
          </MagneticPill>

          <MagneticPill reduced={reduced} onClick={onShare}>
            <AnimatePresence mode="wait" initial={false}>
              <motion.span
                key={copied ? "c" : "s"}
                style={{ display: "inline-flex", alignItems: "center", gap: 6 }}
                initial={{ opacity: 0, y: 5 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -5 }}
                transition={{ duration: 0.16 }}
              >
                {copied ? <Check size={14} /> : <Share2 size={14} />}
                {copied ? "Kopyalandı" : "Paylaş"}
              </motion.span>
            </AnimatePresence>
          </MagneticPill>
        </motion.div>
      </div>
    </div>
  </header>
);

/* ═══════════════════════════════════════════════════════════════════════════
   2. CuratorOverview — "Neden öneriyorum?" + Credits archival metadata sheet
   ═══════════════════════════════════════════════════════════════════════════ */

export const CuratorOverview = ({ resource, engagement, reduced }) => {
  const leadText = resource.whyRecommend || resource.description || `${resource.title} — seçilmiş kütüphane kaynağı.`;
  const hasSecondaryDesc = Boolean(resource.whyRecommend && resource.description && resource.whyRecommend !== resource.description);

  return (
    <section className="rx-brief" aria-label="Özet ve künye">
      <div className="rx-brief__pitch">
        <span className="ed-eyebrow">
          {resource.whyRecommend ? "Neden Rafımda?" : "Özet"}
        </span>
        <ScrollWords text={leadText} className="rx-brief__words" reduced={reduced} />

        {hasSecondaryDesc && (
          <motion.p
            className="rx-brief__subdesc"
            initial={{ opacity: 0, y: reduced ? 0 : 18 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.3 }}
            transition={{ duration: 0.85, ease: EASE_OUT }}
          >
            {resource.description}
          </motion.p>
        )}

        {resource.tags.length > 0 && (
          <motion.div
            className="rx-brief__tags"
            initial={{ opacity: 0, y: reduced ? 0 : 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.3 }}
            transition={{ duration: 0.85, ease: EASE_OUT }}
          >
            <span className="ed-eyebrow">Konu Etiketleri</span>
            <ul>
              {resource.tags.map((tag) => (
                <li key={tag}>
                  <Link to={`/kaynaklar?tag=${encodeURIComponent(tag)}`}>#{tag}</Link>
                </li>
              ))}
            </ul>
          </motion.div>
        )}
      </div>

      <aside className="rx-brief__side">
        <Credits
          reduced={reduced}
          rows={[
            ["Katalog Kodu", resource.catalogCode],
            ["Tür", resource.typeLabel],
            ["Yazar / Üretici", resource.author],
            ["Koleksiyon", resource.curation.collection],
            ["Durum", resource.curation.statusLabel],
            ["Erişim", resource.curation.priceLabel],
            ["Seviye", resource.difficultyLabel],
            ["Tahmini Süre", resource.curation.estimatedTime],
            ["Dil", resource.languageLabel],
            ["Yayın Yılı", resource.curation.releaseYear],
            ["Kaynak", resource.host],
            ["İlerleme", resource.curation.progress > 0 ? `%${resource.curation.progress}` : ""],
            ["Bağlantı", resource.linkHealth?.status === "ok" ? "Doğrulandı" : ""],
            ["Görüntülenme", engagement.views > 0 ? fmtNumber(engagement.views) : ""],
            ["Dış Tıklama", resource.clicks > 0 ? fmtNumber(resource.clicks) : ""],
            ["Eklenme", resource.dateLabel],
          ]}
        />
      </aside>
    </section>
  );
};

/* ═══════════════════════════════════════════════════════════════════════════
   3. AudienceFit — Honest "Kime göre / Kime göre değil?" two-column filter
   ═══════════════════════════════════════════════════════════════════════════ */

export const AudienceFit = ({ resource, number, reduced }) => {
  const { idealFor, skipIf } = resource.audience;
  if (!idealFor.length && !skipIf.length) return null;

  return (
    <section className="rx-sec rx-audience" aria-labelledby="rx-audience-head">
      <SectionHead
        id="rx-audience-head"
        number={number}
        kicker="Kime Hitap Ediyor?"
        title="Sana göre mi?"
        reduced={reduced}
      />
      <div className="rx-audience__grid">
        {idealFor.length > 0 && (
          <motion.div
            className="rx-audience__col is-yes"
            initial={{ opacity: 0, y: reduced ? 0 : 28 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.3 }}
            transition={{ duration: 0.85, ease: EASE_OUT }}
          >
            <span className="ed-eyebrow">Tam sana göre, eğer…</span>
            <ul>
              {idealFor.map((item) => (
                <li key={item}>
                  <Check size={15} strokeWidth={2.5} aria-hidden="true" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </motion.div>
        )}
        {skipIf.length > 0 && (
          <motion.div
            className="rx-audience__col is-no"
            initial={{ opacity: 0, y: reduced ? 0 : 28 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.3 }}
            transition={{ duration: 0.85, ease: EASE_OUT, delay: 0.08 }}
          >
            <span className="ed-eyebrow">Atlayabilirsin, eğer…</span>
            <ul>
              {skipIf.map((item) => (
                <li key={item}>
                  <X size={15} strokeWidth={2.5} aria-hidden="true" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </motion.div>
        )}
      </div>
    </section>
  );
};

/* ═══════════════════════════════════════════════════════════════════════════
   4. KeyTakeaways — Numbered archival lessons learned
   ═══════════════════════════════════════════════════════════════════════════ */

export const KeyTakeaways = ({ resource, number, reduced }) => {
  if (!resource.keyTakeaways.length) return null;
  return (
    <section className="rx-sec rx-takeaways" aria-labelledby="rx-takeaways-head">
      <SectionHead
        id="rx-takeaways-head"
        number={number}
        kicker="Çıkarımlar"
        title="Aklımda kalanlar"
        reduced={reduced}
      />
      <ol className="rx-takeaways__list">
        {resource.keyTakeaways.map((point, i) => (
          <motion.li
            key={point}
            initial={{ opacity: 0, y: reduced ? 0 : 24 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.4 }}
            transition={{ duration: 0.75, ease: EASE_OUT, delay: reduced ? 0 : i * 0.06 }}
          >
            <Hair reduced={reduced} />
            <span className="rx-takeaways__num">{String(i + 1).padStart(2, "0")}</span>
            <p>{point}</p>
          </motion.li>
        ))}
      </ol>
    </section>
  );
};

/* ═══════════════════════════════════════════════════════════════════════════
   5. HighlightsQuotes — Underlined highlights with one-click copy
   ═══════════════════════════════════════════════════════════════════════════ */

const QuoteCard = ({ quote, index, reduced }) => {
  const [copied, setCopied] = useState(false);

  const copyQuote = async () => {
    try {
      const text = `“${quote.text}”${quote.locator ? ` — (${quote.locator})` : ""}`;
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      /* ignore */
    }
  };

  return (
    <motion.figure
      className="rx-quote-card"
      initial={{ opacity: 0, y: reduced ? 0 : 28 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.3 }}
      transition={{ duration: 0.8, ease: EASE_OUT, delay: reduced ? 0 : index * 0.07 }}
    >
      <span className="rx-quote-card__mark" aria-hidden="true">“</span>
      <blockquote>{quote.text}</blockquote>
      {quote.note && <p className="rx-quote-card__note">Kenar notu: {quote.note}</p>}
      <figcaption>
        <span>{quote.locator || `Alıntı #${String(index + 1).padStart(2, "0")}`}</span>
        <button type="button" onClick={copyQuote} className="rx-quote-card__copy">
          {copied ? <Check size={13} /> : <Copy size={13} />}
          {copied ? "Kopyalandı" : "Kopyala"}
        </button>
      </figcaption>
    </motion.figure>
  );
};

export const HighlightsQuotes = ({ resource, number, reduced }) => {
  if (!resource.quotes.length) return null;
  return (
    <section className="rx-sec rx-quotes" aria-labelledby="rx-quotes-head">
      <SectionHead
        id="rx-quotes-head"
        number={number}
        kicker="Altını Çizdiklerim"
        title="Alıntılar"
        reduced={reduced}
      />
      <div className="rx-quotes__grid">
        {resource.quotes.map((q, i) => (
          <QuoteCard key={`${q.text.slice(0, 24)}-${i}`} quote={q} index={i} reduced={reduced} />
        ))}
      </div>
    </section>
  );
};

/* ═══════════════════════════════════════════════════════════════════════════
   6. PersonalNotes — Detailed Markdown review + Extra curated links
   ═══════════════════════════════════════════════════════════════════════════ */

export const PersonalNotes = ({ resource, number, reduced }) => {
  if (!resource.notes && !resource.links.length) return null;
  return (
    <section className="rx-sec rx-notes" aria-labelledby="rx-notes-head">
      <SectionHead
        id="rx-notes-head"
        number={number}
        kicker="İnceleme Notları"
        title="Derinlemesine"
        reduced={reduced}
      />
      <div className="rx-notes__layout">
        {resource.notes && (
          <motion.div
            className="rx-prose"
            initial={{ opacity: 0, y: reduced ? 0 : 24 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.2 }}
            transition={{ duration: 0.85, ease: EASE_OUT }}
          >
            <Md>{resource.notes}</Md>
          </motion.div>
        )}

        {resource.links.length > 0 && (
          <aside className="rx-ext-links" aria-label="Ek bağlantılar">
            <span className="ed-eyebrow">Ek Bağlantılar</span>
            <ul>
              {resource.links.map((l) => (
                <li key={`${l.label}-${l.url}`}>
                  <a href={l.url} target="_blank" rel="noopener noreferrer">
                    <span>{l.label}</span>
                    <ExternalLink size={14} aria-hidden="true" />
                  </a>
                </li>
              ))}
            </ul>
          </aside>
        )}
      </div>
    </section>
  );
};

/* ═══════════════════════════════════════════════════════════════════════════
   7. RelatedShelf — Up to 3 shelf neighbours rendered as IndexCards
   ═══════════════════════════════════════════════════════════════════════════ */

export const RelatedShelf = ({
  items,
  number,
  onOpen,
  isSaved,
  onToggleSave,
  isUpvoted,
  onToggleUpvote,
  onExternalClick,
  reduced,
}) => {
  if (!items.length) return null;
  return (
    <section className="rx-sec rx-related" aria-labelledby="rx-related-head">
      <SectionHead
        id="rx-related-head"
        number={number}
        kicker="Aynı Raftan"
        title="Benzer kaynaklar"
        reduced={reduced}
      />
      <ol className="rx-icards rx-icards--three">
        {items.map((item, i) => (
          <IndexCard
            key={item.id}
            resource={item}
            index={i}
            onOpen={onOpen}
            isSaved={isSaved}
            onToggleSave={onToggleSave}
            isUpvoted={isUpvoted}
            onToggleUpvote={onToggleUpvote}
            onExternalClick={onExternalClick}
            reduced={reduced}
          />
        ))}
      </ol>
    </section>
  );
};

/* ═══════════════════════════════════════════════════════════════════════════
   8. NextDossierCard — Tactile catalog slip for the next resource
   ═══════════════════════════════════════════════════════════════════════════ */

export const NextDossierCard = ({ next, onOpen, reduced }) => {
  if (!next) return null;
  return (
    <section className="rx-next-slip" aria-label="Sıradaki kaynak">
      <span className="rx-rule" />
      <span className="ed-eyebrow">Sıradaki Katalog Fişi — {next.catalogCode}</span>
      <a
        href={`/kaynaklar/${next.slug}`}
        className="rx-next-slip__card"
        onClick={(e) => {
          if (e.metaKey || e.ctrlKey || e.shiftKey || e.button === 1) return;
          e.preventDefault();
          onOpen(next);
        }}
      >
        <div className="rx-next-slip__book">
          <BookObject3D resource={next} size="xs" interactive={false} reduced={reduced} />
        </div>
        <div className="rx-next-slip__copy">
          <span className="rx-next-slip__meta">
            {[next.typeLabel, next.author, next.rating > 0 ? `★ ${next.rating}/5` : ""]
              .filter(Boolean)
              .join(" · ")}
          </span>
          <SplitTitle as="span" text={next.title} className="rx-next-slip__title" reduced={reduced} inView />
          {(next.whyRecommend || next.description) && (
            <span className="rx-next-slip__desc">{next.whyRecommend || next.description}</span>
          )}
        </div>
        <span className="rx-next-slip__arrow" aria-hidden="true">→</span>
      </a>
    </section>
  );
};

/* ═══════════════════════════════════════════════════════════════════════════
   9. LibraryDock — Compact floating dock for dossier navigation & actions
   ═══════════════════════════════════════════════════════════════════════════ */

export const LibraryDock = ({
  resource,
  prev,
  next,
  engagement,
  isSaved,
  onToggleSave,
  onOpen,
  onOpenDrawer,
  readingCount,
}) => {
  const { scrollYProgress } = useScroll();
  const ring = useSpring(scrollYProgress, { stiffness: 140, damping: 30 });
  const dash = useTransform(ring, (v) => `${v * 100} 100`);

  return (
    <motion.nav
      className="rx-dock"
      aria-label="Kaynak araçları"
      initial={{ y: 80, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      transition={{ delay: 0.9, duration: 0.8, ease: EASE_OUT }}
    >
      <a
        className="rx-dock__btn"
        href="/kaynaklar"
        onClick={(e) => {
          e.preventDefault();
          onOpen(null);
        }}
        title="Tüm kaynaklar (Esc)"
        aria-label="Tüm kaynaklar"
      >
        <svg viewBox="0 0 36 36" className="rx-dock__ring" aria-hidden="true">
          <circle cx="18" cy="18" r="15.9" pathLength="100" />
          <motion.circle cx="18" cy="18" r="15.9" pathLength="100" style={{ strokeDasharray: dash }} />
        </svg>
        <span aria-hidden="true">⌘</span>
      </a>

      {prev && (
        <button
          type="button"
          className="rx-dock__btn"
          onClick={() => onOpen(prev)}
          title={`Önceki: ${prev.title}`}
          aria-label={`Önceki kaynak: ${prev.title}`}
        >
          ←
        </button>
      )}

      <button
        type="button"
        className={`rx-dock__btn rx-dock__accent ${engagement.upvoted ? "is-on" : ""}`}
        onClick={engagement.toggleUpvote}
        aria-pressed={engagement.upvoted}
        title="Faydalı buldum"
        aria-label={`Faydalı buldum (${engagement.upvotes})`}
      >
        <Heart size={15} fill={engagement.upvoted ? "currentColor" : "none"} />
        <small>{fmtNumber(engagement.upvotes)}</small>
      </button>

      <button
        type="button"
        className={`rx-dock__btn rx-dock__accent ${isSaved ? "is-on" : ""}`}
        onClick={onToggleSave}
        aria-pressed={isSaved}
        title="Okuma listeme ekle (B)"
        aria-label={isSaved ? "Okuma listesinden çıkar" : "Okuma listeme ekle"}
      >
        <Bookmark size={15} fill={isSaved ? "currentColor" : "none"} />
      </button>

      {readingCount > 0 && (
        <button
          type="button"
          className="rx-dock__btn rx-dock__shelf"
          onClick={onOpenDrawer}
          title="Okuma listemi aç"
          aria-label={`Okuma listem (${readingCount})`}
        >
          Liste <small>{readingCount}</small>
        </button>
      )}

      {resource.url && (
        <a
          className="rx-dock__btn rx-dock__visit"
          href={resource.url}
          target="_blank"
          rel="noopener noreferrer"
          onClick={engagement.onExternalClick}
          title="Kaynağa git (O)"
        >
          Git <ArrowUpRight size={14} aria-hidden="true" />
        </a>
      )}

      {next && (
        <button
          type="button"
          className="rx-dock__btn"
          onClick={() => onOpen(next)}
          title={`Sonraki: ${next.title}`}
          aria-label={`Sonraki kaynak: ${next.title}`}
        >
          →
        </button>
      )}

      <span className="rx-dock__title">{resource.title}</span>
    </motion.nav>
  );
};
