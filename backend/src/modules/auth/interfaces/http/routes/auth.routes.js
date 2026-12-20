import express from "express";
import rateLimit from "express-rate-limit";
import { validateRequest } from "../../../../../shared/interfaces/http/middleware/validation.middleware.js";
import createAuthController from "../controllers/auth.controller.js";
import { loginSchema, registerSchema } from "../validators/auth.schemas.js";

export const createAuthRouter = (dependencies) => {
  const router = express.Router();
  const controller = createAuthController(dependencies);

  const loginLimiter = rateLimit({
    windowMs: 60 * 60 * 1000, // 1 saat
    max: 5, // Her IP için maksimum 5 deneme
    message: {
      success: false,
      message: "Çok fazla başarısız giriş denemesi. Lütfen 1 saat sonra tekrar deneyin.",
    },
    standardHeaders: true, // `RateLimit-*` başlıklarını döner
    legacyHeaders: false, // `X-RateLimit-*` başlıklarını devreden çıkarır
  });

  // Admin kaydı varsayılan olarak KAPALIdır.
  // Açmanın iki yolu:
  //   1. ALLOW_ADMIN_REGISTER=true → geçici olarak herkese açık (ilk kurulum)
  //   2. ADMIN_INVITE_TOKEN=<gizli> → yalnızca doğru inviteToken gövdesini gönderen kayıt olabilir
  const registerGate = (req, res, next) => {
    const inviteToken = process.env.ADMIN_INVITE_TOKEN;
    const allowOpen = process.env.ALLOW_ADMIN_REGISTER === "true";

    if (allowOpen || (inviteToken && req.body?.inviteToken === inviteToken)) {
      return next();
    }

    return res.status(403).json({
      success: false,
      message: "Yönetici kaydı şu anda devre dışı.",
    });
  };

  router.post("/login", loginLimiter, validateRequest(loginSchema), controller.login);
  router.post(
    "/register",
    registerGate,
    validateRequest(registerSchema),
    controller.register
  );

  return router;
};

export default createAuthRouter;
