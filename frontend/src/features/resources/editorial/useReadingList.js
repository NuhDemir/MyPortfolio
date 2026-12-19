import { useCallback, useEffect, useState } from "react";

const STORAGE_KEY = "rx-reading-list-v1";
const SYNC_EVENT = "rx:reading-list-updated";

const readMap = () => {
  try {
    const raw = JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}");
    return raw && typeof raw === "object" && !Array.isArray(raw) ? raw : {};
  } catch {
    return {};
  }
};

const writeMap = (map) => {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(map));
    window.dispatchEvent(new CustomEvent(SYNC_EVENT));
  } catch {
    /* private mode */
  }
};

/**
 * useReadingList — personal browser-persisted reading shelf ("Okuma Listem").
 * Supports saving resources, checking items off as completed, and exporting
 * the user's curated study list as Markdown or plain links.
 */
export const useReadingList = () => {
  const [items, setItems] = useState(readMap);

  useEffect(() => {
    const sync = () => setItems(readMap());
    window.addEventListener(SYNC_EVENT, sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener(SYNC_EVENT, sync);
      window.removeEventListener("storage", sync);
    };
  }, []);

  const isSaved = useCallback((id) => Boolean(id && items[id]), [items]);
  const isDone = useCallback((id) => Boolean(id && items[id]?.done), [items]);

  const toggleSave = useCallback((id) => {
    if (!id) return;
    const current = readMap();
    if (current[id]) {
      delete current[id];
    } else {
      current[id] = { addedAt: Date.now(), done: false };
    }
    writeMap(current);
    setItems(current);
  }, []);

  const toggleDone = useCallback((id) => {
    if (!id) return;
    const current = readMap();
    if (!current[id]) return;
    current[id] = { ...current[id], done: !current[id].done };
    writeMap(current);
    setItems(current);
  }, []);

  const clearList = useCallback(() => {
    writeMap({});
    setItems({});
  }, []);

  const savedIds = Object.keys(items).sort((a, b) => (items[b]?.addedAt || 0) - (items[a]?.addedAt || 0));
  const count = savedIds.length;
  const doneCount = savedIds.filter((id) => items[id]?.done).length;

  const formatMarkdown = useCallback(
    (resources) => {
      const byId = new Map(resources.map((r) => [r.id, r]));
      const lines = savedIds
        .map((id) => {
          const r = byId.get(id);
          if (!r) return null;
          const check = items[id]?.done ? "x" : " ";
          const author = r.author ? ` — ${r.author}` : "";
          return `- [${check}] [${r.title}](${r.url || `${window.location.origin}/kaynaklar/${r.slug}`})${author} (${r.typeLabel})`;
        })
        .filter(Boolean);
      return `# Okuma Listem\n\n${lines.join("\n")}`;
    },
    [items, savedIds],
  );

  return {
    items,
    savedIds,
    count,
    doneCount,
    isSaved,
    isDone,
    toggleSave,
    toggleDone,
    clearList,
    formatMarkdown,
  };
};

export default useReadingList;
