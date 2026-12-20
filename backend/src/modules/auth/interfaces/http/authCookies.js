/**
 * Auth çerezleri — token'lar localStorage yerine HttpOnly cookie'de taşınır.
 * XSS, token değerine JS üzerinden erişemez.
 *
 * Path kapsamı (kritik):
 *  - ACCESS cookie → path "/api": protect TÜM /api/* uçlarında okuduğu için
 *    çerez her API çağrısına gitmelidir. (/api/auth'e daraltılırsa login sonrası
 *    dashboard vb. uçlar çerezi göremez → "Yetkisiz, token geçersiz" 401.)
 *  - REFRESH cookie → path "/api/auth": yalnızca /auth/refresh okur; dar kapsamda
 *    tutmak token'ın gereksiz yere her istekte ağa çıkmasını önler.
 *
 * Prod (Netlify ⇄ Render, cross-site): SameSite=None + Secure zorunlu.
 * Dev (localhost:5173 ⇄ localhost:5000, aynı site): SameSite=Lax yeterli.
 */
const IS_PROD = process.env.NODE_ENV === "production";

export const ACCESS_COOKIE = "portfolio_access";
export const REFRESH_COOKIE = "portfolio_refresh";

const ACCESS_COOKIE_PATH = "/api";
const REFRESH_COOKIE_PATH = "/api/auth";

const baseCookieOptions = (path) => ({
  httpOnly: true,
  secure: IS_PROD,
  sameSite: IS_PROD ? "none" : "lax",
  path,
});

export const setAuthCookies = (res, { accessToken, refreshToken }) => {
  if (accessToken) {
    res.cookie(ACCESS_COOKIE, accessToken, {
      ...baseCookieOptions(ACCESS_COOKIE_PATH),
      maxAge: 1000 * 60 * 60 * 2, // access TTL (JWT_EXPIRES_IN ile uyumlu tutun)
    });
  }
  if (refreshToken) {
    res.cookie(REFRESH_COOKIE, refreshToken, {
      ...baseCookieOptions(REFRESH_COOKIE_PATH),
      maxAge: 1000 * 60 * 60 * 24 * Number(process.env.JWT_REFRESH_EXPIRES_IN_DAYS ?? 30),
    });
  }
};

export const clearAuthCookies = (res) => {
  // clearCookie, set anındaki path ile eşleşmelidir — yoksa çerez silinmez
  res.clearCookie(ACCESS_COOKIE, baseCookieOptions(ACCESS_COOKIE_PATH));
  res.clearCookie(REFRESH_COOKIE, baseCookieOptions(REFRESH_COOKIE_PATH));
};

export default { ACCESS_COOKIE, REFRESH_COOKIE, setAuthCookies, clearAuthCookies };
