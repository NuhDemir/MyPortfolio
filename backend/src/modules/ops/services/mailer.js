import { withBreaker } from "../../../shared/infrastructure/http/circuitBreaker.js";

export const escapeHtml = (value) =>
  String(value ?? "").replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]);

export const isMailConfigured = () => Boolean(process.env.BREVO_API_KEY);

/** Brevo transactional e-posta. Yapılandırma yoksa veya gönderim başarısızsa false. */
export const sendMail = async ({ to, subject, html, replyTo, headers }) => {
  if (!isMailConfigured()) return false;
  return withBreaker(
    "brevo",
    async ({ signal }) => {
      const response = await fetch("https://api.brevo.com/v3/smtp/email", {
        method: "POST",
        signal,
        headers: { "api-key": process.env.BREVO_API_KEY, "Content-Type": "application/json" },
        body: JSON.stringify({
          sender: { email: process.env.BREVO_SENDER_EMAIL || "noreply@nuhdemir.dev", name: process.env.BREVO_SENDER_NAME || "Nuh Demir" },
          to: [{ email: to }],
          subject,
          htmlContent: html,
          ...(replyTo ? { replyTo: { email: replyTo } } : {}),
          ...(headers ? { headers } : {}),
        }),
      });
      if (!response.ok) throw new Error(`Brevo HTTP ${response.status}`);
      return true;
    },
    { timeoutMs: 8000, fallback: false },
  );
};
