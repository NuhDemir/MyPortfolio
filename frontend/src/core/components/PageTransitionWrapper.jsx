import { useEffect, useRef } from "react";
import { useLocation } from "react-router-dom";
import gsap from "gsap";

const DURATION = 0.35;

export const PageTransitionWrapper = ({ children }) => {
  const location = useLocation();
  const containerRef = useRef(null);
  const ctxRef = useRef(null);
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

    ctxRef.current?.revert();
    ctxRef.current = gsap.context(() => {
      const tl = gsap.timeline();
      tl.fromTo(
        containerRef.current,
        { x: 60, opacity: 0 },
        {
          x: 0,
          opacity: 1,
          duration: DURATION,
          ease: "power2.out",
          // A lingering transform makes this div the containing block of every
          // position:fixed descendant (navs, cursors, progress bars) — clear it.
          clearProps: "transform,opacity",
        },
      );
    });

    return () => ctxRef.current?.revert();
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
