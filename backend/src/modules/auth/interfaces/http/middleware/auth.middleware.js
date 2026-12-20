import asyncHandler from "express-async-handler";
import NodeCache from "node-cache";

export const createAuthMiddleware = ({ tokenService, userRepository }) => {
  // Short-TTL in-memory user cache removes ~80-120ms MongoDB Atlas RTT on every admin API call
  const userCache = new NodeCache({ stdTTL: 120, checkperiod: 60, maxKeys: 100, useClones: false });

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

  const protect = asyncHandler(async (req, res, next) => {
    const authHeader = req.headers.authorization ?? "";
    const token = authHeader.startsWith("Bearer ") ? authHeader.split(" ")[1] : null;

    if (!token) {
      res.status(401);
      throw new Error("Yetkisiz, token bulunamadı.");
    }

    try {
      const decoded = tokenService.verify(token);
      const user = await resolveUser(decoded.id);

      if (!user) {
        res.status(401);
        throw new Error("Kullanıcı bulunamadı.");
      }

      req.user = user;
      next();
    } catch {
      res.status(401);
      throw new Error("Yetkisiz, token geçersiz.");
    }
  });

  const authorize = (...roles) => (req, res, next) => {
    if (req.user && roles.includes(req.user.role)) {
      return next();
    }

    res.status(403);
    throw new Error("Bu işlemi yapmaya yetkiniz yok.");
  };

  const authorizeAdmin = authorize("admin");

  const optionalAuth = asyncHandler(async (req, res, next) => {
    const authHeader = req.headers.authorization ?? "";
    const token = authHeader.startsWith("Bearer ") ? authHeader.split(" ")[1] : null;

    if (!token) return next();

    try {
      const decoded = tokenService.verify(token);
      const user = await resolveUser(decoded.id);

      if (user) {
        req.user = user;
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
