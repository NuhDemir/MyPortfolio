import axios from "axios";
import { readStoredUser, clearStoredUser } from "../auth/authStorage.js";
import { adminPath } from "../routing/adminPaths.js";

const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL?.trim() ||
  (window.location.hostname === "localhost"
    ? "http://localhost:5000/api"
    : "https://nuhdemirdev.onrender.com/api");

const axiosClient = axios.create({
  baseURL: API_BASE_URL,
});

axiosClient.interceptors.request.use(
  (config) => {
    const user = readStoredUser();
    if (user?.token) {
      config.headers.Authorization = `Bearer ${user.token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

axiosClient.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      clearStoredUser();
      window.location.href = adminPath("login");
    }

    return Promise.reject(error);
  }
);

export default axiosClient;
