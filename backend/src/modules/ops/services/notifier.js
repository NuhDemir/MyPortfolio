import logger from "../../../shared/infrastructure/logging/logger.js";
import { emitEvent, onAnyEvent } from "../../../shared/infrastructure/events/eventBus.js";
import { withBreaker } from "../../../shared/infrastructure/http/circuitBreaker.js";
import { redactText } from "../../../shared/security/redact.js";
import { UserModel } from "../../auth/infrastructure/persistence/mongoose/UserModel.js";
import { NotificationModel } from "../models/index.js";
import { escapeHtml, isMailConfigured, sendMail } from "./mailer.js";

/** Olay → bildirim eşlemesi. Listede olmayan olay bildirim üretmez (yalnız SSE'ye gider). */
const TEMPLATES = {
  "comment.created": (p) => ({ title: "Yeni yorum onay bekliyor", body: `${p.author}: ${p.excerpt}`, link: "/admin/comments" }),
  "message.created": (p) => ({ title: "Yeni iletişim mesajı", body: `${p.name}: ${p.subject}`, link: "/admin/messages" }),
  "subscriber.confirmed": () => ({ title: "Yeni bülten abonesi", body: "Bir abone kaydını onayladı.", link: "/admin/newsletter" }),
  "links.broken": (p) => ({ title: `${p.broken} kırık kaynak linki`, body: `${p.checked} link tarandı.`, link: "/admin/resources", severity: "warning" }),
  "cron.failed": (p) => ({ title: `Cron hatası: ${p.jobName}`, body: p.error, link: "/admin/ops", severity: "critical" }),
  "job.failed": (p) => ({ title: `İş başarısız: ${p.type}`, body: p.error, link: "/admin/ops", severity: "warning" }),
  "alert.triggered": (p) => ({ title: p.title, body: p.body, link: "/admin/ops", severity: "critical" }),
  "auth.locked": () => ({ title: "Hesap kilitlendi", body: "Art arda hatalı giriş denemeleri algılandı.", link: "/admin/ops", severity: "critical" }),
  "auth.recovery_used": (p) => ({ title: "Yedek kodla giriş yapıldı", body: `Kalan yedek kod: ${p.left}`, link: "/admin/security", severity: "warning" }),
  "blog.auto_published": (p) => ({ title: "Zamanlanmış yazı yayınlandı", body: p.title, link: "/admin/blog" }),
};

const post = (name, url, body) =>
  withBreaker(name, async ({ signal }) => {
    const response = await fetch(url, { method: "POST", signal, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    return true;
  }, { timeoutMs: 6000, fallback: false });

const dispatchExternal = (note) => {
  // Üçüncü taraf kanallara kişisel veri gitmez
  const text = redactText(`${note.title}\n${note.body ?? ""}`);
  const { NOTIFY_TELEGRAM_BOT_TOKEN: token, NOTIFY_TELEGRAM_CHAT_ID: chat, NOTIFY_DISCORD_WEBHOOK_URL: discord, NOTIFY_SLACK_WEBHOOK_URL: slack } = process.env;
  return Promise.all([
    token && chat && post("telegram", `https://api.telegram.org/bot${token}/sendMessage`, { chat_id: chat, text }),
    discord && post("discord", discord, { content: text.slice(0, 1900), allowed_mentions: { parse: [] } }),
    slack && post("slack", slack, { text }),
  ]);
};

/** Kritik olaylar, tercihinde e-postayı açmış yöneticilere de gider. */
const mailAdmins = async (note) => {
  if (note.severity !== "critical" || !isMailConfigured()) return;
  const admins = await UserModel.find({ role: "admin", isActive: { $ne: false }, "preferences.notifications.email": true }).select("email").lean();
  for (const { email } of admins) await sendMail({ to: email, subject: `[Panel] ${note.title}`, html: `<p>${escapeHtml(note.title)}</p><p>${escapeHtml(note.body ?? "")}</p>` });
};

let rebuildTimer = null;
const scheduleRebuild = () => {
  const hook = process.env.NETLIFY_BUILD_HOOK_URL;
  if (!hook) return;
  // Art arda kaydetmeler tek rebuild'e indirgenir
  clearTimeout(rebuildTimer);
  rebuildTimer = setTimeout(() => post("netlify", hook, {}), 2 * 60_000);
  rebuildTimer.unref?.();
};

export const startNotifier = () =>
  onAnyEvent(async ({ type, payload }) => {
    if (type === "content.changed") scheduleRebuild();
    const template = TEMPLATES[type];
    if (!template) return;
    try {
      const doc = await NotificationModel.create({ type, severity: "info", ...template(payload) });
      emitEvent("notification.created", { id: String(doc._id), title: doc.title, severity: doc.severity });
      await Promise.all([dispatchExternal(doc), mailAdmins(doc)]);
    } catch (error) {
      logger.warn("Bildirim oluşturulamadı", { error: error.message });
    }
  });
