import { useState, useEffect } from "react";

const HIDDEN = { text: "", x: 0, y: 0, show: false };

/**
 * Tracks a text selection inside `contentRef` and returns where to show the
 * share tooltip (document coordinates). Works with mouse, touch and keyboard
 * selection; hides on scroll, Escape or when the selection collapses.
 */
export const useHighlightShare = (contentRef) => {
  const [selection, setSelection] = useState(HIDDEN);

  useEffect(() => {
    let raf = 0;
    const read = () => {
      const sel = window.getSelection();
      const text = sel?.toString().trim() || "";
      if (!text || text.length < 3 || !sel.rangeCount || !contentRef.current?.contains(sel.anchorNode)) {
        setSelection((s) => (s.show ? HIDDEN : s));
        return;
      }
      // Ignore selections inside code blocks / interactive widgets.
      const host = sel.anchorNode.nodeType === 1 ? sel.anchorNode : sel.anchorNode.parentElement;
      if (host?.closest("pre, code, button, input, textarea, .bcp-wrap, .qz-wrap")) return;
      const rect = sel.getRangeAt(0).getBoundingClientRect();
      setSelection({ text: text.slice(0, 280), x: rect.left + rect.width / 2, y: rect.top + window.scrollY - 12, show: true });
    };
    const schedule = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(read); };
    const hide = () => setSelection((s) => (s.show ? HIDDEN : s));
    const onKey = (e) => { if (e.key === "Escape") hide(); else if (e.shiftKey) schedule(); };

    document.addEventListener("mouseup", schedule);
    document.addEventListener("touchend", schedule);
    document.addEventListener("keyup", onKey);
    window.addEventListener("scroll", hide, { passive: true });
    return () => {
      cancelAnimationFrame(raf);
      document.removeEventListener("mouseup", schedule);
      document.removeEventListener("touchend", schedule);
      document.removeEventListener("keyup", onKey);
      window.removeEventListener("scroll", hide);
    };
  }, [contentRef]);

  return selection;
};
