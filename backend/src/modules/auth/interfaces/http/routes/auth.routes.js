import crypto from "node:crypto";
import express from "express";
import { rateLimit } from "../../../../../shared/interfaces/http/rateLimiter.js";
import { validateRequest } from "../../../../../shared/interfaces/http/middleware/validation.middleware.js";
import createAuthController from "../controllers/auth.controller.js";
import { codeSchema, loginSchema, passwordSchema, registerSchema, sudoSchema, twoFactorSchema } from "../validators/auth.schemas.js";

export const createAuthRouter = (dependencies) => {
  const router = express.Router();
  const controller = createAuthController(dependencies);
  const { protect } = dependencies.middleware;
  const admin = [protect, dependencies.middleware.authorizeAdmin];

  const loginLimiter = rateLimit({ name: "login",
    windowMs: 60 * 60 * 1000, // 1 saat
    max: 5, // Her IP için saatte en fazla 5 HATALI deneme
    skipSuccessfulRequests: true,
    message: {
      success: false,
      message: "Çok fazla başarısız giriş denemesi. Lütfen 1 saat sonra tekrar deneyin.",
    },
    standardHeaders: true,
    legacyHeaders: false,
  });

  const twoFactorLimiter = rateLimit({ name: "2fa",
    windowMs: 10 * 60 * 1000,
    max: 10, // hatalı kod denemeleri
    skipSuccessfulRequests: true,
    standardHeaders: true,
    legacyHeaders: false,
    message: { success: false, message: "Çok fazla kod denemesi. Lütfen 10 dakika sonra tekrar deneyin." },
  });

  const refreshLimiter = rateLimit({ name: "refresh",
    windowMs: 60 * 60 * 1000,
    max: 60,
    standardHeaders: true,
    legacyHeaders: false,
  });

  const sameSecret = (given, expected) => {
    const digest = (value) => crypto.createHash("sha256").update(String(value ?? "")).digest();
    return crypto.timingSafeEqual(digest(given), digest(expected));
  };

  // Admin kaydı varsayılan olarak KAPALIdır.
  // Açmanın iki yolu:
  //   1. ALLOW_ADMIN_REGISTER=true → geçici olarak herkese açık (ilk kurulum)
  //   2. ADMIN_INVITE_TOKEN=<gizli> → yalnızca doğru inviteToken gövdesini gönderen kayıt olabilir
  const registerGate = (req, res, next) => {
    const inviteToken = process.env.ADMIN_INVITE_TOKEN;
    const allowOpen = process.env.ALLOW_ADMIN_REGISTER === "true";

    if (allowOpen || (inviteToken && sameSecret(req.body?.inviteToken, inviteToken))) {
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
  router.post("/demo", refreshLimiter, controller.demo);
  router.post("/refresh", refreshLimiter, controller.refresh);
  router.post(
    "/register",
    loginLimiter,
    registerGate,
    validateRequest(registerSchema),
    controller.register
  );

  // ── Oturum (🔒) ───────────────────────────────────────────────────────────
  router.post("/logout", protect, controller.logout);
  router.post("/logout-all", ...admin, controller.logoutAll);
  router.get("/me", protect, controller.me);
  router.get("/sessions", ...admin, controller.sessions);
  router.delete("/sessions/:jti", ...admin, controller.revokeSession);

  // ── 2FA (🔒) ─────────────────────────────────────────────────────────────
  router.post("/2fa/setup", ...admin, controller.setupTwoFactor);
  router.get("/security-status", ...admin, controller.securityStatus);
  router.post("/sudo", twoFactorLimiter, ...admin, validateRequest(sudoSchema), controller.sudo);
  router.post("/password", twoFactorLimiter, ...admin, validateRequest(passwordSchema), controller.changePassword);
  router.post("/2fa/recovery-codes", twoFactorLimiter, ...admin, validateRequest(codeSchema), controller.regenerateRecoveryCodes);
  router.post("/2fa/enable", twoFactorLimiter, ...admin, controller.enableTwoFactor);
  router.post("/2fa/disable", twoFactorLimiter, ...admin, controller.disableTwoFactor);

  // ── WebAuthn passkey (🔒) ─────────────────────────────────────────────────
  router.post("/webauthn/register/options", ...admin, controller.webauthnRegisterOptions);
  router.post("/webauthn/register/verify", ...admin, controller.webauthnRegisterVerify);
  router.get("/webauthn/credentials", ...admin, controller.webauthnList);
  router.delete("/webauthn/credentials/:credentialId", ...admin, controller.webauthnRemove);

  return router;
};

export default createAuthRouter;
