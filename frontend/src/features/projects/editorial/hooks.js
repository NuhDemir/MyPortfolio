import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { openCurtain } from "./curtain.js";

/** Non-component helpers shared by the projects pages (kept apart for fast refresh). */
export const useFinePointer = () => {
  const [fine, setFine] = useState(() => typeof window !== "undefined" && window.matchMedia("(hover: hover) and (pointer: fine)").matches);
  useEffect(() => {
    const mq = window.matchMedia("(hover: hover) and (pointer: fine)");
    const on = () => setFine(mq.matches);
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, []);
  return fine;
};

const hostOf = (url) => {
  try { return new URL(url).host.replace(/^www\./, ""); } catch { return ""; }
};
export const hostFor = (p) => hostOf(p.live) || `${p.slug}.app`;

/** Click → the cover grows from its frame to full screen, then the route changes underneath. */
export const useOpenProject = (reduced) => {
  const navigate = useNavigate();
  return useCallback((project, el) => {
    const to = `/projects/${project.slug}`;
    const target = el?.querySelector?.(".px-frame__screen") || el;
    if (reduced || !target || !project.cover) { navigate(to); return; }
    openCurtain(target.getBoundingClientRect(), project.cover, project.base || project.color || "#111").then(() => navigate(to));
  }, [navigate, reduced]);
};

