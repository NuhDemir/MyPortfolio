import { useCallback, useEffect, useMemo, useRef, useState } from "react";
 
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  RefreshCw,
  ShieldAlert,
  Sparkles,
  Trash2,
  X,
  XCircle,
} from "lucide-react";
import { ErrorMessage } from "@shared";
import { EASE_OUT } from "@shared/editorial/motionTokens.js";
import CommentStatsBar from "../components/commentManagement/CommentStatsBar.jsx";
import CommentFilters from "../components/commentManagement/CommentFilters.jsx";
import CommentStream from "../components/commentManagement/CommentStream.jsx";
import CommentInspector from "../components/commentManagement/CommentInspector.jsx";
import DeleteConfirmModal from "../components/commentManagement/DeleteConfirmModal.jsx";
import MagneticWrap from "../components/nav/MagneticWrap.jsx";
import { useAdminComments } from "../hooks/useAdminComments.js";
import { useUrlState } from "../hooks/useUrlState.js";
import { isShiftHeld, toggleInRange } from "../utils/selection.js";
import "../styles/admin-shared.css";
import "../styles/comments-management.css";

const isEditableTarget = (target) => {
  if (!target) return false;
  const tag = target.tagName;
  if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return true;
  return Boolean(target.isContentEditable);
};

const AdminCommentManagementPage = () => {
  const reduced = Boolean(useReducedMotion());
  const {
    comments,
    stats,
    loading,
    busyId,
    bulkBusy,
    error,
    page,
    totalPages,
    total,
    statusFilter,
    sortOrder,
    refreshAll,
    handleStatusChange,
    handleUpdateContent,
    handleReply,
    handleDelete,
    handleBulkAction,
    changeFilter,
    toggleSortOrder,
    changePage,
  } = useAdminComments();

  const [searchQuery, setSearchQuery] = useUrlState("q", "");
  const [resourceFilter, setResourceFilter] = useUrlState("type", "all");
  const [focusedId, setFocusedId] = useState(null);
  const [mobileInspectorOpen, setMobileInspectorOpen] = useState(false);
  const [selectedIds, setSelectedIds] = useState(() => new Set());
  const [deleteDialog, setDeleteDialog] = useState(null);

  const filteredComments = useMemo(() => {
    const q = searchQuery.trim().toLocaleLowerCase("tr");
    return comments.filter((c) => {
      if (resourceFilter !== "all" && (c.resourceType || "Blog") !== resourceFilter) {
        return false;
      }
      if (!q) return true;
      const haystack = [
        c.author?.name,
        c.author?.email,
        c.author?.jobTitle,
        c.content,
        c.resourceId?.title,
        c.blogId?.title,
      ]
        .filter(Boolean)
        .join(" ")
        .toLocaleLowerCase("tr");
      return haystack.includes(q);
    });
  }, [comments, searchQuery, resourceFilter]);

  // Keep focused comment valid whenever the visible list changes
  useEffect(() => {
    if (!filteredComments.length) {
      setFocusedId(null);
      setMobileInspectorOpen(false);
      return;
    }
    if (!focusedId || !filteredComments.some((c) => c._id === focusedId)) {
      setFocusedId(filteredComments[0]._id);
    }
  }, [filteredComments, focusedId]);

  // Clear stale selections on page or filter change
  useEffect(() => {
    setSelectedIds(new Set());
  }, [page, statusFilter]);

  const focusedComment = useMemo(
    () => filteredComments.find((c) => c._id === focusedId) || null,
    [filteredComments, focusedId],
  );

  // Zero-friction keyboard triage: J / K navigate, A approve, R reject, S spam
  useEffect(() => {
    const onKeyDown = (e) => {
      if (deleteDialog || isEditableTarget(e.target)) return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;

      const key = e.key.toLowerCase();
      if (key === "escape" && mobileInspectorOpen) {
        setMobileInspectorOpen(false);
        return;
      }

      if (!filteredComments.length) return;
      const idx = filteredComments.findIndex((c) => c._id === focusedId);

      if (key === "j") {
        e.preventDefault();
        const next = filteredComments[(idx + 1) % filteredComments.length];
        if (next) setFocusedId(next._id);
      } else if (key === "k") {
        e.preventDefault();
        const prev =
          filteredComments[(idx - 1 + filteredComments.length) % filteredComments.length];
        if (prev) setFocusedId(prev._id);
      } else if (focusedComment && !busyId) {
        if (key === "a" && focusedComment.status !== "approved") {
          e.preventDefault();
          handleStatusChange(focusedComment._id, "approve");
        } else if (key === "r" && focusedComment.status !== "rejected") {
          e.preventDefault();
          handleStatusChange(focusedComment._id, "reject");
        } else if (key === "s" && focusedComment.status !== "spam") {
          e.preventDefault();
          handleStatusChange(focusedComment._id, "spam");
        }
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [
    deleteDialog,
    mobileInspectorOpen,
    filteredComments,
    focusedId,
    focusedComment,
    busyId,
    handleStatusChange,
  ]);

  const handleSelectCard = useCallback((comment) => {
    setFocusedId(comment._id);
    if (typeof window !== "undefined" && window.innerWidth <= 1120) {
      setMobileInspectorOpen(true);
    }
  }, []);

  const selectionAnchor = useRef(null);
  const toggleSelect = useCallback((id) => {
    const anchor = selectionAnchor.current;
    const shift = isShiftHeld();
    selectionAnchor.current = id;
    setSelectedIds((prev) => toggleInRange(prev, id, filteredComments.map((c) => c._id), anchor, shift));
  }, [filteredComments]);

  const toggleSelectAll = useCallback(() => {
    setSelectedIds((prev) => {
      const allSelected =
        filteredComments.length > 0 && filteredComments.every((c) => prev.has(c._id));
      if (allSelected) return new Set();
      return new Set(filteredComments.map((c) => c._id));
    });
  }, [filteredComments]);

  const runBulk = async (action) => {
    const ids = [...selectedIds];
    if (!ids.length) return;
    if (action === "delete") {
      setDeleteDialog({ mode: "bulk", ids, count: ids.length });
      return;
    }
    const ok = await handleBulkAction(ids, action);
    if (ok) setSelectedIds(new Set());
  };

  const confirmDelete = async () => {
    if (!deleteDialog) return;
    const target = deleteDialog;
    setDeleteDialog(null);
    if (target.mode === "bulk") {
      const ok = await handleBulkAction(target.ids, "delete");
      if (ok) setSelectedIds(new Set());
    } else if (target.id) {
      await handleDelete(target.id);
      setMobileInspectorOpen(false);
    }
  };

  const pendingCount = Number(stats?.pending) || 0;

  return (
    <div className="cmt-studio">
      {/* Telefonda tek elle: sıradaki bekleyen yorumu karara bağla */}
      {focusedComment?.status === "pending" && (
        <div className="cmt-triage" role="group" aria-label={`${focusedComment.author?.name ?? "Yorum"} için hızlı karar`}>
          <p><strong>{focusedComment.author?.name}</strong> {focusedComment.content}</p>
          <div>
            {[["approve", "Onayla"], ["reject", "Reddet"], ["spam", "Spam"]].map(([action, label]) => (
              <button key={action} type="button" className={`admin-btn ${action === "approve" ? "admin-btn--primary" : ""}`} disabled={Boolean(busyId)} onClick={() => handleStatusChange(focusedComment._id, action)}>{label}</button>
            ))}
          </div>
        </div>
      )}
      {/* ── Editorial Atelier Masthead ─────────────────────────────────── */}
      <motion.header
        className="cmt-hero"
        initial={reduced ? { opacity: 0 } : { opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.46, ease: EASE_OUT }}
      >
        <div className="cmt-hero__copy">
          <div className="cmt-hero__kicker">
            <span className="cmt-hero__eyebrow">
              <Sparkles size={11} /> 02 · OKUYUCU MASASI
            </span>
            <span
              className={`cmt-queue-pill ${pendingCount > 0 ? "is-pending" : "is-clean"}`}
            >
              <i aria-hidden="true" />
              {pendingCount > 0 ? `${pendingCount} onay bekliyor` : "Kuyruk temiz"}
            </span>
          </div>

          <h1 className="cmt-hero__title">
            Yorumlar <em>&amp; Sohbet</em>
          </h1>
          <p className="cmt-hero__desc">
            Blog yazıları ve projelerden gelen okuyucu yorumlarını tek ekranda incele,
            doğrudan yazar olarak yanıtla ve klavye kısayollarıyla saniyeler içinde onayla.
          </p>
        </div>

        <div className="cmt-hero__actions">
          {pendingCount > 0 && statusFilter !== "pending" && (
            <MagneticWrap strength={0.14} maxOffset={2.5}>
              <button
                type="button"
                className="cmt-soft-btn is-accent"
                onClick={() => changeFilter("pending")}
              >
                Bekleyenleri Aç ({pendingCount})
              </button>
            </MagneticWrap>
          )}

          <button
            type="button"
            className="cmt-soft-btn"
            onClick={refreshAll}
            disabled={loading}
          >
            <RefreshCw size={14} className={loading ? "cmt-spin" : ""} />
            <span>{loading ? "Yenileniyor" : "Yenile"}</span>
          </button>
        </div>
      </motion.header>

      {error && <ErrorMessage message={error} />}

      {/* ── Interactive Bento Metric Ribbon ────────────────────────────── */}
      <CommentStatsBar
        stats={stats}
        activeFilter={statusFilter}
        onSelectFilter={changeFilter}
      />

      {/* ── Silk Segmented Filter Rail + Search ────────────────────────── */}
      <CommentFilters
        statusFilter={statusFilter}
        resourceFilter={resourceFilter}
        searchQuery={searchQuery}
        sortOrder={sortOrder}
        stats={stats}
        onStatusChange={changeFilter}
        onResourceChange={setResourceFilter}
        onSearchChange={setSearchQuery}
        onToggleSort={toggleSortOrder}
      />

      {/* ── Split Master-Detail Moderation Workspace ───────────────────── */}
      <div className="cmt-workspace">
        <div className="cmt-main">
          <CommentStream
            comments={filteredComments}
            loading={loading}
            busyId={busyId}
            focusedId={focusedId}
            selectedIds={selectedIds}
            onSelectCard={handleSelectCard}
            onToggleSelect={toggleSelect}
            onToggleSelectAll={toggleSelectAll}
            onStatusChange={handleStatusChange}
            onRequestDelete={(item) =>
              setDeleteDialog({ mode: "single", id: item.id, name: item.name })
            }
          />

          {/* Soft Editorial Pagination */}
          {!loading && totalPages > 1 && (
            <nav className="cmt-pager" aria-label="Sayfalama">
              <span className="cmt-pager__meta">
                Toplam <strong>{total}</strong> yorum · Sayfa <strong>{page}</strong> /{" "}
                {totalPages}
              </span>
              <div className="cmt-pager__btns">
                <button
                  type="button"
                  className="cmt-soft-btn"
                  disabled={page <= 1}
                  onClick={() => changePage(page - 1)}
                >
                  <ChevronLeft size={14} /> Önceki
                </button>
                <button
                  type="button"
                  className="cmt-soft-btn"
                  disabled={page >= totalPages}
                  onClick={() => changePage(page + 1)}
                >
                  Sonraki <ChevronRight size={14} />
                </button>
              </div>
            </nav>
          )}
        </div>

        {/* Sticky Desktop Editorial Inspector */}
        <div className="cmt-aside">
          <CommentInspector
            comment={focusedComment}
            busy={Boolean(focusedComment && busyId === focusedComment._id)}
            onStatusChange={handleStatusChange}
            onUpdateContent={handleUpdateContent}
            onReply={handleReply}
            onRequestDelete={(item) =>
              setDeleteDialog({ mode: "single", id: item.id, name: item.name })
            }
          />
        </div>
      </div>

      {/* ── Mobile Slide-Up Inspector Sheet (<1120px) ──────────────────── */}
      <AnimatePresence>
        {mobileInspectorOpen && focusedComment && (
          <motion.div
            className="cmt-drawer-scrim"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={() => setMobileInspectorOpen(false)}
          >
            <motion.div
              className="cmt-drawer-sheet"
              initial={reduced ? { opacity: 0 } : { y: 40, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={reduced ? { opacity: 0 } : { y: 32, opacity: 0 }}
              transition={{ duration: 0.28, ease: EASE_OUT }}
              onClick={(e) => e.stopPropagation()}
            >
              <CommentInspector
                comment={focusedComment}
                busy={busyId === focusedComment._id}
                onStatusChange={handleStatusChange}
                onUpdateContent={handleUpdateContent}
                onReply={handleReply}
                onRequestDelete={(item) =>
                  setDeleteDialog({ mode: "single", id: item.id, name: item.name })
                }
                onCloseMobile={() => setMobileInspectorOpen(false)}
                isMobileDrawer
              />
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ── Floating Zero-Friction Bulk Moderation Dock ────────────────── */}
      <AnimatePresence>
        {selectedIds.size > 0 && (
          <motion.div
            className="cmt-bulk-dock"
            role="region"
            aria-label="Toplu yorum işlemleri"
            initial={reduced ? { opacity: 0 } : { opacity: 0, y: 24, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={reduced ? { opacity: 0 } : { opacity: 0, y: 18, scale: 0.97 }}
            transition={{ duration: 0.26, ease: EASE_OUT }}
          >
            <div className="cmt-bulk-dock__count">
              <span className="cmt-bulk-dock__dot" aria-hidden="true" />
              <strong>{selectedIds.size}</strong> yorum seçildi
            </div>

            <div className="cmt-bulk-dock__actions">
              <button
                type="button"
                className="cmt-soft-btn is-approve"
                disabled={bulkBusy}
                onClick={() => runBulk("approve")}
              >
                <CheckCircle2 size={14} /> Onayla
              </button>
              <button
                type="button"
                className="cmt-soft-btn"
                disabled={bulkBusy}
                onClick={() => runBulk("reject")}
              >
                <XCircle size={14} /> Reddet
              </button>
              <button
                type="button"
                className="cmt-soft-btn"
                disabled={bulkBusy}
                onClick={() => runBulk("spam")}
              >
                <ShieldAlert size={14} /> Spam
              </button>
              <button
                type="button"
                className="cmt-soft-btn is-danger"
                disabled={bulkBusy}
                onClick={() => runBulk("delete")}
              >
                <Trash2 size={14} /> Sil
              </button>
              <button
                type="button"
                className="cmt-icon-btn"
                onClick={() => setSelectedIds(new Set())}
                aria-label="Seçimi temizle"
                title="Seçimi temizle"
              >
                <X size={15} />
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <DeleteConfirmModal
        isOpen={Boolean(deleteDialog)}
        authorName={deleteDialog?.name}
        bulkCount={deleteDialog?.count || 0}
        onConfirm={confirmDelete}
        onCancel={() => setDeleteDialog(null)}
      />
    </div>
  );
};

export default AdminCommentManagementPage;
