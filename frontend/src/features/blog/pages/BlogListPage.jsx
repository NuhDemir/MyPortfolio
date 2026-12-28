import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
 
import { AnimatePresence, LayoutGroup, motion, useReducedMotion } from "motion/react";
import { Bookmark, Sparkles } from "lucide-react";
import { usePalette } from "@shared/editorial/usePalette.js";
import { useLenis } from "@shared/editorial/useLenis.js";
import { EASE_OUT } from "@shared/editorial/motionTokens.js";
import "@shared/editorial/editorial.css";
import EditorialNav from "@shared/editorial/EditorialNav.jsx";
import { useEditorialBody } from "@shared/editorial/useEditorialBody.js";
import "../editorial/blog-portals.css";
import { useTheme } from "@core";
import { usePosts } from "../editorial/usePosts.js";
import { categoriesOf, filterPosts, fmtNumber, readBookmarks, totalReading } from "../editorial/post.js";
import { BlogAmbience, CreditsTable, ProofMarks, SplitTitle } from "../editorial/parts.jsx";
import { CursorPolaroid, Polaroid, PolaroidStack } from "../editorial/Polaroid.jsx";
import { NewsletterModal } from "../components/Newsletter/NewsletterModal.jsx";
import "../editorial/blog-editorial.css";

const PAGE = 8;

const SORT_MODES = [
  { id: "newest", label: "En Yeni" },
  { id: "views", label: "En Çok Okunan" },
  { id: "likes", label: "En Çok Beğenilen" },
  { id: "interactive", label: "En İnteraktif" },
  { id: "readingTime", label: "Kısa Okuma" },
];

