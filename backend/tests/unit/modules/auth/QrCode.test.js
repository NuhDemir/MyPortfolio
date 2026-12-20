import {
  encodeQrMatrix,
  qrSvgDataUrl,
  rsEncode,
  rsGeneratorPoly,
  byteCapacity,
  GF_EXP,
  GF_LOG,
} from "../../../../src/modules/auth/infrastructure/security/QrCode.js";

// Yardımcı: modülün GF çarpımıyla aynı sonucu üret (bağımsız yol: exp/log tabloları)
const expLogMul = (a, b) => (a === 0 || b === 0 ? 0 : GF_EXP[GF_LOG[a] + GF_LOG[b]]);

describe("QrCode (bağımlılıksız QR üretici)", () => {
  it("should pick the smallest version that fits the payload", () => {
    expect(byteCapacity(1)).toBe(14);
    expect(byteCapacity(6)).toBe(106);
    expect(byteCapacity(7)).toBe(122);

    // 90 baytlık girdi → v6 (106 kapasite)
    const matrix = encodeQrMatrix("x".repeat(90));
    expect(matrix.size).toBe(17 + 4 * 6);

    // 123 bayt → kapasite aşımı
    expect(() => encodeQrMatrix("x".repeat(123))).toThrow("kapasite");
  });

  it("should produce codewords whose Reed-Solomon remainder is zero (scanner invariant)", () => {
    // (data || ec) bölü g kalanı sıfır olmalı — tarayıcıların EC kontrolü bunu
    // doğrular; bu değişmez RS uygulamasının iç tutarlılığını kanıtlar.
    const data = [0x10, 0x20, 0x0c, 0x06, 0x61, 0x86, 0xff];
    for (const deg of [10, 16, 26]) {
      const ec = rsEncode(data, deg);
      const gen = rsGeneratorPoly(deg);
      // rsEncode ile aynı bölme algoritmasını (data||ec) üzerine uygula
      const rem = new Array(deg).fill(0);
      for (const byte of [...data, ...ec]) {
        const factor = byte ^ rem.shift();
        rem.push(0);
        if (factor !== 0) {
          for (let i = 0; i < deg; i++) {
            // gfMul kullan (modül içi ile aynı)
            const a = gen[deg - i];
            rem[i] ^= a === 0 || factor === 0 ? 0 : expLogMul(a, factor);
          }
        }
      }
      expect(rem.every((r) => r === 0)).toBe(true);
    }
  });

  it("should build the standard structural patterns", () => {
    const matrix = encodeQrMatrix("TEST123"); // 7 bayt → v1

    // Boyut
    expect(matrix.size).toBe(21); // v1

    // Finder desenleri üç köşede: 7×7 halka yapısı
    const checkFinder = (ox, oy) => {
      expect(matrix.modules[oy + 3][ox + 3].dark).toBe(true); // 3×3 karanlık merkez
      expect(matrix.modules[oy + 1][ox + 3].dark).toBe(false); // açık halka (dist 2)
      expect(matrix.modules[oy][ox].dark).toBe(true); // dış karanlık çerçeve (dist 3)
    };
    checkFinder(0, 0);
    checkFinder(14, 0);
    checkFinder(0, 14);

    // Timing desenleri (satır 6 / sütun 6, alternating)
    for (let i = 8; i < 13; i++) {
      expect(matrix.modules[6][i].dark).toBe(i % 2 === 0);
      expect(matrix.modules[i][6].dark).toBe(i % 2 === 0);
    }

    // Karanlık modül (4v+9, 8) → v1'de (13, 8)
    expect(matrix.modules[13][8].dark).toBe(true);
  });

  it("should render an SVG data URL with a quiet zone", () => {
    const url = qrSvgDataUrl("otpauth://totp/MyPortfolio:admin?secret=JBSWY3DPEHPK3PXP&issuer=MyPortfolio");
    expect(url.startsWith("data:image/svg+xml;base64,")).toBe(true);
    const svg = Buffer.from(url.split(",")[1], "base64").toString("utf8");
    expect(svg).toContain("<svg");
    // 76 bayt → v5 → 37 modül + 8 sessiz = 45
    expect(svg).toContain('viewBox="0 0 45 45"');
  });

  it("should encode a realistic long otpauth URL (109 bytes → v7)", () => {
    const url =
      "otpauth://totp/MyPortfolio:nuh.demir@example.com?secret=JBSWY3DPEHPK3PXPJBSWY3DPEHPK3PXP&issuer=MyPortfolio";
    const matrix = encodeQrMatrix(url); // 109 bayt → v7 (122 kapasite)
    expect(matrix.size).toBe(17 + 4 * 7);
  });
});
