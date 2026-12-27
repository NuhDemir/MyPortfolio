import { useEffect, useId, useRef } from "react";
import { X } from "lucide-react";
import "../../styles/ops.css";

/** Yerel <dialog>: odak hapsi, Esc ve arka plan etkisizleştirme tarayıcıdan gelir. */
const Dialog = ({ open, title, onClose, children, wide = false, side = false }) => {
  const ref = useRef(null);
  const titleId = useId();
  useEffect(() => {
    const dialog = ref.current;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      className={`ops-dialog ${wide ? "is-wide" : ""} ${side ? "is-side" : ""}`}
      aria-labelledby={titleId}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClick={(event) => event.target === ref.current && onClose()}
    >
      {open && (
        <div className="ops-dialog__body">
          <header>
            <h2 id={titleId}>{title}</h2>
            <button type="button" className="admin-btn-icon" onClick={onClose} aria-label="Kapat"><X size={16} /></button>
          </header>
          {children}
        </div>
      )}
    </dialog>
  );
};

export default Dialog;
