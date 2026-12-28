import { useCallback, useEffect, useState } from "react";
import { axiosClient } from "@core";
import { fetchProjects } from "../services/projectService.js";
import { toProjects } from "./project.js";

/* One shared request per session: list → detail → next project is instant. */
let cache = null;
let inflight = null;

const load = () => {
  if (cache) return Promise.resolve(cache);
  if (!inflight) {
    inflight = fetchProjects({ includeSource: true })
      .then(({ items, source }) => {
        const projects = toProjects(items);
        if (source === "error") throw new Error("Projelere ulaşılamıyor.");
        cache = projects;
        return projects;
      })
      .finally(() => { inflight = null; });
  }
  return inflight;
};

/** All published projects (curated order) + status: loading | ready | empty | error. */
export const useProjects = () => {
  const [projects, setProjects] = useState(() => cache ?? []);
  const [status, setStatus] = useState(cache ? (cache.length ? "ready" : "empty") : "loading");

  useEffect(() => {
    let alive = true;
    load()
      .then((list) => {
        if (!alive) return;
        setProjects(list);
        setStatus(list.length ? "ready" : "empty");
      })
      .catch(() => alive && setStatus("error"));
    return () => { alive = false; };
  }, []);

  return { projects, status };
};

const SEEN_KEY = "px-seen";
const LIKED_KEY = "px-liked";
const readSet = (key) => {
  try { return new Set(JSON.parse(localStorage.getItem(key) || "[]")); } catch { return new Set(); }
};
const writeSet = (key, set) => {
  try { localStorage.setItem(key, JSON.stringify([...set])); } catch { /* private mode */ }
};
const isMongoId = (id) => /^[0-9a-f]{24}$/i.test(String(id || ""));

/**
 * Server-side views (once per browser per project) and likes (toggle,
 * remembered locally so a reload keeps the heart filled).
 */
export const useProjectEngagement = (project) => {
  const id = project?.id;
  const [counts, setCounts] = useState({ views: 0, likes: 0 });
  const [liked, setLiked] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!project) return;
    setCounts({ views: project.views, likes: project.likes });
    setLiked(readSet(LIKED_KEY).has(id));
    const seen = readSet(SEEN_KEY);
    if (!isMongoId(id) || seen.has(id)) return;
    seen.add(id);
    writeSet(SEEN_KEY, seen);
    axiosClient.post(`/projects/${id}/view`).then(({ data }) => setCounts({ views: data.views, likes: data.likes })).catch(() => {});
  }, [project, id]);

  const toggleLike = useCallback(async () => {
    if (!isMongoId(id) || busy) return;
    const next = !liked;
    setBusy(true);
    setLiked(next);
    setCounts((c) => ({ ...c, likes: Math.max(0, c.likes + (next ? 1 : -1)) }));
    try {
      const { data } = await axiosClient.post(`/projects/${id}/like`, { delta: next ? 1 : -1 });
      setCounts({ views: data.views, likes: data.likes });
      const set = readSet(LIKED_KEY);
      if (next) set.add(id); else set.delete(id);
      writeSet(LIKED_KEY, set);
    } catch {
      setLiked(!next);
      setCounts((c) => ({ ...c, likes: Math.max(0, c.likes + (next ? -1 : 1)) }));
    } finally {
      setBusy(false);
    }
  }, [id, liked, busy]);

  return { ...counts, liked, toggleLike };
};
