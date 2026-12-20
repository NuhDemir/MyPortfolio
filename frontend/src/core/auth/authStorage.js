const STORAGE_KEY = "userInfo";

const isBrowser =
  typeof window !== "undefined" && typeof window.localStorage !== "undefined";

/**
 * Oturum bilgisi deposu.
 *
 * GÜVENLİK NOTU: Token'lar burada TUTULMAZ — HttpOnly cookie'de yaşar
 * (backend /auth/login üzerinde set eder; JS erişemez). localStorage'da
 * yalnızca kimlik bilgisi olmayan oturum özeti durur:
 * { _id, username, email, role, twoFactorEnabled }
 */
export const readStoredUser = () => {
  if (!isBrowser) {
    return null;
  }

  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch (error) {
    console.error("Stored user verisi okunamadı:", error);
    window.localStorage.removeItem(STORAGE_KEY);
    return null;
  }
};

export const writeStoredUser = (user) => {
  if (!isBrowser) {
    return;
  }

  // Sunucu yanıtı token içerse bile depolamaya girmesin
  const { token, accessToken, refreshToken, ...safeUser } = user ?? {};
  void token;
  void accessToken;
  void refreshToken;

  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(safeUser));
  } catch (error) {
    console.error("Stored user verisi kaydedilemedi:", error);
  }
};

export const clearStoredUser = () => {
  if (!isBrowser) {
    return;
  }

  window.localStorage.removeItem(STORAGE_KEY);
};

/** Oturum özeti var mı? (token artık localStorage'da olmadığından anlamı değişti) */
export const hasStoredToken = () => {
  const user = readStoredUser();
  return Boolean(user?._id && user?.role);
};

export default {
  readStoredUser,
  writeStoredUser,
  clearStoredUser,
  hasStoredToken,
};
