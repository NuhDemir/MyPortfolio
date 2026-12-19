import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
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
import { formatToLocaleDate } from "../utils/blogFormatters.js";
import { usePosts } from "../editorial/usePosts.js";
import { fmtNumber, isPublished, nextOf, standfirstOf, toPost } from "../editorial/post.js";
import { FinishStamp, ReaderControls, ReaderDock } from "../editorial/reader.jsx";
import { useArticleEnhancements, useReaderPrefs, useTimeLeft } from "../editorial/useReader.js";
import { BlogAmbience, CreditsTable, ProofMarks, SplitTitle } from "../editorial/parts.jsx";
import { CoverReveal, EditorialTOC, NextRead, ReadingLine } from "../editorial/detailParts.jsx";
import "./styles/blog-detail.css";
import "../editorial/blog-editorial.css";
import "../editorial/blog-reader.css";

/** Empty / missing / draft states share one editorial frame. */
const Notice = ({ title, text, loading, nav }) => (
  <main className="bx bx-detail bx-notice">
    <BlogAmbience />
    {nav}
    <div className="bx-notice__inner">
      {loading ? <span className="bx-loading__photo"><Polaroid tilt={-6} /></span> : null}
      <h1 className="bx-notice__title">{title}</h1>
      {text && <p>{text}</p>}
      {!loading && <Link to="/blog" className="bx-cta">Yazılara dön</Link>}
    </div>
  </main>
);

/**
 * BlogDetailPage — one post as a printed proof: registration marks, a giant
 * title, credits between hairlines, the cover developing like an instant
 * photo, a numbered table of contents beside an editorial column, then the
 * next post as a taped polaroid and the conversation.
 */
