import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { Helmet } from "react-helmet-async";
import { useReducedMotion } from "framer-motion";
import { useTheme } from "@core";
import { usePalette } from "@shared/editorial/usePalette.js";
import { useLenis } from "@shared/editorial/useLenis.js";
import { useEditorialBody } from "@shared/editorial/useEditorialBody.js";
import EditorialNav from "@shared/editorial/EditorialNav.jsx";
import "@shared/editorial/editorial.css";
import { fetchResourceBySlug } from "../services/resourceService.js";
import {
  useResourceEngagement,
  useResourcesData,
  useResourceUpvotes,
} from "../editorial/useResourcesData.js";
import { useReadingList } from "../editorial/useReadingList.js";
import { neighboursOf, relatedOf, toResource } from "../editorial/resource.js";
import { ResourceAmbience } from "../editorial/parts.jsx";
import { ReadingListDrawer } from "../editorial/shelfParts.jsx";
import {
  AudienceFit,
  CuratorOverview,
  DossierSpread,
  HighlightsQuotes,
  KeyTakeaways,
  LibraryDock,
  NextDossierCard,
  PersonalNotes,
  RelatedShelf,
} from "../editorial/dossierParts.jsx";
import "../editorial/resources-editorial.css";

const SITE = "https://nuhdemir.dev";

const SCHEMA_TYPE = {
  kitap: "Book",
  video: "VideoObject",
  makale: "Article",
  kurs: "Course",
  arac: "SoftwareApplication",
  diger: "CreativeWork",
};

/** JSON-LD + Open Graph metadata tailored to the resource type. */
const ResourceMeta = ({ resource }) => {
  const title = `${resource.title} — Kaynaklar · Nuh Demir`;
  const description =
    resource.whyRecommend || resource.description || resource.notes || `${resource.title} (${resource.typeLabel})`;
  const url = `${SITE}/kaynaklar/${resource.slug}`;
  const schema = {
    "@context": "https://schema.org",
    "@type": SCHEMA_TYPE[resource.type] || "CreativeWork",
    name: resource.title,
    description,
    url: resource.url || url,
    ...(resource.cover && { image: resource.cover }),
    ...(resource.author && { author: { "@type": "Person", name: resource.author } }),
    ...(resource.language && { inLanguage: resource.language }),
    ...(resource.tags.length > 0 && { keywords: resource.tags.join(", ") }),
  };

  return (
    <Helmet>
      <title>{title}</title>
      <meta name="description" content={description} />
      <link rel="canonical" href={url} />
      <meta property="og:title" content={title} />
      <meta property="og:description" content={description} />
      <meta property="og:type" content="article" />
      <meta property="og:url" content={url} />
      {resource.cover && <meta property="og:image" content={resource.cover} />}
      <meta name="twitter:card" content="summary_large_image" />
      <script type="application/ld+json">{JSON.stringify(schema)}</script>
    </Helmet>
  );
};

/**
 * ResourceDetailView — Open Editorial Book/Dossier Spread:
 *   DossierSpread (3D physical book/media object + Ink Seal + title/actions)
 *   → CuratorOverview ("Neden rafımda?" ScrollWords + archival credits)
 *   → AudienceFit ("Sana göre mi?")
 *   → KeyTakeaways ("Aklımda kalanlar")
 *   → HighlightsQuotes ("Altını çizdiklerim")
 *   → PersonalNotes (Markdown + ek bağlantılar)
 *   → RelatedShelf ("Aynı raftan")
 *   → NextDossierCard + LibraryDock + ReadingListDrawer.
 * Keys: ← / → prev / next, Esc back to /kaynaklar, B bookmark, O open external link.
 */
