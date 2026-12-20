import rateLimit from "express-rate-limit";

/**
 * Engagement uçları (like/view/upvote/click) için rate limit + opsiyonel
 * kaynak bazlı tekilleştirme guard'ı.
 *
 * - `max` / `windowMs`: IP başına istek üst sınırı (express-rate-limit).
 * - `dedupeWindowMs` > 0 ise aynı IP'nin aynı `:id` kaynağına yaptığı
 *   tekrar istekler bu pencere içinde 429 döner (sayaç manipülasyonuna karşı).
 *   Toggle semantiği olan uçlarda (delta ±1) dedupe KULLANILMAZ.
 * - state in-memory'dir (tek instance Render deployment); restart'ta sıfırlanır.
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
    const seen = new Map(); // key: `${ip}:${route}:${id}` → timestamp

    const dedupe = (req, res, next) => {
      const key = `${req.ip}:${req.baseUrl}:${req.params?.id ?? ""}`;
      const now = Date.now();

      // Tembel temizlik: harita büyüdüğünde süresi dolan girdileri at
      if (seen.size > 5000) {
        for (const [k, ts] of seen) {
          if (now - ts > dedupeWindowMs) seen.delete(k);
        }
      }

      const previous = seen.get(key);
      if (previous && now - previous < dedupeWindowMs) {
        return res.status(429).json({
          success: false,
          message: "Bu işlem az önce zaten kaydedildi.",
        });
      }

      seen.set(key, now);
      next();
    };

    chain.push(dedupe);
  }

  return chain;
};

export default createActionGuard;
