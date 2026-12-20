import { Router } from "express";
import rateLimit from "express-rate-limit";
import createNewsletterController from "../controllers/newsletter.controller.js";

export const createNewsletterRoutes = () => {
  const router = Router();
  const controller = createNewsletterController();

  // E-posta bombalamasına karşı dar limit
  const subscribeLimiter = rateLimit({
    windowMs: 60 * 60 * 1000,
    max: 5,
    standardHeaders: true,
    legacyHeaders: false,
    message: { success: false, message: "Çok fazla abonelik talebi. Lütfen daha sonra tekrar deneyin." },
  });

  // Herkese açık endpoint'ler
  router.post("/subscribe", subscribeLimiter, controller.subscribe);
  router.post("/confirm", controller.confirm);
  router.post("/unsubscribe", controller.unsubscribe);

  return router;
};

export default createNewsletterRoutes;
