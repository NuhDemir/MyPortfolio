import { useEffect, useRef } from "react";
import { useLocation } from "react-router-dom";

export const PageTransitionWrapper = ({ children }) => {
  const location = useLocation();
  const containerRef = useRef(null);
  const prevPathRef = useRef(location.pathname);

  useEffect(() => {
    if (prevPathRef.current === location.pathname) return;
    prevPathRef.current = location.pathname;

    if (!containerRef.current) return;
    // The projects "curtain" already covers the switch; a slide would show through it.
    if (document.documentElement.dataset.pxCurtain) {
      window.scrollTo({ top: 0, behavior: "instant" });
      return;
    }

    window.scrollTo({ top: 0, behavior: "instant" });

    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    // Animasyon bitince transform kalmaz: position:fixed alt öğeler etkilenmez
    containerRef.current.animate(
      [{ transform: "translateX(60px)", opacity: 0 }, { transform: "none", opacity: 1 }],
      { duration: 350, easing: "cubic-bezier(0.22, 1, 0.36, 1)" },
    );
  }, [location.pathname]);

  return (
    <div
      ref={containerRef}
      className="page-transition-wrapper"
      style={{ minHeight: "100vh" }}
    >
      {children}
    </div>
  );
};