const ResourceDetailView = ({ slug }) => {
  useLenis();
  const navigate = useNavigate();
  const { theme, toggleTheme } = useTheme();
  const reduced = !!useReducedMotion();
  const { resources, status } = useResourcesData();
  const upvotes = useResourceUpvotes();
  const readingList = useReadingList();

  const cached = useMemo(
    () => resources.find((r) => r.slug === slug || r.id === slug) || null,
    [resources, slug],
  );
  const [fetched, setFetched] = useState(null);
  const [fetching, setFetching] = useState(false);
  const [copied, setCopied] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);

  useEffect(() => {
    if (cached || status === "loading") return undefined;
    let alive = true;
    const controller = new AbortController();
    setFetching(true);
    fetchResourceBySlug(slug, { signal: controller.signal })
      .then((data) => {
        if (alive) setFetched(data ? toResource(data, 0) : null);
      })
      .finally(() => {
        if (alive) setFetching(false);
      });
    return () => {
      alive = false;
      controller.abort();
    };
  }, [cached, status, slug]);

  const resource = cached || fetched;
  const loading = !resource && (status === "loading" || fetching);
  const engagement = useResourceEngagement(resource);
  const { prev, next } = useMemo(
    () => neighboursOf(resources, resource?.slug || slug),
    [resources, resource, slug],
  );
  const related = useMemo(() => relatedOf(resources, resource, 3), [resources, resource]);

  const palette = usePalette(resource?.cover);
  useEditorialBody({ ...palette, dark: theme === "dark" });
  const vars = {
    "--rx-accent": palette.accent,
    "--rx-deep": palette.deep,
    "--rx-soft": palette.soft,
  };

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [slug]);

  const go = useCallback(
    (target) => {
      if (!target) {
        navigate("/kaynaklar");
        return;
      }
      navigate(`/kaynaklar/${target.slug}`);
    },
    [navigate],
  );

  const saved = resource ? readingList.isSaved(resource.id) : false;
  const toggleSave = useCallback(() => {
    if (resource?.id) readingList.toggleSave(resource.id);
  }, [resource?.id, readingList]);

  useEffect(() => {
    const onKey = (e) => {
      if (
        drawerOpen ||
        e.target.closest?.("input, textarea, select, [contenteditable], [role='dialog']") ||
        e.metaKey ||
        e.ctrlKey ||
        e.altKey
      ) {
        return;
      }
      if (e.key === "ArrowRight" && next) go(next);
      if (e.key === "ArrowLeft" && prev) go(prev);
      if (e.key === "Escape") go(null);
      if ((e.key === "b" || e.key === "B") && resource?.id) toggleSave();
      if ((e.key === "o" || e.key === "O") && resource?.url) {
        engagement.onExternalClick();
        window.open(resource.url, "_blank", "noopener,noreferrer");
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [drawerOpen, prev, next, go, resource, toggleSave, engagement]);

  const share = useCallback(async () => {
    const url = window.location.href;
    try {
      if (navigator.share) {
        await navigator.share({
          title: resource?.title,
          text: resource?.whyRecommend || resource?.description,
          url,
        });
      } else {
        await navigator.clipboard.writeText(url);
        setCopied(true);
        setTimeout(() => setCopied(false), 1800);
      }
    } catch {
      /* cancelled */
    }
  }, [resource]);

  if (loading) {
    return (
      <main className="rx rx-detail rx-detail--loading" style={vars}>
        <ResourceAmbience />
        <div className="rx-loading" role="status">
          <span className="rx-loading__spines" aria-hidden="true">
            <i />
            <i />
            <i />
            <i />
          </span>
          Katalog dosyası açılıyor…
        </div>
      </main>
    );
  }

  if (!resource) {
    return (
      <main className="rx rx-detail rx-detail--missing" style={vars}>
        <ResourceAmbience />
        <EditorialNav night={theme === "dark"} onToggleTheme={toggleTheme} reduced={reduced} variant="page" />
        <div className="rx-missing">
          <span className="ed-eyebrow">404 — Kütüphanede yok</span>
          <h1>Bu kaynak kaldırılmış ya da bağlantı hatalı.</h1>
          <Link to="/kaynaklar" className="rx-pill is-primary">
            Tüm kaynaklar
          </Link>
        </div>
      </main>
    );
  }

  let sectionIndex = 0;
  const nextNum = () => String(++sectionIndex).padStart(2, "0");

  return (
    <main className="rx rx-detail" style={vars}>
      <ResourceMeta resource={resource} />
      <ResourceAmbience artUrl={resource.cover} dim />
      <EditorialNav night={theme === "dark"} onToggleTheme={toggleTheme} reduced={reduced} variant="page" />

      <div className="rx-detail__body">
        <DossierSpread
          resource={resource}
          total={resources.length}
          engagement={engagement}
          isSaved={saved}
          onToggleSave={toggleSave}
          onShare={share}
          copied={copied}
          reduced={reduced}
        />

        <CuratorOverview resource={resource} engagement={engagement} reduced={reduced} />

        {(resource.audience.idealFor.length > 0 || resource.audience.skipIf.length > 0) && (
          <AudienceFit resource={resource} number={nextNum()} reduced={reduced} />
        )}

        {resource.keyTakeaways.length > 0 && (
          <KeyTakeaways resource={resource} number={nextNum()} reduced={reduced} />
        )}

        {resource.quotes.length > 0 && (
          <HighlightsQuotes resource={resource} number={nextNum()} reduced={reduced} />
        )}

        {(resource.notes || resource.links.length > 0) && (
          <PersonalNotes resource={resource} number={nextNum()} reduced={reduced} />
        )}

        {related.length > 0 && (
          <RelatedShelf
            items={related}
            number={nextNum()}
            onOpen={go}
            isSaved={readingList.isSaved}
            onToggleSave={readingList.toggleSave}
            isUpvoted={upvotes.isUpvoted}
            onToggleUpvote={upvotes.toggle}
            onExternalClick={upvotes.recordClick}
            reduced={reduced}
          />
        )}
      </div>

      <NextDossierCard next={next} onOpen={go} reduced={reduced} />

      <LibraryDock
        resource={resource}
        prev={prev}
        next={next}
        engagement={engagement}
        isSaved={saved}
        onToggleSave={toggleSave}
        onOpen={go}
        onOpenDrawer={() => setDrawerOpen(true)}
        readingCount={readingList.count}
      />

      <ReadingListDrawer
        isOpen={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        resources={resources}
        readingList={readingList}
        onOpenResource={go}
        onExternalClick={upvotes.recordClick}
        reduced={reduced}
      />
    </main>
  );
};

const ResourceDetailPage = () => {
  const { slug } = useParams();
  return <ResourceDetailView key={slug} slug={slug} />;
};

export default ResourceDetailPage;