const BlogDetailPage = () => {
  useLenis();
  const { theme, toggleTheme } = useTheme();
  const reduced = !!useReducedMotion();
  const { slug } = useParams();
  const { blog, loading } = useBlogDetail(slug);
  const { posts } = usePosts();
  const post = useMemo(() => (blog ? toPost(blog) : null), [blog]);
  const blogId = blog?._id || blog?.id;
  const { likes, isLiked, isLiking, handleLike } = useLikeBlog(blogId, blog?.likes || 0);
  const [newsletter, setNewsletter] = useState(false);
  const [askedOnce, setAskedOnce] = useState(false);
  const [copied, setCopied] = useState(false);

  const contentRef = useRef(null);
  const { headings, activeId } = useTableOfContents(contentRef, blog?.content);
  const selection = useHighlightShare(contentRef);
  const palette = usePalette(post?.cover);
  useEditorialBody({ ...palette, dark: theme === "dark" });
  const next = useMemo(() => (post ? nextOf(posts, post.id) : null), [posts, post]);
  const reader = useReaderPrefs();
  const { left, progress } = useTimeLeft(contentRef, post?.readingTime || 1);
  useArticleEnhancements(contentRef, blog?.content, { reduced });
  const finishAt = useMemo(() => {
    if (!post?.readingTime) return "";
    const d = new Date(Date.now() + post.readingTime * 60000);
    return d.toLocaleTimeString("tr-TR", { hour: "2-digit", minute: "2-digit" });
  }, [post?.readingTime]);

  useEffect(() => {
    if (post?.title) document.title = `${post.title} — Nuh Demir`;
  }, [post?.title]);

  // Offer the newsletter once, after most of the article has been read.
  useEffect(() => {
    if (askedOnce) return undefined;
    const onScroll = () => {
      const max = document.documentElement.scrollHeight - window.innerHeight;
      if (max > 0 && window.scrollY / max > 0.8) { setNewsletter(true); setAskedOnce(true); }
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, [askedOnce]);

  const share = async () => {
    const data = { title: post?.title, url: window.location.href };
    try {
      if (navigator.share) { await navigator.share(data); return; }
      await navigator.clipboard.writeText(data.url);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch { /* dismissed */ }
  };

  const nav = <EditorialNav night={theme === "dark"} onToggleTheme={toggleTheme} reduced={reduced} variant="page" />;
  if (loading && !blog) return <Notice nav={nav} loading title="Yazı açılıyor…" />;
  if (!blog) return <Notice nav={nav} title="Yazı bulunamadı" text="Aradığın içerik silinmiş ya da yayından kaldırılmış olabilir." />;
  if (!isPublished(blog)) return <Notice nav={nav} title="Henüz yayında değil" text="Bu yazı taslak halinde; yayımlandığında burada olacak." />;

  const updated = blog.updatedAt ? formatToLocaleDate(blog.updatedAt) : null;
  const vars = { "--bx-accent": palette.accent, "--bx-deep": palette.deep, "--bx-soft": palette.soft };

  return (
    <main className={`bx bx-detail bx-size-${reader.size} ${reader.focus ? "is-focus" : ""}`} style={vars}>
      <ReadingLine />
      <BlogAmbience artUrl={post.cover} dim />
      <EditorialNav night={theme === "dark"} onToggleTheme={toggleTheme} reduced={reduced} variant="page" />
      <HighlightShare selection={selection} />

      {/* ── Hero ─────────────────────────────────────────────────────── */}
      <header className="bx-hero">
        <ProofMarks />
        <motion.div className="bx-hero__top" initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.7, ease: EASE_OUT }}>
          <Link to="/blog" className="bx-back"><span aria-hidden="true">←</span> Yazılar</Link>
          <span className="ed-eyebrow">{post.category} · {post.dateLabel}{post.readingTime ? ` · ${post.readingTime} dk okuma` : ""}</span>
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
            ["Okunma", post.views ? fmtNumber(post.views) : ""],
            ["Beğeni", fmtNumber(likes)],
          ]}
        />

        <motion.div className="bx-hero__actions" initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.9, ease: EASE_OUT, delay: 0.8 }}>
          <button type="button" className={`bx-cta ${isLiked ? "is-on" : ""}`} onClick={handleLike} disabled={isLiked || isLiking} aria-pressed={isLiked}>
            {isLiked ? "Beğenildi" : "Beğen"} <sup>{fmtNumber(likes)}</sup>
          </button>
          <button type="button" className="bx-cta" onClick={share}>
            <AnimatePresence mode="wait" initial={false}>
              <motion.span key={copied ? "c" : "s"} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.2 }}>
                {copied ? "Kopyalandı" : "Paylaş"}
              </motion.span>
            </AnimatePresence>
          </button>
          <button type="button" className="bx-cta" onClick={() => setNewsletter(true)}>Bülten</button>
        </motion.div>
      </header>

      {post.cover && <CoverReveal src={post.cover} alt={post.title} reduced={reduced} />}

      {/* ── Body ─────────────────────────────────────────────────────── */}
      <motion.p
        className="bx-lede"
        initial={{ opacity: 0, y: 20 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true }}
        transition={{ duration: 1, ease: EASE_OUT }}
      >
        {standfirstOf(blog, 280)}
      </motion.p>

      <div className="bx-body">
        <aside className="bx-side">
          <EditorialTOC headings={headings} activeId={activeId} />
          <ReaderControls size={reader.size} setSize={reader.setSize} focus={reader.focus} toggleFocus={reader.toggleFocus} left={left} progress={progress} />
        </aside>
        <article className="bx-article" ref={contentRef}>
          <BlogContentRenderer content={blog.content || ""} />
          <FinishStamp reduced={reduced} />
          {post.tags.length > 0 && (
            <footer className="bx-tags">
              <span className="ed-eyebrow">Etiketler</span>
              <ul>{post.tags.map((t) => <li key={t}>{t}</li>)}</ul>
            </footer>
          )}
        </article>
      </div>

      <NextRead post={next} reduced={reduced} />

      {blogId && (
        <section id="comments-section" className="bx-comments" aria-label="Yorumlar">
          <SplitTitle as="h2" text="Yorumlar" className="bx-comments__title" reduced={reduced} inView />
          <CommentSection blogId={blogId} />
        </section>
      )}

      <ReaderDock
        likes={fmtNumber(likes)}
        isLiked={isLiked}
        isLiking={isLiking}
        onLike={handleLike}
        onShare={share}
        copied={copied}
        progress={progress}
        onComments={() => {
          const el = document.getElementById("comments-section");
          if (el) window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - 90, behavior: "smooth" });
        }}
      />
      <NewsletterModal isOpen={newsletter} onClose={() => setNewsletter(false)} />
    </main>
  );
};

export default BlogDetailPage;
