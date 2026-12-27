import crypto from "node:crypto";
import {
  generateTotpSecret,
  matchTotpStep,
  verifyTotp,
  buildOtpauthUrl,
} from "../../infrastructure/security/TotpService.js";
import SecretBox, { resolveTwoFactorKeys } from "../../infrastructure/security/SecretBox.js";
import { HttpError } from "../../../../shared/errors/HttpError.js";
import { qrSvgDataUrl } from "../../infrastructure/security/QrCode.js";
import {
  getWebAuthnConfig,
  generateWebAuthnChallenge,
  verifyRegistration,
  verifyAssertion,
  buildRegistrationOptions,
} from "../../infrastructure/security/WebAuthnService.js";

const SESSION_TTL_MS = () => {
  const days = Number(process.env.JWT_REFRESH_EXPIRES_IN_DAYS ?? 30);
  return (Number.isFinite(days) ? days : 30) * 24 * 60 * 60 * 1000;
};

// Rotasyondan sonra eski refresh token'a tanınan çok-sekme yarış toleransı
const REFRESH_GRACE_MS = 60 * 1000;
const SUDO_TTL_MS = 10 * 60 * 1000;

const sha256Hex = (value) =>
  crypto.createHash("sha256").update(String(value)).digest("hex");

export class AuthService {
  constructor({
    userRepository,
    passwordHasher,
    tokenService,
    sessionRepository = null,
    secretBox = null,
  }) {
    this.userRepository = userRepository;
    this.passwordHasher = passwordHasher;
    this.tokenService = tokenService;
    this.sessionRepository = sessionRepository;
    // 2FA secret'ları DB'de şifreli durur; anahtar JWT_SECRET'ten türetilir
    this.secretBox = secretBox;
  }

  async login({ identity, password, ip, userAgent }) {
    const user = await this.userRepository.findByIdentity(identity);

    if (!user || user.isActive === false) {
      throw new HttpError(401, "Kullanıcı bulunamadı veya bilgiler hatalı.", { code: "BAD_CREDENTIALS" });
    }

    this.assertNotLocked(user);

    const isMatch = await this.passwordHasher.compare(password, user.password);
    if (!isMatch) {
      await this.userRepository.registerFailedLogin?.(user.id);
      throw new HttpError(401, "Kullanıcı adı veya şifre yanlış.", { code: "BAD_CREDENTIALS" });
    }

    // 2FA (TOTP) VEYA passkey varsa ilk adımı tamamla: oturum yok, pre-token ver.
    // Passkey login için challenge pre-token'a gömülür (tek kullanımlık).
    const hasPasskeys = (user.webAuthnCredentials?.length ?? 0) > 0;
    if (user.twoFactor?.enabled || hasPasskeys) {
      const webauthn = hasPasskeys ? generateWebAuthnChallenge() : undefined;
      return {
        twoFactorRequired: true,
        preToken: this.tokenService.signPre2faToken({ id: user.id, challenge: webauthn }),
        passkeyAvailable: hasPasskeys,
        codeAvailable: Boolean(user.twoFactor?.enabled),
        ...(webauthn && {
          webauthn: {
            challenge: webauthn,
            rpId: getWebAuthnConfig().rpId,
            allowCredentials: user.webAuthnCredentials.map((item) => ({ type: "public-key", id: item.credentialId, transports: item.transports ?? [] })),
            userVerification: "preferred",
            timeout: 60_000,
          },
        }),
      };
    }

    return this.completeLogin(user, { ip, userAgent });
  }

  assertNotLocked(user) {
    if (user.lockUntil && new Date(user.lockUntil).getTime() > Date.now()) {
      throw new HttpError(423, "Hesabınız geçici olarak kilitlendi. Lütfen daha sonra deneyin.", { code: "ACCOUNT_LOCKED" });
    }
  }

  verifyPreToken(preToken) {
    let decoded = null;
    try {
      decoded = this.tokenService.verify(preToken);
    } catch {
      // süresi dolmuş/bozuk → aşağıdaki tek hata
    }
    if (decoded?.typ !== "pre2fa") {
      throw new HttpError(401, "Doğrulama adımının süresi doldu. Şifrenizle yeniden giriş yapın.", { code: "PRE_TOKEN_EXPIRED" });
    }
    return decoded;
  }

