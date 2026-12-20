import crypto from "node:crypto";
import bcrypt from "bcryptjs";
import { User } from "../../domain/entities/User.js";
import {
  generateTotpSecret,
  verifyTotp,
  buildOtpauthUrl,
} from "../../infrastructure/security/TotpService.js";
import SecretBox from "../../infrastructure/security/SecretBox.js";

const SESSION_TTL_MS = () => {
  const days = Number(process.env.JWT_REFRESH_EXPIRES_IN_DAYS ?? 30);
  return (Number.isFinite(days) ? days : 30) * 24 * 60 * 60 * 1000;
};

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
      throw new Error("Kullanıcı bulunamadı veya bilgiler hatalı.");
    }

    const isLocked = user.lockUntil && user.lockUntil > Date.now();
    if (isLocked) {
      throw new Error("Hesabınız geçici olarak kilitlendi. Lütfen daha sonra deneyin.");
    }

    const isMatch = await this.passwordHasher.compare(password, user.password);
    if (!isMatch) {
      throw new Error("Kullanıcı adı veya şifre yanlış.");
    }

    // 2FA açıksa ilk adımı tamamla: oturum yok, 5 dakikalık pre-token ver
    if (user.twoFactor?.enabled) {
      return {
        twoFactorRequired: true,
        preToken: this.tokenService.signPre2faToken({ id: user.id }),
      };
    }

    return this.completeLogin(user, { ip, userAgent });
  }

  /** 2FA kodu doğrula → tam login. Kod yanlışsa hesap kilidi login ile aynı. */
  async verifyTwoFactor({ preToken, code, ip, userAgent }) {
    const decoded = this.tokenService.verify(preToken);
    if (decoded.typ !== "pre2fa") {
      throw new Error("Geçersiz doğrulama token'ı.");
    }

    const user = await this.userRepository.findById(decoded.id);
    if (!user || user.isActive === false || !user.twoFactor?.enabled) {
      throw new Error("Kullanıcı bulunamadı veya 2FA kapalı.");
    }

    const secret = this.decryptSecret(user.twoFactor.secret);
    const normalizedCode = String(code ?? "").trim();

    const isTotpValid = secret && verifyTotp(secret, normalizedCode);

    if (!isTotpValid) {
      // Yedek kod denemesi: eşleşen hash'i bul ve tüket
      const used = await this.consumeRecoveryCode(user, normalizedCode);
      if (!used) {
        throw new Error("Doğrulama kodu hatalı veya süresi geçmiş.");
      }
    }

    return this.completeLogin(user, { ip, userAgent });
  }

  /** Oturum oluştur + access/refresh token çifti üret. */
  async completeLogin(user, { ip, userAgent } = {}) {
    let sessionId = null;

    if (this.sessionRepository) {
      const session = await this.sessionRepository.create({
        userId: user.id,
        ip,
        userAgent,
        expiresAt: new Date(Date.now() + SESSION_TTL_MS()),
      });
      sessionId = session.jti;
    }

    const accessToken = this.tokenService.signAccessToken({
      id: user.id,
      tokenVersion: user.tokenVersion ?? 0,
      sessionId,
    });
    const refreshToken = this.tokenService.signRefreshToken({
      id: user.id,
      tokenVersion: user.tokenVersion ?? 0,
      sessionId,
    });

    if (this.userRepository.updateLastLogin) {
      try {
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

  /** Refresh token → yeni access token (oturum hâlâ açıksa). */
  async refresh({ refreshToken, ip }) {
    const decoded = this.tokenService.verifyRefresh(refreshToken);
    if (decoded.typ !== "refresh") {
      throw new Error("Geçersiz refresh token.");
    }

    const user = await this.userRepository.findById(decoded.id);
    if (!user || user.isActive === false) {
      throw new Error("Kullanıcı bulunamadı.");
    }
    if (decoded.v !== (user.tokenVersion ?? 0)) {
      throw new Error("Oturum geçersiz kılınmış. Lütfen tekrar giriş yapın.");
    }

    if (this.sessionRepository) {
      const alive = await this.sessionRepository.exists(decoded.jti);
      if (!alive) {
        throw new Error("Oturum kapatılmış. Lütfen tekrar giriş yapın.");
      }
      this.sessionRepository.touch(decoded.jti).catch(() => {});
      if (ip) {
        // lastSeenAt touch yukarıda; ip bilgisi login anından kalır
      }
    }

    const accessToken = this.tokenService.signAccessToken({
      id: user.id,
      tokenVersion: user.tokenVersion ?? 0,
      sessionId: decoded.jti,
    });

    return { user: this.formatUser(user), accessToken };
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
      throw new Error("Oturum bulunamadı.");
    }
    await this.sessionRepository.delete(jti);
    return { success: true };
  }

  // ── 2FA yaşam döngüsü ────────────────────────────────────────────────────

  /** Adım 1: secret üret, pending olarak sakla, otpauth URI döndür. */
  async setupTwoFactor(userId) {
    const user = await this.userRepository.findById(userId);
    if (!user) throw new Error("Kullanıcı bulunamadı.");
    if (user.twoFactor?.enabled) {
      throw new Error("2FA zaten etkin.");
    }

    const secret = generateTotpSecret();
    await this.userRepository.updateTwoFactor(userId, {
      ...user.twoFactor,
      pendingSecret: this.encryptSecret(secret),
    });

    return {
      secret, // Manuel kayıt için (QR yerine authenticator'a elle girilir)
      otpauthUrl: buildOtpauthUrl({ username: user.username, secret }),
    };
  }

  /** Adım 2: pending secret ile kodu doğrula → etkinleştir + yedek kodlar üret. */
  async enableTwoFactor(userId, code) {
    const user = await this.userRepository.findById(userId);
    if (!user) throw new Error("Kullanıcı bulunamadı.");
    if (!user.twoFactor?.pendingSecret) {
      throw new Error("Önce 2FA kurulumunu başlatın.");
    }

    const secret = this.decryptSecret(user.twoFactor.pendingSecret);
    if (!secret || !verifyTotp(secret, String(code ?? "").trim())) {
      throw new Error("Doğrulama kodu hatalı. Authenticator'ı tekrar kontrol edin.");
    }

    // 5 yedek kod: düz metin bir kez döndürülür, DB'de bcrypt hash olarak tutulur
    const plainCodes = Array.from({ length: 5 }, () =>
      crypto.randomBytes(5).toString("hex").replace(/(.{4})/g, "$1-").replace(/-$/, "").toUpperCase()
    );
    const hashedCodes = await Promise.all(plainCodes.map((c) => bcrypt.hash(c, 10)));

    await this.userRepository.updateTwoFactor(userId, {
      enabled: true,
      secret: user.twoFactor.pendingSecret,
      pendingSecret: null,
      recoveryCodes: hashedCodes,
    });

    return { recoveryCodes: plainCodes };
  }

  async disableTwoFactor(userId, code) {
    const user = await this.userRepository.findById(userId);
    if (!user) throw new Error("Kullanıcı bulunamadı.");
    if (!user.twoFactor?.enabled) {
      throw new Error("2FA zaten kapalı.");
    }

    const secret = this.decryptSecret(user.twoFactor.secret);
    if (!secret || !verifyTotp(secret, String(code ?? "").trim())) {
      throw new Error("Doğrulama kodu hatalı.");
    }

    await this.userRepository.updateTwoFactor(userId, {
      enabled: false,
      secret: null,
      pendingSecret: null,
      recoveryCodes: [],
    });

    return { success: true };
  }

  // ── Yardımcılar ──────────────────────────────────────────────────────────

  async consumeRecoveryCode(user, code) {
    const normalized = String(code ?? "").trim().toUpperCase();
    if (!normalized) return false;

    const { recoveryCodes } = user.twoFactor;
    for (const hashed of recoveryCodes) {
      // eslint-disable-next-line no-await-in-loop
      const matches = await bcrypt.compare(normalized, hashed);
      if (matches) {
        const remaining = recoveryCodes.filter((c) => c !== hashed);
        await this.userRepository.updateTwoFactor(user.id, {
          ...user.twoFactor,
          recoveryCodes: remaining,
        });
        return true;
      }
    }
    return false;
  }

  encryptSecret(plain) {
    return this.secretBox ? this.secretBox.encrypt(plain) : plain;
  }

  decryptSecret(payload) {
    if (!payload) return null;
    return this.secretBox ? this.secretBox.decrypt(payload) : payload;
  }

  formatUser(user) {
    return {
      _id: user.id,
      username: user.username,
      email: user.email,
      role: user.role,
      twoFactorEnabled: Boolean(user.twoFactor?.enabled),
    };
  }

  // ── Register (gated by route middleware) ─────────────────────────────────

  async registerAdmin({ username, email, password, ip, userAgent }) {
    const existingUser = await this.userRepository.findByIdentity(username);
    if (existingUser) {
      throw new Error("Kullanıcı adı zaten mevcut.");
    }

    const existingEmail = await this.userRepository.findByEmail(email);
    if (existingEmail) {
      throw new Error("Email adresi zaten kayıtlı.");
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
  secretKey = process.env.JWT_SECRET,
}) =>
  new AuthService({
    userRepository,
    passwordHasher,
    tokenService,
    sessionRepository,
    secretBox: secretKey ? new SecretBox(secretKey) : null,
  });

export default AuthService;
