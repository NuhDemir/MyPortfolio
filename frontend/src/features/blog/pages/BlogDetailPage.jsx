import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
 
import { motion, useReducedMotion } from "motion/react";
import { Bookmark, Headphones, NotebookPen, Search, SlidersHorizontal } from "lucide-react";
import { usePalette } from "@shared/editorial/usePalette.js";
import { useLenis } from "@shared/editorial/useLenis.js";
import { EASE_OUT } from "@shared/editorial/motionTokens.js";
import { Polaroid } from "../editorial/Polaroid.jsx";
import "@shared/editorial/editorial.css";
import EditorialNav from "@shared/editorial/EditorialNav.jsx";
import { useEditorialBody } from "@shared/editorial/useEditorialBody.js";
import "../editorial/blog-portals.css";
import { useTheme } from "@core";
import CommentSection from "../components/CommentSection.jsx";
import { useBlogDetail } from "../hooks/useBlogDetail.js";
import { useLikeBlog } from "../hooks/useLikeBlog.js";
import { useTableOfContents } from "../hooks/useTableOfContents.js";
import { useHighlightShare } from "../hooks/useHighlightShare.js";
import { NewsletterModal } from "../components/Newsletter/NewsletterModal.jsx";
import { HighlightShare } from "../components/HighlightShare/HighlightShare.jsx";
import BlogContentRenderer from "../components/Interactive/BlogContentRenderer.jsx";
import { extractContentBlocks } from "../components/Interactive/blocks/blockRegistry.js";
import { formatToLocaleDate } from "../utils/blogFormatters.js";
import { useMissingPage } from "@shared/hooks/useMissingPage.js";
import { usePosts } from "../editorial/usePosts.js";
import {
  fmtNumber,
  isPublished,
  nextOf,
  readBookmarks,
  relatedOf,
  standfirstOf,
  toggleBookmarkSlug,
  toPost,
} from "../editorial/post.js";
import { FinishStamp, ReaderControls, ReaderDock } from "../editorial/reader.jsx";
import {
  useArticleEnhancements,
  useArticleNotes,
  useArticleSearch,
  useReaderPrefs,
  useReadingResume,
  useSpeechReader,
  useTimeLeft,
  vibrateLight,
} from "../editorial/useReader.js";
import {
  ArticleLightbox,
  ArticleSearchBar,
  InteractiveBlocksStrip,
  MobileReaderSheet,
  NotesModal,
  ReaderShortcutsModal,
  ReadingRuler,
  RelatedReads,
  ResumeBanner,
  ShareCitationModal,
  SpeechBar,
} from "../editorial/ReaderStudio.jsx";
import { BlogAmbience, CreditsTable, ProofMarks, SplitTitle } from "../editorial/parts.jsx";
import { CoverReveal, EditorialTOC, NextRead, ReadingLine } from "../editorial/detailParts.jsx";
import "./styles/blog-detail.css";
import "../editorial/blog-editorial.css";
import "../editorial/blog-reader.css";

const Notice = ({ title, text, loading, nav, onRetry }) => (
  <main className="bx bx-detail bx-notice">
    <BlogAmbience />
    {nav}
    <div className="bx-notice__inner">
      {loading ? <span className="bx-loading__photo"><Polaroid tilt={-6} /></span> : null}
      <h1 className="bx-notice__title">{title}</h1>
      {text && <p>{text}</p>}
      {onRetry && <button type="button" className="bx-cta" onClick={onRetry}>Tekrar dene</button>}
      {!loading && !onRetry && <Link to="/blog" className="bx-cta">Yazılara dön</Link>}
    </div>
  </main>
);

/**
 * BlogDetailPage — SOLID Editorial Reading Studio with 25+ reading-ease tools,
 * 48 interactive Markdown blocks, unified rAF scroll telemetry, and mobile drawer.
 */
