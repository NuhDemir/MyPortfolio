import { jest } from "@jest/globals";
import crypto from "node:crypto";
import { AuthService } from "../../../../src/modules/auth/application/services/AuthService.js";
import SecretBox from "../../../../src/modules/auth/infrastructure/security/SecretBox.js";
import { generateTotpSecret, totpAt } from "../../../../src/modules/auth/infrastructure/security/TotpService.js";

const hasher = {
  hash: async (value) => crypto.createHash("sha256").update(value).digest("hex"),
  compare: async (value, hash) => (await hasher.hash(value)) === hash,
};

/** Mongo'nun atomik koşullu güncellemelerini taklit eden bellek deposu. */
const createStore = (user) => ({
  user,
  findById: async () => structuredClone(user),
  updateLastLogin: jest.fn(),
  registerFailedLogin: jest.fn(),
  updateTwoFactor: async (_id, patch) => Object.assign(user.twoFactor, patch),
  consumeRecoveryCode: async (_id, hash) => {
    const index = user.twoFactor.recoveryCodes.indexOf(hash);
    if (index === -1) return false;
    user.twoFactor.recoveryCodes.splice(index, 1);
    return true;
  },
  consumeTotpStep: async (_id, step) => {
    if ((user.twoFactor.lastUsedStep ?? 0) >= step) return false;
    user.twoFactor.lastUsedStep = step;
    return true;
  },
});

const setup = async ({ boxKeys = ["k1"], storedKeys = ["k1"] } = {}) => {
  const secret = generateTotpSecret();
  const code = "ABCD-EF01-2345";
  const store = createStore({
    id: "1", username: "admin", role: "admin", isActive: true, tokenVersion: 0,
    twoFactor: { enabled: true, secret: new SecretBox(storedKeys).encrypt(secret), recoveryCodes: [await hasher.hash(code)], lastUsedStep: 0 },
  });
  const service = new AuthService({
    userRepository: store,
    passwordHasher: hasher,
    tokenService: { verify: () => ({ id: "1", typ: "pre2fa" }), signAccessToken: () => "a", signRefreshToken: () => "r" },
    secretBox: new SecretBox(boxKeys),
  });
  return { store, service, secret, code };
};

describe("2FA girişi", () => {
  it("doğru kodu, boşluklu yazılsa da kabul eder", async () => {
    const { service, secret } = await setup();
    const totp = totpAt(secret, Date.now());
    await expect(service.verifyTwoFactor({ preToken: "p", code: `${totp.slice(0, 3)} ${totp.slice(3)}` })).resolves.toMatchObject({ method: "totp" });
  });

  it("aynı TOTP kodunu ikinci kez reddeder", async () => {
    const { service, secret } = await setup();
    const code = totpAt(secret, Date.now());
    await service.verifyTwoFactor({ preToken: "p", code });
    await expect(service.verifyTwoFactor({ preToken: "p", code })).rejects.toMatchObject({ code: "TOTP_REPLAYED" });
  });

  it("yedek kod eşzamanlı 5 istekte yalnız bir kez çalışır", async () => {
    const { service, store, code } = await setup();
    const results = await Promise.allSettled(Array.from({ length: 5 }, () => service.verifyTwoFactor({ preToken: "p", code })));
    expect(results.filter((result) => result.status === "fulfilled")).toHaveLength(1);
    expect(store.user.twoFactor.recoveryCodes).toHaveLength(0);
  });

  it("anahtar uyuşmazlığını 'yanlış kod' yerine açıkça bildirir", async () => {
    const { service, secret } = await setup({ boxKeys: ["yeni"], storedKeys: ["eski"] });
    await expect(service.verifyTwoFactor({ preToken: "p", code: totpAt(secret, Date.now()) })).rejects.toMatchObject({ statusCode: 409, code: "TWO_FACTOR_KEY_MISMATCH" });
  });

  it("eski anahtarla şifrelenmiş secret'ı açar ve güncel anahtara taşır", async () => {
    const { service, store, secret } = await setup({ boxKeys: ["yeni", "eski"], storedKeys: ["eski"] });
    await service.verifyTwoFactor({ preToken: "p", code: totpAt(secret, Date.now()) });
    expect(new SecretBox(["yeni"]).decrypt(store.user.twoFactor.secret)).toBe(secret);
  });

  it("hatalı kodu kilit sayacına işler", async () => {
    const { service, store } = await setup();
    await expect(service.verifyTwoFactor({ preToken: "p", code: "000" })).rejects.toMatchObject({ statusCode: 401 });
    expect(store.registerFailedLogin).toHaveBeenCalledTimes(1);
  });
});