  /** 2FA kodu doğrula → tam login. Hatalı kodlar hesap kilidi sayacına işler. */
  async verifyTwoFactor({ preToken, code, ip, userAgent }) {
    const decoded = this.verifyPreToken(preToken);
    const user = await this.userRepository.findById(decoded.id);
    if (!user || user.isActive === false || !user.twoFactor?.enabled) {
      throw new HttpError(401, "Kullanıcı bulunamadı veya 2FA kapalı.", { code: "TWO_FACTOR_UNAVAILABLE" });
    }
    this.assertNotLocked(user);

    const result = await this.verifySecondFactor(user, code);
    const session = await this.completeLogin(user, { ip, userAgent });
    return { ...session, ...result };
  }

  /**
   * TOTP veya yedek kodu doğrular ve ATOMİK olarak tüketir.
   * Başarı: { method, recoveryCodesLeft, twoFactorNeedsReset }.
   */
  async verifySecondFactor(user, code) {
    const opened = this.openSecret(user.twoFactor.secret);
    const step = opened ? matchTotpStep(opened.value, code) : null;

    if (step !== null) {
      const fresh = await this.userRepository.consumeTotpStep(user.id, step);
      if (!fresh) {
        throw new HttpError(401, "Bu kod az önce kullanıldı. Authenticator'daki bir sonraki kodu bekleyin.", { code: "TOTP_REPLAYED" });
      }
      // Eski anahtarla şifrelenmişse güncel anahtara taşı
      if (opened.keyIndex > 0) {
        await this.userRepository.updateTwoFactor(user.id, { secret: this.encryptSecret(opened.value) });
      }
      return { method: "totp", twoFactorNeedsReset: false };
    }

    if (await this.consumeRecoveryCode(user, code)) {
      return {
        method: "recovery",
        recoveryCodesLeft: Math.max(0, user.twoFactor.recoveryCodes.length - 1),
        twoFactorNeedsReset: !opened,
      };
    }

    await this.userRepository.registerFailedLogin?.(user.id);

    if (!opened) {
      // Kod yanlış değil: sunucu kayıtlı secret'ı açamıyor (anahtar uyuşmazlığı)
      throw new HttpError(
        409,
        "Sunucu kayıtlı 2FA anahtarını çözemiyor (şifreleme anahtarı değişmiş). Yedek kodla girip 2FA'yı yeniden kurun.",
        { code: "TWO_FACTOR_KEY_MISMATCH" },
      );
    }
    throw new HttpError(401, "Doğrulama kodu hatalı veya süresi geçmiş.", { code: "BAD_CODE" });
  }

  /** Oturum oluştur + access/refresh token çifti üret. */
  async completeLogin(user, { ip, userAgent } = {}) {
    let sessionId = null;
    let refreshToken = null;

    if (this.sessionRepository) {
      // jti önce üretilir: her iki token da aynı oturum kimliğine bağlanır
      sessionId = crypto.randomUUID();
      refreshToken = this.tokenService.signRefreshToken({
        id: user.id,
        tokenVersion: user.tokenVersion ?? 0,
        sessionId,
      });

      await this.sessionRepository.create({
        userId: user.id,
        jti: sessionId,
        ip,
        userAgent,
        expiresAt: new Date(Date.now() + SESSION_TTL_MS()),
        refreshHash: sha256Hex(refreshToken),
      });
    } else {
      refreshToken = this.tokenService.signRefreshToken({
        id: user.id,
        tokenVersion: user.tokenVersion ?? 0,
        sessionId: null,
      });
    }

    const accessToken = this.tokenService.signAccessToken({
      id: user.id,
      tokenVersion: user.tokenVersion ?? 0,
      sessionId,
    });

    if (this.userRepository.updateLastLogin) {
      try {
        // lastLogin + başarısız deneme sayacını sıfırlar
        await this.userRepository.updateLastLogin(user.id);
      } catch {
        // lastLogin güncellemesi akışı bloklamasın
      }
    }

    return {
      user: this.formatUser(user),
      accessToken,
      refreshToken,
      sessionId,
    };
  }

