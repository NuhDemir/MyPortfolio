import { jest } from "@jest/globals";
import { AuthService } from "../../../../src/modules/auth/application/services/AuthService.js";

const createUser = (overrides = {}) => ({
  id: "1",
  username: "admin",
  email: "admin@example.com",
  password: "hashed",
  role: "admin",
  isActive: true,
  tokenVersion: 0,
  twoFactor: { enabled: false, secret: null, pendingSecret: null, recoveryCodes: [] },
  ...overrides,
});

const createDependencies = () => {
  const userRepository = {
    findByIdentity: jest.fn(),
    findByEmail: jest.fn(),
    create: jest.fn(),
    findById: jest.fn(),
    updateLastLogin: jest.fn(),
  };

  const passwordHasher = {
    compare: jest.fn(),
    hash: jest.fn(),
  };

  const tokenService = {
    signAccessToken: jest.fn().mockReturnValue("access-token"),
    signRefreshToken: jest.fn().mockReturnValue("refresh-token"),
    signPre2faToken: jest.fn().mockReturnValue("pre-token"),
  };

  return {
    userRepository,
    passwordHasher,
    tokenService,
    authService: new AuthService({
      userRepository,
      passwordHasher,
      tokenService,
    }),
  };
};

describe("AuthService", () => {
  describe("login", () => {
    it("should login with identity and password and return token pair", async () => {
      const { authService, userRepository, passwordHasher, tokenService } =
        createDependencies();

      userRepository.findByIdentity.mockResolvedValue(createUser());
      passwordHasher.compare.mockResolvedValue(true);

      const result = await authService.login({
        identity: "admin",
        password: "secret",
        ip: "127.0.0.1",
        userAgent: "jest",
      });

      expect(result).toEqual({
        user: {
          _id: "1",
          username: "admin",
          email: "admin@example.com",
          role: "admin",
          twoFactorEnabled: false,
          passkeyCount: 0,
        },
        accessToken: "access-token",
        refreshToken: "refresh-token",
        sessionId: null,
      });
      expect(userRepository.findByIdentity).toHaveBeenCalledWith("admin");
      expect(passwordHasher.compare).toHaveBeenCalledWith("secret", "hashed");
      expect(tokenService.signAccessToken).toHaveBeenCalledWith({
        id: "1",
        tokenVersion: 0,
        sessionId: null,
      });
    });

    it("should reject inactive users", async () => {
      const { authService, userRepository } = createDependencies();

      userRepository.findByIdentity.mockResolvedValue(createUser({ isActive: false }));

      await expect(() =>
        authService.login({ identity: "admin", password: "secret" })
      ).rejects.toThrow("Kullanıcı bulunamadı veya bilgiler hatalı.");
    });

    it("should request 2FA code when two factor is enabled", async () => {
      const { authService, userRepository, passwordHasher, tokenService } = createDependencies();

      userRepository.findByIdentity.mockResolvedValue(
        createUser({
          twoFactor: { enabled: true, secret: "enc", pendingSecret: null, recoveryCodes: [] },
        })
      );
      passwordHasher.compare.mockResolvedValue(true);
      userRepository.findById.mockResolvedValue(createUser());

      const result = await authService.login({
        identity: "admin",
        password: "secret",
      });

      expect(result.twoFactorRequired).toBe(true);
      expect(result.preToken).toBe("pre-token");
      // Oturum kurulmadı — refresh/access token üretilmedi
      expect(tokenService.signAccessToken).not.toHaveBeenCalled();
    });

    it("should throw error when user not found", async () => {
      const { authService, userRepository } = createDependencies();

      userRepository.findByIdentity.mockResolvedValue(null);

      await expect(() =>
        authService.login({ identity: "admin", password: "secret" })
      ).rejects.toThrow("Kullanıcı bulunamadı veya bilgiler hatalı.");
    });

    it("should throw error when password mismatch", async () => {
      const { authService, userRepository, passwordHasher } = createDependencies();

      userRepository.findByIdentity.mockResolvedValue(createUser());
      passwordHasher.compare.mockResolvedValue(false);

      await expect(() =>
        authService.login({ identity: "admin", password: "wrong" })
      ).rejects.toThrow("Kullanıcı adı veya şifre yanlış.");
    });
  });

  describe("logout-all (tokenVersion)", () => {
    it("should bump token version so old tokens fail the version check", async () => {
      const { authService, userRepository } = createDependencies();

      userRepository.bumpTokenVersion = jest
        .fn()
        .mockResolvedValue(createUser({ tokenVersion: 1 }));

      await authService.logoutAll("1");

      expect(userRepository.bumpTokenVersion).toHaveBeenCalledWith("1");
    });
  });

  describe("registerAdmin", () => {
    it("should register new admin and auto-login", async () => {
      const { authService, userRepository, passwordHasher } = createDependencies();

      userRepository.findByIdentity.mockResolvedValue(null);
      userRepository.findByEmail.mockResolvedValue(null);
      passwordHasher.hash.mockResolvedValue("hashed");
      userRepository.create.mockResolvedValue(createUser());

      const result = await authService.registerAdmin({
        username: "admin",
        email: "admin@example.com",
        password: "secret",
      });

      expect(result.user.username).toBe("admin");
      expect(result.accessToken).toBe("access-token");
      expect(userRepository.create).toHaveBeenCalledWith({
        username: "admin",
        email: "admin@example.com",
        password: "hashed",
        role: "admin",
      });
    });

    it("should reject duplicate username", async () => {
      const { authService, userRepository } = createDependencies();

      userRepository.findByIdentity.mockResolvedValue({});

      await expect(
        authService.registerAdmin({
          username: "admin",
          email: "test@example.com",
          password: "secret",
        })
      ).rejects.toThrow("Kullanıcı adı zaten mevcut.");
    });

    it("should reject duplicate email", async () => {
      const { authService, userRepository } = createDependencies();

      userRepository.findByIdentity.mockResolvedValue(null);
      userRepository.findByEmail.mockResolvedValue({});

      await expect(
        authService.registerAdmin({
          username: "admin",
          email: "admin@example.com",
          password: "secret",
        })
      ).rejects.toThrow("Email adresi zaten kayıtlı.");
    });
  });
});
