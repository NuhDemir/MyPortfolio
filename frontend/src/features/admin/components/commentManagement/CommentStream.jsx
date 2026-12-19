// eslint-disable-next-line no-unused-vars
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  Briefcase,
  Check,
  CheckCircle2,
  CornerDownRight,
  FileText,
  Heart,
  Loader2,
  MessageSquareOff,
  Pencil,
  ShieldAlert,
  Trash2,
  XCircle,
} from "lucide-react";
import { EASE_OUT } from "@shared/editorial/motionTokens.js";
import {
  STATUS_META,
  formatRelativeCommentDate,
  getAuthorInitials,
  getAuthorTone,
  getCommentResourceInfo,
  truncateText,
} from "../../utils/commentUtils.js";

const CommentCard = ({
  comment,
  isFocused,
  isSelected,
  isBusy,
  onSelectCard,
  onToggleSelect,
  onStatusChange,
  onRequestDelete,
}) => {
  const reduced = Boolean(useReducedMotion());
  const authorName = comment.author?.name || "Anonim";
  const initials = getAuthorInitials(authorName);
  const tone = getAuthorTone(comment.author?.email || authorName);
  const status = comment.status || "pending";
  const statusInfo = STATUS_META[status] || STATUS_META.pending;
  const resource = getCommentResourceInfo(comment);

  return (
    <motion.article
      layout={!reduced}
      className={`cmt-card ${isFocused ? "is-focused" : ""} ${
        isSelected ? "is-checked" : ""
      } is-status-${status}`}
      initial={reduced ? { opacity: 0 } : { opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={reduced ? { opacity: 0 } : { opacity: 0, scale: 0.98 }}
      transition={{ duration: 0.26, ease: EASE_OUT }}
      onClick={() => onSelectCard?.(comment)}
      role="button"
      tabIndex={0}
      aria-pressed={isFocused}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onSelectCard?.(comment);
        }
      }}
    >
      <div className="cmt-card__top">
        <div className="cmt-card__who">
          <button
            type="button"
            className={`cmt-check ${isSelected ? "is-on" : ""}`}
            onClick={(e) => {
              e.stopPropagation();
              onToggleSelect?.(comment._id);
            }}
            aria-label={isSelected ? "Seçimi kaldır" : "Toplu işlem için seç"}
            aria-pressed={isSelected}
          >
            {isSelected && <Check size={11} strokeWidth={3} />}
          </button>

          <span
            className="cmt-avatar"
            style={{ "--_av": tone }}
            aria-hidden="true"
          >
            {initials}
          </span>

          <div className="cmt-card__ident">
            <div className="cmt-card__name-row">
              <strong>{authorName}</strong>
              {comment.author?.jobTitle && (
                <span className="cmt-card__role">{comment.author.jobTitle}</span>
              )}
            </div>
            <span className="cmt-card__time">
              {formatRelativeCommentDate(comment.createdAt)}
              {comment.author?.email ? ` · ${comment.author.email}` : ""}
            </span>
          </div>
        </div>

        <span className={`cmt-badge is-${statusInfo.tone}`}>
          <i aria-hidden="true" />
          {statusInfo.label}
        </span>
      </div>

      <p className="cmt-card__quote">{truncateText(comment.content, 190)}</p>

      <div className="cmt-card__foot">
        <div className="cmt-card__tags">
          <span className="cmt-res-pill" title={resource.title}>
            {resource.type === "Project" ? (
              <Briefcase size={11.5} />
            ) : (
              <FileText size={11.5} />
            )}
            <span>{resource.title}</span>
          </span>

          {comment.parentId && (
            <span className="cmt-micro-tag">
              <CornerDownRight size={10.5} /> Yanıt
            </span>
          )}

          {comment.isEdited && (
            <span className="cmt-micro-tag">
              <Pencil size={10} /> Düzenlendi
            </span>
          )}

          {(comment.likes || 0) > 0 && (
            <span className="cmt-micro-tag">
              <Heart size={10} /> {comment.likes}
            </span>
          )}
        </div>

        {/* Zero-friction instant moderation actions */}
        <div
          className="cmt-card__actions"
          onClick={(e) => e.stopPropagation()}
        >
          {isBusy ? (
            <Loader2 size={15} className="cmt-spin" />
          ) : (
            <>
              {status !== "approved" && (
                <motion.button
                  type="button"
                  className="cmt-act-ico is-approve"
                  whileTap={reduced ? undefined : { scale: 0.9 }}
                  onClick={() => onStatusChange(comment._id, "approve")}
                  title="Onayla (A)"
                  aria-label="Yorumu onayla"
                >
                  <CheckCircle2 size={15} />
                </motion.button>
              )}
              {status !== "rejected" && (
                <motion.button
                  type="button"
                  className="cmt-act-ico is-reject"
                  whileTap={reduced ? undefined : { scale: 0.9 }}
                  onClick={() => onStatusChange(comment._id, "reject")}
                  title="Reddet (R)"
                  aria-label="Yorumu reddet"
                >
                  <XCircle size={15} />
                </motion.button>
              )}
              {status !== "spam" && (
                <motion.button
                  type="button"
                  className="cmt-act-ico is-spam"
                  whileTap={reduced ? undefined : { scale: 0.9 }}
                  onClick={() => onStatusChange(comment._id, "spam")}
                  title="Spam işaretle (S)"
                  aria-label="Spam olarak işaretle"
                >
                  <ShieldAlert size={15} />
                </motion.button>
              )}
              <motion.button
                type="button"
                className="cmt-act-ico is-delete"
                whileTap={reduced ? undefined : { scale: 0.9 }}
                onClick={() => onRequestDelete?.({ id: comment._id, name: authorName })}
                title="Sil"
                aria-label="Yorumu sil"
              >
                <Trash2 size={14.5} />
              </motion.button>
            </>
          )}
        </div>
      </div>
    </motion.article>
  );
};

