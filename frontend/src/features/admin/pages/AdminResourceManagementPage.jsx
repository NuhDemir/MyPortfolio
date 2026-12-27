import { useCallback, useEffect, useMemo, useRef, useState } from "react";
 
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import {
  ArrowUpRight,
  Award,
  BarChart3,
  BookOpen,
  Braces,
  Download,
  Eye,
  EyeOff,
  FolderPlus,
  Heart,
  LayoutGrid,
  Library,
  Link2,
  Loader2,
  Plus,
  Radar,
  RefreshCw,
  Search,
  ShieldAlert,
  Sparkles,
  Star,
  Table2,
  Tag,
  Trash2,
  Wand2,
  X,
} from "lucide-react";
import { ErrorMessage } from "@shared";
import { EASE_OUT } from "@shared/editorial/motionTokens.js";
import {
  computeLocalCurationScore,
  useAdminResources,
} from "../hooks/useAdminResources.js";
import { useResourceTransfer } from "../hooks/useResourceTransfer.js";
import ResourceForm from "../components/resourceManagement/ResourceForm.jsx";
import ResourceJsonPanel from "../components/resourceManagement/ResourceJsonPanel.jsx";
import ResourceAnalyticsStudio from "../components/resourceManagement/ResourceAnalyticsStudio.jsx";
import ResourceStream from "../components/resourceManagement/ResourceStream.jsx";
import ResourceInspector from "../components/resourceManagement/ResourceInspector.jsx";
import ResourceAuditTab from "../components/resourceManagement/ResourceAuditTab.jsx";
import QuickCoverModal from "../components/common/QuickCoverModal.jsx";
import MagneticWrap from "../components/nav/MagneticWrap.jsx";
import {
  fetchResourceUrlMetadata,
  updateResource,
} from "../services/resourceService.js";
import { showAdminToast } from "../utils/adminToast.js";
import { confirmLeave } from "../utils/dirtyState.js";
import { useUrlState } from "../hooks/useUrlState.js";
import SavedViews from "../components/common/SavedViews.jsx";
import { isShiftHeld, toggleInRange } from "../utils/selection.js";
import "../styles/admin-shared.css";
import "../styles/about-management.css";
import "../components/resourceManagement/ResourceManagement.css";

const MAIN_TABS = [
  { id: "studio", label: "Kütüphane Stüdyosu", Icon: Library },
  { id: "analytics", label: "26 İstatistik & Analiz", Icon: BarChart3 },
  { id: "audit", label: "Denetim & Link Sağlığı", Icon: Radar },
  { id: "json", label: "JSON & Sürümler", Icon: Braces },
];

const TYPE_TABS = [
  { id: "all", label: "Tümü" },
  { id: "kitap", label: "Kitap" },
  { id: "video", label: "Video" },
  { id: "makale", label: "Makale" },
  { id: "kurs", label: "Kurs" },
  { id: "arac", label: "Araç" },
  { id: "diger", label: "Diğer" },
];

const QUALITY_FILTERS = [
  { id: "all", label: "Kalite: Tümü" },
  { id: "featured", label: "Başucu Rafı" },
  { id: "essential", label: "Altın Raf" },
  { id: "missingCover", label: "Kapak Eksik" },
  { id: "lowCuration", label: "Kürasyon Eksik (<55)" },
  { id: "brokenLink", label: "Kırık Linkler" },
  { id: "draft", label: "Gizli / Taslak" },
];

const SORT_OPTIONS = [
  { id: "curated", label: "Küratör Önceliği" },
  { id: "views", label: "En Çok İncelenen" },
  { id: "clicks", label: "En Çok Tıklanan" },
  { id: "ctr", label: "En Yüksek CTR" },
  { id: "upvotes", label: "En Faydalı" },
  { id: "rating", label: "En Yüksek Puan" },
  { id: "curationScore", label: "Kürasyon Skoru" },
  { id: "newest", label: "En Yeni" },
];

const SPRING_TAB = { type: "spring", stiffness: 420, damping: 32, mass: 0.72 };

const isEditableTarget = (target) => {
  if (!target) return false;
  const tag = target.tagName;
  if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return true;
  return Boolean(target.isContentEditable);
};

const fmtNum = (n) => new Intl.NumberFormat("tr-TR").format(Number(n) || 0);

