import { useCallback } from "react";
import { useSearchParams } from "react-router-dom";

/** Filtreyi adres çubuğunda tutar: yenileme/geri tuşu korur, bağlantı paylaşılabilir. */
export const useUrlState = (name, fallback) => {
  const [params, setParams] = useSearchParams();
  const raw = params.get(name);
  const value = raw === null ? fallback : typeof fallback === "boolean" ? raw === "1" : raw;
  const setValue = useCallback(
    (next) =>
      setParams(
        () => {
          // Aynı anda çağrılan iki setter birbirini ezmesin: güncel adresi oku
          const current = new URLSearchParams(window.location.search);
          const resolved = typeof next === "function" ? next(current.get(name) ?? fallback) : next;
          const text = typeof resolved === "boolean" ? (resolved ? "1" : "0") : String(resolved ?? "");
          if (resolved === fallback || text === "") current.delete(name);
          else current.set(name, text);
          return current;
        },
        { replace: true },
      ),
    [fallback, name, setParams],
  );
  return [value, setValue];
};
