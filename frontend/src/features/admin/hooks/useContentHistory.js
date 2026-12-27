import { useCallback, useEffect, useRef, useState } from "react";

/** Blok işlemlerini de kapsayan geri al / yinele; art arda yazılan harfler tek adımda toplanır. */
export const useContentHistory = (value, onChange, resetKey) => {
  const stack = useRef({ past: [], future: [], current: value, at: 0 });
  const [, refresh] = useState(0);

  useEffect(() => {
    stack.current = { past: [], future: [], current: null, at: 0 };
  }, [resetKey]);

  useEffect(() => {
    const history = stack.current;
    if (value === history.current) return;
    const now = Date.now();
    const small = Math.abs(value.length - (history.current?.length ?? 0)) <= 2;
    // Yalnız art arda yazım birleşir; blok ekleme/taşıma hep ayrı adımdır
    const typing = small && history.typing && now - history.at < 700;
    history.typing = small;
    if (history.current !== null && !typing) history.past = [...history.past.slice(-99), history.current];
    history.current = value;
    history.future = [];
    history.at = now;
    refresh((count) => count + 1);
  }, [value]);

  const step = useCallback((from, to) => {
    const history = stack.current;
    if (!history[from].length) return;
    const next = history[from].at(-1);
    history[from] = history[from].slice(0, -1);
    history[to] = [...history[to], history.current];
    history.current = next;
    history.at = 0;
    refresh((count) => count + 1);
    onChange(next);
  }, [onChange]);

  return {
    undo: useCallback(() => step("past", "future"), [step]),
    redo: useCallback(() => step("future", "past"), [step]),
    canUndo: stack.current.past.length > 0,
    canRedo: stack.current.future.length > 0,
  };
};
