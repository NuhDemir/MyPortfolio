import { useRef } from "react";
import { motion } from "framer-motion";
import { useDialog } from "../../../shared/useDialog.js";
import { CloseIcon } from "../../../v3/icons/DoodleIcons.jsx";

/** Side sheet on desktop, bottom sheet on mobile. Content stays opaque (HIG). */
const PanelShell = ({ title, subtitle, onClose, reduced, children, footer, wide = false }) => {
  const closeRef = useRef(null);
  const ref = useDialog(true, onClose, closeRef);
  return (
    <motion.aside
      ref={ref}
      className={`rm-panel ${wide ? "rm-panel--wide" : ""}`}
      role="dialog"
      aria-modal="true"
      aria-labelledby="rm-panel-title"
      initial={reduced ? { opacity: 0 } : { opacity: 0, x: 40 }}
      animate={{ opacity: 1, x: 0 }}
      exit={reduced ? { opacity: 0 } : { opacity: 0, x: 40 }}
      transition={{ type: "spring", stiffness: 320, damping: 32 }}
    >
      <header className="rm-panel__head">
        <div>
          <h2 id="rm-panel-title" className="rm-panel__title">{title}</h2>
          {subtitle && <p className="rm-panel__sub">{subtitle}</p>}
        </div>
        <button ref={closeRef} type="button" className="rm-icon-btn" onClick={onClose} aria-label="Kapat (Esc)">
          <CloseIcon size={18} />
        </button>
      </header>
      <div className="rm-panel__body">{children}</div>
      {footer && <footer className="rm-panel__foot">{footer}</footer>}
    </motion.aside>
  );
};

export default PanelShell;