const CommentStream = ({
  comments = [],
  loading = false,
  busyId = null,
  focusedId = null,
  selectedIds,
  onSelectCard,
  onToggleSelect,
  onToggleSelectAll,
  onStatusChange,
  onRequestDelete,
}) => {
  const allChecked =
    comments.length > 0 && comments.every((c) => selectedIds?.has(c._id));

  if (loading && comments.length === 0) {
    return (
      <div className="cmt-stream__skeleton" aria-label="Yorumlar yükleniyor">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="cmt-skel-card" />
        ))}
      </div>
    );
  }

  if (comments.length === 0) {
    return (
      <div className="cmt-empty">
        <span className="cmt-empty__ico" aria-hidden="true">
          <MessageSquareOff size={22} />
        </span>
        <strong>Bu görünümde yorum yok</strong>
        <p>Filtreleri değiştir veya yeni okuyucu yorumlarını beklerken diğer bölümlere göz at.</p>
      </div>
    );
  }

  return (
    <div className="cmt-stream">
      <div className="cmt-stream__head">
        <button
          type="button"
          className="cmt-select-all"
          onClick={onToggleSelectAll}
        >
          <span className={`cmt-check ${allChecked ? "is-on" : ""}`}>
            {allChecked && <Check size={11} strokeWidth={3} />}
          </span>
          <span>
            {allChecked ? "Tüm seçimleri kaldır" : `Sayfadaki ${comments.length} yorumu seç`}
          </span>
        </button>

        <span className="cmt-stream__hint">
          İncelemek için bir yoruma tıkla · <kbd>J</kbd>/<kbd>K</kbd>
        </span>
      </div>

      <div className="cmt-stream__list">
        <AnimatePresence initial={false}>
          {comments.map((comment) => (
            <CommentCard
              key={comment._id}
              comment={comment}
              isFocused={focusedId === comment._id}
              isSelected={Boolean(selectedIds?.has(comment._id))}
              isBusy={busyId === comment._id}
              onSelectCard={onSelectCard}
              onToggleSelect={onToggleSelect}
              onStatusChange={onStatusChange}
              onRequestDelete={onRequestDelete}
            />
          ))}
        </AnimatePresence>
      </div>
    </div>
  );
};

export default CommentStream;
