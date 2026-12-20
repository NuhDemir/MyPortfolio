import { memo, useEffect, useState } from "react";
import { Link } from "react-router-dom";
// eslint-disable-next-line no-unused-vars
import { AnimatePresence, motion } from "framer-motion";
import {
  AlignLeft,
  ArrowDown,
  ArrowUp,
  Bookmark,
  Check,
  Copy,
  Eye,
  Headphones,
  Keyboard,
  Layers,
  List,
  NotebookPen,
  Pause,
  Play,
  Printer,
  RotateCcw,
  Ruler,
  Search,
  Share2,
  SlidersHorizontal,
  Sparkles,
  Square,
  Trash2,
  X,
} from "lucide-react";
import { EASE_OUT } from "@shared/editorial/motionTokens.js";
import { FONTS, LEADINGS, MEASURES, PAPERS, SIZES } from "./useReader.js";

/* ── 1. Typography Studio Panel ────────────────────────────────────────── */
export const TypographyStudio = memo(({ reader }) => (
  <div className="bxs-studio">
    <div className="bxs-row">
      <span>Yazı Boyutu</span>
      <div className="bxs-pills">
        {SIZES.map((s) => (
          <button key={s} type="button" className={reader.size === s ? "is-on" : ""} onClick={() => reader.setSize(s)}>
            {s.toUpperCase()}
          </button>
        ))}
      </div>
    </div>

    <div className="bxs-row">
      <span>Yazı Tipi</span>
      <div className="bxs-pills">
        {FONTS.map((f) => (
          <button key={f.id} type="button" className={reader.font === f.id ? "is-on" : ""} onClick={() => reader.setPref("font", f.id)}>
            {f.label}
          </button>
        ))}
      </div>
    </div>

    <div className="bxs-row">
      <span>Satır Aralığı</span>
      <div className="bxs-pills">
        {LEADINGS.map((l) => (
          <button key={l.id} type="button" className={reader.leading === l.id ? "is-on" : ""} onClick={() => reader.setPref("leading", l.id)}>
            {l.label}
          </button>
        ))}
      </div>
    </div>

    <div className="bxs-row">
      <span>Sütun Genişliği</span>
      <div className="bxs-pills">
        {MEASURES.map((m) => (
          <button key={m.id} type="button" className={reader.measure === m.id ? "is-on" : ""} onClick={() => reader.setPref("measure", m.id)}>
            {m.label}
          </button>
        ))}
      </div>
    </div>

    <div className="bxs-row">
      <span>Kağıt Tonu</span>
      <div className="bxs-pills">
        {PAPERS.map((p) => (
          <button key={p.id} type="button" className={reader.paper === p.id ? "is-on" : ""} onClick={() => reader.setPref("paper", p.id)}>
            {p.label}
          </button>
        ))}
      </div>
    </div>

    <div className="bxs-toggles">
      <button type="button" className={reader.focus ? "is-on" : ""} onClick={reader.toggleFocus}>
        <Eye size={13} /> Zen Odak
      </button>
      <button type="button" className={reader.ruler ? "is-on" : ""} onClick={reader.toggleRuler}>
        <Ruler size={13} /> Okuma Cetveli
      </button>
      <button type="button" className={reader.dyslexia ? "is-on" : ""} onClick={reader.toggleDyslexia}>
        <AlignLeft size={13} /> Rahat Aralık
      </button>
      <button type="button" onClick={reader.resetPrefs}>
        <RotateCcw size={13} /> Sıfırla
      </button>
    </div>
  </div>
));
TypographyStudio.displayName = "TypographyStudio";

/* ── 2. Resume Reading Banner ──────────────────────────────────────────── */
export const ResumeBanner = memo(({ savedPos, onResume, onDismiss }) => (
  <AnimatePresence>
    {savedPos && (
      <motion.div
        className="bxs-resume"
        initial={{ opacity: 0, y: -14 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: -10 }}
        transition={{ duration: 0.35, ease: EASE_OUT }}
      >
        <span>Bu yazıda <strong>%{savedPos.pct}</strong> konumunda kalmıştın.</span>
        <div>
          <button type="button" className="bxs-resume__go" onClick={onResume}>Kaldığın yere git</button>
          <button type="button" className="bxs-icon" onClick={onDismiss} aria-label="Kapat"><X size={14} /></button>
        </div>
      </motion.div>
    )}
  </AnimatePresence>
));
ResumeBanner.displayName = "ResumeBanner";

