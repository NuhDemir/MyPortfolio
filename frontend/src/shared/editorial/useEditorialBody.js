import { useEffect } from "react";

/**
 * useEditorialBody — portalled UI (modals: code viewer, playground,
 * newsletter) renders under <body>, outside the page's scope. While an
 * editorial page is mounted, mark <body> and mirror the palette + tone onto
 * it so those portals wear the same design.
 */
export const useEditorialBody = ({ accent, deep, soft, dark }) => {
  useEffect(() => {
    const b = document.body;
    b.classList.add("ed-body");
    return () => {
      b.classList.remove("ed-body");
      ["--ed-accent", "--ed-deep", "--ed-soft"].forEach((k) => b.style.removeProperty(k));
      delete b.dataset.edTone;
    };
  }, []);
  useEffect(() => {
    const b = document.body;
    if (accent) b.style.setProperty("--ed-accent", accent);
    if (deep) b.style.setProperty("--ed-deep", deep);
    if (soft) b.style.setProperty("--ed-soft", soft);
    b.dataset.edTone = dark ? "dark" : "light";
  }, [accent, deep, soft, dark]);
};

export default useEditorialBody;
