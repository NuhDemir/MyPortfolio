import express from "express";
import rateLimit from "express-rate-limit";
import { validateRequest } from "../../../../../shared/interfaces/http/middleware/validation.middleware.js";
import createAuthController from "../controllers/auth.controller.js";
import { loginSchema, registerSchema, twoFactorSchema } from "../validators/auth.schemas.js";

export const createAuthRouter = (dependencies) => {
  const router = express.Router();
  const controller = createAuthController(dependencies);
  const protect = dependencies.middleware.protect;

  const loginLimiter = rateLimit({
    windowMs: 60 * 60 * 1000, // 1 saat
    max: 5, // Her IP için maksimum 5 deneme
    message: {
      success: false,
      message: "Çok fazla başarısız giriş denemesi. Lütfen 1 saat sonra tekrar deneyin.",
    },
    standardHeaders: true,
    legacyHeaders: false,
  });

  const twoFactorLimiter = rateLimit({
    windowMs: 10 * 60 * 1000,
    max: 10, // kod denemeleri
    standardHeaders: true,
    legacyHeaders: false,
    message: { success: false, message: "Çok fazla kod denemesi. Lütfen 10 dakika sonra tekrar deneyin." },
  });

  const refreshLimiter = rateLimit({
    windowMs: 60 * 60 * 1000,
    max: 60,
    standardHeaders: true,
    legacyHeaders: false,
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

  // ── Public ────────────────────────────────────────────────────────────────
  router.post("/login", loginLimiter, validateRequest(loginSchema), controller.login);
  router.post("/login/2fa", twoFactorLimiter, validateRequest(twoFactorSchema), controller.loginTwoFactor);
  router.post("/login/webauthn", twoFactorLimiter, controller.loginWebAuthn);
  router.post("/refresh", refreshLimiter, controller.refresh);
  router.post(
    "/register",
    registerGate,
    validateRequest(registerSchema),
    controller.register
  );

  // ── Oturum (🔒) ───────────────────────────────────────────────────────────
  router.post("/logout", protect, controller.logout);
  router.post("/logout-all", protect, controller.logoutAll);
  router.get("/me", protect, controller.me);
  router.get("/sessions", protect, controller.sessions);
  router.delete("/sessions/:jti", protect, controller.revokeSession);

  // ── 2FA (🔒) ─────────────────────────────────────────────────────────────
  router.post("/2fa/setup", protect, controller.setupTwoFactor);
  router.post("/2fa/enable", twoFactorLimiter, protect, controller.enableTwoFactor);
  router.post("/2fa/disable", twoFactorLimiter, protect, controller.disableTwoFactor);

  // ── WebAuthn passkey (🔒) ─────────────────────────────────────────────────
  router.post("/webauthn/register/options", protect, controller.webauthnRegisterOptions);
  router.post("/webauthn/register/verify", protect, controller.webauthnRegisterVerify);
  router.get("/webauthn/credentials", protect, controller.webauthnList);
  router.delete("/webauthn/credentials/:credentialId", protect, controller.webauthnRemove);

  return router;
};

export default createAuthRouter;
