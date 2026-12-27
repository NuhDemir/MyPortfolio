import asyncHandler from "express-async-handler";
import NodeCache from "node-cache";
import geoip from "geoip-lite";
import { HttpError } from "../../../../../shared/errors/HttpError.js";
import { ACCESS_COOKIE } from "../authCookies.js";

const DEMO_USER = Object.freeze({ id: "demo", username: "demo", email: "", role: "viewer", isActive: true, tokenVersion: 0, twoFactorEnabled: false });

export const createAuthMiddleware = ({
  tokenService,
  userRepository,
  sessionRepository = null,
  adminGate = null,
  authenticateApiKey = async () => null,
  isDemoEnabled = () => false,
}) => {
  // Short-TTL in-memory user cache removes ~80-120ms MongoDB Atlas RTT on every admin API call
  const userCache = new NodeCache({ stdTTL: 120, checkperiod: 60, maxKeys: 100, useClones: false });

  // Opsiyonel admin IP allowlist (env ile açılır; boşsa tüm IP'lere açık)
  const adminIpAllowlist = (process.env.ADMIN_IP_ALLOWLIST || "")
    .split(",")
    .map((entry) => entry.trim())
    .filter(Boolean);

  // Opsiyonel admin ülke allowlist (env ile açılır): "TR" veya "TR,DE,NL" gibi.
  // geoip-lite zaten analytics modülünde kullanımda — ek bağımlılık yok.
  // Bakım notu: geoip veritabanı güncelse 1-2 ay eski olabilir; tam doğruluk için
  // Cloudflare Access gibi kenar katman tercih edilebilir.
  const adminGeoAllowlist = (process.env.ADMIN_GEO_ALLOWLIST || "")
    .split(",")
    .map((code) => code.trim().toUpperCase())
    .filter(Boolean);

  const isIpAllowed = (req) => {
    if (adminIpAllowlist.length !== 0 && !adminIpAllowlist.includes(req.ip)) {
      return false;
    }

    if (adminGeoAllowlist.length !== 0) {
      // Ülke çözülemeyen IP (özel ağ, dev localhost, IPv6 eksik kayıt) → kapalı değil,
      // kapalı-güvenlik riski almamak için reddetmeyip geçiyoruz; kısıtlama
      // "bilinen yabancı ülke" trafiğini kesmeye yönelik.
      const lookup = req.ip ? geoip.lookup(req.ip) : null;
      if (lookup?.country && !adminGeoAllowlist.includes(lookup.country)) {
        return false;
      }
    }

    return true;
  };

  const resolveUser = async (userId) => {
    const key = String(userId || "");
    if (!key) return null;
    const cached = userCache.get(key);
    if (cached) return cached;
    const user = await userRepository.findById(key, { includePassword: false });
    if (!user) return null;
    // Pasife alınmış hesap cache'lenmeden reddedilir
    if (user.isActive === false) return null;
    const safeUser = {
      id: user.id,
      username: user.username,
      email: user.email,
      role: user.role,
      isActive: user.isActive !== false,
      tokenVersion: user.tokenVersion ?? 0,
      twoFactorEnabled: Boolean(user.twoFactor?.enabled),
    };
    userCache.set(key, safeUser);
    return safeUser;
  };

  /**
   * Şifre/rol değişimi veya hesap pasifleştirmede çağrılmalı:
   * kullanıcıyı cache'den anında düşürür (120s TTL beklemeden).
   * userId verilirse tek kullanıcı, verilirse tüm cache temizlenir.
   */
  const flushUserCache = (userId) => {
    if (userId) userCache.del(String(userId));
    else userCache.flushAll();
  };

  const extractToken = (req) => {
    // 1) HttpOnly cookie (yeni mimari)  2) Bearer header (geçiş dönemi uyumluluğu)
    const cookieToken = req.cookies?.[ACCESS_COOKIE];
    if (cookieToken) return cookieToken;

    const authHeader = req.headers.authorization ?? "";
    return authHeader.startsWith("Bearer ") ? authHeader.split(" ")[1] : null;
  };

  /**
   * Token doğrulama + iptal kontrolleri:
   *  - typ "access" olmalı (refresh/pre2fa token'ları API çağrısında kullanılamaz)
   *  - v ≠ user.tokenVersion → logout-all sonrası eski token → 401
   *  - sid kayıtlı oturumla eşleşmeli → tek cihaz logout/revoke anında etkili
   */
  const verifyAccessToken = async (token) => {
    const decoded = tokenService.verify(token);

    if (decoded.typ && decoded.typ !== "access") {
      return null;
    }

    // Demo oturumu: kullanıcı kaydı yoktur; bayrak kapatıldığı an geçersizleşir
    if (decoded.id === DEMO_USER.id) {
      return isDemoEnabled() ? { decoded, user: DEMO_USER } : null;
    }

    const user = await resolveUser(decoded.id);
    if (!user) return null;

    // Yeni token'larda v vardır; eski (v'siz) token'lar geçiş döneminde kabul edilir
    if (decoded.v !== undefined && decoded.v !== user.tokenVersion) {
      return null;
    }

    // Oturum tabanlı iptal (jti/sid taşımayan eski Bearer token'larda atlanır)
    if (sessionRepository && decoded.sid) {
      const alive = await sessionRepository.exists(decoded.sid);
      if (!alive) return null;
    }

    return { decoded, user };
  };

  const protect = asyncHandler(async (req, _res, next) => {
    if (!isIpAllowed(req)) {
      throw new HttpError(403, "Bu IP adresinden yönetim paneline erişim izinli değil.");
    }

    // Dış araçlar (CI, Prometheus): kapsamı dar X-Api-Key; yetki kararı adminGate'tedir
    const apiKey = req.get?.("x-api-key");
    if (apiKey) {
      const principal = await authenticateApiKey(apiKey);
      if (!principal) throw new HttpError(401, "API anahtarı geçersiz.");
      req.user = principal;
      return next();
    }

    const token = extractToken(req);
    if (!token) throw new HttpError(401, "Yetkisiz, token bulunamadı.");

    let result = null;
    try {
      result = await verifyAccessToken(token);
    } catch (error) {
      // Yalnız token hataları 401'dir; veritabanı kesintisi oturumu düşürmesin
      if (!/^(JsonWebToken|TokenExpired|NotBefore)Error$/.test(error?.name)) throw error;
    }
    if (!result) throw new HttpError(401, "Oturum geçersiz veya kapatılmış.");

    req.user = result.user;
    req.tokenDecoded = result.decoded;
    return next();
  });

  const authorize = (...roles) => (req, _res, next) => {
    if (req.user && roles.includes(req.user.role)) return next();
    throw new HttpError(403, "Bu işlemi yapmaya yetkiniz yok.");
  };

  const authorizeAdmin = adminGate ?? authorize("admin");

  const optionalAuth = asyncHandler(async (req, res, next) => {
    // Panel listeleri: süresi dolmuş oturum sessizce public listeye düşmek yerine 401 almalı
    if (req.query?.scope === "admin") return protect(req, res, next);

    const token = extractToken(req);

    if (!token) return next();

    try {
      const result = await verifyAccessToken(token);
      if (result) {
        req.user = result.user;
        req.tokenDecoded = result.decoded;
      }
    } catch {
      // Ignore token errors for optional auth
    }
    next();
  });

  return {
    protect,
    optionalAuth,
    authorize,
    authorizeAdmin,
    flushUserCache,
  };
};

export default createAuthMiddleware;