const AdminResourceManagementPage = () => {
  const reduced = Boolean(useReducedMotion());
  const {
    resources,
    statsData,
    loading,
    statsLoading,
    busyId,
    bulkBusy,
    checkingLinks,
    exportingCsv,
    error,
    refreshAll,
    handleQuickPatch,
    handleDelete,
    handleDuplicate,
    handleBulkAction,
    handleCheckLinks,
    handleExportCsv,
  } = useAdminResources();

  const transfer = useResourceTransfer({ onApplied: refreshAll });

  const [tab, setTab] = useUrlState("tab", "studio");
  const [viewMode, setViewMode] = useUrlState("view", "cards"); // cards | table | shelf
  const [typeFilter, setTypeFilter] = useUrlState("type", "all");
  const [collectionFilter, setCollectionFilter] = useUrlState("collection", "all");
  const [qualityFilter, setQualityFilter] = useUrlState("quality", "all");
  const [searchQuery, setSearchQuery] = useUrlState("q", "");
  const [sortBy, setSortBy] = useUrlState("sort", "curated");

  const [showForm, setShowForm] = useState(false);
  const [editData, setEditData] = useState(null);
  const [prefillData, setPrefillData] = useState(null);
  const [coverTarget, setCoverTarget] = useState(null);
  const [focusedId, setFocusedId] = useState(null);
  const [mobileInspectorOpen, setMobileInspectorOpen] = useState(false);
  const [selectedIds, setSelectedIds] = useState(() => new Set());
  const [magicUrl, setMagicUrl] = useState("");
  const [magicBusy, setMagicBusy] = useState(false);

  // Derived collections list for dropdown filter
  const collections = useMemo(() => {
    const set = new Set();
    resources.forEach((r) => {
      if (r.curation?.collection?.trim()) set.add(r.curation.collection.trim());
    });
    return [...set].sort((a, b) => a.localeCompare(b, "tr"));
  }, [resources]);

  // Filtered & sorted list
  const filteredResources = useMemo(() => {
    const q = searchQuery.trim().toLocaleLowerCase("tr");
    const list = resources.filter((r) => {
      if (typeFilter !== "all" && (r.type || "diger") !== typeFilter) return false;
      if (collectionFilter !== "all" && (r.curation?.collection || "") !== collectionFilter) {
        return false;
      }
      if (qualityFilter === "featured" && !r.isFeatured) return false;
      if (qualityFilter === "essential" && !r.curation?.isEssential) return false;
      if (qualityFilter === "missingCover" && r.coverImage?.trim()) return false;
      if (qualityFilter === "lowCuration" && computeLocalCurationScore(r) >= 55) return false;
      if (qualityFilter === "brokenLink" && r.linkHealth?.status !== "broken") return false;
      if (qualityFilter === "draft" && r.isActive !== false) return false;

      if (!q) return true;
      const hay = [
        r.title,
        r.author,
        r.slug,
        r.description,
        r.whyRecommend,
        r.curation?.verdict,
        r.curation?.collection,
        ...(r.tags || []),
      ]
        .filter(Boolean)
        .join(" ")
        .toLocaleLowerCase("tr");
      return hay.includes(q);
    });

    const copy = [...list];
    const ctrOf = (r) => {
      const v = Number(r.views) || 0;
      return v > 0 ? (Number(r.clicks) || 0) / v : 0;
    };

    if (sortBy === "views") copy.sort((a, b) => (b.views || 0) - (a.views || 0));
    else if (sortBy === "clicks") copy.sort((a, b) => (b.clicks || 0) - (a.clicks || 0));
    else if (sortBy === "ctr") copy.sort((a, b) => ctrOf(b) - ctrOf(a));
    else if (sortBy === "upvotes") copy.sort((a, b) => (b.upvotes || 0) - (a.upvotes || 0));
    else if (sortBy === "rating") copy.sort((a, b) => (b.rating || 0) - (a.rating || 0));
    else if (sortBy === "curationScore") {
      copy.sort((a, b) => computeLocalCurationScore(b) - computeLocalCurationScore(a));
    } else if (sortBy === "newest") {
      copy.sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0));
    } else {
      copy.sort(
        (a, b) =>
          Number(Boolean(b.curation?.isEssential)) - Number(Boolean(a.curation?.isEssential)) ||
          Number(Boolean(b.isFeatured)) - Number(Boolean(a.isFeatured)) ||
          (Number(b.curation?.priority) || 5) - (Number(a.curation?.priority) || 5) ||
          (b.rating || 0) - (a.rating || 0),
      );
    }

    return copy;
  }, [resources, typeFilter, collectionFilter, qualityFilter, searchQuery, sortBy]);

  // Keep focused resource valid
  useEffect(() => {
    if (!filteredResources.length) {
      setFocusedId(null);
      setMobileInspectorOpen(false);
      return;
    }
    if (!focusedId || !filteredResources.some((r) => (r._id || r.id) === focusedId)) {
      setFocusedId(filteredResources[0]._id || filteredResources[0].id);
    }
  }, [filteredResources, focusedId]);

  const focusedResource = useMemo(
    () => filteredResources.find((r) => (r._id || r.id) === focusedId) || null,
    [filteredResources, focusedId],
  );

  // Quick KPIs for top interactive bento (backed by statsData with local fallback)
  const kpis = useMemo(() => {
    const sk = statsData?.kpis;
    if (sk) return sk;
    const total = resources.length;
    const featured = resources.filter((r) => r.isFeatured).length;
    const essential = resources.filter((r) => r.curation?.isEssential).length;
    const views = resources.reduce((s, r) => s + (Number(r.views) || 0), 0);
    const clicks = resources.reduce((s, r) => s + (Number(r.clicks) || 0), 0);
    const upvotes = resources.reduce((s, r) => s + (Number(r.upvotes) || 0), 0);
    const avgScore = total
      ? Math.round(resources.reduce((s, r) => s + computeLocalCurationScore(r), 0) / total)
      : 0;
    return {
      total,
      featuredCount: featured,
      essentialCount: essential,
      curationScoreAvg: avgScore,
      totalViews: views,
      totalClicks: clicks,
      avgCtrPct: views > 0 ? Number(((clicks / views) * 100).toFixed(1)) : 0,
      totalUpvotes: upvotes,
      brokenLinksCount: resources.filter((r) => r.linkHealth?.status === "broken").length,
      healthyLinksCount: resources.filter((r) => r.linkHealth?.status === "ok").length,
    };
  }, [statsData, resources]);

  const handleNew = useCallback((prefill = null) => {
    setEditData(null);
    setPrefillData(prefill);
    setShowForm(true);
    setTab("studio");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, [setTab]);

  const handleEdit = useCallback((resource) => {
    if (!resource) return;
    setPrefillData(null);
    setEditData(resource);
    setShowForm(true);
    setMobileInspectorOpen(false);
    setTab("studio");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, [setTab]);

  const handleMagicQuickAdd = async (e) => {
    e.preventDefault();
    const url = magicUrl.trim();
    if (!url) return;
    setMagicBusy(true);
    try {
      const meta = await fetchResourceUrlMetadata(url);
      setMagicUrl("");
      handleNew({
        url: meta.url || url,
        title: meta.title || "",
        description: meta.description || "",
        author: meta.author || "",
        coverImage: meta.coverImage || "",
        type: meta.type || "makale",
        language: meta.language || "en",
        curation: meta.readingTimeMinutes ? { estimatedTime: `${meta.readingTimeMinutes} dk` } : undefined,
      });
      showAdminToast(meta.duplicate ? `Bu bağlantı zaten kayıtlı: "${meta.duplicate.title}"` : "URL bilgileri çekildi; inceleyip kaydet.", { type: meta.duplicate ? "error" : "success", durationMs: 5000 });
    } catch (err) {
      showAdminToast(err.message, { type: "error" });
    } finally {
      setMagicBusy(false);
    }
  };

  const handleSaveQuickCover = async ({ file, url, fit }) => {
    if (!coverTarget) return;
    const id = coverTarget._id || coverTarget.id;
    if (!id) throw new Error("Kaynak kimliği bulunamadı.");
    if (file) {
      const fd = new FormData();
      fd.append("coverImage", file);
      fd.append("coverImageFit", fit || "cover");
      await updateResource(id, fd);
    } else {
      await updateResource(id, { coverImage: url, coverImageFit: fit || "cover" });
    }
    showAdminToast("Kaynak kapak görseli güncellendi.", { type: "success" });
    await refreshAll();
  };

  const handleOpenJsonFor = useCallback(
    (resource) => {
      setTab("json");
      setMobileInspectorOpen(false);
      if (resource) transfer.loadOne(resource.slug || resource.id || resource._id);
    },
    [transfer, setTab],
  );

  const handleDeleteConfirm = useCallback(
    (resource) => {
      if (!resource) return;
      if (
        window.confirm(
          `"${resource.title}" kaynağını silmek istediğinize emin misiniz? Silmeden önce sürüm geçmişine yedeği alınır.`,
        )
      ) {
        handleDelete(resource._id || resource.id);
        setMobileInspectorOpen(false);
      }
    },
    [handleDelete],
  );

  const handleSelectCard = useCallback((resource) => {
    setFocusedId(resource._id || resource.id);
    if (typeof window !== "undefined" && window.innerWidth <= 1160) {
      setMobileInspectorOpen(true);
    }
  }, []);

  const selectionAnchor = useRef(null);
  const toggleSelect = useCallback((id) => {
    const anchor = selectionAnchor.current;
    const shift = isShiftHeld();
    selectionAnchor.current = id;
    setSelectedIds((prev) => toggleInRange(prev, id, filteredResources.map((r) => r._id || r.id), anchor, shift));
  }, [filteredResources]);

  const toggleSelectAll = useCallback(() => {
    setSelectedIds((prev) => {
      const allSelected =
        filteredResources.length > 0 &&
        filteredResources.every((r) => prev.has(r._id || r.id));
      if (allSelected) return new Set();
      return new Set(filteredResources.map((r) => r._id || r.id));
    });
  }, [filteredResources]);

  const runBulk = async (action) => {
    const ids = [...selectedIds];
    if (!ids.length) return;
    if (action === "delete") {
      if (!window.confirm(`Seçili ${ids.length} kaynağı silmek istediğinden emin misin? (Sürüm geçmişine yedeklenir)`)) {
        return;
      }
    }
    let payload = {};
    if (action === "setCollection") {
      const col = window.prompt("Seçili kaynakların taşınacağı koleksiyon adı:", "");
      if (col === null) return;
      payload = { collection: col.trim() };
    } else if (action === "addTag") {
      const tag = window.prompt("Seçili kaynaklara eklenecek etiket:", "");
      if (!tag?.trim()) return;
      payload = { tag: tag.trim() };
    } else if (action === "checkLinks") {
      await handleCheckLinks(ids);
      setSelectedIds(new Set());
      return;
    }
    const ok = await handleBulkAction(ids, action, payload);
    if (ok) setSelectedIds(new Set());
  };

  // Zero-friction keyboard shortcuts in Studio tab
  useEffect(() => {
    const onKeyDown = (e) => {
      if (showForm || coverTarget || isEditableTarget(e.target)) return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;

      const key = e.key.toLowerCase();
      if (key === "escape" && mobileInspectorOpen) {
        setMobileInspectorOpen(false);
        return;
      }
      if (key === "n") {
        e.preventDefault();
        handleNew();
        return;
      }
      if (tab !== "studio" || !filteredResources.length) return;

      const idx = filteredResources.findIndex((r) => (r._id || r.id) === focusedId);
      if (key === "j") {
        e.preventDefault();
        const next = filteredResources[(idx + 1) % filteredResources.length];
        if (next) setFocusedId(next._id || next.id);
      } else if (key === "k") {
        e.preventDefault();
        const prev =
          filteredResources[(idx - 1 + filteredResources.length) % filteredResources.length];
        if (prev) setFocusedId(prev._id || prev.id);
      } else if (focusedResource) {
        if (key === "e") {
          e.preventDefault();
          handleEdit(focusedResource);
        } else if (key === "c") {
          e.preventDefault();
          setCoverTarget(focusedResource);
        } else if (key === "f") {
          e.preventDefault();
          handleQuickPatch(
            focusedResource,
            { isFeatured: !focusedResource.isFeatured },
            !focusedResource.isFeatured ? "Başucu rafına eklendi." : "Başucu rafından çıkarıldı.",
          );
        } else if (key === "v") {
          e.preventDefault();
          const nextActive = focusedResource.isActive === false;
          handleQuickPatch(
            focusedResource,
            { isActive: nextActive },
            nextActive ? "Yayına alındı." : "Gizlendi.",
          );
        }
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [
    showForm,
    coverTarget,
    mobileInspectorOpen,
    tab,
    filteredResources,
    focusedId,
    focusedResource,
    handleNew,
    handleEdit,
    handleQuickPatch,
  ]);

  const auditCount =
    (statsData?.needsAttention?.brokenLinks?.length || 0) +
    (statsData?.needsAttention?.missingCover?.length || 0);

  return (
    <div className="rsx-studio">
      {/* ── Editorial Atelier Masthead ─────────────────────────────────── */}
      <motion.header
        className="rsx-hero"
        initial={reduced ? { opacity: 0 } : { opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.46, ease: EASE_OUT }}
      >
        <div className="rsx-hero__copy">
          <div className="rsx-hero__kicker">
            <span className="rsx-eyebrow">
              <Sparkles size={11} /> 03 · KÜTÜPHANE ATÖLYESİ
            </span>
            <span className={`rsx-health-pill ${(kpis.brokenLinksCount || 0) > 0 ? "is-warn" : "is-ok"}`}>
              <i aria-hidden="true" />
              {(kpis.brokenLinksCount || 0) > 0
                ? `${kpis.brokenLinksCount} kırık link`
                : `Kürasyon ort. ${kpis.curationScoreAvg ?? 0}/100`}
            </span>
          </div>

          <h1 className="rsx-hero__title">
            Kaynaklar <em>&amp; Kütüphane</em>
          </h1>
          <p className="rsx-hero__desc">
            URL&apos;den otomatik doldurma, 26 canlı istatistik, canlı link sağlık taraması,
            3D raf görünümü ve toplu kürasyon araçlarıyla kişisel kütüphaneni yönet.
          </p>
        </div>

        <div className="rsx-hero__actions">
          <a
            href="/kaynaklar"
            target="_blank"
            rel="noopener noreferrer"
            className="rsx-soft-btn"
          >
            Canlı Kütüphane <ArrowUpRight size={14} />
          </a>
          <button
            type="button"
            className="rsx-soft-btn"
            onClick={handleExportCsv}
            disabled={exportingCsv}
          >
            <Download size={14} /> {exportingCsv ? "Hazırlanıyor" : "CSV"}
          </button>
          <button
            type="button"
            className="rsx-soft-btn"
            onClick={refreshAll}
            disabled={loading}
          >
            <RefreshCw size={14} className={loading ? "rsx-spin" : ""} /> Yenile
          </button>
          <MagneticWrap strength={0.14} maxOffset={2.5}>
            <button
              type="button"
              className="rsx-soft-btn is-primary"
              onClick={() => handleNew()}
            >
              <Plus size={14.5} /> Yeni Kaynak <kbd>N</kbd>
            </button>
          </MagneticWrap>
        </div>
      </motion.header>

      {error && <ErrorMessage message={error} />}

      {/* ── Zero-Friction Magic URL Quick-Add Bar ──────────────────────── */}
      <form className="rsx-magic" onSubmit={handleMagicQuickAdd}>
        <span className="rsx-magic__ico" aria-hidden="true">
          <Wand2 size={15} />
        </span>
        <input
          type="url"
          value={magicUrl}
          onChange={(e) => setMagicUrl(e.target.value)}
          placeholder="Hızlı Ekle: Bir kitap, makale, video veya araç URL'i yapıştır — başlık, açıklama ve kapağı otomatik çekelim..."
          aria-label="URL ile hızlı kaynak ekle"
        />
        <button
          type="submit"
          className="rsx-soft-btn is-primary"
          disabled={magicBusy || !magicUrl.trim()}
        >
          {magicBusy ? <Loader2 size={13.5} className="rsx-spin" /> : <Wand2 size={13.5} />}
          <span>{magicBusy ? "Çekiliyor…" : "URL'den Doldur"}</span>
        </button>
      </form>

      {/* ── Interactive 6-Card Hero Bento Ribbon ───────────────────────── */}
      <section className="rsx-bento" aria-label="Hızlı kütüphane metrikleri">
        {[
          {
            label: "Toplam Arşiv",
            value: fmtNum(kpis.total),
            hint: `${fmtNum(kpis.activeCount ?? kpis.total)} yayında`,
            Icon: BookOpen,
            onClick: () => { setTab("studio"); setQualityFilter("all"); },
          },
          {
            label: "Başucu & Altın",
            value: `${kpis.featuredCount ?? 0} / ${kpis.essentialCount ?? 0}`,
            hint: "3D raf & olmazsa olmaz",
            Icon: Award,
            tone: "accent",
            onClick: () => { setTab("studio"); setQualityFilter("essential"); },
          },
          {
            label: "Kürasyon Kalitesi",
            value: `${kpis.curationScoreAvg ?? 0}%`,
            hint: `Medyan: ${kpis.curationScoreMedian ?? kpis.curationScoreAvg ?? 0}%`,
            Icon: Sparkles,
            onClick: () => setTab("analytics"),
          },
          {
            label: "İnceleme & CTR",
            value: fmtNum(kpis.totalViews),
            hint: `${fmtNum(kpis.totalClicks)} tık · %${kpis.avgCtrPct ?? 0} CTR`,
            Icon: Eye,
            onClick: () => setTab("analytics"),
          },
          {
            label: "Faydalı Oy",
            value: fmtNum(kpis.totalUpvotes),
            hint: `Ort. puan: ${kpis.avgRating ?? 0} ★`,
            Icon: Heart,
            tone: "ok",
            onClick: () => setTab("analytics"),
          },
          {
            label: "Link Sağlığı",
            value: (kpis.brokenLinksCount || 0) > 0 ? `${kpis.brokenLinksCount} kırık` : `${kpis.healthyLinksCount ?? 0} OK`,
            hint: "Denetim & tarayıcı",
            Icon: (kpis.brokenLinksCount || 0) > 0 ? ShieldAlert : Link2,
            tone: (kpis.brokenLinksCount || 0) > 0 ? "danger" : "ok",
            onClick: () => setTab("audit"),
          },
        ].map((card, idx) => {
          const CardIcon = card.Icon;
          return (
            <motion.button
              key={card.label}
              type="button"
              className={`rsx-bento__card ${card.tone ? `is-${card.tone}` : ""}`}
              onClick={card.onClick}
              initial={reduced ? { opacity: 0 } : { opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4, delay: idx * 0.04, ease: EASE_OUT }}
              whileHover={reduced ? undefined : { y: -2 }}
              whileTap={reduced ? undefined : { scale: 0.985 }}
            >
              <div className="rsx-bento__top">
                <span>{card.label}</span>
                <span className="rsx-bento__ico">
                  <CardIcon size={14} />
                </span>
              </div>
              <strong>{card.value}</strong>
              <small>{card.hint}</small>
            </motion.button>
          );
        })}
      </section>

      {/* ── Main 4-Tab Silk Capsule Rail ───────────────────────────────── */}
      <nav className="rsx-rail" role="tablist" aria-label="Kaynak yönetimi sekmeleri">
        {MAIN_TABS.map((t) => {
          const TabIcon = t.Icon;
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={active}
              className={`rsx-rail__btn ${active ? "is-active" : ""}`}
              onClick={() => setTab(t.id)}
            >
              {active && (
                <motion.span
                  layoutId="rsx-main-capsule"
                  className="rsx-rail__capsule"
                  transition={SPRING_TAB}
                />
              )}
              <TabIcon size={14.5} />
              <span>{t.label}</span>
              {t.id === "audit" && auditCount > 0 && (
                <span className="rsx-rail__badge">{auditCount}</span>
              )}
            </button>
          );
        })}
      </nav>

      {/* ── Tab Views with Smooth Transitions ──────────────────────────── */}
      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={tab}
          initial={reduced ? { opacity: 0 } : { opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={reduced ? { opacity: 0 } : { opacity: 0, y: -6 }}
          transition={{ duration: 0.22, ease: EASE_OUT }}
        >
          {tab === "analytics" && (
            <ResourceAnalyticsStudio
              statsData={statsData}
              loading={statsLoading}
              onRefresh={refreshAll}
              onOpenResource={(id) => {
                setFocusedId(id);
                setTab("studio");
              }}
            />
          )}

          {tab === "audit" && (
            <ResourceAuditTab
              resources={resources}
              statsData={statsData}
              checkingLinks={checkingLinks}
              onCheckAllLinks={() => handleCheckLinks([])}
              onCheckSingleLink={(id) => handleCheckLinks([id])}
              onEditById={handleEdit}
              onQuickCoverById={(r) => r && setCoverTarget(r)}
            />
          )}

          {tab === "json" && (
            <ResourceJsonPanel
              resources={resources}
              transfer={transfer}
              onQuickCover={(item) => setCoverTarget(item)}
            />
          )}

          {tab === "studio" && (
            <div className="rsx-studio-body">
              {showForm && (
                <ResourceForm
                  key={editData?._id ?? prefillData?.url ?? "yeni"}
                  editData={editData}
                  initialPrefill={prefillData}
                  onSuccess={() => {
                    setShowForm(false);
                    setEditData(null);
                    setPrefillData(null);
                    refreshAll();
                  }}
                  onCancel={() => {
                    if (!confirmLeave()) return;
                    setShowForm(false);
                    setEditData(null);
                    setPrefillData(null);
                  }}
                />
              )}

              <SavedViews page="resources" />
              {/* Filter & View Switcher Bar */}
              <div className="rsx-filters">
                <div className="rsx-type-rail" role="tablist" aria-label="Format filtresi">
                  {TYPE_TABS.map((t) => {
                    const active = typeFilter === t.id;
                    return (
                      <button
                        key={t.id}
                        type="button"
                        role="tab"
                        aria-selected={active}
                        className={active ? "is-on" : ""}
                        onClick={() => setTypeFilter(t.id)}
                      >
                        {t.label}
                      </button>
                    );
                  })}
                </div>

                <div className="rsx-filter-tools">
                  <label className="rsx-search">
                    <Search size={14} />
                    <input
                      type="search"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Kaynak, yazar, etiket ara..."
                    />
                    {searchQuery && (
                      <button type="button" onClick={() => setSearchQuery("")} aria-label="Temizle">
                        <X size={12} />
                      </button>
                    )}
                  </label>

                  {collections.length > 0 && (
                    <select
                      className="rsx-select"
                      value={collectionFilter}
                      onChange={(e) => setCollectionFilter(e.target.value)}
                      aria-label="Koleksiyon filtresi"
                    >
                      <option value="all">Koleksiyon: Tümü</option>
                      {collections.map((c) => (
                        <option key={c} value={c}>{c}</option>
                      ))}
                    </select>
                  )}

                  <select
                    className="rsx-select"
                    value={qualityFilter}
                    onChange={(e) => setQualityFilter(e.target.value)}
                    aria-label="Kalite filtresi"
                  >
                    {QUALITY_FILTERS.map((q) => (
                      <option key={q.id} value={q.id}>{q.label}</option>
                    ))}
                  </select>

                  <select
                    className="rsx-select"
                    value={sortBy}
                    onChange={(e) => setSortBy(e.target.value)}
                    aria-label="Sıralama"
                  >
                    {SORT_OPTIONS.map((s) => (
                      <option key={s.id} value={s.id}>{s.label}</option>
                    ))}
                  </select>

                  <div className="rsx-view-seg" role="group" aria-label="Görünüm modu">
                    <button
                      type="button"
                      className={viewMode === "cards" ? "is-on" : ""}
                      onClick={() => setViewMode("cards")}
                      title="Kart akışı"
                    >
                      <LayoutGrid size={14} />
                    </button>
                    <button
                      type="button"
                      className={viewMode === "table" ? "is-on" : ""}
                      onClick={() => setViewMode("table")}
                      title="TanStack Tablo"
                    >
                      <Table2 size={14} />
                    </button>
                    <button
                      type="button"
                      className={viewMode === "shelf" ? "is-on" : ""}
                      onClick={() => setViewMode("shelf")}
                      title="3D Raf önizleme"
                    >
                      <Library size={14} />
                    </button>
                  </div>
                </div>
              </div>

              {/* Split Workspace: Stream + Sticky Inspector */}
              <div className={`rsx-workspace ${viewMode === "table" ? "is-wide" : ""}`}>
                <div className="rsx-main">
                  <ResourceStream
                    resources={filteredResources}
                    viewMode={viewMode}
                    loading={loading}
                    busyId={busyId}
                    focusedId={focusedId}
                    selectedIds={selectedIds}
                    onSelectCard={handleSelectCard}
                    onToggleSelect={toggleSelect}
                    onToggleSelectAll={toggleSelectAll}
                    onQuickPatch={handleQuickPatch}
                    onEdit={handleEdit}
                    onQuickCover={(r) => setCoverTarget(r)}
                    onDuplicate={handleDuplicate}
                    onOpenJson={handleOpenJsonFor}
                    onRequestDelete={handleDeleteConfirm}
                    onExportCsv={handleExportCsv}
                    exportingCsv={exportingCsv}
                  />
                </div>

                {viewMode !== "table" && (
                  <div className="rsx-aside">
                    <ResourceInspector
                      resource={focusedResource}
                      busy={Boolean(focusedResource && busyId === (focusedResource._id || focusedResource.id))}
                      checkingLinks={checkingLinks}
                      onQuickPatch={handleQuickPatch}
                      onEdit={handleEdit}
                      onQuickCover={(r) => setCoverTarget(r)}
                      onDuplicate={handleDuplicate}
                      onCheckSingleLink={(id) => handleCheckLinks([id])}
                      onOpenJson={handleOpenJsonFor}
                      onRequestDelete={handleDeleteConfirm}
                    />
                  </div>
                )}
              </div>
            </div>
          )}
        </motion.div>
      </AnimatePresence>

      {/* Mobile Inspector Slide-Up Drawer (<1160px) */}
      <AnimatePresence>
        {mobileInspectorOpen && focusedResource && (
          <motion.div
            className="rsx-drawer-scrim"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setMobileInspectorOpen(false)}
          >
            <motion.div
              className="rsx-drawer-sheet"
              initial={reduced ? { opacity: 0 } : { y: 40, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={reduced ? { opacity: 0 } : { y: 30, opacity: 0 }}
              transition={{ duration: 0.26, ease: EASE_OUT }}
              onClick={(e) => e.stopPropagation()}
            >
              <ResourceInspector
                resource={focusedResource}
                busy={busyId === (focusedResource._id || focusedResource.id)}
                checkingLinks={checkingLinks}
                onQuickPatch={handleQuickPatch}
                onEdit={handleEdit}
                onQuickCover={(r) => setCoverTarget(r)}
                onDuplicate={handleDuplicate}
                onCheckSingleLink={(id) => handleCheckLinks([id])}
                onOpenJson={handleOpenJsonFor}
                onRequestDelete={handleDeleteConfirm}
                onCloseMobile={() => setMobileInspectorOpen(false)}
                isMobileDrawer
              />
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Floating Bulk Action Dock */}
      <AnimatePresence>
        {selectedIds.size > 0 && (
          <motion.div
            className="rsx-bulk-dock"
            role="region"
            aria-label="Toplu kaynak işlemleri"
            initial={reduced ? { opacity: 0 } : { opacity: 0, y: 24, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={reduced ? { opacity: 0 } : { opacity: 0, y: 18, scale: 0.97 }}
            transition={{ duration: 0.25, ease: EASE_OUT }}
          >
            <div className="rsx-bulk-dock__count">
              <span className="rsx-bulk-dock__dot" />
              <strong>{selectedIds.size}</strong> kaynak seçildi
            </div>
            <div className="rsx-bulk-dock__acts">
              <button type="button" className="rsx-soft-btn" disabled={bulkBusy} onClick={() => runBulk("activate")}>
                <Eye size={13.5} /> Yayınla
              </button>
              <button type="button" className="rsx-soft-btn" disabled={bulkBusy} onClick={() => runBulk("deactivate")}>
                <EyeOff size={13.5} /> Gizle
              </button>
              <button type="button" className="rsx-soft-btn" disabled={bulkBusy} onClick={() => runBulk("feature")}>
                <Star size={13.5} /> Başucu
              </button>
              <button type="button" className="rsx-soft-btn" disabled={bulkBusy} onClick={() => runBulk("essential")}>
                <Award size={13.5} /> Altın
              </button>
              <button type="button" className="rsx-soft-btn" disabled={bulkBusy} onClick={() => runBulk("setCollection")}>
                <FolderPlus size={13.5} /> Koleksiyon
              </button>
              <button type="button" className="rsx-soft-btn" disabled={bulkBusy} onClick={() => runBulk("addTag")}>
                <Tag size={13.5} /> Etiket
              </button>
              <button type="button" className="rsx-soft-btn" disabled={bulkBusy || checkingLinks} onClick={() => runBulk("checkLinks")}>
                <Link2 size={13.5} /> Link Test
              </button>
              <button type="button" className="rsx-soft-btn is-danger" disabled={bulkBusy} onClick={() => runBulk("delete")}>
                <Trash2 size={13.5} /> Sil
              </button>
              <button
                type="button"
                className="rsx-icon-btn"
                onClick={() => setSelectedIds(new Set())}
                aria-label="Seçimi temizle"
              >
                <X size={15} />
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <QuickCoverModal
        isOpen={Boolean(coverTarget)}
        title={coverTarget?.title}
        currentUrl={coverTarget?.coverImage || ""}
        currentFit={coverTarget?.coverImageFit || "cover"}
        showFitSelector
        onClose={() => setCoverTarget(null)}
        onSave={handleSaveQuickCover}
      />
    </div>
  );
};

export default AdminResourceManagementPage;
