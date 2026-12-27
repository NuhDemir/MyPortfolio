import asyncHandler from "express-async-handler";
import crypto from "node:crypto";
import { HttpError } from "../../../../../shared/errors/HttpError.js";
import logger from "../../../../../shared/infrastructure/logging/logger.js";
import { emitEvent } from "../../../../../shared/infrastructure/events/eventBus.js";
import { withBreaker } from "../../../../../shared/infrastructure/http/circuitBreaker.js";
import { sendMail } from "../../../../ops/services/mailer.js";
import { getSetting } from "../../../../ops/services/settings.service.js";
import { siteUrl } from "../../../../ops/services/site.service.js";
import { SubscriberModel } from "../../../infrastructure/persistence/mongoose/SubscriberModel.js";

const CONFIRMATION_TTL_HOURS = 48;
const EMAIL = /^[^\s@]{1,64}@[^\s@]+\.[^\s@]{2,}$/;
const newToken = () => crypto.randomBytes(32).toString("hex");
/** Yalnız düz metin token; {"$ne":null} gibi sorgu nesneleri reddedilir. */
const tokenOf = (value) => {
  if (typeof value !== "string" || !/^[a-f0-9]{64}$/.test(value)) throw new HttpError(400, "Geçersiz bağlantı.");
  return value;
};

const sendConfirmationEmail = (email, token, unsubscribeToken) =>
  sendMail({
    to: email,
    subject: "Bülten aboneliğinizi onaylayın",
    html: `<p>Merhaba,</p>
<p>Bülten aboneliği talebiniz alındı. Onaylamak için aşağıdaki bağlantıya tıklayın (${CONFIRMATION_TTL_HOURS} saat geçerli):</p>
<p><a href="${siteUrl()}/bulten-onay?token=${token}">Aboneliği onayla</a></p>
<p>Bu talebi siz yapmadıysanız bu e-postayı yok sayabilirsiniz; kayıt onaysız kalacaktır.</p>
<hr /><p>Abonelikten çıkmak isterseniz: <a href="${siteUrl()}/bulten-cikis?token=${unsubscribeToken}">Abonelikten ayrıl</a></p>`,
  });

const brevoContacts = (path, body) => {
  const { BREVO_API_KEY: apiKey, BREVO_LIST_ID: listId } = process.env;
  if (!apiKey || !listId) return Promise.resolve(false);
  return withBreaker("brevo", async ({ signal }) => {
    const response = await fetch(`https://api.brevo.com/v3/${path}`, {
      method: "POST",
      signal,
      headers: { "api-key": apiKey, "Content-Type": "application/json" },
      body: JSON.stringify(body(Number(listId))),
    });
    if (!response.ok) throw new Error(`Brevo HTTP ${response.status}`);
    return true;
  }, { fallback: false });
};

export const createNewsletterController = () => {
  const subscribe = asyncHandler(async (req, res) => {
    if (!getSetting("newsletterEnabled")) throw new HttpError(503, "Bülten kaydı geçici olarak kapalı.");
    const email = typeof req.body?.email === "string" ? req.body.email.trim().toLowerCase() : "";
    if (!EMAIL.test(email) || email.length > 200) throw new HttpError(400, "Geçerli bir e-posta adresi girin.");

    // Yanıt her durumda aynıdır: bir adresin abone olup olmadığı dışarıdan öğrenilemez
    const respond = () => res.status(201).json({ message: "Abonelik talebiniz alındı! Onay e-postasını kontrol edin." });
    const existing = await SubscriberModel.findOne({ email }).lean();
    if (existing?.status === "subscribed") return respond();

    const confirmationToken = newToken();
    const unsubscribeToken = newToken();
    await SubscriberModel.updateOne(
      { email },
      {
        $set: { status: "pending", confirmationToken, unsubscribeToken, confirmationExpires: new Date(Date.now() + CONFIRMATION_TTL_HOURS * 3_600_000) },
        $setOnInsert: { ipAddress: req.ip, source: "website" },
      },
      { upsert: true, runValidators: true },
    );

    const templateId = Number(process.env.BREVO_DOI_TEMPLATE_ID);
    const sent = templateId
      ? await brevoContacts("contacts/doubleOptinConfirmation", (listId) => ({ email, includeListIds: [listId], templateId, redirectionUrl: `${siteUrl()}/` }))
      : false;
    if (!sent && !(await sendConfirmationEmail(email, confirmationToken, unsubscribeToken))) {
      logger.warn("Bülten onay e-postası gönderilemedi (Brevo yapılandırması eksik veya hatalı)");
    }
    return respond();
  });

  const confirm = asyncHandler(async (req, res) => {
    const subscriber = await SubscriberModel.findOneAndUpdate(
      { confirmationToken: tokenOf(req.body?.token), confirmationExpires: { $gt: new Date() } },
      { $set: { status: "subscribed", subscribedAt: new Date() }, $unset: { confirmationToken: 1, confirmationExpires: 1 } },
      { returnDocument: "after" },
    ).lean();
    if (!subscriber) throw new HttpError(400, "Onay bağlantısı geçersiz, kullanılmış veya süresi dolmuş.");

    // KVKK/GDPR: Brevo listesine ancak onaydan sonra
    await brevoContacts("contacts", (listId) => ({ email: subscriber.email, listIds: [listId], updateEnabled: true }));
    emitEvent("subscriber.confirmed");
    res.json({ message: "Aboneliğiniz onaylandı. Teşekkürler!" });
  });

  /** Site bağlantısı (gövde) ve posta istemcisinin tek tık çıkışı (RFC 8058, sorgu) aynı uçtadır. */
  const unsubscribe = asyncHandler(async (req, res) => {
    const token = tokenOf(req.body?.token ?? req.query.token);
    const result = await SubscriberModel.updateOne({ unsubscribeToken: token }, { $set: { status: "unsubscribed", unsubscribedAt: new Date() } });
    if (!result.matchedCount) throw new HttpError(400, "Geçersiz çıkış bağlantısı.");
    res.json({ message: "Aboneliğinizden ayrıldınız." });
  });

  return { subscribe, confirm, unsubscribe };
};

export default createNewsletterController;
