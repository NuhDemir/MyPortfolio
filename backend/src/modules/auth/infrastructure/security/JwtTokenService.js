import crypto from "node:crypto";
import jwt from "jsonwebtoken";

/**
 * Token tipleri:
 *  - access  : API çağrıları (protect) — kısa ömür, payload {id, v, sid}
 *  - refresh : /auth/refresh yeni access token alır — uzun ömür, payload {id, v, jti=session}
 *  - pre2fa   : 2FA adımı bekleyen login — 5 dk, payload {id, typ}
 *
 * `v` = user.tokenVersion — logout-all/şifre değişimi ile tüm eski
 * token'lar anında geçersiz kılınır. `sid` = oturum jti'si — oturum
 * silinince (tek cihaz logout / revoke) token anında geçersiz olur.
 */
export class JwtTokenService {
  constructor({
    secret,
    refreshSecret,
    expiresIn = process.env.JWT_EXPIRES_IN ?? "2h",
    refreshExpiresIn = process.env.JWT_REFRESH_EXPIRES_IN ?? "30d",
  }) {
    if (!secret) {
      throw new Error("JWT secret must be provided");
    }
    this.secret = secret;
    this.refreshSecret = refreshSecret || secret;
    this.expiresIn = expiresIn;
    this.refreshExpiresIn = refreshExpiresIn;
  }

  signAccessToken({ id, tokenVersion, sessionId }) {
    return jwt.sign(
      { id, v: tokenVersion, sid: sessionId, typ: "access" },
      this.secret,
      { expiresIn: this.expiresIn, jwtid: crypto.randomUUID() }
    );
  }

  signRefreshToken({ id, tokenVersion, sessionId }) {
    return jwt.sign(
      { id, v: tokenVersion, jti: sessionId, typ: "refresh" },
      this.refreshSecret,
      { expiresIn: this.refreshExpiresIn }
    );
  }

  /**
   * 2FA adımını bekleyen login token'ı (5 dk). Passkey login için challenge
   * (wa claim) gömülür — ikinci adımda tek kullanımlık doğrulanır.
   */
  signPre2faToken({ id, challenge = undefined }) {
    const payload = { id, typ: "pre2fa" };
    if (challenge) payload.wa = challenge;
    return jwt.sign(payload, this.secret, { expiresIn: "5m" });
  }

  /** Backward compat: genel amaçlı imza (seed scriptleri vb.) */
  sign(payload) {
    return jwt.sign(payload, this.secret, { expiresIn: this.expiresIn });
  }

  verify(token, { secret = this.secret } = {}) {
    return jwt.verify(token, secret);
  }

  verifyRefresh(token) {
    return jwt.verify(token, this.refreshSecret);
  }
}

export default JwtTokenService;
