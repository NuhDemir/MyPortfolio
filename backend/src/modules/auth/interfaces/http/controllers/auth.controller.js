import asyncHandler from "express-async-handler";
import loginAdminUseCase from "../../../application/use-cases/loginAdmin.use-case.js";
import registerAdminUseCase from "../../../application/use-cases/registerAdmin.use-case.js";
import logger from "../../../../../shared/infrastructure/logging/logger.js";
import {
  ACCESS_COOKIE,
  REFRESH_COOKIE,
  setAuthCookies,
  clearAuthCookies,
} from "../authCookies.js";

export const createAuthController = (dependencies) => {
  const login = asyncHandler(async (req, res) => {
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
      return res.status(200).json(result);
    }

    setAuthCookies(res, {
      accessToken: result.accessToken,
      refreshToken: result.refreshToken,
    });
    logger.info("Admin logged in", { username: result.user.username, id: result.user._id });
    res.json({ user: result.user });
  });

  const loginTwoFactor = asyncHandler(async (req, res) => {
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
    logger.info("Admin logged in (2FA)", { id: result.user._id });
    res.json({ user: result.user });
  });

  const loginWebAuthn = asyncHandler(async (req, res) => {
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
    logger.info("2FA enabled", { id: req.user.id });
    res.json(result);
  });

  const disableTwoFactor = asyncHandler(async (req, res) => {
    await dependencies.authService.disableTwoFactor(req.user.id, req.body?.code);
    dependencies.flushUserCache?.(req.user.id);
    logger.info("2FA disabled", { id: req.user.id });
    res.json({ success: true });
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
    webauthnRegisterOptions,
    webauthnRegisterVerify,
    webauthnList,
    webauthnRemove,
    register,
  };
};

export default createAuthController;
