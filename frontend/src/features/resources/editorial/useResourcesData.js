import { useCallback, useEffect, useState } from "react";
import {
  fetchResources,
  toggleResourceUpvote,
  trackResourceClick,
  trackResourceView,
} from "../services/resourceService.js";
import { toResources } from "./resource.js";

/* Shared session cache: list → detail → next resource transitions instantly. */
let cache = null;
let inflight = null;
const CACHE_EVENT = "rx:resources-cache-updated";

const patchCachedStats = (id, stats) => {
  if (!cache || !id || !stats) return;
  cache = cache.map((r) => (r.id === id ? { ...r, ...stats } : r));
  window.dispatchEvent(new CustomEvent(CACHE_EVENT));
};

const loadOnce = (force = false) => {
  if (!force && cache) return Promise.resolve({ items: cache, source: cache.length ? "live" : "empty" });
  if (!inflight) {
    inflight = fetchResources({ includeSource: true })
      .then(({ items, source }) => {
        const list = toResources(items);
        if (source !== "error") cache = list;
        return { items: list, source };
      })
      .finally(() => {
        inflight = null;
      });
  }
  return inflight;
};

/** All active resources (curated order) + status + retry. */
export const useResourcesData = () => {
  const [resources, setResources] = useState(() => cache ?? []);
  const [status, setStatus] = useState(
    cache ? (cache.length ? "ready" : "empty") : "loading",
  );
  const [tick, setTick] = useState(0);

  const retry = useCallback(() => {
    cache = null;
    setStatus("loading");
    setTick((n) => n + 1);
  }, []);

  useEffect(() => {
    const syncCache = () => {
      if (cache) setResources(cache);
    };
    window.addEventListener(CACHE_EVENT, syncCache);
    return () => window.removeEventListener(CACHE_EVENT, syncCache);
  }, []);

  useEffect(() => {
    let alive = true;
    let timer = 0;
    let attempts = 0;

    const run = async (force = false) => {
      const { items, source } = await loadOnce(force);
      if (!alive) return;

      if (source !== "error") {
        setResources(items);
        setStatus(items.length ? "ready" : "empty");
        return;
      }

      attempts += 1;
      if (attempts < 3) {
        timer = setTimeout(() => run(true), 2500);
      } else {
        setStatus((prev) => (prev === "ready" ? prev : "error"));
      }
    };

    run(tick > 0);
    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, [tick]);

  return {
    resources,
    status: status === "ready" && !resources.length ? "empty" : status,
    retry,
  };
};

/* ── Community engagement (upvotes, views, external clicks) ─────────────── */
const SEEN_KEY = "rx-seen";
const UPVOTED_KEY = "rx-upvoted";
const UPVOTE_EVENT = "rx:upvote-updated";

const readSet = (key) => {
  try {
    return new Set(JSON.parse(localStorage.getItem(key) || "[]"));
  } catch {
    return new Set();
  }
};
const writeSet = (key, set) => {
  try {
    localStorage.setItem(key, JSON.stringify([...set]));
  } catch {
    /* private mode */
  }
};
const isMongoId = (id) => /^[0-9a-f]{24}$/i.test(String(id || ""));

/** Shared upvote state across list cards & detail page. */
export const useResourceUpvotes = () => {
  const [upvoted, setUpvoted] = useState(() => readSet(UPVOTED_KEY));
  const [busyId, setBusyId] = useState(null);

  useEffect(() => {
    const sync = () => setUpvoted(readSet(UPVOTED_KEY));
    window.addEventListener(UPVOTE_EVENT, sync);
    return () => window.removeEventListener(UPVOTE_EVENT, sync);
  }, []);

  const isUpvoted = useCallback((id) => upvoted.has(id), [upvoted]);

  const toggle = useCallback(
    async (resource) => {
      const id = resource?.id;
      if (!isMongoId(id) || busyId === id) return null;

      const current = readSet(UPVOTED_KEY);
      const nextState = !current.has(id);
      const delta = nextState ? 1 : -1;

      setBusyId(id);
      if (nextState) current.add(id);
      else current.delete(id);
      writeSet(UPVOTED_KEY, current);
      setUpvoted(new Set(current));
      patchCachedStats(id, { upvotes: Math.max(0, (resource.upvotes || 0) + delta) });
      window.dispatchEvent(new CustomEvent(UPVOTE_EVENT));

      try {
        const stats = await toggleResourceUpvote(id, delta);
        if (stats) patchCachedStats(id, stats);
        return stats;
      } catch {
        // revert optimistic update on failure
        const rollback = readSet(UPVOTED_KEY);
        if (nextState) rollback.delete(id);
        else rollback.add(id);
        writeSet(UPVOTED_KEY, rollback);
        setUpvoted(new Set(rollback));
        patchCachedStats(id, { upvotes: Math.max(0, resource.upvotes || 0) });
        window.dispatchEvent(new CustomEvent(UPVOTE_EVENT));
        return null;
      } finally {
        setBusyId(null);
      }
    },
    [busyId],
  );

  const recordClick = useCallback((id) => {
    if (!isMongoId(id)) return;
    trackResourceClick(id).then((stats) => {
      if (stats) patchCachedStats(id, stats);
    });
  }, []);

  return { isUpvoted, toggle, recordClick, busyId };
};

/** Detail page engagement: tracks view once per browser + upvote/click controls. */
export const useResourceEngagement = (resource) => {
  const id = resource?.id;
  const { isUpvoted, toggle, recordClick } = useResourceUpvotes();
  const [counts, setCounts] = useState({ views: 0, upvotes: 0, clicks: 0 });

  useEffect(() => {
    if (!resource) return;
    setCounts({
      views: resource.views || 0,
      upvotes: resource.upvotes || 0,
      clicks: resource.clicks || 0,
    });
    const seen = readSet(SEEN_KEY);
    if (!isMongoId(id) || seen.has(id)) return;
    seen.add(id);
    writeSet(SEEN_KEY, seen);
    trackResourceView(id).then((stats) => {
      if (stats) {
        setCounts(stats);
        patchCachedStats(id, stats);
      }
    });
  }, [resource, id]);

  const toggleUpvote = useCallback(async () => {
    if (!resource) return;
    const nextDelta = isUpvoted(id) ? -1 : 1;
    setCounts((c) => ({ ...c, upvotes: Math.max(0, c.upvotes + nextDelta) }));
    const stats = await toggle(resource);
    if (stats) setCounts(stats);
  }, [resource, id, isUpvoted, toggle]);

  const onExternalClick = useCallback(() => {
    if (!id) return;
    setCounts((c) => ({ ...c, clicks: c.clicks + 1 }));
    recordClick(id);
  }, [id, recordClick]);

  return {
    ...counts,
    upvoted: isUpvoted(id),
    toggleUpvote,
    onExternalClick,
  };
};

export default useResourcesData;
