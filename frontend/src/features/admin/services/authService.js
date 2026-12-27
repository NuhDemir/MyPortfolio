import { axiosClient } from "@core";
import { beginLogout, broadcastLogout } from "@core/auth/authChannel.js";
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
  beginLogout();
  try {
    await axiosClient.post("/auth/logout");
  } catch {
    // Oturum zaten yoksa sessiz geç
  }
  clearStoredUser();
  broadcastLogout();
  window.location.href = adminPath("login");
};

export const logoutAllDevices = async () => {
  beginLogout();
  try {
    await axiosClient.post("/auth/logout-all");
  } catch {
    // yine de yerel oturumu temizle
  }
  clearStoredUser();
  broadcastLogout();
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

const authCall = async (request, fallback) => {
  try {
    return (await request()).data;
  } catch (error) {
    throw extractErr(error, fallback);
  }
};

export const fetchSecurityStatus = () => authCall(() => axiosClient.get("/auth/security-status"), "Güvenlik durumu alınamadı.");
export const regenerateRecoveryCodes = (code) => authCall(() => axiosClient.post("/auth/2fa/recovery-codes", { code }), "Yedek kodlar yenilenemedi.");
export const changePassword = (payload) => authCall(() => axiosClient.post("/auth/password", payload), "Şifre değiştirilemedi.");
export const elevate = (payload) => authCall(() => axiosClient.post("/auth/sudo", payload), "Doğrulanamadı.");
export const startDemo = async () => {
  const data = await authCall(() => axiosClient.post("/auth/demo"), "Demo paneli şu an kapalı.");
  writeStoredUser(data.user);
  return data.user;
};

// ── Passkey (WebAuthn) ──────────────────────────────────────────────────────
const toBytes = (value) => Uint8Array.from(atob(value.replace(/-/g, "+").replace(/_/g, "/")), (char) => char.charCodeAt(0));
const toBase64Url = (buffer) => btoa(String.fromCharCode(...new Uint8Array(buffer))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
export const supportsPasskey = () => typeof window !== "undefined" && Boolean(window.PublicKeyCredential);
const decodeList = (list = []) => list.map((item) => ({ ...item, id: toBytes(item.id) }));

export const listPasskeys = () => authCall(() => axiosClient.get("/auth/webauthn/credentials"), "Passkey listesi alınamadı.");
export const removePasskey = (id) => authCall(() => axiosClient.delete(`/auth/webauthn/credentials/${encodeURIComponent(id)}`), "Passkey silinemedi.");
export const registerPasskey = async (name) => {
  const options = await authCall(() => axiosClient.post("/auth/webauthn/register/options"), "Passkey kaydı başlatılamadı.");
  const publicKey = options.publicKey ?? options;
  const credential = await navigator.credentials.create({
    publicKey: { ...publicKey, challenge: toBytes(publicKey.challenge), user: { ...publicKey.user, id: toBytes(publicKey.user.id) }, excludeCredentials: decodeList(publicKey.excludeCredentials) },
  });
  return authCall(
    () => axiosClient.post("/auth/webauthn/register/verify", { name, credential: { id: credential.id, rawId: toBase64Url(credential.rawId), type: credential.type, response: { clientDataJSON: toBase64Url(credential.response.clientDataJSON), attestationObject: toBase64Url(credential.response.attestationObject) } } }),
    "Passkey kaydedilemedi.",
  );
};
export const loginWithPasskey = async (preToken, options) => {
  const publicKey = options.publicKey ?? options;
  const assertion = await navigator.credentials.get({ publicKey: { ...publicKey, challenge: toBytes(publicKey.challenge), allowCredentials: decodeList(publicKey.allowCredentials) } });
  const { response } = assertion;
  const data = await authCall(
    () => axiosClient.post("/auth/login/webauthn", { preToken, credential: { id: assertion.id, rawId: toBase64Url(assertion.rawId), type: assertion.type, response: { clientDataJSON: toBase64Url(response.clientDataJSON), authenticatorData: toBase64Url(response.authenticatorData), signature: toBase64Url(response.signature) } } }),
    "Passkey doğrulanamadı.",
  );
  if (data.user) writeStoredUser(data.user);
  return data;
};
