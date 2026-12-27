import { axiosClient } from "@core";
import { trackEvent } from "@core/analytics/analyticsClient.js";

/** İletişim mesajını siteye ait gelen kutusuna iletir. */
export const submitContactForm = async ({ name, email, subject, _subject, topic, detail, message, company, cfTurnstileResponse }, source = "iletisim") => {
  try {
    await axiosClient.post("/site/contact", {
      name,
      email,
      subject: subject ?? _subject ?? topic ?? "",
      message: detail ? `${message}\n\nEk bilgi: ${detail}` : message,
      company: company || undefined,
      cfTurnstileResponse: cfTurnstileResponse || undefined,
    });
  } catch (error) {
    throw new Error(error.response?.data?.message ?? "Mesaj gönderilemedi. Bağlantınızı kontrol edip tekrar deneyin.");
  }
  trackEvent("contact_submit", { source });
};
