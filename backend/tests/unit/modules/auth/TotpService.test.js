import {
  base32Decode,
  hotp,
  totpAt,
  verifyTotp,
  generateTotpSecret,
  buildOtpauthUrl,
} from "../../../../src/modules/auth/infrastructure/security/TotpService.js";
import SecretBox from "../../../../src/modules/auth/infrastructure/security/SecretBox.js";

// RFC 6238 resmi test vektörü: seed "12345678901234567890" (base32 karşılığı)
const RFC_SECRET_BASE32 = "GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ";

describe("TotpService (RFC 6238)", () => {
  it("should match the RFC 6238 reference vectors", () => {
    // T=59 → 8 haneli kod 94287082 (SHA1, 30 sn adım)
    expect(totpAt(RFC_SECRET_BASE32, 59_000, { digits: 8 })).toBe("94287082");
    // T=1111111109 → 07081804
    expect(totpAt(RFC_SECRET_BASE32, 1_111_111_109_000, { digits: 8 })).toBe("07081804");
    // T=1234567890 → 89005924
    expect(totpAt(RFC_SECRET_BASE32, 1_234_567_890_000, { digits: 8 })).toBe("89005924");
  });

  it("should generate valid base32 secrets", () => {
    const secret = generateTotpSecret();
    // 20 bayt → 32 base32 karakter
    expect(secret).toMatch(/^[A-Z2-7]{32}$/);
    expect(() => base32Decode(secret)).not.toThrow();
  });

  it("should accept the current code and reject drift beyond the window", () => {
    const secret = generateTotpSecret();
    const code = totpAt(secret, Date.now());

    expect(verifyTotp(secret, code)).toBe(true);
    expect(verifyTotp(secret, "000000")).toBe(false);
    expect(verifyTotp(secret, "not-a-code")).toBe(false);
  });

  it("should build authenticator-compatible otpauth URLs", () => {
    const url = buildOtpauthUrl({ username: "admin", secret: "ABC234" });
    expect(url).toContain("otpauth://totp/");
    expect(url).toContain("secret=ABC234");
    expect(url).toContain("issuer=MyPortfolio");
  });
});

describe("SecretBox", () => {
  const box = new SecretBox("test-secret-that-is-long-enough-123456");

  it("should round-trip values", () => {
    const payload = box.encrypt("JBSWY3DPEHPK3PXP");
    expect(payload).not.toContain("JBSWY3DPEHPK3PXP");
    expect(box.decrypt(payload)).toBe("JBSWY3DPEHPK3PXP");
  });

  it("should return null for tampered payloads", () => {
    const payload = box.encrypt("JBSWY3DPEHPK3PXP");
    const [iv, tag, data] = payload.split(".");
    const tampered = [
      iv,
      // 1 bit boz
      Buffer.from(tag, "base64").map((b) => b ^ 1).toString("base64"),
      data,
    ].join(".");
    expect(box.decrypt(tampered)).toBeNull();
    expect(box.decrypt("garbage")).toBeNull();
    expect(box.decrypt(null)).toBeNull();
  });
});