const useFinePointer = () => {
  const [fine, setFine] = useState(() => typeof window !== "undefined" && window.matchMedia("(hover: hover) and (pointer: fine)").matches);
  useEffect(() => {
    const mq = window.matchMedia("(hover: hover) and (pointer: fine)");
    const on = () => setFine(mq.matches);
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, []);
  return fine;
};

/** One line of the index: number · title · interactive richness · facts. */
const PostRow = ({ post, index, isSaved, onHover, reduced }) => (
  <motion.li
    layout={!reduced}
    className="bx-rows__item"
    initial={{ opacity: 0, y: reduced ? 0 : 32 }}
    animate={{ opacity: 1, y: 0 }}
    exit={{ opacity: 0, transition: { duration: 0.2 } }}
    transition={{ duration: 0.72, ease: EASE_OUT, delay: reduced ? 0 : Math.min(index, 8) * 0.045 }}
  >
    <Link
      to={`/blog/${post.slug}`}
      className="bx-row"
      onPointerEnter={() => onHover(post)}
      onPointerLeave={() => onHover(null)}
      onFocus={() => onHover(post)}
      onBlur={() => onHover(null)}
    >
      <motion.span
        className="ed-rule"
        aria-hidden="true"
        initial={{ scaleX: reduced ? 1 : 0 }}
        whileInView={{ scaleX: 1 }}
        viewport={{ once: true }}
        transition={{ duration: 1.1, ease: EASE_OUT }}
      />
      <span className="bx-row__num">{String(index + 1).padStart(2, "0")}</span>
      <span className="bx-row__thumb" aria-hidden="true">
        <Polaroid src={post.cover} tilt={index % 2 ? 4 : -4} reduced={reduced} develop={false} />
      </span>
      <span className="bx-row__title">
        {post.title}
        {post.interactiveCount > 0 && (
          <em className="bx-row__rich" title={post.interactiveLabels.join(" · ")}>
            <Sparkles size={11} /> {post.interactiveCount} blok
          </em>
        )}
        {isSaved && (
          <em className="bx-row__saved" title="Yer imlerinde kayıtlı">
            <Bookmark size={11} fill="currentColor" />
          </em>
        )}
      </span>
      <span className="bx-row__facts">
        <span className="bx-row__cat">{post.category}</span>
        <span>{post.readingTime ? `${post.readingTime} dk` : ""}</span>
        <span>{post.dateLabel}</span>
      </span>
      <span className="bx-row__arrow" aria-hidden="true">→</span>
    </Link>
  </motion.li>
);

const BlogListPage = () => {
  useLenis();
  const { theme, toggleTheme } = useTheme();
  const reduced = !!useReducedMotion();
  const fine = useFinePointer();
  const { posts, status } = usePosts();
  const [category, setCategory] = useState("tümü");
  const [term, setTerm] = useState("");
  const [sortBy, setSortBy] = useState("newest");
  const [onlySaved, setOnlySaved] = useState(false);
  const [savedSlugs] = useState(() => readBookmarks());
  const [hovered, setHovered] = useState(null);

  const releaseRef = useRef(null);
  const hover = useCallback((post) => {
    clearTimeout(releaseRef.current);
    if (post) { setHovered(post); return; }
    releaseRef.current = setTimeout(() => setHovered(null), 160);
  }, []);
  useEffect(() => () => clearTimeout(releaseRef.current), []);
  const [limit, setLimit] = useState(PAGE);
  const [newsletter, setNewsletter] = useState(false);

  useEffect(() => { document.title = "Yazılar — Nuh Demir"; }, []);
  useEffect(() => { setLimit(PAGE); }, [category, term, onlySaved, sortBy]);

  const featured = posts[0] || null;
  const categories = useMemo(() => categoriesOf(posts), [posts]);
  const filtered = useMemo(
    () => filterPosts(posts, { category, term, onlySaved, savedSlugs, sortBy }),
    [posts, category, term, onlySaved, savedSlugs, sortBy],
  );
  const visible = filtered.slice(0, limit);
  const palette = usePalette(hovered?.cover || featured?.cover);
  useEditorialBody({ ...palette, dark: theme === "dark" });
  const lastDate = featured?.dateLabel;
  const totalInteractive = useMemo(() => posts.reduce((s, p) => s + (p.interactiveCount || 0), 0), [posts]);

  const vars = { "--bx-accent": palette.accent, "--bx-deep": palette.deep, "--bx-soft": palette.soft };

  return (
    <main className="bx bx-list" style={vars} id="blog">
      <BlogAmbience artUrl={hovered?.cover || featured?.cover} />
      <EditorialNav night={theme === "dark"} onToggleTheme={toggleTheme} reduced={reduced} variant="page" />
      {fine && <CursorPolaroid post={hovered} reduced={reduced} />}

      {/* ── Masthead ─────────────────────────────────────────────────── */}
      <header className="bx-mast">
        <ProofMarks />
        <div className="bx-mast__top">
          <span className="ed-eyebrow">Nuh Demir — Defter</span>
          <span className="ed-eyebrow">Yazılım · Mimari · İnteraktif Rehberler</span>
        </div>
        <motion.span className="bx-hr" initial={{ scaleX: 0 }} animate={{ scaleX: 1 }} transition={{ duration: 1.3, ease: EASE_OUT }} />
        <div className="bx-mast__titlewrap">
          <SplitTitle text="Yazılar" className="bx-mast__title" reduced={reduced} delay={0.15} />
          <motion.sup className="bx-mast__count" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.9 }}>
            {String(posts.length).padStart(2, "0")}
          </motion.sup>
        </div>
        <motion.span className="bx-hr" initial={{ scaleX: 0 }} animate={{ scaleX: 1 }} transition={{ duration: 1.3, ease: EASE_OUT, delay: 0.2 }} />
        <motion.p
          className="bx-mast__credits"
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.9, ease: EASE_OUT, delay: 0.6 }}
        >
          <span className="ed-eyebrow">Kategoriler</span>
          {categories.slice(1).map((c) => c.id).join(", ") || "—"}
          <span className="ed-eyebrow">Toplam okuma</span>
          {totalReading(posts)} dk
          {totalInteractive > 0 && <><span className="ed-eyebrow">İnteraktif blok</span>{totalInteractive}</>}
          {lastDate && <><span className="ed-eyebrow">Son yazı</span>{lastDate}</>}
        </motion.p>
      </header>

      {status === "loading" && (
        <div className="bx-loading" role="status"><span className="bx-loading__photo"><Polaroid tilt={-6} /></span>Fotoğraflar banyo ediliyor…</div>
      )}
      {status === "empty" && <p className="bx-empty">Henüz yayınlanmış yazı yok.</p>}
      {status === "error" && (
        <p className="bx-empty" role="alert">
          Yazılara şu an ulaşılamıyor.{" "}
          <button type="button" className="bx-cta" onClick={() => window.location.reload()}>Tekrar dene</button>
        </p>
      )}

      {/* ── Featured ────────────────────────────────────────────────── */}
      {featured && (
        <section className="bx-feature" aria-labelledby="bx-feature-title">
          <div className="bx-feature__copy">
            <span className="ed-eyebrow">{featured.featured ? "Öne çıkan" : "En yeni yazı"}</span>
            <Link to={`/blog/${featured.slug}`} className="bx-feature__link">
              <SplitTitle as="h2" text={featured.title} className="bx-feature__title" reduced={reduced} inView />
            </Link>
            <motion.p
              className="bx-feature__lede"
              initial={{ opacity: 0, y: 16 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.9, ease: EASE_OUT, delay: 0.2 }}
            >
              {featured.excerpt}
            </motion.p>
            <CreditsTable
              reduced={reduced}
              rows={[
                ["Kategori", featured.category],
                ["Okuma", featured.readingTime ? `${featured.readingTime} dk` : ""],
                ["İnteraktif", featured.interactiveCount > 0 ? `${featured.interactiveCount} blok` : ""],
                ["Yayın", featured.dateLabel],
                ["Okunma", featured.views ? fmtNumber(featured.views) : ""],
              ]}
            />
            <Link to={`/blog/${featured.slug}`} className="bx-cta">Oku</Link>
          </div>
          <Link to={`/blog/${featured.slug}`} className="bx-feature__photos" aria-label={featured.title} tabIndex={-1}>
            <PolaroidStack posts={posts} reduced={reduced} />
          </Link>
        </section>
      )}

      {/* ── Index ───────────────────────────────────────────────────── */}
      {posts.length > 0 && (
        <section className="bx-index" aria-label="Tüm yazılar">
          <div className="bx-filter">
            <LayoutGroup id="bx-cats">
              <div className="bx-filter__cats" role="tablist" aria-label="Kategori">
                {categories.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    role="tab"
                    aria-selected={category === c.id && !onlySaved}
                    className={`bx-cat ${category === c.id && !onlySaved ? "is-on" : ""}`}
                    onClick={() => { setOnlySaved(false); setCategory(c.id); }}
                  >
                    {c.id}<sup>{c.count}</sup>
                    {category === c.id && !onlySaved && (
                      <motion.span layoutId="bx-cat-line" className="bx-cat__line" transition={{ type: "spring", stiffness: 380, damping: 32 }} />
                    )}
                  </button>
                ))}
                {savedSlugs.length > 0 && (
                  <button
                    type="button"
                    className={`bx-cat ${onlySaved ? "is-on" : ""}`}
                    onClick={() => setOnlySaved((v) => !v)}
                  >
                    <Bookmark size={12} fill={onlySaved ? "currentColor" : "none"} /> Kaydedilenler<sup>{savedSlugs.length}</sup>
                  </button>
                )}
              </div>
            </LayoutGroup>

            <div className="bx-filter__right">
              <select
                className="bx-sort-select"
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value)}
                aria-label="Yazıları sırala"
              >
                {SORT_MODES.map((m) => <option key={m.id} value={m.id}>{m.label}</option>)}
              </select>

              <label className="bx-search">
                <span className="ed-eyebrow">Ara</span>
                <input type="search" value={term} onChange={(e) => setTerm(e.target.value)} placeholder="başlık, etiket, blok…" />
              </label>
            </div>
          </div>

          <LayoutGroup id="bx-rows">
            <ol className={`bx-rows ${hovered ? "has-hover" : ""}`}>
              <AnimatePresence mode="popLayout" initial={false}>
                {visible.map((p, i) => (
                  <PostRow
                    key={p.id}
                    post={p}
                    index={i}
                    isSaved={savedSlugs.includes(p.slug)}
                    onHover={hover}
                    reduced={reduced}
                  />
                ))}
              </AnimatePresence>
            </ol>
          </LayoutGroup>
          {filtered.length === 0 && (
            <p className="bx-empty">
              {onlySaved ? "Kaydedilmiş yazın bulunmuyor." : `“${term}” için sonuç yok.`}
            </p>
          )}
          {filtered.length > limit && (
            <button type="button" className="bx-more" onClick={() => setLimit((l) => l + PAGE)}>
              Daha fazla <span>{filtered.length - limit}</span>
            </button>
          )}
        </section>
      )}

      {/* ── Newsletter ──────────────────────────────────────────────── */}
      <section className="bx-letter" aria-label="Bülten">
        <motion.span className="bx-hr" initial={{ scaleX: 0 }} whileInView={{ scaleX: 1 }} viewport={{ once: true }} transition={{ duration: 1.3, ease: EASE_OUT }} />
        <SplitTitle as="h2" text="Bülten" className="bx-letter__title" reduced={reduced} inView />
        <p className="bx-letter__lede">Yeni yazılar yayımlandığında tek bir e-posta. Spam yok, istediğin an çık.</p>
        <button type="button" className="bx-cta" onClick={() => setNewsletter(true)}>Abone ol</button>
      </section>

      <NewsletterModal isOpen={newsletter} onClose={() => setNewsletter(false)} />
    </main>
  );
};

export default BlogListPage;
