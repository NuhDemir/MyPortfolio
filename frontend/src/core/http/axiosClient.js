import axios from "axios";
import { clearStoredUser, readStoredUser, writeStoredUser } from "../auth/authStorage.js";
import { broadcastLogout, isLoggingOut } from "../auth/authChannel.js";
import { adminPath, isAdminPath } from "../routing/adminPaths.js";

export const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL?.trim() ||
  (window.location.hostname === "localhost"
    ? "http://localhost:5000/api"
    : "https://nuhdemirdev.onrender.com/api");

const axiosClient = axios.create({
  baseURL: API_BASE_URL,
  // Auth token'ları HttpOnly cookie ile taşınır — Bearer header'a gerek yok
  withCredentials: true,
});

// ── İyimser kilit: düzenleyici açıkken kaydın sürümü If-Match ile gider ─────
const openVersions = new Map();
const recordKey = (url = "") => {
  const path = url.split("?")[0];
  if (path === "/about/admin/content") return "about";
  return path.match(/^\/(?:blog|projects|resources)\/([a-f0-9]{24})$/i)?.[1] ?? null;
};
export const trackVersion = (id, updatedAt) => {
  if (id && updatedAt) openVersions.set(String(id), updatedAt);
};
export const untrackVersion = (id) => openVersions.delete(String(id));

// ── Sudo: hassas işlemde parola/kod penceresi, sonra istek aynen tekrarlanır ─
let sudoPrompt = null;
export const setSudoPrompt = (prompt) => {
  sudoPrompt = prompt;
};

let refreshPromise = null;
/** Access token'ı HttpOnly refresh cookie'inden yenile (eşzamanlı 401'ler tek istek). */
const refreshSession = () => {
  refreshPromise ??= axiosClient
    .post("/auth/refresh")
    .then(({ data }) => {
      if (data?.user) writeStoredUser(data.user);
      return true;
    })
    .catch(() => false)
    .finally(() => {
      refreshPromise = null;
    });
  return refreshPromise;
};

axiosClient.interceptors.request.use((config) => {
  if (isLoggingOut() && !config.url?.includes("/auth/")) throw new axios.CanceledError("Oturum kapatılıyor.");
  const method = config.method?.toLowerCase();
  const key = method === "put" ? recordKey(config.url) : null;
  if (key && openVersions.has(key) && !config.skipVersionCheck) config.headers.set("If-Match", `"${openVersions.get(key)}"`);
  // Ağ kopması sonrası yeniden denenen POST ikinci kayıt oluşturmasın
  if (method === "post" && readStoredUser()?.role === "admin" && !config.url?.includes("/auth/")) {
    if (!config.headers.has("Idempotency-Key")) config.headers.set("Idempotency-Key", crypto.randomUUID());
  }
  return config;
});

axiosClient.interceptors.response.use(
  (response) => {
    const key = response.config.method === "put" ? recordKey(response.config.url) : null;
    if (key && openVersions.has(key) && response.data?.updatedAt) openVersions.set(key, response.data.updatedAt);
    return response;
  },
  async (error) => {
    const request = error.config;
    const status = error.response?.status;
    const code = error.response?.data?.code;
    if (!request) return Promise.reject(error);

    if (code === "SUDO_REQUIRED" && sudoPrompt && !request._sudoRetry) {
      if (await sudoPrompt()) return axiosClient({ ...request, _sudoRetry: true });
      error.response.data.message = "İşlem iptal edildi: kimlik doğrulanmadı.";
      return Promise.reject(error);
    }

    if (code === "EDIT_CONFLICT" && !request.skipVersionCheck) {
      const overwrite = window.confirm("Bu kayıt siz düzenlerken başka bir sekmede değişti.\n\nYine de sizin sürümünüzle üzerine yazılsın mı? (Önceki hali sürüm geçmişinde kalır.)");
      if (overwrite) {
        request.headers.delete("If-Match");
        return axiosClient({ ...request, skipVersionCheck: true });
      }
      return Promise.reject(error);
    }

    // Refresh/login uçlarında 401 → döngüye girmeye çalışma
    const isAuthEndpoint = /\/auth\/(refresh|login|sudo)/.test(request.url ?? "");
    if (status === 401 && !isAuthEndpoint && !request._sessionRetry && readStoredUser()) {
      if (await refreshSession()) return axiosClient({ ...request, _sessionRetry: true });
      clearStoredUser();
      broadcastLogout();
      // Yalnız panelde login'e yönlendir; ziyaretçi sayfasında kalır
      if (isAdminPath(window.location.pathname)) window.location.href = adminPath("login");
    }
    return Promise.reject(error);
  },
);

/** Sunucu hatası → okunur mesaj + alan bazlı Zod sorunları. */
export const toApiError = (error, fallback) => {
  const data = error?.response?.data;
  const result = new Error(data?.message ?? (error?.response ? fallback : error?.message) ?? fallback);
  result.status = error?.response?.status;
  result.code = data?.code;
  result.issues = (data?.errors ?? data?.issues ?? []).map((issue) => ({
    path: Array.isArray(issue.path) ? issue.path.join(".") : (issue.path ?? ""),
    message: issue.message,
  }));
  return result;
};

export default axiosClient;
