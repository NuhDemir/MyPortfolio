import { API_BASE_URL } from "../http/axiosClient.js";

const seen = new Set();
let sent = 0;

/** İstemci hatasını panele yansıtır. Sayfa başına en çok 10, aynı hata bir kez. */
export const reportClientError = (error) => {
  const message = String(error?.message ?? error ?? "").slice(0, 500);
  // Gezinme sırasında iptal edilen geçiş/istek hata değildir
  if (!message || /AbortError|Transition was (skipped|aborted)|ResizeObserver loop|canceled/i.test(`${error?.name} ${message}`)) return;
  if (import.meta.env.DEV || seen.has(message) || sent >= 10) return;
  seen.add(message);
  sent += 1;
  const body = JSON.stringify({ message, stack: String(error?.stack ?? "").slice(0, 4000), path: window.location.pathname, release: import.meta.env.VITE_COMMIT ?? "" });
  // text/plain: CORS ön isteği gerekmez, sayfa kapanırken de gider
  fetch(`${API_BASE_URL}/site/client-error`, { method: "POST", body, headers: { "Content-Type": "text/plain" }, keepalive: true, credentials: "omit" }).catch(() => {});
};

export const installErrorMirror = () => {
  window.addEventListener("error", (event) => reportClientError(event.error ?? event.message));
  window.addEventListener("unhandledrejection", (event) => reportClientError(event.reason));
};
