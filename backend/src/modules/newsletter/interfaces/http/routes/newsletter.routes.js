import { Router } from "express";
import { rateLimit } from "../../../../../shared/interfaces/http/rateLimiter.js";
import createNewsletterController from "../controllers/newsletter.controller.js";

export const createNewsletterRoutes = () => {
  const router = Router();
  const controller = createNewsletterController();

  // E-posta bombalamasına karşı dar limit
  const subscribeLimiter = rateLimit({ name: "newsletter",
    windowMs: 60 * 60 * 1000,
    max: 5,
    standardHeaders: true,
    legacyHeaders: false,
    message: { success: false, message: "Çok fazla abonelik talebi. Lütfen daha sonra tekrar deneyin." },
  });

  const tokenLimiter = rateLimit({ name: "newsletter-token", windowMs: 10 * 60 * 1000, max: 30, standardHeaders: true, legacyHeaders: false });

  // Herkese açık endpoint'ler
  router.post("/subscribe", subscribeLimiter, controller.subscribe);
  router.post("/confirm", tokenLimiter, controller.confirm);
  router.post("/unsubscribe", tokenLimiter, controller.unsubscribe);

  return router;
};

export default createNewsletterRoutes;
