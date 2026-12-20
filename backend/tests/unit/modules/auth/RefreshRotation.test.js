import { jest } from "@jest/globals";
import crypto from "node:crypto";
import { AuthService } from "../../../../src/modules/auth/application/services/AuthService.js";

const sha256Hex = (value) =>
  crypto.createHash("sha256").update(String(value)).digest("hex");

const createUser = () => ({
  id: "1",
  username: "admin",
  email: "admin@example.com",
  password: "hashed",
  role: "admin",
  isActive: true,
  tokenVersion: 0,
  twoFactor: { enabled: false, secret: null, pendingSecret: null, recoveryCodes: [] },
});

describe("AuthService — refresh token rotation", () => {
  it("should rotate the refresh token and accept the fresh one again", async () => {
    const userRepository = {
      findById: jest.fn().mockResolvedValue(createUser()),
      updateLastLogin: jest.fn(),
    };
    const tokenService = {
      signAccessToken: jest.fn().mockReturnValue("access-token"),
      signRefreshToken: jest.fn(
        ({ sessionId }) => `refresh-${sessionId}-${Math.random().toString(36).slice(2)}`
      ),
      verifyRefresh: jest.fn(),
    };
    const store = { jti: null, refreshHash: null, prevRefreshHash: null, rotatedAt: null };
    const sessionRepository = {
      create: jest.fn(async ({ jti, refreshHash }) => {
        store.jti = jti;
        store.refreshHash = refreshHash;
        return { jti };
      }),
      findByJti: jest.fn(async () => store),
      rotateRefresh: jest.fn(async (_jti, newHash, prevHash) => {
        store.prevRefreshHash = prevHash;
        store.refreshHash = newHash;
        store.rotatedAt = new Date();
      }),
      touch: jest.fn(async () => {}),
      delete: jest.fn(async () => {}),
    };

    const authService = new AuthService({
      userRepository,
      passwordHasher: {},
      tokenService,
      sessionRepository,
    });

    const login = await authService.completeLogin(createUser(), {});
    expect(login.sessionId).toMatch(/^[0-9a-f-]{36}$/);
    expect(login.refreshToken).toContain(login.sessionId);

    tokenService.verifyRefresh.mockImplementation(() => ({
      id: "1",
      v: 0,
      jti: login.sessionId,
      typ: "refresh",
    }));

    // 1. refresh: login token'ı → rotasyon → yeni token
    const first = await authService.refresh({ refreshToken: login.refreshToken });
    expect(first.refreshToken).not.toBe(login.refreshToken);
    expect(first.accessToken).toBe("access-token");
    expect(sessionRepository.rotateRefresh).toHaveBeenCalledTimes(1);

    // 2. refresh: YENİ token ile → sorunsuz (tekrar rotasyon)
    const second = await authService.refresh({ refreshToken: first.refreshToken });
    expect(second.refreshToken).not.toBe(first.refreshToken);
    expect(sessionRepository.rotateRefresh).toHaveBeenCalledTimes(2);
  });

  it("should reject a replayed (rotated-out) token beyond the grace window and kill the session", async () => {
    const userRepository = {
      findById: jest.fn().mockResolvedValue(createUser()),
      updateLastLogin: jest.fn(),
    };
    const tokenService = {
      signAccessToken: jest.fn().mockReturnValue("access-token"),
      signRefreshToken: jest.fn().mockReturnValue("refresh-next"),
      verifyRefresh: jest.fn().mockReturnValue({
        id: "1",
        v: 0,
        jti: "sess-1",
        typ: "refresh",
      }),
    };
    const sessionRepository = {
      findByJti: jest.fn(async () => ({
        jti: "sess-1",
        refreshHash: sha256Hex("current-token"),
        prevRefreshHash: sha256Hex("stolen-old-token"),
        rotatedAt: new Date(Date.now() - 10 * 60 * 1000), // 10 dk önce — grace dışı
      })),
      rotateRefresh: jest.fn(async () => {}),
      touch: jest.fn(async () => {}),
      delete: jest.fn(async () => {}),
    };

    const authService = new AuthService({
      userRepository,
      passwordHasher: {},
      tokenService,
      sessionRepository,
    });

    await expect(
      authService.refresh({ refreshToken: "stolen-old-token" })
    ).rejects.toThrow("tekrar oynatıldı");
    expect(sessionRepository.delete).toHaveBeenCalledWith("sess-1");
  });

  it("should accept a recently-rotated-out token within the grace window (multi-tab race)", async () => {
    const userRepository = {
      findById: jest.fn().mockResolvedValue(createUser()),
      updateLastLogin: jest.fn(),
    };
    const tokenService = {
      signAccessToken: jest.fn().mockReturnValue("access-token"),
      signRefreshToken: jest.fn().mockReturnValue("refresh-next"),
      verifyRefresh: jest.fn().mockReturnValue({
        id: "1",
        v: 0,
        jti: "sess-1",
        typ: "refresh",
      }),
    };
    const sessionRepository = {
      findByJti: jest.fn(async () => ({
        jti: "sess-1",
        refreshHash: sha256Hex("current-token"),
        prevRefreshHash: sha256Hex("other-tab-token"),
        rotatedAt: new Date(Date.now() - 5 * 1000), // 5 sn önce — grace içinde
      })),
      rotateRefresh: jest.fn(async () => {}),
      touch: jest.fn(async () => {}),
      delete: jest.fn(async () => {}),
    };

    const authService = new AuthService({
      userRepository,
      passwordHasher: {},
      tokenService,
      sessionRepository,
    });

    const result = await authService.refresh({ refreshToken: "other-tab-token" });
    expect(result.accessToken).toBe("access-token");
    expect(sessionRepository.delete).not.toHaveBeenCalled();
  });

  it("should treat a hash-less (pre-rotation) session as first rotation, not replay", async () => {
    const userRepository = {
      findById: jest.fn().mockResolvedValue(createUser()),
      updateLastLogin: jest.fn(),
    };
    const tokenService = {
      signAccessToken: jest.fn().mockReturnValue("access-token"),
      signRefreshToken: jest.fn().mockReturnValue("refresh-next"),
      verifyRefresh: jest.fn().mockReturnValue({
        id: "1",
        v: 0,
        jti: "legacy-sess",
        typ: "refresh",
      }),
    };
    const sessionRepository = {
      findByJti: jest.fn(async () => ({
        jti: "legacy-sess",
        refreshHash: null, // rotation öncesi oturum
        prevRefreshHash: null,
        rotatedAt: null,
      })),
      rotateRefresh: jest.fn(async () => {}),
      touch: jest.fn(async () => {}),
      delete: jest.fn(async () => {}),
    };

    const authService = new AuthService({
      userRepository,
      passwordHasher: {},
      tokenService,
      sessionRepository,
    });

    const result = await authService.refresh({ refreshToken: "legacy-refresh-token" });
    expect(result.accessToken).toBe("access-token");
    expect(sessionRepository.rotateRefresh).toHaveBeenCalledWith(
      "legacy-sess",
      sha256Hex("refresh-next"),
      null
    );
  });
});
