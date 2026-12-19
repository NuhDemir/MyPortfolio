import { useState } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "framer-motion";
import "./HighlightShare.css";

/**
 * Selection toolbar: copy the quote (with a source line), or share it on X /
 * LinkedIn. Portalled to <body> so the document coordinates are exact.
 */
export const HighlightShare = ({ selection }) => {
  const [copied, setCopied] = useState(false);
  if (typeof document === "undefined") return null;

  const url = window.location.href;
  const open = (platform) => {
    const u = encodeURIComponent(url);
    const t = encodeURIComponent(`“${selection.text}”`);
    const href = platform === "x"
      ? `https://twitter.com/intent/tweet?text=${t}&url=${u}`
      : `https://www.linkedin.com/sharing/share-offsite/?url=${u}`;
    window.open(href, "_blank", "noopener,noreferrer,width=600,height=500");
  };
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(`“${selection.text}”\n— ${document.title}\n${url}`);
      setCopied(true);
      setTimeout(() => setCopied(false), 1400);
    } catch { /* clipboard blocked */ }
  };

  return createPortal(
    <AnimatePresence>
      {selection.show && (
        <motion.div
          key="hs"
          className="hs"
          role="toolbar"
          aria-label="Seçili metni paylaş"
          style={{ top: selection.y, left: selection.x }}
          initial={{ opacity: 0, y: 8, scale: 0.94 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 4, scale: 0.97 }}
          transition={{ type: "spring", stiffness: 520, damping: 32 }}
          onMouseDown={(e) => e.preventDefault()}
        >
          <button type="button" onClick={copy}>{copied ? "Kopyalandı" : "Alıntıla"}</button>
          <i aria-hidden="true" />
          <button type="button" onClick={() => open("x")} aria-label="X'te paylaş">X</button>
          <i aria-hidden="true" />
          <button type="button" onClick={() => open("in")} aria-label="LinkedIn'de paylaş">in</button>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body
  );
};

export default HighlightShare;
