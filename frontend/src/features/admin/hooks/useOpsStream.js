import { useEffect, useRef, useState } from "react";
import { API_BASE_URL } from "@core";

/** Panel canlı akışı (SSE). Sekme gizliyken bağlantı kapanır; tarayıcı kopunca kendisi bağlanır. */
export const useOpsStream = (enabled, onActivity) => {
  const [metrics, setMetrics] = useState(null);
  const handler = useRef(onActivity);
  useEffect(() => {
    handler.current = onActivity;
  });
  useEffect(() => {
    if (!enabled) return undefined;
    let source = null;
    const sync = () => {
      if (document.hidden) {
        source?.close();
        source = null;
      } else if (!source) {
        source = new EventSource(`${API_BASE_URL}/ops/stream`, { withCredentials: true });
        source.addEventListener("metrics", (event) => setMetrics(JSON.parse(event.data)));
        source.addEventListener("activity", (event) => handler.current?.(JSON.parse(event.data)));
      }
    };
    sync();
    document.addEventListener("visibilitychange", sync);
    return () => {
      document.removeEventListener("visibilitychange", sync);
      source?.close();
    };
  }, [enabled]);
  return metrics;
};
