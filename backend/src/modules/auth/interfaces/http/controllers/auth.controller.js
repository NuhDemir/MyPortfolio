import asyncHandler from "express-async-handler";
import loginAdminUseCase from "../../../application/use-cases/loginAdmin.use-case.js";
import registerAdminUseCase from "../../../application/use-cases/registerAdmin.use-case.js";
import { HttpError } from "../../../../../shared/errors/HttpError.js";
import { emitEvent } from "../../../../../shared/infrastructure/events/eventBus.js";
import { getSetting } from "../../../../ops/services/settings.service.js";
import { recordAudit } from "../../../../ops/services/audit.service.js";
import logger from "../../../../../shared/infrastructure/logging/logger.js";
import {
  REFRESH_COOKIE,
  setAuthCookies,
  clearAuthCookies,
} from "../authCookies.js";

/** Giriş denemesini (başarılı/başarısız) denetim izine yazar. */
const audited = (action, handler) =>
  asyncHandler(async (req, res) => {
    const base = {
      action,
      method: req.method,
      path: req.originalUrl,
      ip: req.ip,
      userAgent: (req.get("user-agent") ?? "").slice(0, 240),
      requestId: req.id,
    };
    try {
      const user = await handler(req, res);
      recordAudit({ ...base, success: true, statusCode: 200, actorId: String(user?._id ?? ""), actorName: user?.username ?? "", actorRole: user?.role ?? "" });
    } catch (error) {
      const statusCode = error.statusCode ?? 401;
      recordAudit({ ...base, success: false, statusCode, meta: { reason: error.code ?? "" } });
      if (statusCode === 423) emitEvent("auth.locked");
      throw error;
    }
  });

