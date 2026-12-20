import { axiosClient } from "@core";
import {
  clearStoredUser,
  readStoredUser,
  writeStoredUser,
} from "@core/auth/authStorage.js";
import { adminPath } from "../../../core/routing/adminPaths.js";

const extractErr = (error, fallback) =>
  new Error(error?.response?.data?.message || error?.message || fallback);

/**
 * Login → HttpOnly cookie oturumu. Yanıt:
 *  - { twoFactorRequired: true, preToken } → 2FA adımı
 *  - { user: {...} } → oturum kuruldu
 */
export const login = async (identity, password) => {
  try {
    const response = await axiosClient.post("/auth/login", {
      identity,
      password,
    });

    if (response.data?.user) {
      writeStoredUser(response.data.user);
    }
    return response.data;
  } catch (error) {
    throw extractErr(error, "Giriş başarısız. Lütfen bilgilerinizi kontrol edin.");
  }
};

/** 2FA kodu doğrula → oturum kurulur. */
export const verifyTwoFactor = async (preToken, code) => {
  try {
    const response = await axiosClient.post("/auth/login/2fa", {
      preToken,
      code,
    });

    if (response.data?.user) {
      writeStoredUser(response.data.user);
    }
    return response.data;
  } catch (error) {
    throw extractErr(error, "Doğrulama kodu hatalı.");
  }
};

/** Server tarafında oturumu kapat + yerel özeti temizle. */
export const logout = async () => {
  try {
    await axiosClient.post("/auth/logout");
  } catch {
    // Oturum zaten yoksa sessiz geç
  }
  clearStoredUser();
  window.location.href = adminPath("login");
};

export const logoutAllDevices = async () => {
  try {
    await axiosClient.post("/auth/logout-all");
  } catch {
    // yine de yerel oturumu temizle
  }
  clearStoredUser();
  window.location.href = adminPath("login");
};

export const getCurrentUser = () => readStoredUser();

// ── Güvenlik sayfası uçları ─────────────────────────────────────────────────

export const fetchSessions = async () => {
  try {
    const { data } = await axiosClient.get("/auth/sessions");
    return data.sessions ?? [];
  } catch (error) {
    throw extractErr(error, "Oturumlar yüklenemedi.");
  }
};

export const revokeSession = async (jti) => {
  try {
    await axiosClient.delete(`/auth/sessions/${jti}`);
  } catch (error) {
    throw extractErr(error, "Oturum kapatılamadı.");
  }
};

export const setupTwoFactor = async () => {
  try {
    const { data } = await axiosClient.post("/auth/2fa/setup");
    return data; // { secret, otpauthUrl }
  } catch (error) {
    throw extractErr(error, "2FA kurulumu başlatılamadı.");
  }
};

export const enableTwoFactor = async (code) => {
  try {
    const { data } = await axiosClient.post("/auth/2fa/enable", { code });
    return data; // { recoveryCodes: [...] }
  } catch (error) {
    throw extractErr(error, "Doğrulama kodu hatalı.");
  }
};

export const disableTwoFactor = async (code) => {
  try {
    await axiosClient.post("/auth/2fa/disable", { code });
  } catch (error) {
    throw extractErr(error, "2FA kapatılamadı.");
  }
};
