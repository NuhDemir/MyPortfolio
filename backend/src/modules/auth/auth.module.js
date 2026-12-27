import { createAuthService } from "./application/services/AuthService.js";
import { MongooseUserRepository } from "./infrastructure/persistence/mongoose/MongooseUserRepository.js";
import { AuthSessionRepository } from "./infrastructure/persistence/AuthSessionRepository.js";
import PasswordHasher from "./infrastructure/security/PasswordHasher.js";
import JwtTokenService from "./infrastructure/security/JwtTokenService.js";
import { createAuthRouter } from "./interfaces/http/routes/auth.routes.js";
import { createAdminGate } from "../ops/middleware/adminGate.js";
import { authenticateApiKey } from "../ops/services/apiKeys.service.js";
import { getSetting } from "../ops/services/settings.service.js";
import { createAuthMiddleware } from "./interfaces/http/middleware/auth.middleware.js";

export const initAuthModule = () => {
  const userRepository = new MongooseUserRepository();
  const sessionRepository = new AuthSessionRepository();
  const passwordHasher = new PasswordHasher();
  const tokenService = new JwtTokenService({
    secret: process.env.JWT_SECRET,
    refreshSecret: process.env.JWT_REFRESH_SECRET,
    expiresIn: process.env.JWT_EXPIRES_IN ?? "2h",
    refreshExpiresIn: process.env.JWT_REFRESH_EXPIRES_IN ?? "30d",
  });

  const authService = createAuthService({
    userRepository,
    passwordHasher,
    tokenService,
    sessionRepository,
  });

  const middleware = createAuthMiddleware({
    tokenService,
    userRepository,
    sessionRepository,
    adminGate: createAdminGate({ sessionRepository }),
    authenticateApiKey,
    isDemoEnabled: () => getSetting("demoAdminEnabled"),
  });

  const router = createAuthRouter({
    authService,
    middleware,
    tokenService,
    flushUserCache: middleware.flushUserCache,
  });

  return {
    router,
    services: {
      authService,
    },
    middleware,
    // Şifre/rol değişimi veya hesap pasifleştirmede diğer modüller çağırabilir:
    // authModule.middleware.flushUserCache(userId)
    flushUserCache: middleware.flushUserCache,
    repositories: {
      userRepository,
      sessionRepository,
    },
  };
};

export default initAuthModule;