const BlogDetailPage = () => {
  useLenis();
  const { theme, toggleTheme } = useTheme();
  const reduced = !!useReducedMotion();
  const { slug } = useParams();
  const { blog, loading, dataSource } = useBlogDetail(slug);
  const unreachable = !loading && !blog && dataSource === "error";
  const { posts } = usePosts();
  const post = useMemo(() => (blog ? toPost(blog) : null), [blog]);
  useMissingPage(!loading && !blog && !unreachable);
  const blogId = blog?._id || blog?.id;
  const { likes, isLiked, isLiking, handleLike } = useLikeBlog(blogId, blog?.likes || 0);

  const [newsletter, setNewsletter] = useState(false);
  const [askedOnce, setAskedOnce] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [notesOpen, setNotesOpen] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [lightboxImg, setLightboxImg] = useState(null);
  const [mobileSheetOpen, setMobileSheetOpen] = useState(false);
  const [mobileSheetTab, setMobileSheetTab] = useState("toc");
  const [savedSlugs, setSavedSlugs] = useState(() => readBookmarks());

  const contentRef = useRef(null);
  const { headings, activeId } = useTableOfContents(contentRef, blog?.content);
  const selection = useHighlightShare(contentRef);
  const palette = usePalette(post?.cover);
  useEditorialBody({ ...palette, dark: theme === "dark" });

  const next = useMemo(() => (post ? nextOf(posts, post.id) : null), [posts, post]);
  const related = useMemo(() => (post ? relatedOf(posts, post, 3) : []), [posts, post]);
  const detectedBlocks = useMemo(() => extractContentBlocks(blog?.content || "").blocks, [blog?.content]);

  const reader = useReaderPrefs();
  const telemetry = useTimeLeft(contentRef, post?.readingTime || 1, post?.wordCount || 0);
  const resumeApi = useReadingResume(post?.slug, telemetry.progress);
  const speech = useSpeechReader(contentRef);
  const notesApi = useArticleNotes(post?.slug);
  const articleSearch = useArticleSearch(contentRef);
  useArticleEnhancements(contentRef, blog?.content, { reduced });

  const isBookmarked = Boolean(post?.slug && savedSlugs.includes(post.slug));

  const handleToggleBookmark = useCallback(() => {
    if (!post?.slug) return;
    vibrateLight();
    setSavedSlugs(toggleBookmarkSlug(post.slug));
  }, [post?.slug]);

  const handleLikeWithHaptic = useCallback(() => {
    vibrateLight();
    handleLike();
  }, [handleLike]);

  const finishAt = useMemo(() => {
    if (!post?.readingTime) return "";
    const d = new Date(Date.now() + post.readingTime * 60000);
    return d.toLocaleTimeString("tr-TR", { hour: "2-digit", minute: "2-digit" });
  }, [post?.readingTime]);

  useEffect(() => {
    if (post?.title) document.title = `${post.title} — Nuh Demir`;
  }, [post?.title]);

  // Offer newsletter once using unified scroll telemetry (zero extra scroll listeners).
  useEffect(() => {
    if (!askedOnce && telemetry.passed80) {
      setNewsletter(true);
      setAskedOnce(true);
    }
  }, [askedOnce, telemetry.passed80]);

  // Unified reader keyboard navigation: J/K headings, +/- size, F/Z zen, R ruler, B bookmark, / search, S speak, N notes, ? help.
  useEffect(() => {
    const onKey = (e) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (/^(INPUT|TEXTAREA|SELECT)$/.test(e.target?.tagName) || e.target?.isContentEditable) return;
      if (e.key === "+" || e.key === "=") { reader.stepSize(1); return; }
      if (e.key === "-") { reader.stepSize(-1); return; }
      if (e.key === "f" || e.key === "F" || e.key === "z" || e.key === "Z") { reader.toggleFocus(); return; }
      if (e.key === "r" || e.key === "R") { reader.toggleRuler(); return; }
      if (e.key === "b" || e.key === "B") { handleToggleBookmark(); return; }
      if (e.key === "/") { e.preventDefault(); setSearchOpen((v) => !v); return; }
      if (e.key === "s" || e.key === "S") { speech.toggle(); return; }
      if (e.key === "n" || e.key === "N") { setNotesOpen((v) => !v); return; }
      if (e.key === "?") { e.preventDefault(); setShortcutsOpen((v) => !v); return; }
      if (e.key === "Escape") {
        setSearchOpen(false);
        setNotesOpen(false);
        setShareOpen(false);
        setShortcutsOpen(false);
        setLightboxImg(null);
        setMobileSheetOpen(false);
        return;
      }
      if ((e.key === "j" || e.key === "J" || e.key === "k" || e.key === "K") && headings?.length) {
        const curIdx = headings.findIndex((h) => h.id === activeId);
        const dir = e.key.toLowerCase() === "j" ? 1 : -1;
        const target = headings[Math.max(0, Math.min(headings.length - 1, (curIdx < 0 ? 0 : curIdx) + dir))];
        const el = target && document.getElementById(target.id);
        if (el) window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - 104, behavior: "smooth" });
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [reader, handleToggleBookmark, speech, headings, activeId]);

  const nav = <EditorialNav night={theme === "dark"} onToggleTheme={toggleTheme} reduced={reduced} variant="page" />;
  if (loading && !blog) return <Notice nav={nav} loading title="Yazı açılıyor…" />;
  if (unreachable) return <Notice nav={nav} title="Yazıya ulaşılamıyor" text="Sunucu şu an yanıt vermiyor. Birazdan yeniden deneyebilirsin." onRetry={() => window.location.reload()} />;
  if (!blog) return <Notice nav={nav} title="Yazı bulunamadı" text="Aradığın içerik silinmiş ya da yayından kaldırılmış olabilir." />;
  if (!isPublished(blog)) return <Notice nav={nav} title="Henüz yayında değil" text="Bu yazı taslak halinde; yayımlandığında burada olacak." />;

  const updated = blog.updatedAt ? formatToLocaleDate(blog.updatedAt) : null;
  const vars = { "--bx-accent": palette.accent, "--bx-deep": palette.deep, "--bx-soft": palette.soft };
  const detailClasses = [
    "bx",
    "bx-detail",
    `bx-size-${reader.size}`,
    `bx-font-${reader.font}`,
    `bx-lead-${reader.leading}`,
    `bx-measure-${reader.measure}`,
    `bx-paper-${reader.paper}`,
    reader.focus ? "is-focus" : "",
    reader.dyslexia ? "is-dyslexia" : "",
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <main className={detailClasses} style={vars}>
      <ReadingLine />
      <ReadingRuler active={reader.ruler} />
      <BlogAmbience artUrl={post.cover} dim />
      <EditorialNav night={theme === "dark"} onToggleTheme={toggleTheme} reduced={reduced} variant="page" />
      <HighlightShare selection={selection} />

      <ResumeBanner savedPos={resumeApi.savedPos} onResume={resumeApi.resume} onDismiss={resumeApi.dismiss} />
      <SpeechBar speech={speech} />
      <ArticleSearchBar open={searchOpen} search={articleSearch} onClose={() => setSearchOpen(false)} />

      {/* ── Hero ─────────────────────────────────────────────────────── */}
      <header className="bx-hero">
        <ProofMarks />
        <motion.div className="bx-hero__top" initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.7, ease: EASE_OUT }}>
          <Link to="/blog" className="bx-back"><span aria-hidden="true">←</span> Yazılar</Link>
          <span className="ed-eyebrow">
            {post.category} · {post.dateLabel}
            {post.readingTime ? ` · ${post.readingTime} dk okuma` : ""}
            {post.wordCount ? ` · ${fmtNumber(post.wordCount)} kelime` : ""}
          </span>
        </motion.div>

        <SplitTitle text={post.title} className="bx-hero__title" reduced={reduced} delay={0.1} />

        <motion.span className="bx-hr" initial={{ scaleX: 0 }} animate={{ scaleX: 1 }} transition={{ duration: 1.3, ease: EASE_OUT, delay: 0.3 }} />
        <motion.p className="bx-hero__byline" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.8, delay: 0.6 }}>
          <span className="ed-eyebrow">Yazan</span> {post.author}
          <span className="ed-eyebrow">Kategori</span> {post.category}
          {post.tags.length > 0 && <><span className="ed-eyebrow">Etiketler</span> {post.tags.join(", ")}</>}
        </motion.p>

        <CreditsTable
          reduced={reduced}
          className="bx-hero__credits"
          rows={[
            ["Yayın", post.dateLabel],
            ["Güncelleme", updated && updated !== post.dateLabel ? updated : ""],
            ["Okuma", post.readingTime ? `${post.readingTime} dk` : ""],
            ["Şimdi başlarsan", finishAt ? `${finishAt} gibi biter` : ""],
            ["İnteraktif", detectedBlocks.length ? `${detectedBlocks.length} blok` : ""],
            ["Okunma", post.views ? fmtNumber(post.views) : ""],
            ["Beğeni", fmtNumber(likes)],
          ]}
        />

        <motion.div className="bx-hero__actions" initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.9, ease: EASE_OUT, delay: 0.75 }}>
          <button type="button" className={`bx-cta ${isLiked ? "is-on" : ""}`} onClick={handleLikeWithHaptic} disabled={isLiked || isLiking} aria-pressed={isLiked}>
            {isLiked ? "Beğenildi" : "Beğen"} <sup>{fmtNumber(likes)}</sup>
          </button>
          <button type="button" className={`bx-cta ${isBookmarked ? "is-on" : ""}`} onClick={handleToggleBookmark} aria-pressed={isBookmarked}>
            <Bookmark size={14} fill={isBookmarked ? "currentColor" : "none"} /> {isBookmarked ? "Kaydedildi" : "Kaydet"}
          </button>
          {speech.supported && (
            <button type="button" className={`bx-cta ${speech.speaking ? "is-on" : ""}`} onClick={speech.toggle}>
              <Headphones size={14} /> {speech.speaking ? "Dinleniyor" : "Sesli Dinle"}
            </button>
          )}
          <button type="button" className="bx-cta" onClick={() => setShareOpen(true)}>Paylaş</button>
          <button type="button" className="bx-cta" onClick={() => setSearchOpen((v) => !v)}>
            <Search size={14} /> Ara
          </button>
          <button type="button" className="bx-cta" onClick={() => setNotesOpen(true)}>
            <NotebookPen size={14} /> Notlar{notesApi.notes.length > 0 ? ` (${notesApi.notes.length})` : ""}
          </button>
          <button
            type="button"
            className="bx-cta bx-hero__mobile-studio"
            onClick={() => { setMobileSheetTab("type"); setMobileSheetOpen(true); }}
          >
            <SlidersHorizontal size={14} /> Okuma Stüdyosu
          </button>
        </motion.div>
      </header>

      {post.cover && <CoverReveal src={post.cover} alt={post.title} reduced={reduced} />}

      {/* ── Standfirst + Interactive Block Quick-Jump Strip ──────────── */}
      <motion.p
        className="bx-lede"
        initial={{ opacity: 0, y: 20 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true }}
        transition={{ duration: 1, ease: EASE_OUT }}
      >
        {standfirstOf(blog, 280)}
      </motion.p>

      <InteractiveBlocksStrip blocks={detectedBlocks} contentRef={contentRef} />

      <div className="bx-body">
        <aside className="bx-side">
          <EditorialTOC headings={headings} activeId={activeId} />
          <ReaderControls
            reader={reader}
            left={telemetry.left}
            wordsLeft={telemetry.wordsLeft}
            progress={telemetry.progress}
            speech={speech}
            isBookmarked={isBookmarked}
            notesCount={notesApi.notes.length}
            onToggleBookmark={handleToggleBookmark}
            onOpenSearch={() => setSearchOpen((v) => !v)}
            onOpenNotes={() => setNotesOpen(true)}
            onOpenShortcuts={() => setShortcutsOpen(true)}
          />
        </aside>
        <article className="bx-article" ref={contentRef}>
          <BlogContentRenderer content={blog.content || ""} onOpenLightbox={setLightboxImg} />
          <FinishStamp reduced={reduced} />
          {post.tags.length > 0 && (
            <footer className="bx-tags">
              <span className="ed-eyebrow">Etiketler</span>
              <ul>{post.tags.map((t) => <li key={t}>{t}</li>)}</ul>
            </footer>
          )}
        </article>
      </div>

      <RelatedReads posts={related} />
      <NextRead post={next} reduced={reduced} />

      {blogId && (
        <section id="comments-section" className="bx-comments" aria-label="Yorumlar">
          <SplitTitle as="h2" text="Yorumlar" className="bx-comments__title" reduced={reduced} inView />
          <CommentSection blogId={blogId} />
        </section>
      )}

      <ReaderDock
        show={telemetry.showDock}
        likes={fmtNumber(likes)}
        isLiked={isLiked}
        isLiking={isLiking}
        isBookmarked={isBookmarked}
        onLike={handleLikeWithHaptic}
        onShare={() => setShareOpen(true)}
        onToggleBookmark={handleToggleBookmark}
        onOpenMobileSheet={(initialTab) => { setMobileSheetTab(initialTab); setMobileSheetOpen(true); }}
        progress={telemetry.progress}
        onComments={() => {
          const el = document.getElementById("comments-section");
          if (el) window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - 90, behavior: "smooth" });
        }}
      />

      <MobileReaderSheet
        open={mobileSheetOpen}
        tab={mobileSheetTab}
        setTab={setMobileSheetTab}
        onClose={() => setMobileSheetOpen(false)}
        headings={headings}
        activeId={activeId}
        reader={reader}
        speech={speech}
        isBookmarked={isBookmarked}
        onToggleBookmark={handleToggleBookmark}
        onOpenNotes={() => setNotesOpen(true)}
        onOpenSearch={() => setSearchOpen(true)}
        onOpenShare={() => setShareOpen(true)}
        onOpenShortcuts={() => setShortcutsOpen(true)}
      />

      <NotesModal open={notesOpen} notesApi={notesApi} onClose={() => setNotesOpen(false)} />
      <ShareCitationModal open={shareOpen} post={post} onClose={() => setShareOpen(false)} />
      <ReaderShortcutsModal open={shortcutsOpen} onClose={() => setShortcutsOpen(false)} />
      <ArticleLightbox image={lightboxImg} onClose={() => setLightboxImg(null)} />
      <NewsletterModal isOpen={newsletter} onClose={() => setNewsletter(false)} />
    </main>
  );
};

export default BlogDetailPage;
