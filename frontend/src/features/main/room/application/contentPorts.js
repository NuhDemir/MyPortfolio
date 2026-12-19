import { useEffect, useState } from "react";
import { fetchProjects } from "@features/projects/services/projectService.js";
import { fetchBlogs } from "@features/blog/services/blogService.js";
import { fetchResources } from "@features/resources/services/resourceService.js";

/**
 * Content ports: map feature services to the small view-models the room needs.
 * The scene/panels only know these shapes, never the backend payloads (ISP/DIP).
 */

const toProject = (p) => ({
  id: p.id || p._id || p.slug,
  slug: p.slug || p.id || p._id,
  title: p.title || "Adsız proje",
  tagline: p.tagline || p.description || "",
  tags: (p.tags || p.techStack || []).slice(0, 4).map((t) => (typeof t === "string" ? t : t?.name)).filter(Boolean),
  image: p.thumbnailUrl || p.imageUrl || null,
});

const toPost = (b) => ({
  id: b.id || b._id || b.slug,
  slug: b.slug || b.id || b._id,
  title: b.title || "Adsız yazı",
  excerpt: b.excerpt || b.summary || "",
  readingTime: b.readingTime || null,
  date: b.publishedAt || b.createdAt || null,
  category: typeof b.category === "string" ? b.category : b.category?.name || null,
  image: b.thumbnail?.url || (typeof b.thumbnail === "string" ? b.thumbnail : null) || b.coverImage || null,
  tags: (Array.isArray(b.tags) ? b.tags : []).map((t) => (typeof t === "string" ? t : t?.name)).filter(Boolean),
  author: b.author?.fullName || b.author?.username || "Nuh Demir",
});

const toResource = (r) => ({
  id: r.id || r._id || r.slug,
  slug: r.slug || r._id || r.id,
  title: r.title || "Adsız kaynak",
  description: r.description || "",
  type: r.type || "other",
  author: r.author || null,
  image: r.coverImage || null,
  imageFit: r.coverImageFit || "contain",
  tags: Array.isArray(r.tags) ? r.tags.filter(Boolean) : [],
  difficulty: r.difficulty || null,
  rating: Number(r.rating) || 0,
  externalUrl: r.url || null,
});

const PORTS = {
  projects: async (signal) => (await fetchProjects({ signal })).map(toProject),
  posts: async (signal) => (await fetchBlogs({ signal })).map(toPost),
  resources: async (signal) => (await fetchResources({ signal })).map(toResource),
};

const cache = new Map();

/** Fetch-once (per session) content hook: { data, status }. */
export const useContent = (kind, enabled = true) => {
  const [state, setState] = useState(() => cache.get(kind) || { data: [], status: "idle" });

  useEffect(() => {
    if (!enabled) return undefined;
    const hit = cache.get(kind);
    if (hit?.status === "ready") { setState(hit); return undefined; }
    const ctrl = new AbortController();
    setState({ data: [], status: "loading" });
    PORTS[kind](ctrl.signal)
      .then((data) => {
        const next = { data, status: data.length ? "ready" : "empty" };
        cache.set(kind, next);
        setState(next);
      })
      .catch(() => { if (!ctrl.signal.aborted) setState({ data: [], status: "error" }); });
    return () => ctrl.abort();
  }, [kind, enabled]);

  return state;
};