  /**
   * Refresh token → yeni access token + ROTATION (yeni refresh token).
   *
   * Replay tespiti: sunulan token'ın özeti oturumun aktif hash'iyle eşleşmeli;
   * önceki hash ancak 60 sn grace penceresi içinde kabul edilir (çok sekme yarışı).
   * İkisine de uymayan token → çalıntı/tekrar oynatma şüphesi → oturum KAPATILIR.
   */
  async refresh({ refreshToken }) {
    const decoded = this.tokenService.verifyRefresh(refreshToken);
    if (decoded.typ !== "refresh") {
      throw new HttpError(401, "Geçersiz refresh token.");
    }

    const user = await this.userRepository.findById(decoded.id);
    if (!user || user.isActive === false) {
      throw new HttpError(404, "Kullanıcı bulunamadı.");
    }
    if (decoded.v !== (user.tokenVersion ?? 0)) {
      throw new HttpError(401, "Oturum geçersiz kılınmış. Lütfen tekrar giriş yapın.");
    }

    let newRefreshToken = refreshToken;

    if (this.sessionRepository) {
      const session = await this.sessionRepository.findByJti(decoded.jti);

      if (!session) {
        throw new HttpError(401, "Oturum kapatılmış. Lütfen tekrar giriş yapın.");
      }

      const presentedHash = sha256Hex(refreshToken);

      if (session.refreshHash) {
        const matchesCurrent = presentedHash === session.refreshHash;
        const withinGrace =
          presentedHash === session.prevRefreshHash &&
          session.rotatedAt !== null &&
          Date.now() - new Date(session.rotatedAt).getTime() < REFRESH_GRACE_MS;

        if (!matchesCurrent && !withinGrace) {
          // Replay: token'ın bir kopyası başka bir yerde dolaşıyor — güvenlik kapatma
          await this.sessionRepository.delete(decoded.jti);
          throw new HttpError(401, "Refresh token tekrar oynatıldı. Güvenlik nedeniyle oturum kapatıldı; lütfen tekrar giriş yapın."
          );
        }
      }
      // refreshHash yoksa: rotation öncesi (eski) oturum — ilk rotasyonda hash kaydı başlar

      // Rotation: yeni refresh token + hash zincirini ilerlet
      newRefreshToken = this.tokenService.signRefreshToken({
        id: user.id,
        tokenVersion: user.tokenVersion ?? 0,
        sessionId: decoded.jti,
      });
      await this.sessionRepository.rotateRefresh(
        decoded.jti,
        sha256Hex(newRefreshToken),
        session.refreshHash
      );
      this.sessionRepository.touch(decoded.jti).catch(() => {});
    }

    const accessToken = this.tokenService.signAccessToken({
      id: user.id,
      tokenVersion: user.tokenVersion ?? 0,
      sessionId: decoded.jti,
    });

    return { user: this.formatUser(user), accessToken, refreshToken: newRefreshToken };
  }

  /** Tek oturumu kapat (token'ın sid'si ile). */
  async logout(sessionId) {
    if (this.sessionRepository && sessionId) {
      await this.sessionRepository.delete(sessionId);
    }
    return { success: true };
  }

  /** Tüm cihazlardan çık: tokenVersion bump + tüm oturumları sil. */
  async logoutAll(userId) {
    await this.userRepository.bumpTokenVersion(userId);
    if (this.sessionRepository) {
      await this.sessionRepository.deleteAllForUser(userId);
    }
    return { success: true };
  }

  async listSessions(userId) {
    if (!this.sessionRepository) return [];
    return this.sessionRepository.listForUser(userId);
  }

  async revokeSession(userId, jti) {
    if (!this.sessionRepository) return { success: false };
    // Kullanıcı yalnızca kendi oturumunu kapatabilir
    const sessions = await this.sessionRepository.listForUser(userId);
    if (!sessions.some((session) => session.jti === jti)) {
      throw new HttpError(404, "Oturum bulunamadı.");
    }
    await this.sessionRepository.delete(jti);
    return { success: true };
  }

  // ── 2FA yaşam döngüsü ────────────────────────────────────────────────────