export const createAuthController = (dependencies) => {
  const login = audited("auth.login", async (req, res) => {
    const { username, email, identity, password } = req.body;
    const loginIdentity = identity ?? username ?? email;

    const result = await loginAdminUseCase(
      {
        identity: loginIdentity,
        password,
        ip: req.ip,
        userAgent: req.get("user-agent"),
      },
      dependencies
    );

    // 2FA/passkey açıksa oturum henüz kurulmaz; pre-token gövdede döner (5 dk ömürlü)
    if (result.twoFactorRequired) {
      res.status(200).json(result);
      return null;
    }

    setAuthCookies(res, {
      accessToken: result.accessToken,
      refreshToken: result.refreshToken,
    });
    logger.info("Admin logged in", { username: result.user.username, id: result.user._id });
    res.json({ user: result.user });
    return result.user;
  });

  const loginTwoFactor = audited("auth.login.2fa", async (req, res) => {
    const { preToken, code } = req.body;

    const result = await dependencies.authService.verifyTwoFactor({
      preToken,
      code,
      ip: req.ip,
      userAgent: req.get("user-agent"),
    });

    setAuthCookies(res, {
      accessToken: result.accessToken,
      refreshToken: result.refreshToken,
    });
    logger.info("Admin logged in (2FA)", { id: result.user._id, method: result.method });
    if (result.method === "recovery") emitEvent("auth.recovery_used", { left: result.recoveryCodesLeft });
    res.json({
      user: result.user,
      method: result.method,
      recoveryCodesLeft: result.recoveryCodesLeft,
      twoFactorNeedsReset: result.twoFactorNeedsReset,
    });
    return result.user;
  });

  const loginWebAuthn = audited("auth.login.passkey", async (req, res) => {
    const { preToken, credential } = req.body;

    if (!preToken || !credential?.id || !credential?.response?.authenticatorData) {
      res.status(400);
      throw new Error("Passkey doğrulama verisi eksik.");
    }

    const result = await dependencies.authService.webauthnLoginVerify({
      preToken,
      credential,
      ip: req.ip,
      userAgent: req.get("user-agent"),
    });

    setAuthCookies(res, {
      accessToken: result.accessToken,
      refreshToken: result.refreshToken,
    });
    logger.info("Admin logged in (passkey)", { id: result.user._id });
    res.json({ user: result.user });
    return result.user;
  });

  const refresh = asyncHandler(async (req, res) => {
    const refreshToken = req.cookies?.[REFRESH_COOKIE];
    if (!refreshToken) {
      res.status(401);
      throw new Error("Refresh token bulunamadı.");
    }

    try {
      const result = await dependencies.authService.refresh({
        refreshToken,
        ip: req.ip,
      });
      // Rotation: yeni refresh token da çereze yazılır (eski geçersizleşir)
      setAuthCookies(res, {
        accessToken: result.accessToken,
        refreshToken: result.refreshToken,
      });
      res.json({ user: result.user });
    } catch (error) {
      clearAuthCookies(res);
      res.status(401);
      throw new Error("Oturum yenilenemedi. Lütfen tekrar giriş yapın.");
    }
  });

  const logout = asyncHandler(async (req, res) => {
    // protect req.tokenDecoded'ı koyar (sid = oturum jti)
    const sessionId = req.tokenDecoded?.sid;
    await dependencies.authService.logout(sessionId);
    clearAuthCookies(res);
    res.json({ success: true });
  });

  const logoutAll = asyncHandler(async (req, res) => {
    await dependencies.authService.logoutAll(req.user.id);
    dependencies.flushUserCache?.(req.user.id);
    clearAuthCookies(res);
    res.json({ success: true });
  });

  const me = asyncHandler(async (req, res) => {
    res.json({
      user: {
        _id: req.user.id,
        username: req.user.username,
        email: req.user.email,
        role: req.user.role,
        twoFactorEnabled: req.user.twoFactorEnabled ?? false,
      },
    });
  });

  const sessions = asyncHandler(async (req, res) => {
    const list = await dependencies.authService.listSessions(req.user.id);
    res.json({
      sessions: list.map((session) => ({
        ...session,
        current: session.jti === req.tokenDecoded?.sid,
      })),
    });
  });

  const revokeSession = asyncHandler(async (req, res) => {
    await dependencies.authService.revokeSession(req.user.id, req.params.jti);
    res.json({ success: true });
  });

  // ── 2FA yaşam döngüsü ────────────────────────────────────────────────────

  const setupTwoFactor = asyncHandler(async (req, res) => {
    const result = await dependencies.authService.setupTwoFactor(req.user.id);
    res.json(result);
  });

  const enableTwoFactor = asyncHandler(async (req, res) => {
    const result = await dependencies.authService.enableTwoFactor(
      req.user.id,
      req.body?.code
    );
    dependencies.flushUserCache?.(req.user.id);
    logger.info("2FA enabled", { id: req.user.id });
    res.json(result);
  });

  const disableTwoFactor = asyncHandler(async (req, res) => {
    await dependencies.authService.disableTwoFactor(req.user.id, req.body?.code);
    dependencies.flushUserCache?.(req.user.id);
    logger.info("2FA disabled", { id: req.user.id });
    res.json({ success: true });
  });

  const regenerateRecoveryCodes = asyncHandler(async (req, res) => {
    res.set("Cache-Control", "no-store").json(await dependencies.authService.regenerateRecoveryCodes(req.user.id, req.body.code));
  });

  const securityStatus = asyncHandler(async (req, res) => {
    res.json(await dependencies.authService.securityStatus(req.user.id));
  });

  const changePassword = asyncHandler(async (req, res) => {
    await dependencies.authService.changePassword(req.user.id, req.body);
    dependencies.flushUserCache?.(req.user.id);
    clearAuthCookies(res);
    res.json({ success: true });
  });

  const sudo = asyncHandler(async (req, res) => {
    res.json(await dependencies.authService.elevateSession(req.user.id, req.tokenDecoded?.sid, req.body));
  });

  /** Salt okunur demo oturumu: yenileme token'ı ve kullanıcı kaydı yoktur. */
  const demo = asyncHandler(async (_req, res) => {
    if (!getSetting("demoAdminEnabled")) throw new HttpError(404, "Demo paneli kapalı.");
    setAuthCookies(res, { accessToken: dependencies.tokenService.signAccessToken({ id: "demo", tokenVersion: 0, sessionId: null }) });
    res.json({ user: { _id: "demo", username: "demo", email: "", role: "viewer", twoFactorEnabled: false } });
  });

  // ── WebAuthn (passkey) ────────────────────────────────────────────────────

  const webauthnRegisterOptions = asyncHandler(async (req, res) => {
    const options = await dependencies.authService.webauthnRegisterOptions(req.user.id);
    res.json(options);
  });

  const webauthnRegisterVerify = asyncHandler(async (req, res) => {
    const result = await dependencies.authService.webauthnRegisterVerify(
      req.user.id,
      req.body?.credential
    );
    dependencies.flushUserCache?.(req.user.id);
    logger.info("Passkey registered", { id: req.user.id });
    res.json(result);
  });

  const webauthnList = asyncHandler(async (req, res) => {
    const credentials = await dependencies.authService.webauthnListCredentials(req.user.id);
    res.json({ credentials });
  });

  const webauthnRemove = asyncHandler(async (req, res) => {
    const result = await dependencies.authService.webauthnRemoveCredential(
      req.user.id,
      req.params.credentialId
    );
    logger.info("Passkey removed", { id: req.user.id });
    res.json(result);
  });

  const register = asyncHandler(async (req, res) => {
    const { username, email, password } = req.body;
    const result = await registerAdminUseCase(
      {
        username,
        email,
        password,
        ip: req.ip,
        userAgent: req.get("user-agent"),
      },
      dependencies
    );

    setAuthCookies(res, {
      accessToken: result.accessToken,
      refreshToken: result.refreshToken,
    });
    logger.info("Admin registered", { username: result.user.username, id: result.user._id });
    res.status(201).json({ user: result.user });
  });

  return {
    login,
    loginTwoFactor,
    loginWebAuthn,
    refresh,
    logout,
    logoutAll,
    me,
    sessions,
    revokeSession,
    setupTwoFactor,
    enableTwoFactor,
    disableTwoFactor,
    regenerateRecoveryCodes,
    securityStatus,
    changePassword,
    sudo,
    demo,
    webauthnRegisterOptions,
    webauthnRegisterVerify,
    webauthnList,
    webauthnRemove,
    register,
  };
};

export default createAuthController;
