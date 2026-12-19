import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { AnimatePresence, LayoutGroup, motion, useReducedMotion } from "framer-motion";
import { Bookmark, Dices } from "lucide-react";
import { useTheme } from "@core";
import { usePalette } from "@shared/editorial/usePalette.js";
import { useLenis } from "@shared/editorial/useLenis.js";
import { useEditorialBody } from "@shared/editorial/useEditorialBody.js";
import { EASE_OUT } from "@shared/editorial/motionTokens.js";
import EditorialNav from "@shared/editorial/EditorialNav.jsx";
import { SplitTitle } from "@features/blog/editorial/parts.jsx";
import "@shared/editorial/editorial.css";
import { useResourcesData, useResourceUpvotes } from "../editorial/useResourcesData.js";
import { useReadingList } from "../editorial/useReadingList.js";
import {
  facetsOf,
  filterResources,
  fmtNumber,
  SORT_OPTIONS,
  totalsOf,
} from "../editorial/resource.js";
import { ResourceAmbience } from "../editorial/parts.jsx";
import {
  BookshelfHero,
  IndexCard,
  LuckyDrawModal,
  ReadingListDrawer,
} from "../editorial/shelfParts.jsx";
import "../editorial/resources-editorial.css";

/**
 * ResourcesPage — "Kütüphane":
 *   Archival Masthead (dot-matrix paper, 4 live totals, Lucky Draw + Reading List pills)
 *   → 3D Interactive Bedside Bookshelf (standing spines pull forward & tint page palette)
 *   → Katalog Çekmecesi: type tabs, collection/price/difficulty/status/tag facets,
 *     sort selector, search, punched archival IndexCards with bookmark & upvote
 *   → Modals: LuckyDrawModal ("Şansına Fiş Çek") + ReadingListDrawer ("Okuma Listem").
 */
