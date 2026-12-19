/**
 * curtain — the list → detail "zoom into the screen" transition, done with
 * plain DOM + Web Animations so it survives the route change (React unmounts
 * the list; the overlay stays until the detail hero is ready).
 *
 *   openCurtain(rect, src, color) → grows the cover from the card to full screen
 *   releaseCurtain()              → detail page calls it once its hero is painted
 */
const ID = "px-curtain";
const EASE = "cubic-bezier(0.76, 0, 0.24, 1)";
let timer = 0;

export const curtainActive = () => Boolean(document.getElementById(ID));

export const openCurtain = (rect, src, color = "#111") => {
  document.getElementById(ID)?.remove();
  const el = document.createElement("div");
  el.id = ID;
  el.setAttribute("aria-hidden", "true");
  Object.assign(el.style, {
    position: "fixed", zIndex: 9000, left: 0, top: 0, width: "100vw", height: "100vh",
    background: `${color} url("${src}") center 20% / cover no-repeat`, pointerEvents: "none",
    transformOrigin: "0 0", willChange: "clip-path",
  });
  document.body.appendChild(el);
  document.documentElement.dataset.pxCurtain = "1";
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const inset = `inset(${rect.top}px ${vw - rect.right}px ${vh - rect.bottom}px ${rect.left}px round 14px)`;
  el.animate(
    [{ clipPath: inset, filter: "brightness(1)" }, { clipPath: "inset(0px 0px 0px 0px round 0px)", filter: "brightness(0.82)" }],
    { duration: 760, easing: EASE, fill: "forwards" },
  );
  // Safety net: never leave the page covered (slow network, failed route).
  clearTimeout(timer);
  timer = setTimeout(() => releaseCurtain(), 4000);
  return new Promise((resolve) => setTimeout(resolve, 560));
};

export const releaseCurtain = () => {
  const el = document.getElementById(ID);
  delete document.documentElement.dataset.pxCurtain;
  clearTimeout(timer);
  if (!el) return;
  const anim = el.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 650, easing: "ease-out", fill: "forwards" });
  anim.onfinish = () => el.remove();
};