  /** Adım 1: secret üret, pending olarak sakla, otpauth URI döndür. */
  async setupTwoFactor(userId) {
    const user = await this.userRepository.findById(userId);
    if (!user) throw new HttpError(404, "Kullanıcı bulunamadı.");
    if (user.twoFactor?.enabled) {
      throw new HttpError(409, "2FA zaten etkin.");
    }

    const secret = generateTotpSecret();
    await this.userRepository.updateTwoFactor(userId, {
      pendingSecret: this.encryptSecret(secret),
    });

    const otpauthUrl = buildOtpauthUrl({ username: user.username, secret });

    // QR (bağımlılıksız üretici, ≤122 bayt kapasite). Aşılırsa null döner —
    // manuel secret girişi daima yedek olarak gösterilir.
    let qrSvg = null;
    try {
      qrSvg = qrSvgDataUrl(otpauthUrl);
    } catch {
      qrSvg = null;
    }

    return {
      secret, // Manuel kayıt yedeği (QR taranamıyorsa authenticator'a elle girilir)
      otpauthUrl,
      qrSvg,
    };
  }

  /** Adım 2: pending secret ile kodu doğrula → etkinleştir + yedek kodlar üret. */
  async enableTwoFactor(userId, code) {
    const user = await this.userRepository.findById(userId);
    if (!user) throw new HttpError(404, "Kullanıcı bulunamadı.");
    if (!user.twoFactor?.pendingSecret) {
      throw new HttpError(400, "Önce 2FA kurulumunu başlatın.");
    }

    const secret = this.decryptSecret(user.twoFactor.pendingSecret);
    if (!secret || !verifyTotp(secret, code)) {
      throw new HttpError(400, "Doğrulama kodu hatalı. Telefonunuzun saatinin otomatik ayarlandığını kontrol edin.");
    }

    const { plainCodes, hashedCodes } = await this.generateRecoveryCodes();
    await this.userRepository.updateTwoFactor(userId, {
      enabled: true,
      secret: user.twoFactor.pendingSecret,
      pendingSecret: null,
      recoveryCodes: hashedCodes,
      lastUsedStep: 0,
    });

    return { recoveryCodes: plainCodes };
  }

  /** 8 yedek kod: düz metin yalnız bir kez döner, DB'de bcrypt hash durur. */
  async generateRecoveryCodes(count = 8) {
    const plainCodes = Array.from({ length: count }, () =>
      crypto.randomBytes(6).toString("hex").toUpperCase().replace(/(.{4})(?=.)/g, "$1-")
    );
    const hashedCodes = await Promise.all(plainCodes.map((code) => this.passwordHasher.hash(code)));
    return { plainCodes, hashedCodes };
  }

  /** Eski yedek kodların tamamını geçersiz kılıp yenilerini üretir. */
  async regenerateRecoveryCodes(userId, code) {
    const user = await this.userRepository.findById(userId);
    if (!user?.twoFactor?.enabled) throw new HttpError(400, "2FA etkin değil.");
    await this.verifySecondFactor(user, code);
    const { plainCodes, hashedCodes } = await this.generateRecoveryCodes();
    await this.userRepository.updateTwoFactor(userId, { recoveryCodes: hashedCodes });
    return { recoveryCodes: plainCodes };
  }

  async securityStatus(userId) {
    const user = await this.userRepository.findById(userId);
    if (!user) throw new HttpError(404, "Kullanıcı bulunamadı.");
    const enabled = Boolean(user.twoFactor?.enabled);
    return {
      twoFactorEnabled: enabled,
      twoFactorReadable: enabled ? Boolean(this.openSecret(user.twoFactor.secret)) : null,
      recoveryCodesLeft: enabled ? user.twoFactor.recoveryCodes.length : 0,
      passkeyCount: user.webAuthnCredentials?.length ?? 0,
    };
  }

  /** Şifre değişimi: diğer tüm oturumlar kapanır, çağıran yeniden giriş yapar. */
  async changePassword(userId, { currentPassword, newPassword }) {
    const user = await this.userRepository.findById(userId, { includePassword: true });
    if (!user) throw new HttpError(404, "Kullanıcı bulunamadı.");
    if (!(await this.passwordHasher.compare(currentPassword, user.password))) {
      await this.userRepository.registerFailedLogin?.(userId);
      throw new HttpError(401, "Mevcut şifre yanlış.");
    }
    if (currentPassword === newPassword) throw new HttpError(400, "Yeni şifre eskisiyle aynı olamaz.");
    await this.userRepository.updatePassword(userId, await this.passwordHasher.hash(newPassword));
    return this.logoutAll(userId);
  }

