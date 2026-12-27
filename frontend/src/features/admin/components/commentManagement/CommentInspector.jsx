import { useEffect, useState } from "react";
 
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import {
  ArrowUpRight,
  Briefcase,
  Check,
  CheckCircle2,
  Copy,
  CornerDownRight,
  FileText,
  Globe,
  Mail,
  MessageSquare,
  Pencil,
  Send,
  ShieldAlert,
  Sparkles,
  Trash2,
  X,
  XCircle,
} from "lucide-react";
import { EASE_OUT } from "@shared/editorial/motionTokens.js";
import {
  STATUS_META,
  formatCommentDate,
  getAuthorInitials,
  getAuthorTone,
  getCommentResourceInfo,
} from "../../utils/commentUtils.js";

/**
 * CommentInspector — Editorial reading, inline editing, and direct author-reply
 * studio panel. Sticky on desktop, slide-up drawer on mobile.
 */
const CommentInspector = ({
  comment,
  busy = false,
  onStatusChange,
  onUpdateContent,
  onReply,
  onRequestDelete,
  onCloseMobile,
  isMobileDrawer = false,
}) => {
  const reduced = Boolean(useReducedMotion());
  const [editing, setEditing] = useState(false);
  const [draftContent, setDraftContent] = useState("");
  const [replyText, setReplyText] = useState("");
  const [notify, setNotify] = useState(true);
  const [copiedEmail, setCopiedEmail] = useState(false);
  const [showTech, setShowTech] = useState(false);

  useEffect(() => {
    setEditing(false);
    setDraftContent(comment?.content || "");
    setReplyText("");
    setShowTech(false);
  }, [comment?._id, comment?.content]);

  if (!comment) {
    return (
      <div className="cmt-insp cmt-insp--empty">
        <span className="cmt-insp__empty-ico" aria-hidden="true">
          <MessageSquare size={22} />
        </span>
        <h3>Yorum İnceleyici</h3>
        <p>
          Soldaki akıştan bir yorum seçerek tam metnini okuyabilir, doğrudan yanıt
          yazabilir veya tek tuşla onaylayabilirsin.
        </p>
        <div className="cmt-insp__keys">
          <span><kbd>J</kbd> / <kbd>K</kbd> Gezin</span>
          <span><kbd>A</kbd> Onayla</span>
          <span><kbd>R</kbd> Reddet</span>
          <span><kbd>S</kbd> Spam</span>
        </div>
      </div>
    );
  }

  const authorName = comment.author?.name || "Anonim";
  const initials = getAuthorInitials(authorName);
  const tone = getAuthorTone(comment.author?.email || authorName);
  const status = comment.status || "pending";
  const statusInfo = STATUS_META[status] || STATUS_META.pending;
  const resource = getCommentResourceInfo(comment);

  const copyEmail = async () => {
    if (!comment.author?.email) return;
    try {
      await navigator.clipboard.writeText(comment.author.email);
      setCopiedEmail(true);
      window.setTimeout(() => setCopiedEmail(false), 1800);
    } catch {
      /* ignore clipboard error */
    }
  };

  const saveEdit = async () => {
    const ok = await onUpdateContent?.(comment._id, draftContent);
    if (ok) setEditing(false);
  };

  const submitReply = async (e) => {
    e.preventDefault();
    if (!replyText.trim()) return;
    const ok = await onReply?.(comment, replyText, notify);
    if (ok) setReplyText("");
  };

  return (
    <motion.aside
      key={comment._id}
      className={`cmt-insp ${isMobileDrawer ? "is-drawer" : ""}`}
      initial={reduced ? { opacity: 0 } : { opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.26, ease: EASE_OUT }}
      aria-label="Seçili yorum detayı"
    >
      {/* Header */}
      <header className="cmt-insp__head">
        <div className="cmt-insp__who">
          <span
            className="cmt-avatar cmt-avatar--lg"
            style={{ "--_av": tone }}
            aria-hidden="true"
          >
            {initials}
          </span>
          <div className="cmt-insp__ident">
            <span className="cmt-insp__eyebrow">
              <Sparkles size={10.5} /> OKUYUCU NOTU
            </span>
            <h3>{authorName}</h3>
            {comment.author?.jobTitle && <small>{comment.author.jobTitle}</small>}
          </div>
        </div>

        <div className="cmt-insp__head-right">
          <span className={`cmt-badge is-${statusInfo.tone}`}>
            <i aria-hidden="true" />
            {statusInfo.label}
          </span>
          {isMobileDrawer && (
            <button
              type="button"
              className="cmt-icon-btn"
              onClick={onCloseMobile}
              aria-label="İnceleyiciyi kapat"
            >
              <X size={16} />
            </button>
          )}
        </div>
      </header>

      {/* Author Contact Chips & Resource Context */}
      <div className="cmt-insp__meta">
        {comment.author?.email && (
          <div className="cmt-meta-chip">
            <Mail size={12.5} />
            <a href={`mailto:${comment.author.email}`}>{comment.author.email}</a>
            <button
              type="button"
              onClick={copyEmail}
              title="E-postayı kopyala"
              aria-label="E-postayı kopyala"
            >
              {copiedEmail ? <Check size={12} /> : <Copy size={12} />}
            </button>
          </div>
        )}

        {comment.author?.website && (
          <a
            href={comment.author.website}
            target="_blank"
            rel="noopener noreferrer"
            className="cmt-meta-chip is-link"
          >
            <Globe size={12.5} />
            <span>Web Sitesi</span>
            <ArrowUpRight size={11.5} />
          </a>
        )}
      </div>

      {/* Linked Article / Project */}
      <div className="cmt-insp__source">
        <span className="cmt-insp__source-type">
          {resource.type === "Project" ? <Briefcase size={13} /> : <FileText size={13} />}
          {resource.type === "Project" ? "Proje" : "Blog Yazısı"}
        </span>
        <div className="cmt-insp__source-row">
          <strong>{resource.title}</strong>
          {resource.publicUrl && (
            <a
              href={resource.publicUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="cmt-insp__open"
            >
              Aç <ArrowUpRight size={12.5} />
            </a>
          )}
        </div>
        <time>{formatCommentDate(comment.createdAt)}</time>
      </div>

      {/* Full Comment Body (or Inline Editor) */}
      <div className="cmt-insp__body">
        <div className="cmt-insp__body-head">
          <span>Yorum Metni</span>
          {!editing && (
            <button
              type="button"
              className="cmt-link-btn"
              onClick={() => {
                setDraftContent(comment.content || "");
                setEditing(true);
              }}
            >
              <Pencil size={12} /> Düzenle
            </button>
          )}
        </div>

        <AnimatePresence mode="wait" initial={false}>
          {editing ? (
            <motion.div
              key="edit"
              className="cmt-insp__editor"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
            >
              <textarea
                value={draftContent}
                onChange={(e) => setDraftContent(e.target.value)}
                rows={4}
                maxLength={2000}
              />
              <div className="cmt-insp__editor-btns">
                <button
                  type="button"
                  className="cmt-soft-btn"
                  onClick={() => setEditing(false)}
                  disabled={busy}
                >
                  Vazgeç
                </button>
                <button
                  type="button"
                  className="cmt-soft-btn is-primary"
                  onClick={saveEdit}
                  disabled={busy || !draftContent.trim()}
                >
                  Kaydet
                </button>
              </div>
            </motion.div>
          ) : (
            <motion.blockquote
              key="view"
              className="cmt-insp__quote"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
            >
              {comment.content}
            </motion.blockquote>
          )}
        </AnimatePresence>

        {comment.isEdited && (
          <small className="cmt-insp__edited">
            Son düzenleme: {formatCommentDate(comment.editedAt)}
          </small>
        )}
      </div>

      {/* Quick Moderation Decision Bar */}
      <div className="cmt-insp__decisions">
        <button
          type="button"
          className={`cmt-dec-btn is-approve ${status === "approved" ? "is-current" : ""}`}
          disabled={busy || status === "approved"}
          onClick={() => onStatusChange?.(comment._id, "approve")}
        >
          <CheckCircle2 size={14.5} />
          <span>Onayla</span>
          <kbd>A</kbd>
        </button>

        <button
          type="button"
          className={`cmt-dec-btn is-reject ${status === "rejected" ? "is-current" : ""}`}
          disabled={busy || status === "rejected"}
          onClick={() => onStatusChange?.(comment._id, "reject")}
        >
          <XCircle size={14.5} />
          <span>Reddet</span>
          <kbd>R</kbd>
        </button>

        <button
          type="button"
          className={`cmt-dec-btn is-spam ${status === "spam" ? "is-current" : ""}`}
          disabled={busy || status === "spam"}
          onClick={() => onStatusChange?.(comment._id, "spam")}
        >
          <ShieldAlert size={14.5} />
          <span>Spam</span>
          <kbd>S</kbd>
        </button>

        <button
          type="button"
          className="cmt-dec-btn is-delete"
          disabled={busy}
          onClick={() => onRequestDelete?.({ id: comment._id, name: authorName })}
        >
          <Trash2 size={14.5} />
          <span>Sil</span>
        </button>
      </div>

      {/* Direct Admin Reply Composer */}
      <form className="cmt-reply" onSubmit={submitReply}>
        <label className="cmt-reply__label" htmlFor="cmt-reply-box">
          <CornerDownRight size={12.5} /> Yazar Olarak Yanıtla
        </label>
        <textarea
          id="cmt-reply-box"
          rows={3}
          value={replyText}
          onChange={(e) => setReplyText(e.target.value)}
          placeholder={`${authorName} için doğrudan onaylı yanıt yaz...`}
          maxLength={2000}
        />
        <label className="ops-check"><input type="checkbox" checked={notify} onChange={(e) => setNotify(e.target.checked)} />Yorum sahibine e-posta ile haber ver</label>
        <div className="cmt-reply__foot">
          <small>Yanıt doğrudan onaylı olarak yayınlanır.</small>
          <button
            type="submit"
            className="cmt-soft-btn is-primary"
            disabled={busy || !replyText.trim()}
          >
            <Send size={13} />
            <span>Yanıtla</span>
          </button>
        </div>
      </form>

      {/* Collapsible Technical Fingerprint (IP / UA) */}
      {(comment.ipAddress || comment.userAgent) && (
        <div className="cmt-insp__tech">
          <button
            type="button"
            className="cmt-link-btn"
            onClick={() => setShowTech((v) => !v)}
          >
            {showTech ? "Teknik bilgiyi gizle" : "Teknik parmak izi (IP / UA)"}
          </button>
          {showTech && (
            <dl className="cmt-tech-dl">
              {comment.ipAddress && (
                <>
                  <dt>IP</dt>
                  <dd>{comment.ipAddress}</dd>
                </>
              )}
              {comment.userAgent && (
                <>
                  <dt>Tarayıcı</dt>
                  <dd>{comment.userAgent}</dd>
                </>
              )}
            </dl>
          )}
        </div>
      )}
    </motion.aside>
  );
};

export default CommentInspector;