/* ── 3. Web Speech Audio Reader Bar ────────────────────────────────────── */
export const SpeechBar = memo(({ speech }) => (
  <AnimatePresence>
    {speech.speaking && (
      <motion.div
        className="bxs-tts"
        initial={{ opacity: 0, y: -12 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: -12 }}
      >
        <Headphones size={15} />
        <span>Sesli Okuma</span>
        <button type="button" className="bxs-icon" onClick={speech.toggle} aria-label={speech.paused ? "Devam et" : "Duraklat"}>
          {speech.paused ? <Play size={14} /> : <Pause size={14} />}
        </button>
        <div className="bxs-pills">
          {[0.85, 1, 1.25, 1.5].map((r) => (
            <button key={r} type="button" className={speech.rate === r ? "is-on" : ""} onClick={() => speech.changeRate(r)}>
              {r}×
            </button>
          ))}
        </div>
        <button type="button" className="bxs-icon" onClick={speech.stop} aria-label="Durdur">
          <Square size={13} />
        </button>
      </motion.div>
    )}
  </AnimatePresence>
));
SpeechBar.displayName = "SpeechBar";

/* ── 4. In-Article Search Bar ──────────────────────────────────────────── */
export const ArticleSearchBar = memo(({ open, search, onClose }) => (
  <AnimatePresence>
    {open && (
      <motion.div
        className="bxs-find"
        initial={{ opacity: 0, y: -14 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: -14 }}
      >
        <Search size={14} />
        <input
          type="search"
          autoFocus
          value={search.query}
          onChange={(e) => search.setQuery(e.target.value)}
          placeholder="Yazı içinde ara…"
          aria-label="Yazı içinde ara"
        />
        {search.query && (
          <span className="bxs-find__count">
            {search.count > 0 ? `${search.cursor + 1}/${search.count}` : "0"}
          </span>
        )}
        <button type="button" className="bxs-icon" disabled={!search.count} onClick={() => search.jump(-1)} aria-label="Önceki sonuç">
          <ArrowUp size={14} />
        </button>
        <button type="button" className="bxs-icon" disabled={!search.count} onClick={() => search.jump(1)} aria-label="Sonraki sonuç">
          <ArrowDown size={14} />
        </button>
        <button type="button" className="bxs-icon" onClick={() => { search.clear(); onClose(); }} aria-label="Kapat">
          <X size={14} />
        </button>
      </motion.div>
    )}
  </AnimatePresence>
));
ArticleSearchBar.displayName = "ArticleSearchBar";

/* ── 5. Reading Ruler Focus Band ───────────────────────────────────────── */
export const ReadingRuler = memo(({ active }) => {
  const [y, setY] = useState(260);
  useEffect(() => {
    if (!active) return undefined;
    const onMove = (e) => setY(e.clientY);
    window.addEventListener("pointermove", onMove, { passive: true });
    return () => window.removeEventListener("pointermove", onMove);
  }, [active]);
  if (!active) return null;
  return <div className="bxs-ruler" style={{ top: `${y - 36}px` }} aria-hidden="true" />;
});
ReadingRuler.displayName = "ReadingRuler";