  /** Sudo modu: hassas işlemler için şifre veya 2FA kodunu yeniden ister. */
  async elevateSession(userId, sessionId, { password, code }) {
    if (!sessionId || !this.sessionRepository) throw new HttpError(400, "Sudo modu için etkin oturum gerekli.");
    const user = await this.userRepository.findById(userId, { includePassword: true });
    if (!user) throw new HttpError(404, "Kullanıcı bulunamadı.");
    this.assertNotLocked(user);

    if (user.twoFactor?.enabled) {
      if (!code) throw new HttpError(400, "Authenticator kodu gerekli.", { code: "SUDO_CODE_REQUIRED" });
      await this.verifySecondFactor(user, code);
    } else if (!password || !(await this.passwordHasher.compare(password, user.password))) {
      await this.userRepository.registerFailedLogin?.(userId);
      throw new HttpError(401, "Şifre yanlış.");
    }

    const sudoUntil = new Date(Date.now() + SUDO_TTL_MS);
    await this.sessionRepository.setSudo(sessionId, sudoUntil);
    return { sudoUntil };
  }

  async disableTwoFactor(userId, code) {
    const user = await this.userRepository.findById(userId);
    if (!user) throw new HttpError(404, "Kullanıcı bulunamadı.");
    if (!user.twoFactor?.enabled) {
      throw new HttpError(409, "2FA zaten kapalı.");
    }

    // Yedek kod da kabul edilir: telefon kaybı / anahtar uyuşmazlığında çıkış yolu
    await this.verifySecondFactor(user, code);

    await this.userRepository.updateTwoFactor(userId, {
      enabled: false,
      secret: null,
      pendingSecret: null,
      recoveryCodes: [],
      lastUsedStep: 0,
    });

    return { success: true };
  }

  // ── WebAuthn (passkey) yaşam döngüsü ──────────────────────────────────────

  /** Kayıt seçenekleri üret + challenge'ı kullanıcı dokümanına yaz. */
  async webauthnRegisterOptions(userId) {
    const user = await this.userRepository.findById(userId);
    if (!user) throw new HttpError(404, "Kullanıcı bulunamadı.");

    const { rpId } = getWebAuthnConfig();
    const challenge = generateWebAuthnChallenge();
    await this.userRepository.updateWebAuthn(userId, { challenge });

    return buildRegistrationOptions({
      userId,
      username: user.username,
      email: user.email,
      challenge,
      rpId,
      existingCredentials: user.webAuthnCredentials ?? [],
    });
  }

  /** Kayıt doğrula → credential'ı sakla, challenge'ı tüket. */
  async webauthnRegisterVerify(userId, credential) {
    const user = await this.userRepository.findById(userId);
    if (!user) throw new HttpError(404, "Kullanıcı bulunamadı.");
    if (!user.webauthnChallenge) {
      throw new HttpError(400, "Passkey kaydı başlatılmamış. Önce kurulumu açın.");
    }

    const stored = verifyRegistration({
      credential,
      expectedChallenge: user.webauthnChallenge,
      ...getWebAuthnConfig(),
    });

    const credentials = [...(user.webAuthnCredentials ?? []), stored];
    await this.userRepository.updateWebAuthn(userId, {
      credentials,
      challenge: null,
    });

    return { success: true, credentialId: stored.credentialId };
  }

  async webauthnListCredentials(userId) {
    const user = await this.userRepository.findById(userId);
    if (!user) throw new HttpError(404, "Kullanıcı bulunamadı.");
    return (user.webAuthnCredentials ?? []).map((item) => ({
      credentialId: item.credentialId,
      transports: item.transports ?? [],
      createdAt: item.createdAt,
    }));
  }

