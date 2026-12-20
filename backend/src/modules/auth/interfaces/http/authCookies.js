/**
 * Auth çerezleri — token'lar localStorage yerine HttpOnly cookie'da taşınır.
 * XSS, token değerine JS üzerinden erişemez.
 *
 * Prod (Netlify ⇄ Render, cross-site): SameSite=None + Secure zorunlu.
 * Dev (localhost:5173 ⇄ localhost:5000, aynı site): SameSite=Lax yeterli.
 */
const IS_PROD = process.env.NODE_ENV === "production";

export const ACCESS_COOKIE = "portfolio_access";
export const REFRESH_COOKIE = "portfolio_refresh";

const baseCookieOptions = () => ({
  httpOnly: true,
  secure: IS_PROD,
  sameSite: IS_PROD ? "none" : "lax",
  path: "/api/auth", // yalnızca auth uçları çerezi taşır
});

export const setAuthCookies = (res, { accessToken, refreshToken }) => {
  const options = baseCookieOptions();

  if (accessToken) {
    res.cookie(ACCESS_COOKIE, accessToken, {
      ...options,
      maxAge: 1000 * 60 * 60 * 2, // access TTL (JWT_EXPIRES_IN ile uyumlu tutun)
    });
  }
  if (refreshToken) {
    res.cookie(REFRESH_COOKIE, refreshToken, {
      ...options,
      maxAge: 1000 * 60 * 60 * 24 * Number(process.env.JWT_REFRESH_EXPIRES_IN_DAYS ?? 30),
    });
  }
};

export const clearAuthCookies = (res) => {
  res.clearCookie(ACCESS_COOKIE, baseCookieOptions());
  res.clearCookie(REFRESH_COOKIE, baseCookieOptions());
};

export default { ACCESS_COOKIE, REFRESH_COOKIE, setAuthCookies, clearAuthCookies };
