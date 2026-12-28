import { getPublic } from "@core";

const dedupe = (list) => {
  const map = new Map();
  for (const p of list) {
    const key = p.id || p.slug || p.title;
    if (key && !map.has(key)) map.set(key, p);
  }
  return Array.from(map.values());
};

export const fetchProjects = async (options = {}) => {
  const { signal, filters = {}, includeSource = false } = options;

  try {
    const response = await getPublic("/projects", {
      signal,
      params: filters,
    });
    const items = Array.isArray(response.data)
      ? response.data
      : Array.isArray(response.data?.items)
        ? response.data.items
        : response.data
          ? [response.data]
          : [];
    const normalized = dedupe(items);
    return includeSource
      ? { items: normalized, source: items.length > 0 ? "live" : "empty" }
      : normalized;
  } catch {
    return includeSource
      ? { items: [], source: "error" }
      : [];
  }
};

export const fetchProjectById = async (id, options = {}) => {
  const { signal } = options;
  try {
    const response = await getPublic(`/projects/${id}`, {
      signal,
    });
    if (response.data) return response.data;
  } catch {
    // fall through
  }
  return null;
};