/* ── 6. Personal Margin Notes Drawer ───────────────────────────────────── */
export const NotesModal = memo(({ open, notesApi, onClose }) => {
  const [draft, setDraft] = useState("");
  const submit = (e) => {
    e.preventDefault();
    if (!draft.trim()) return;
    notesApi.addNote(draft);
    setDraft("");
  };
  return (
    <AnimatePresence>
      {open && (
        <motion.div className="bxs-scrim" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose}>
          <motion.div
            className="bxs-modal"
            onClick={(e) => e.stopPropagation()}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 16 }}
            transition={{ duration: 0.3, ease: EASE_OUT }}
          >
            <header className="bxs-modal__head">
              <div>
                <span className="ed-eyebrow">Kişisel Okuma Defteri</span>
                <h3>Kenar Notlarım ({notesApi.notes.length})</h3>
              </div>
              <button type="button" className="bxs-icon" onClick={onClose} aria-label="Kapat"><X size={16} /></button>
            </header>
            <form onSubmit={submit} className="bxs-notes-form">
              <textarea
                rows={3}
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                placeholder="Bu yazıyla ilgili bir çıkarım, soru veya alıntı ekle (tarayıcında güvenle saklanır)…"
              />
              <button type="submit" className="eb-btn">Notu Kaydet</button>
            </form>
            <ul className="bxs-notes-list">
              {notesApi.notes.length === 0 ? (
                <li className="bxs-muted">Henüz kenar notu eklemedin.</li>
              ) : (
                notesApi.notes.map((n) => (
                  <li key={n.id}>
                    <div>
                      {n.quote && <blockquote>“{n.quote}”</blockquote>}
                      <p>{n.text}</p>
                      <small>{n.at}</small>
                    </div>
                    <button type="button" className="bxs-icon" onClick={() => notesApi.removeNote(n.id)} aria-label="Notu sil">
                      <Trash2 size={13.5} />
                    </button>
                  </li>
                ))
              )}
            </ul>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
});
NotesModal.displayName = "NotesModal";

/* ── 7. Share & Academic Citation Modal ────────────────────────────────── */
export const ShareCitationModal = memo(({ open, post, onClose }) => {
  const [copiedType, setCopiedType] = useState("");
  const url = typeof window !== "undefined" ? window.location.href : "";
  const year = post?.year || new Date().getFullYear();
  const bibtex = `@article{demir${year}_${(post?.slug || "yazi").replace(/[^a-z0-9]/gi, "_")},\n  author = {${post?.author || "Nuh Demir"}},\n  title = {${post?.title || ""}},\n  year = {${year}},\n  url = {${url}}\n}`;
  const mdLink = `[${post?.title || "Yazı"}](${url})`;

  const copyText = async (type, text) => {
    try {
      await navigator.clipboard?.writeText(text);
      setCopiedType(type);
      setTimeout(() => setCopiedType(""), 1600);
    } catch { /* ignore */ }
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div className="bxs-scrim" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose}>
          <motion.div
            className="bxs-modal"
            onClick={(e) => e.stopPropagation()}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 16 }}
          >
            <header className="bxs-modal__head">
              <div>
                <span className="ed-eyebrow">Paylaş &amp; Alıntıla</span>
                <h3>{post?.title}</h3>
              </div>
              <button type="button" className="bxs-icon" onClick={onClose} aria-label="Kapat"><X size={16} /></button>
            </header>
            <div className="bxs-share-grid">
              <button type="button" onClick={() => copyText("url", url)}>
                {copiedType === "url" ? <Check size={14} /> : <Copy size={14} />}
                <span>{copiedType === "url" ? "Bağlantı Kopyalandı" : "Bağlantıyı Kopyala"}</span>
              </button>
              <button type="button" onClick={() => copyText("md", mdLink)}>
                {copiedType === "md" ? <Check size={14} /> : <Copy size={14} />}
                <span>{copiedType === "md" ? "Markdown Kopyalandı" : "Markdown Link"}</span>
              </button>
              <button type="button" onClick={() => copyText("bib", bibtex)}>
                {copiedType === "bib" ? <Check size={14} /> : <Copy size={14} />}
                <span>{copiedType === "bib" ? "BibTeX Kopyalandı" : "BibTeX Alıntı"}</span>
              </button>
              <button type="button" onClick={() => { onClose(); window.print(); }}>
                <Printer size={14} />
                <span>Yazdır / PDF</span>
              </button>
              <a href={`https://twitter.com/intent/tweet?text=${encodeURIComponent(post?.title || "")}&url=${encodeURIComponent(url)}`} target="_blank" rel="noopener noreferrer">
                <Share2 size={14} /> X (Twitter)
              </a>
              <a href={`https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(url)}`} target="_blank" rel="noopener noreferrer">
                <Share2 size={14} /> LinkedIn
              </a>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
});
ShareCitationModal.displayName = "ShareCitationModal";

