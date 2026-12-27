/**
 * Cloudflare Turnstile doğrulaması — env ile opsiyonel.
 * TURNSTILE_SECRET_KEY tanımlıysa yorum oluşturma zorunlu olarak
 * geçerli bir widget token'ı ister; tanımlı değilse devre dışıdır.
 */

const SITEVERIFY_URL = "https://challenges.cloudflare.com/turnstile/v0/siteverify";

export const isTurnstileEnabled = () => Boolean(process.env.TURNSTILE_SECRET_KEY);

export const verifyTurnstileToken = async (token, remoteIp) => {
  if (!token || typeof token !== "string") return false;

  const body = new URLSearchParams({
    secret: process.env.TURNSTILE_SECRET_KEY,
    response: token,
  });
  if (remoteIp) {
    body.set("remoteip", remoteIp);
  }

  try {
    const response = await fetch(SITEVERIFY_URL, {
      method: "POST",
      body,
      signal: AbortSignal.timeout(5000),
    });
    if (!response.ok) return false;

    const result = await response.json();
    return Boolean(result?.success);
  } catch {
    // Cloudflare'ye ulaşılamıyorsa güvenli tarafta kal
    return false;
  }
};

export default { isTurnstileEnabled, verifyTurnstileToken };
