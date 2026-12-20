import axios from "axios";
import { readStoredUser, writeStoredUser, clearStoredUser } from "../auth/authStorage.js";
import { adminPath } from "../routing/adminPaths.js";

const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL?.trim() ||
  (window.location.hostname === "localhost"
    ? "http://localhost:5000/api"
    : "https://nuhdemirdev.onrender.com/api");

const axiosClient = axios.create({
  baseURL: API_BASE_URL,
  // Auth token'ları HttpOnly cookie ile taşınır — Bearer header'a gerek yok
  withCredentials: true,
});

let isRefreshing = false;
let refreshPromise = null;

/** Access token'ı HttpOnly refresh cookie'inden yenile. */
const refreshSession = () => {
  if (!isRefreshing) {
    isRefreshing = true;
    refreshPromise = axiosClient
      .post("/auth/refresh")
      .then((response) => {
        const user = response.data?.user;
        if (user) {
          // Oturum özetini tazele (kullanıcı adı/rol değişmiş olabilir)
          writeStoredUser(user);
        }
        return true;
      })
      .catch(() => false)
      .finally(() => {
        isRefreshing = false;
      });
  }
  return refreshPromise;
};

axiosClient.interceptors.request.use(
  (config) => {
    // Token localStorage'da tutulmadığından Authorization header eklenmez.
    // readStoredUser yalnızca istek içi kullanıcı özeti için kullanılır.
    void readStoredUser;
    return config;
  },
  (error) => Promise.reject(error)
);

axiosClient.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;
    const status = error.response?.status;

    // Refresh/login uçlarında 401 → döngüye girmeye çalışma
    const isAuthEndpoint =
      originalRequest?.url?.includes("/auth/refresh") ||
      originalRequest?.url?.includes("/auth/login");

    if (status === 401 && !isAuthEndpoint && !originalRequest?._sessionRetry) {
      const refreshed = await refreshSession();

      if (refreshed) {
        originalRequest._sessionRetry = true;
        return axiosClient(originalRequest);
      }
    }

    if (status === 401) {
      clearStoredUser();
      // Admin paneli dışındaki public akışları login'e atma
      if (originalRequest?.url?.includes("/admin")) {
        window.location.href = adminPath("login");
      }
    }

    return Promise.reject(error);
  }
);

export default axiosClient;