/* ── 8. Reader Keyboard Shortcuts Guide ────────────────────────────────── */
const READER_KEYS = [
  [["J", "K"], "Sonraki / önceki bölüm başlığına atla"],
  [["+", "-"], "Yazı boyutunu büyüt / küçült"],
  [["F", "Z"], "Zen odak modunu aç / kapat"],
  [["R"], "Okuma cetvelini aç / kapat"],
  [["B"], "Yazıyı yer imlerine ekle / çıkar"],
  [["/"], "Yazı içinde kelime ara"],
  [["S"], "Sesli okumayı başlat / duraklat"],
  [["N"], "Kişisel kenar notlarını aç"],
  [["?"], "Kısayol rehberini göster"],
];

export const ReaderShortcutsModal = memo(({ open, onClose }) => (
  <AnimatePresence>
    {open && (
      <motion.div className="bxs-scrim" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose}>
        <motion.div className="bxs-modal" onClick={(e) => e.stopPropagation()} initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 12 }}>
          <header className="bxs-modal__head">
            <div>
              <span className="ed-eyebrow">Okuyucu Kısayolları</span>
              <h3>Klavye ile Hızlı Okuma</h3>
            </div>
            <button type="button" className="bxs-icon" onClick={onClose} aria-label="Kapat"><X size={16} /></button>
          </header>
          <ul className="bxs-keys-list">
            {READER_KEYS.map(([keys, desc]) => (
              <li key={desc}>
                <span>{desc}</span>
                <span className="eb-kbd-group">{keys.map((k) => <kbd key={k}>{k}</kbd>)}</span>
              </li>
            ))}
          </ul>
        </motion.div>
      </motion.div>
    )}
  </AnimatePresence>
));
ReaderShortcutsModal.displayName = "ReaderShortcutsModal";

/* ── 9. Image Lightbox Modal ───────────────────────────────────────────── */
export const ArticleLightbox = memo(({ image, onClose }) => {
  useEffect(() => {
    if (!image) return undefined;
    const onKey = (e) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [image, onClose]);

  return (
    <AnimatePresence>
      {image && (
        <motion.div className="bxs-lightbox" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose}>
          <button type="button" className="bxs-lightbox__close" onClick={onClose} aria-label="Görseli kapat">
            <X size={20} />
          </button>
          <motion.figure
            onClick={(e) => e.stopPropagation()}
            initial={{ scale: 0.92, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0.94, opacity: 0 }}
            transition={{ duration: 0.28, ease: EASE_OUT }}
          >
            <img src={image.src} alt={image.alt || ""} />
            {image.alt && <figcaption>{image.alt}</figcaption>}
          </motion.figure>
        </motion.div>
      )}
    </AnimatePresence>
  );
});
ArticleLightbox.displayName = "ArticleLightbox";

/* ── 10. Related Editorial Reads ───────────────────────────────────────── */
export const RelatedReads = memo(({ posts = [] }) => {
  if (!posts.length) return null;
  return (
    <section className="bxs-related" aria-label="İlgili yazılar">
      <span className="ed-eyebrow">İlgili Okumalar</span>
      <div className="bxs-related__grid">
        {posts.map((p) => (
          <Link key={p.id} to={`/blog/${p.slug}`} className="bxs-related__card">
            {p.cover && (
              <div className="bxs-related__img">
                <img src={p.cover} alt={p.title} loading="lazy" decoding="async" />
              </div>
            )}
            <div className="bxs-related__body">
              <span className="ed-eyebrow">{p.category} · {p.readingTime} dk</span>
              <h4>{p.title}</h4>
              {p.interactiveCount > 0 && (
                <small><Sparkles size={11} /> {p.interactiveCount} interaktif blok</small>
              )}
            </div>
          </Link>
        ))}
      </div>
    </section>
  );
});
RelatedReads.displayName = "RelatedReads";

/* ── 11. Interactive Blocks Quick-Jump Pill ────────────────────────────── */
export const InteractiveBlocksStrip = memo(({ blocks = [], contentRef }) => {
  if (!blocks.length) return null;
  const jumpToBlock = (id, idx) => {
    const root = contentRef.current;
    if (!root) return;
    const all = root.querySelectorAll(`[data-eb="${id}"], .bc-wrap, .qz-wrap, .mermaid-container, .bt-wrap`);
    const target = root.querySelectorAll(`[data-eb="${id}"]`)[0] || all[idx] || all[0];
    target?.scrollIntoView({ behavior: "smooth", block: "center" });
  };
  return (
    <div className="bxs-blocks-strip">
      <span className="ed-eyebrow"><Layers size={11} /> Bu Yazıda {blocks.length} İnteraktif Blok</span>
      <div className="bxs-blocks-pills">
        {blocks.slice(0, 8).map((b, i) => (
          <button key={`${b.id}-${i}`} type="button" onClick={() => jumpToBlock(b.id, i)}>
            {b.label}
          </button>
        ))}
      </div>
    </div>
  );
});
InteractiveBlocksStrip.displayName = "InteractiveBlocksStrip";

