import { increment } from "../../../infrastructure/cache/stateStore.js";
import { rateLimit } from "../../../../shared/interfaces/http/rateLimiter.js";

/**
 * Engagement uçları (like/view/upvote/click) için rate limit + opsiyonel
 * kaynak bazlı tekilleştirme guard'ı.
 *
 * - `max` / `windowMs`: IP başına istek üst sınırı (express-rate-limit).
 * - `dedupeWindowMs` > 0 ise aynı IP'nin aynı `:id` kaynağına yaptığı
 *   tekrar istekler bu pencere içinde 429 döner (sayaç manipülasyonuna karşı).
 *   Toggle semantiği olan uçlarda (delta ±1) dedupe KULLANILMAZ.
 * - Sayaçlar stateStore'dadır: Upstash tanımlıysa kalıcı ve ortak, değilse bellek içi.
 *
 * Kullanım:
 *   router.post("/:id/like", ...createActionGuard({ windowMs: 3600_000, max: 20, dedupeWindowMs: 3600_000 }), controller.like);
 */
export const createActionGuard = ({
  windowMs = 60 * 1000,
  max = 60,
  dedupeWindowMs = 0,
  message = "Çok fazla istek gönderildi. Lütfen daha sonra tekrar deneyin.",
} = {}) => {
  const chain = [];

  chain.push(
    rateLimit({
      windowMs,
      max,
      standardHeaders: true,
      legacyHeaders: false,
      message: { success: false, message },
    })
  );

  if (dedupeWindowMs > 0) {
    const dedupe = async (req, res, next) => {
      const { hits } = await increment(`dedupe:${req.ip}:${req.baseUrl}${req.route?.path ?? ""}:${req.params?.id ?? ""}`, dedupeWindowMs);
      if (hits > 1) return res.status(429).json({ success: false, message: "Bu işlem az önce zaten kaydedildi." });
      return next();
    };

    chain.push(dedupe);
  }

  return chain;
};

export default createActionGuard;