  async webauthnRemoveCredential(userId, credentialId) {
    const user = await this.userRepository.findById(userId);
    if (!user) throw new HttpError(404, "Kullanıcı bulunamadı.");

    const remaining = (user.webAuthnCredentials ?? []).filter(
      (item) => item.credentialId !== credentialId
    );
    if (remaining.length === (user.webAuthnCredentials ?? []).length) {
      throw new HttpError(404, "Passkey bulunamadı.");
    }

    await this.userRepository.updateWebAuthn(userId, { credentials: remaining });
    return { success: true };
  }

  /** Passkey ile login'in ikinci adımı: pre-token'taki challenge + assertion. */
  async webauthnLoginVerify({ preToken, credential, ip, userAgent }) {
    const decoded = this.verifyPreToken(preToken);
    if (!decoded.wa) {
      throw new HttpError(401, "Bu oturum passkey için başlatılmamış.");
    }

    const user = await this.userRepository.findById(decoded.id);
    if (!user || user.isActive === false) {
      throw new HttpError(404, "Kullanıcı bulunamadı.");
    }

    const result = verifyAssertion({
      credential,
      expectedChallenge: decoded.wa,
      storedCredentials: user.webAuthnCredentials ?? [],
      ...getWebAuthnConfig(),
    });

    // Sayacı güncelle (klon tespiti için ilerlemeli)
    const credentials = (user.webAuthnCredentials ?? []).map((item) =>
      item.credentialId === result.credentialId
        ? { ...item, counter: result.counter }
        : item
    );
    await this.userRepository.updateWebAuthn(user.id, { credentials });

    return this.completeLogin(user, { ip, userAgent });
  }

  // ── Yardımcılar ──────────────────────────────────────────────────────────

  /**
   * Yedek kodu tüket. Silme koşullu ($pull + eşleşme) olduğundan aynı kodla
   * gelen eşzamanlı isteklerden yalnızca BİRİ başarılı olur.
   */
  async consumeRecoveryCode(user, code) {
    const bare = String(code ?? "").toUpperCase().replace(/[^0-9A-F]/g, "");
    if (bare.length !== 10 && bare.length !== 12) return false;
    const normalized = bare.replace(/(.{4})(?=.)/g, "$1-");

    for (const hashed of user.twoFactor.recoveryCodes) {
      if (await this.passwordHasher.compare(normalized, hashed)) {
        return this.userRepository.consumeRecoveryCode(user.id, hashed);
      }
    }
    return false;
  }

  encryptSecret(plain) {
    return this.secretBox ? this.secretBox.encrypt(plain) : plain;
  }

  openSecret(payload) {
    if (!payload) return null;
    return this.secretBox ? this.secretBox.open(payload) : { value: payload, keyIndex: 0 };
  }

  decryptSecret(payload) {
    return this.openSecret(payload)?.value ?? null;
  }

  formatUser(user) {
    return {
      _id: user.id,
      username: user.username,
      email: user.email,
      role: user.role,
      twoFactorEnabled: Boolean(user.twoFactor?.enabled),
      passkeyCount: user.webAuthnCredentials?.length ?? 0,
    };
  }

  // ── Register (gated by route middleware) ─────────────────────────────────

  async registerAdmin({ username, email, password, ip, userAgent }) {
    const existingUser = await this.userRepository.findByIdentity(username);
    if (existingUser) {
      throw new HttpError(409, "Kullanıcı adı zaten mevcut.");
    }

    const existingEmail = await this.userRepository.findByEmail(email);
    if (existingEmail) {
      throw new HttpError(409, "Email adresi zaten kayıtlı.");
    }

    const hashedPassword = await this.passwordHasher.hash(password);
    const createdUser = await this.userRepository.create({
      username,
      email,
      password: hashedPassword,
      role: "admin",
    });

    return this.completeLogin(createdUser, { ip, userAgent });
  }
}

export const createAuthService = ({
  userRepository,
  passwordHasher,
  tokenService,
  sessionRepository = null,
  twoFactorKeys = resolveTwoFactorKeys(),
}) =>
  new AuthService({
    userRepository,
    passwordHasher,
    tokenService,
    sessionRepository,
    secretBox: twoFactorKeys.length ? new SecretBox(twoFactorKeys) : null,
  });

export default AuthService;
