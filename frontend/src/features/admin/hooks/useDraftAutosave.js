import { useCallback, useEffect, useRef, useState } from "react";
import { setDirty } from "../utils/dirtyState.js";

const PREFIX = "admin-draft:";
const MAX_AGE = 14 * 86_400_000;

const read = (key) => {
  try {
    const draft = JSON.parse(localStorage.getItem(PREFIX + key));
    return draft && Date.now() - draft.at < MAX_AGE ? draft : null;
  } catch {
    return null;
  }
};

/**
 * Düzenleyici içeriğini 1 sn'de bir yerel taslağa yazar.
 * Çökme/yanlış kapatma sonrası `recovery` dolu gelir; restore() formu geri yükler.
 */
export const useDraftAutosave = ({ key, active, data, onRestore }) => {
  const baseline = useRef(null);
  const [recovery, setRecovery] = useState(null);
  const [savedAt, setSavedAt] = useState(null);
  const serialized = active ? JSON.stringify(data) : "";

  useEffect(() => {
    baseline.current = null;
    setSavedAt(null);
    setRecovery(active ? read(key) : null);
    return () => setDirty(key, false);
  }, [active, key]);

  useEffect(() => {
    if (!active) return undefined;
    baseline.current ??= serialized;
    const changed = serialized !== baseline.current;
    setDirty(key, changed);
    if (!changed) return undefined;
    const timer = setTimeout(() => {
      try {
        localStorage.setItem(PREFIX + key, JSON.stringify({ at: Date.now(), data: JSON.parse(serialized) }));
        setSavedAt(Date.now());
      } catch {
        // Depolama dolu/kapalı: taslak alınamaz ama düzenleme sürer
      }
    }, 1000);
    return () => clearTimeout(timer);
  }, [active, key, serialized]);

  const clear = useCallback(() => {
    localStorage.removeItem(PREFIX + key);
    setDirty(key, false);
    setRecovery(null);
  }, [key]);

  const restore = useCallback(() => {
    if (recovery) onRestore(recovery.data);
    setRecovery(null);
  }, [onRestore, recovery]);

  return { recovery: recovery && JSON.stringify(recovery.data) !== serialized ? recovery : null, restore, discard: clear, clear, savedAt };
};