/* ── 12. Mobile Drag-to-Close Reader Sheet (TOC + Typography + Tools) ──── */
export const MobileReaderSheet = memo(({
  open,
  tab,
  setTab,
  onClose,
  headings,
  activeId,
  reader,
  speech,
  isBookmarked,
  onToggleBookmark,
  onOpenNotes,
  onOpenSearch,
  onOpenShare,
  onOpenShortcuts,
}) => {
  const jumpHeading = (id) => {
    onClose();
    const el = document.getElementById(id);
    if (el) window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - 96, behavior: "smooth" });
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div className="bxs-sheet-scrim" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose}>
          <motion.div
            className="bxs-sheet"
            drag="y"
            dragConstraints={{ top: 0, bottom: 0 }}
            dragElastic={{ top: 0, bottom: 0.45 }}
            onDragEnd={(_, info) => { if (info.offset.y > 90) onClose(); }}
            onClick={(e) => e.stopPropagation()}
            initial={{ y: "100%" }}
            animate={{ y: 0 }}
            exit={{ y: "100%" }}
            transition={{ type: "spring", stiffness: 360, damping: 34 }}
          >
            <span className="bxs-sheet__handle" aria-hidden="true" />
            <div className="bxs-sheet__tabs">
              <button type="button" className={tab === "toc" ? "is-on" : ""} onClick={() => setTab("toc")}>
                <List size={14} /> İçindekiler
              </button>
              <button type="button" className={tab === "type" ? "is-on" : ""} onClick={() => setTab("type")}>
                <SlidersHorizontal size={14} /> Okuma Stüdyosu
              </button>
              <button type="button" className={tab === "tools" ? "is-on" : ""} onClick={() => setTab("tools")}>
                <Sparkles size={14} /> Araçlar
              </button>
            </div>

            <div className="bxs-sheet__body">
              {tab === "toc" ? (
                <ol className="bxs-sheet__toc">
                  {(headings || []).length === 0 ? (
                    <li className="bxs-muted">Bu yazıda bölüm başlığı yok.</li>
                  ) : (
                    headings.map((h, i) => (
                      <li key={h.id} className={`lv-${h.level} ${h.id === activeId ? "is-on" : ""}`}>
                        <button type="button" onClick={() => jumpHeading(h.id)}>
                          <span>{String(i + 1).padStart(2, "0")}</span>
                          <span>{h.text}</span>
                        </button>
                      </li>
                    ))
                  )}
                </ol>
              ) : tab === "type" ? (
                <TypographyStudio reader={reader} />
              ) : (
                <div className="bxs-tools-grid">
                  {speech.supported && (
                    <button type="button" onClick={() => { speech.toggle(); onClose(); }}>
                      <Headphones size={16} /> {speech.speaking ? "Sesli Okumayı Duraklat" : "Sesli Dinle"}
                    </button>
                  )}
                  <button type="button" onClick={() => { onToggleBookmark(); onClose(); }}>
                    <Bookmark size={16} fill={isBookmarked ? "currentColor" : "none"} /> {isBookmarked ? "Kayıttan Çıkar" : "Kaydet"}
                  </button>
                  <button type="button" onClick={() => { onClose(); onOpenSearch(); }}>
                    <Search size={16} /> Yazıda Ara
                  </button>
                  <button type="button" onClick={() => { onClose(); onOpenNotes(); }}>
                    <NotebookPen size={16} /> Kenar Notları
                  </button>
                  <button type="button" onClick={() => { onClose(); onOpenShare(); }}>
                    <Share2 size={16} /> Paylaş &amp; Alıntıla
                  </button>
                  <button type="button" onClick={() => { onClose(); onOpenShortcuts(); }}>
                    <Keyboard size={16} /> Kısayollar
                  </button>
                </div>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
});
MobileReaderSheet.displayName = "MobileReaderSheet";