const ResourcesPage = () => {
  useLenis();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { theme, toggleTheme } = useTheme();
  const reduced = !!useReducedMotion();
  const { resources, status, retry } = useResourcesData();
  const upvotes = useResourceUpvotes();
  const readingList = useReadingList();

  const [type, setType] = useState(() => searchParams.get("type") || "all");
  const [collection, setCollection] = useState(() => searchParams.get("collection") || "");
  const [tag, setTag] = useState(() => searchParams.get("tag") || "");
  const [difficulty, setDifficulty] = useState("");
  const [priceModel, setPriceModel] = useState("");
  const [curationStatus, setCurationStatus] = useState("");
  const [language, setLanguage] = useState("");
  const [essentialOnly, setEssentialOnly] = useState(() => searchParams.get("essential") === "1");
  const [term, setTerm] = useState("");
  const [sortBy, setSortBy] = useState("curated");

  const [shelfActiveId, setShelfActiveId] = useState(null);
  const [hovered, setHovered] = useState(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [luckyResource, setLuckyResource] = useState(null);

  useEffect(() => {
    const paramTag = searchParams.get("tag");
    const paramType = searchParams.get("type");
    if (paramTag) setTag(paramTag);
    if (paramType) setType(paramType);
  }, [searchParams]);

  useEffect(() => {
    document.title = "Kaynaklar — Nuh Demir";
  }, []);

  const release = useRef(0);
  const hover = useCallback((r) => {
    clearTimeout(release.current);
    if (r) {
      setHovered(r);
      return;
    }
    release.current = setTimeout(() => setHovered(null), 180);
  }, []);
  useEffect(() => () => clearTimeout(release.current), []);

  const shelfItems = useMemo(() => {
    const f = resources.filter((r) => r.featured);
    return (f.length >= 4 ? f : resources).slice(0, 9);
  }, [resources]);

  const activeShelfResource = useMemo(
    () => shelfItems.find((r) => r.id === shelfActiveId) || shelfItems[0] || null,
    [shelfItems, shelfActiveId],
  );

  const facets = useMemo(() => facetsOf(resources), [resources]);
  const totals = useMemo(() => totalsOf(resources), [resources]);
  const visible = useMemo(
    () =>
      filterResources(resources, {
        type,
        collection,
        tag,
        difficulty,
        priceModel,
        status: curationStatus,
        language,
        essentialOnly,
        term,
        sortBy,
      }),
    [resources, type, collection, tag, difficulty, priceModel, curationStatus, language, essentialOnly, term, sortBy],
  );

  const focus = hovered || activeShelfResource || resources[0];
  const palette = usePalette(focus?.cover);
  useEditorialBody({ ...palette, dark: theme === "dark" });
  const vars = {
    "--rx-accent": palette.accent,
    "--rx-deep": palette.deep,
    "--rx-soft": palette.soft,
  };

  const types = useMemo(
    () => [{ id: "all", label: "Tümü", count: resources.length }, ...facets.types],
    [resources.length, facets.types],
  );

  const hasFilters =
    type !== "all" ||
    essentialOnly ||
    Boolean(collection || tag || difficulty || priceModel || curationStatus || language || term);

  const clearFilters = useCallback(() => {
    setType("all");
    setCollection("");
    setTag("");
    setDifficulty("");
    setPriceModel("");
    setCurationStatus("");
    setLanguage("");
    setEssentialOnly(false);
    setTerm("");
    if (searchParams.toString()) setSearchParams({}, { replace: true });
  }, [searchParams, setSearchParams]);

  const openResource = useCallback(
    (resource) => {
      if (resource?.slug) navigate(`/kaynaklar/${resource.slug}`);
    },
    [navigate],
  );

  const drawLucky = useCallback(() => {
    const pool = visible.length > 0 ? visible : resources;
    if (!pool.length) return;
    if (pool.length === 1) {
      setLuckyResource(pool[0]);
      return;
    }
    const candidates = luckyResource
      ? pool.filter((item) => item.id !== luckyResource.id)
      : pool;
    const picked = candidates[Math.floor(Math.random() * candidates.length)];
    setLuckyResource(picked);
  }, [visible, resources, luckyResource]);

  const handleTagClick = useCallback((clickedTag) => {
    setTag((cur) => (cur === clickedTag ? "" : clickedTag));
  }, []);

  return (
    <main className="rx rx-list" style={vars} id="resources">
      <ResourceAmbience artUrl={focus?.cover} />
      <EditorialNav night={theme === "dark"} onToggleTheme={toggleTheme} reduced={reduced} variant="page" />

      {/* ── Archival Masthead ────────────────────────────────────────── */}
      <header className="rx-mast">
        <div className="rx-mast__top">
          <span className="ed-eyebrow">Nuh Demir — Kişisel Kütüphane</span>
          <span className="ed-eyebrow">ARŞİV · KTP / VDO / MKL / KRS / ARC</span>
        </div>
        <motion.span
          className="rx-rule"
          initial={{ scaleX: 0 }}
          animate={{ scaleX: 1 }}
          transition={{ duration: 1.25, ease: EASE_OUT }}
        />
        <div className="rx-mast__titlewrap">
          <SplitTitle text="Kaynaklar" className="rx-mast__title" reduced={reduced} delay={0.12} />
          <motion.sup
            className="rx-mast__count"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.85, duration: 0.75, ease: EASE_OUT }}
          >
            ({String(totals.count).padStart(2, "0")})
          </motion.sup>
        </div>
        <motion.span
          className="rx-rule"
          initial={{ scaleX: 0 }}
          animate={{ scaleX: 1 }}
          transition={{ duration: 1.25, ease: EASE_OUT, delay: 0.18 }}
        />

        <motion.dl
          className="rx-mast__facts"
          initial="hide"
          animate="show"
          transition={{ staggerChildren: 0.07, delayChildren: 0.5 }}
        >
          {[
            ["Arşivde", totals.count],
            ["Format", totals.types],
            ["Faydalı Oy", fmtNumber(totals.upvotes)],
            ["Listemde", readingList.count],
          ].map(([k, v]) => (
            <motion.div
              key={k}
              variants={{ hide: { opacity: 0, y: 12 }, show: { opacity: 1, y: 0 } }}
              transition={{ duration: 0.75, ease: EASE_OUT }}
            >
              <dt className="ed-eyebrow">{k}</dt>
              <dd>{v}</dd>
            </motion.div>
          ))}
        </motion.dl>

        <motion.p
          className="rx-mast__lede"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.85, duration: 0.9 }}
        >
          Yazılım mimarisi, temiz kod ve ürün tasarımı üzerine okuyup, izleyip gerçekten etkilendiğim seçkin kaynaklar. Rafı gez, şansına bir fiş çek ya da kendi okuma listeni oluştur.
        </motion.p>

        {resources.length > 0 && (
          <motion.div
            className="rx-mast__actions"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 1, duration: 0.8, ease: EASE_OUT }}
          >
            <button type="button" className="rx-pill is-primary" onClick={drawLucky}>
              <Dices size={15} aria-hidden="true" />
              <span>Şansına Bir Fiş Çek</span>
            </button>
            <button
              type="button"
              className={`rx-pill ${readingList.count > 0 ? "is-on" : ""}`}
              onClick={() => setDrawerOpen(true)}
            >
              <Bookmark size={14} fill={readingList.count > 0 ? "currentColor" : "none"} />
              <span>Okuma Listem</span>
              <small>{readingList.count}</small>
            </button>
          </motion.div>
        )}
      </header>

      {/* ── Status states ────────────────────────────────────────────── */}
      {status === "loading" && (
        <div className="rx-loading" role="status">
          <span className="rx-loading__spines" aria-hidden="true">
            <i />
            <i />
            <i />
            <i />
          </span>
          Kütüphane rafları diziliyor…
        </div>
      )}
      {status === "empty" && <p className="rx-empty">Henüz eklenmiş kaynak yok.</p>}
      {status === "error" && (
        <p className="rx-empty" role="alert">
          Kaynaklara şu an ulaşılamıyor (sunucu bağlantısı kurulamadı).{" "}
          <button type="button" className="rx-link" onClick={retry}>
            Tekrar dene
          </button>
        </p>
      )}

      {/* ── Signature 3D Interactive Bedside Bookshelf ───────────────── */}
      {shelfItems.length > 0 && (
        <BookshelfHero
          resources={shelfItems}
          activeId={activeShelfResource?.id}
          onSelect={(item) => setShelfActiveId(item.id)}
          onOpen={openResource}
          isSaved={readingList.isSaved}
          onToggleSave={readingList.toggleSave}
          isUpvoted={upvotes.isUpvoted}
          onToggleUpvote={upvotes.toggle}
          onExternalClick={upvotes.recordClick}
          reduced={reduced}
        />
      )}

      {/* ── Katalog Çekmecesi (Filterable Archival Index Cards) ──────── */}
      {resources.length > 0 && (
        <section className="rx-catalog" aria-label="Tüm katalog fişleri">
          <div className="rx-catalog__head">
            <div>
              <span className="ed-eyebrow">Arşiv Çekmecesi</span>
              <SplitTitle as="h2" text="Katalog Fişleri" className="rx-catalog__title" reduced={reduced} inView />
            </div>
            <span className="rx-catalog__count">
              {String(visible.length).padStart(2, "0")} / {String(resources.length).padStart(2, "0")}
            </span>
          </div>

          <div className="rx-filter">
            <LayoutGroup id="rx-types">
              <div className="rx-filter__types" role="tablist" aria-label="Kaynak türü">
                {types.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    role="tab"
                    aria-selected={type === t.id}
                    className={`rx-type ${type === t.id ? "is-on" : ""}`}
                    onClick={() => setType(t.id)}
                  >
                    {t.label}
                    <sup>{t.count}</sup>
                    {type === t.id && (
                      <motion.span
                        layoutId="rx-type-line"
                        className="rx-type__line"
                        transition={{ type: "spring", stiffness: 380, damping: 32 }}
                      />
                    )}
                  </button>
                ))}
              </div>
            </LayoutGroup>

            <div className="rx-filter__controls">
              <label className="rx-search">
                <span className="ed-eyebrow">Ara</span>
                <input
                  type="search"
                  value={term}
                  onChange={(e) => setTerm(e.target.value)}
                  placeholder="kitap, yazar, konu…"
                />
              </label>

              <label className="rx-sort">
                <span className="sr-only">Sıralama</span>
                <select value={sortBy} onChange={(e) => setSortBy(e.target.value)}>
                  {SORT_OPTIONS.map((o) => (
                    <option key={o.id} value={o.id}>
                      {o.label}
                    </option>
                  ))}
                </select>
              </label>
            </div>
          </div>

          {/* Secondary facet chips: essential, collections, price, difficulty, status, language, tags */}
          {(facets.essentialCount > 0 ||
            facets.collections.length > 0 ||
            facets.priceModels.length > 0 ||
            facets.difficulties.length > 1 ||
            facets.statuses.length > 0 ||
            facets.languages.length > 1 ||
            facets.tags.length > 0) && (
            <div className="rx-chips" aria-label="Gelişmiş filtreler">
              {facets.essentialCount > 0 && (
                <button
                  type="button"
                  className={`rx-chip rx-chip--gold ${essentialOnly ? "is-on" : ""}`}
                  aria-pressed={essentialOnly}
                  onClick={() => setEssentialOnly((v) => !v)}
                >
                  ★ Altın Raf
                  <sup>{facets.essentialCount}</sup>
                </button>
              )}

              {facets.collections.map((c) => (
                <button
                  key={`col-${c.id}`}
                  type="button"
                  className={`rx-chip rx-chip--col ${collection === c.id ? "is-on" : ""}`}
                  aria-pressed={collection === c.id}
                  onClick={() => setCollection((cur) => (cur === c.id ? "" : c.id))}
                >
                  {c.label}
                  <sup>{c.count}</sup>
                </button>
              ))}

              {facets.priceModels.map((p) => (
                <button
                  key={`price-${p.id}`}
                  type="button"
                  className={`rx-chip rx-chip--subtle ${priceModel === p.id ? "is-on" : ""}`}
                  aria-pressed={priceModel === p.id}
                  onClick={() => setPriceModel((cur) => (cur === p.id ? "" : p.id))}
                >
                  {p.label}
                  <sup>{p.count}</sup>
                </button>
              ))}

              {facets.statuses.map((s) => (
                <button
                  key={`status-${s.id}`}
                  type="button"
                  className={`rx-chip rx-chip--subtle ${curationStatus === s.id ? "is-on" : ""}`}
                  aria-pressed={curationStatus === s.id}
                  onClick={() => setCurationStatus((cur) => (cur === s.id ? "" : s.id))}
                >
                  {s.label}
                  <sup>{s.count}</sup>
                </button>
              ))}

              {facets.difficulties.length > 1 &&
                facets.difficulties.map((d) => (
                  <button
                    key={`diff-${d.id}`}
                    type="button"
                    className={`rx-chip rx-chip--subtle ${difficulty === d.id ? "is-on" : ""}`}
                    aria-pressed={difficulty === d.id}
                    onClick={() => setDifficulty((cur) => (cur === d.id ? "" : d.id))}
                  >
                    {d.label}
                    <sup>{d.count}</sup>
                  </button>
                ))}

              {facets.languages.length > 1 &&
                facets.languages.map((l) => (
                  <button
                    key={`lang-${l.id}`}
                    type="button"
                    className={`rx-chip rx-chip--subtle ${language === l.id ? "is-on" : ""}`}
                    aria-pressed={language === l.id}
                    onClick={() => setLanguage((cur) => (cur === l.id ? "" : l.id))}
                    title={l.fullLabel}
                  >
                    {l.label}
                    <sup>{l.count}</sup>
                  </button>
                ))}

              {facets.tags.length > 0 && (
                <>
                  <span className="rx-chips__sep" aria-hidden="true" />
                  {facets.tags.map((t) => (
                    <button
                      key={`tag-${t.id}`}
                      type="button"
                      className={`rx-chip ${tag === t.id ? "is-on" : ""}`}
                      aria-pressed={tag === t.id}
                      onClick={() => handleTagClick(t.id)}
                    >
                      #{t.label}
                      <sup>{t.count}</sup>
                    </button>
                  ))}
                </>
              )}

              {hasFilters && (
                <button type="button" className="rx-link" onClick={clearFilters}>
                  Filtreleri temizle
                </button>
              )}
            </div>
          )}

          {/* Archival Index Card Grid */}
          <ol className="rx-icards">
            <AnimatePresence mode="popLayout" initial={false}>
              {visible.map((r, i) => (
                <IndexCard
                  key={r.id}
                  resource={r}
                  index={i}
                  onOpen={openResource}
                  onHover={hover}
                  onTagClick={handleTagClick}
                  isSaved={readingList.isSaved}
                  onToggleSave={readingList.toggleSave}
                  isUpvoted={upvotes.isUpvoted}
                  onToggleUpvote={upvotes.toggle}
                  onExternalClick={upvotes.recordClick}
                  reduced={reduced}
                />
              ))}
            </AnimatePresence>
          </ol>

          {visible.length === 0 && (
            <p className="rx-empty">
              Bu filtreyle eşleşen katalog fişi yok.{" "}
              <button type="button" className="rx-link" onClick={clearFilters}>
                Tüm rafları göster
              </button>
            </p>
          )}
        </section>
      )}

      {/* ── Suggestion Callout ────────────────────────────────────────── */}
      <section className="rx-call" aria-label="Kaynak öner">
        <span className="rx-rule" />
        <span className="ed-eyebrow">Bu rafta mutlaka olmalı dediğin bir kitap, video ya da araç mı var?</span>
        <Link to="/iletisim?konu=kaynak" className="rx-call__link">
          <SplitTitle as="span" text="Kaynak öner" className="rx-call__title" reduced={reduced} inView />
          <span className="rx-call__arrow" aria-hidden="true">→</span>
        </Link>
      </section>

      {/* Floating Reading Shelf launcher when items are saved */}
      <AnimatePresence>
        {readingList.count > 0 && !drawerOpen && (
          <motion.button
            type="button"
            className="rx-float-shelf"
            onClick={() => setDrawerOpen(true)}
            initial={{ opacity: 0, y: 24, scale: 0.9 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 24, scale: 0.9 }}
            transition={{ type: "spring", stiffness: 360, damping: 28 }}
            aria-label={`Okuma listemi aç (${readingList.count} kayıtlı)`}
          >
            <Bookmark size={15} fill="currentColor" aria-hidden="true" />
            <span>Okuma Listem</span>
            <b>{readingList.count}</b>
          </motion.button>
        )}
      </AnimatePresence>

      {/* Modals & Drawers */}
      <LuckyDrawModal
        isOpen={Boolean(luckyResource)}
        resource={luckyResource}
        poolSize={visible.length || resources.length}
        onDrawAgain={drawLucky}
        onClose={() => setLuckyResource(null)}
        onOpenResource={openResource}
        isSaved={readingList.isSaved}
        onToggleSave={readingList.toggleSave}
        onExternalClick={upvotes.recordClick}
        reduced={reduced}
      />

      <ReadingListDrawer
        isOpen={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        resources={resources}
        readingList={readingList}
        onOpenResource={openResource}
        onExternalClick={upvotes.recordClick}
        reduced={reduced}
      />
    </main>
  );
};

export default ResourcesPage;
