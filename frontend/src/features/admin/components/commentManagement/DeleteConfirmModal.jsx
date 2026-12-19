import { useEffect } from "react";
// eslint-disable-next-line no-unused-vars
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { AlertTriangle, Trash2, X } from "lucide-react";
import { EASE_OUT } from "@shared/editorial/motionTokens.js";

const DeleteConfirmModal = ({
  isOpen,
  authorName,
  bulkCount = 0,
  onConfirm,
  onCancel,
}) => {
  const reduced = Boolean(useReducedMotion());

  useEffect(() => {
    if (!isOpen) return undefined;
    const onEsc = (e) => {
      if (e.key === "Escape") onCancel?.();
    };
    window.addEventListener("keydown", onEsc);
    return () => window.removeEventListener("keydown", onEsc);
  }, [isOpen, onCancel]);

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          className="cmt-modal-scrim"
          role="dialog"
          aria-modal="true"
          aria-label="Silme onayı"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
          onClick={onCancel}
        >
          <motion.div
            className="cmt-modal"
            initial={reduced ? { opacity: 0 } : { opacity: 0, y: 12, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={reduced ? { opacity: 0 } : { opacity: 0, y: 8, scale: 0.97 }}
            transition={{ duration: 0.24, ease: EASE_OUT }}
            onClick={(e) => e.stopPropagation()}
          >
            <header className="cmt-modal__head">
              <div className="cmt-modal__title-wrap">
                <span className="cmt-modal__ico" aria-hidden="true">
                  <AlertTriangle size={17} />
                </span>
                <div>
                  <span className="cmt-modal__eyebrow">KALICI İŞLEM</span>
                  <h2>{bulkCount > 1 ? `${bulkCount} Yorumu Sil` : "Yorumu Sil"}</h2>
                </div>
              </div>
              <button
                type="button"
                className="cmt-icon-btn"
                onClick={onCancel}
                aria-label="Kapat"
              >
                <X size={16} />
              </button>
            </header>

            <div className="cmt-modal__body">
              {bulkCount > 1 ? (
                <p>
                  Seçili <strong>{bulkCount} yorumu</strong> kalıcı olarak silmek istediğinden
                  emin misin?
                </p>
              ) : (
                <p>
                  <strong>{authorName || "Bu kullanıcının"}</strong> yorumunu kalıcı olarak silmek
                  istediğinden emin misin?
                </p>
              )}
              <small>
                Bu işlem geri alınamaz; yorumla ilişkili alt yanıtlar da kaldırılır.
              </small>
            </div>

            <footer className="cmt-modal__foot">
              <button type="button" className="cmt-soft-btn" onClick={onCancel}>
                Vazgeç
              </button>
              <button
                type="button"
                className="cmt-soft-btn is-danger"
                onClick={onConfirm}
              >
                <Trash2 size={14} />
                <span>Kalıcı Olarak Sil</span>
              </button>
            </footer>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

export default DeleteConfirmModal;
