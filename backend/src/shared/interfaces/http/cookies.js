/**
 * Bağımlılıksız cookie okuma yardımcıları.
 *
 * Express `res.cookie()` yanıt tarafını halleder; istek tarafındaki
 * `req.headers.cookie` ayrıştırması için (cookie-parser paketi yerine)
 * bu minimal yardımcı kullanılır. Portfolyo ihtiyacı: basit name=value
 * çiftleri, HttpOnly auth çerezleri.
 */

export const parseCookies = (header) => {
  const cookies = {};

  if (!header || typeof header !== "string") {
    return cookies;
  }

  for (const part of header.split(";")) {
    const index = part.indexOf("=");
    if (index === -1) continue;

    const name = part.slice(0, index).trim();
    const value = part.slice(index + 1).trim();
    if (!name) continue;

    try {
      cookies[name] = decodeURIComponent(value);
    } catch {
      // Hatalı kodlanmış değer: ham haliyle sakla
      cookies[name] = value;
    }
  }

  return cookies;
};

export default parseCookies;
