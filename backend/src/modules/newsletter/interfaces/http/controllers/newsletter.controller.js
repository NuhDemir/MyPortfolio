import asyncHandler from "express-async-handler";
import crypto from "node:crypto";
import axios from "axios";
import { SubscriberModel } from "../../../infrastructure/persistence/mongoose/SubscriberModel.js";

const CONFIRMATION_TTL_HOURS = 48;

const confirmationLink = (token) =>
  `${process.env.FRONTEND_URL || "https://nuhdemir.dev"}/bulten-onay?token=${token}`;

const unsubscribeLink = (token) =>
  `${process.env.FRONTEND_URL || "https://nuhdemir.dev"}/bulten-cikis?token=${token}`;

/** Brevo transactional e-posta ile kendi DOI onay mailimizi gönder. */
const sendConfirmationEmail = async (email, token, unsubscribeToken) => {
  const apiKey = process.env.BREVO_API_KEY;
  if (!apiKey) return false;

  const senderEmail = process.env.BREVO_SENDER_EMAIL || "noreply@nuhdemir.dev";
  const senderName = process.env.BREVO_SENDER_NAME || "Nuh Demir";

  try {
    await axios.post(
      "https://api.brevo.com/v3/smtp/email",
      {
        sender: { email: senderEmail, name: senderName },
        to: [{ email }],
        subject: "Bülten aboneliğinizi onaylayın",
        htmlContent: `<p>Merhaba,</p>
<p>Bülten aboneliği talebiniz alındı. Onaylamak için aşağıdaki bağlantıya tıklayın (48 saat geçerli):</p>
<p><a href="${confirmationLink(token)}">Aboneliği onayla</a></p>
<p>Bu talebi siz yapmadıysanız bu e-postayı yok sayabilirsiniz; kayıt onaysız kalacaktır.</p>
<hr />
<p>Abonelikten çıkmak isterseniz: <a href="${unsubscribeLink(unsubscribeToken)}">Abonelikten ayrıl</a></p>`,
      },
      {
        headers: {
          "api-key": apiKey,
          "Content-Type": "application/json",
        },
      }
    );
    return true;
  } catch (error) {
    console.error("Brevo onay maili hatası:", error?.response?.data || error.message);
    return false;
  }
};

/** Onay sonrası Brevo listesine ekle (izinli kişi listesi). */
const addToBrevoList = async (email) => {
  const apiKey = process.env.BREVO_API_KEY;
  const listId = process.env.BREVO_LIST_ID;

  if (!apiKey || !listId) return;

  try {
    await axios.post(
      "https://api.brevo.com/v3/contacts",
      {
        email,
        listIds: [Number(listId)],
        updateEnabled: true,
      },
      {
        headers: {
          "api-key": apiKey,
          "Content-Type": "application/json",
        },
      }
    );
  } catch (error) {
    console.error("Brevo listeye ekleme hatası:", error?.response?.data || error.message);
  }
};

export const createNewsletterController = () => {
  const subscribe = asyncHandler(async (req, res) => {
    const { email } = req.body;

    if (!email) {
      res.status(400);
      throw new Error("Lütfen e-posta adresinizi girin.");
    }

    const normalizedEmail = String(email).trim().toLowerCase();
    let subscriber = await SubscriberModel.findOne({ email: normalizedEmail });

    if (subscriber && subscriber.status === "subscribed") {
      return res.status(200).json({ message: "Zaten bültene abonesiniz. Teşekkürler!" });
    }

    // Double opt-in: her talepte yeni onay token'ı üret (eski token'ları geçersiz kılar)
    const confirmationToken = crypto.randomBytes(32).toString("hex");
    const unsubscribeToken = crypto.randomBytes(32).toString("hex");
    const confirmationExpires = new Date(Date.now() + CONFIRMATION_TTL_HOURS * 60 * 60 * 1000);

    if (!subscriber) {
      subscriber = await SubscriberModel.create({
        email: normalizedEmail,
        status: "pending",
        ipAddress: req.ip,
        confirmationToken,
        confirmationExpires,
        unsubscribeToken,
      });
    } else {
      // Yeniden talep (pending/unsubscribed) → token'ları tazele
      await SubscriberModel.updateOne(
        { _id: subscriber._id },
        {
          $set: {
            status: "pending",
            confirmationToken,
            confirmationExpires,
            unsubscribeToken,
          },
        }
      );
    }

    const emailed = await sendConfirmationEmail(
      normalizedEmail,
      confirmationToken,
      unsubscribeToken
    );

    // Brevo tarafında kendi DOI şablonu kuruluysa onu da tetikle (mevcut davranış)
    const brevoApiKey = process.env.BREVO_API_KEY;
    const brevoListId = process.env.BREVO_LIST_ID;
    const brevoTemplateId = process.env.BREVO_DOI_TEMPLATE_ID;
    if (brevoApiKey && brevoTemplateId && brevoListId) {
      try {
        await axios.post(
          "https://api.brevo.com/v3/contacts/doubleOptinConfirmation",
          {
            email: normalizedEmail,
            includeListIds: [Number(brevoListId)],
            templateId: Number(brevoTemplateId),
            redirectionUrl: `${process.env.FRONTEND_URL || "https://nuhdemir.dev"}/`,
          },
          {
            headers: {
              "api-key": brevoApiKey,
              "Content-Type": "application/json",
            },
          }
        );
      } catch (error) {
        console.error("Brevo DOI hatası:", error?.response?.data || error.message);
      }
    }

    res.status(201).json({
      message: emailed
        ? "Abonelik talebiniz alındı! Onay e-postasını kontrol edin."
        : "Abonelik talebiniz alındı. E-posta gönderimi yapılandırılmamış; kaydınız onay bekliyor.",
    });
  });

  const confirm = asyncHandler(async (req, res) => {
    const { token } = req.body;

    if (!token) {
      res.status(400);
      throw new Error("Onay token'ı gereklidir.");
    }

    const subscriber = await SubscriberModel.findOne({ confirmationToken: token });

    if (!subscriber) {
      return res.status(400).json({ message: "Geçersiz veya zaten kullanılmış onay bağlantısı." });
    }
    if (subscriber.confirmationExpires && subscriber.confirmationExpires < new Date()) {
      return res.status(400).json({ message: "Onay bağlantısının süresi dolmuş. Lütfen yeniden abone olun." });
    }

    subscriber.status = "subscribed";
    subscriber.confirmationToken = undefined;
    subscriber.confirmationExpires = undefined;
    await subscriber.save();

    // Onaylanmış kişiyi Brevo listesine ancak bundan sonra ekle (GDPR/KVKK)
    await addToBrevoList(subscriber.email);

    res.json({ message: "Aboneliğiniz onaylandı. Teşekkürler!" });
  });

  const unsubscribe = asyncHandler(async (req, res) => {
    const { token } = req.body;

    if (!token) {
      res.status(400);
      throw new Error("Çıkış token'ı gereklidir.");
    }

    const subscriber = await SubscriberModel.findOne({ unsubscribeToken: token });
    if (!subscriber) {
      return res.status(400).json({ message: "Geçersiz çıkış bağlantısı." });
    }

    subscriber.status = "unsubscribed";
    await subscriber.save();

    res.json({ message: "Aboneliğinizden ayrıldınız." });
  });

  return {
    subscribe,
    confirm,
    unsubscribe,
  };
};

export default createNewsletterController;
