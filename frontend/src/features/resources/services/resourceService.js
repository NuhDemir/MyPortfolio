import { axiosClient } from "@core";

const REQUEST_TIMEOUT_MS = 8000;

const normalizeResource = (r) => ({
  ...r,
  id: r._id || r.id,
  rating: Number(r.rating) || 0,
  tags: Array.isArray(r.tags) ? r.tags : [],
});

const normalizeCollection = (payload) => {
  const items = Array.isArray(payload)
    ? payload
    : Array.isArray(payload?.items)
      ? payload.items
      : [];
  return items.map(normalizeResource);
};

const buildQueryParams = (filters = {}) => {
  const params = {};
  if (filters.type) params.type = filters.type;
  if (filters.tag) params.tag = filters.tag;
  if (filters.language) params.language = filters.language;
  if (filters.difficulty) params.difficulty = filters.difficulty;
  if (filters.featured !== undefined) params.featured = String(filters.featured);
  return params;
};

export const fetchResources = async (options = {}) => {
  const { signal, filters = {}, includeSource = false } = options;

  try {
    const response = await axiosClient.get("/resources", {
      timeout: REQUEST_TIMEOUT_MS,
      signal,
      params: buildQueryParams(filters),
    });
    const resources = normalizeCollection(response.data);
    return includeSource
      ? { items: resources, source: resources.length > 0 ? "live" : "empty" }
      : resources;
  } catch {
    return includeSource ? { items: [], source: "error" } : [];
  }
};

export const fetchResourceBySlug = async (slug, options = {}) => {
  const { signal } = options;

  try {
    const response = await axiosClient.get(`/resources/${slug}`, {
      timeout: REQUEST_TIMEOUT_MS,
      signal,
    });
    return normalizeResource(response.data);
  } catch {
    return null;
  }
};

export const trackResourceView = async (id) => {
  try {
    const { data } = await axiosClient.post(`/resources/${id}/view`, {}, { timeout: REQUEST_TIMEOUT_MS });
    return data;
  } catch {
    return null;
  }
};

export const toggleResourceUpvote = async (id, delta = 1) => {
  const { data } = await axiosClient.post(
    `/resources/${id}/upvote`,
    { delta },
    { timeout: REQUEST_TIMEOUT_MS },
  );
  return data;
};

export const trackResourceClick = async (id) => {
  try {
    const { data } = await axiosClient.post(`/resources/${id}/click`, {}, { timeout: REQUEST_TIMEOUT_MS });
    return data;
  } catch {
    return null;
  }
};
