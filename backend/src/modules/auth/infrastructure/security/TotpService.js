import crypto from "node:crypto";

/**
 * RFC 6238 / RFC 4226 uyumlu TOTP (Time-based One-Time Password) üretimi ve
 * doğrulaması — Node `crypto` ile, harici paket olmadan.
 *
 * Google Authenticator / 1Password / Aegis vb. standart authenticator'larla
 * uyumlu: SHA-1, 30 sn adım, 6 haneli kod.
 */

const BASE32_ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";

export const base32Decode = (input) => {
  const clean = String(input)
    .toUpperCase()
    .replace(/=+$/, "")
    .replace(/\s+/g, "");

  let bits = 0;
  let value = 0;
  const out = [];

  for (const char of clean) {
    const index = BASE32_ALPHABET.indexOf(char);
    if (index === -1) {
      throw new Error("Geçersiz base32 karakteri");
    }
    value = (value << 5) | index;
    bits += 5;
    if (bits >= 8) {
      out.push((value >>> (bits - 8)) & 0xff);
      bits -= 8;
    }
  }

  return Buffer.from(out);
};

const base32Encode = (buffer) => {
  let output = "";
  let bits = 0;
  let value = 0;

  for (const byte of buffer) {
    value = (value << 8) | byte;
    bits += 8;
    while (bits >= 5) {
      output += BASE32_ALPHABET[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }

  if (bits > 0) {
    output += BASE32_ALPHABET[(value << (5 - bits)) & 31];
  }

  return output;
};

/** Authenticator kaydı için rastgele base32 secret (default 20 bayt = 160 bit). */
export const generateTotpSecret = (byteLength = 20) =>
  base32Encode(crypto.randomBytes(byteLength));

/** RFC 4226 HOTP: HMAC-SHA1 + dynamic truncation. */
export const hotp = (keyBuffer, counter, digits = 6) => {
  const counterBuffer = Buffer.alloc(8);
  counterBuffer.writeBigUInt64BE(BigInt(counter));

  const digest = crypto.createHmac("sha1", keyBuffer).update(counterBuffer).digest();
  const offset = digest[digest.length - 1] & 0xf;

  const binary =
    ((digest[offset] & 0x7f) << 24) |
    (digest[offset + 1] << 16) |
    (digest[offset + 2] << 8) |
    digest[offset + 3];

  return String(binary % 10 ** digits).padStart(digits, "0");
};

export const totpAt = (secret, timestamp, { step = 30, digits = 6 } = {}) => {
  const counter = Math.floor(timestamp / 1000 / step);
  return hotp(base32Decode(secret), counter, digits);
};

/** "123 456" / "123-456" gibi kopyalanmış kodları 6 haneye indirger. */
export const normalizeTotpCode = (token) => String(token ?? "").replace(/[\s-]/g, "");

/**
 * Kod doğrulama — ±1 adım (30 sn) toleranslı, timing-safe.
 * Eşleşen zaman adımını (counter) döndürür, yoksa null; çağıran bu adımı
 * saklayarak aynı kodun ikinci kez kullanılmasını engeller (RFC 6238 §5.2).
 */
export const matchTotpStep = (secret, token, { window = 1, step = 30, digits = 6, now = Date.now() } = {}) => {
  const candidate = normalizeTotpCode(token);
  if (!/^\d{6}$/.test(candidate)) return null;

  const keyBuffer = base32Decode(secret);
  const counter = Math.floor(now / 1000 / step);
  const candidateBuffer = Buffer.from(candidate);
  let matched = null;

  for (let drift = -window; drift <= window; drift += 1) {
    if (crypto.timingSafeEqual(Buffer.from(hotp(keyBuffer, counter + drift, digits)), candidateBuffer)) {
      matched = counter + drift;
    }
  }
  return matched;
};

export const verifyTotp = (secret, token, options) => matchTotpStep(secret, token, options) !== null;

/**
 * Authenticator'lara girilebilen otpauth:// URI.
 * algorithm/digits/period bilinçli atlanır — authenticator'lar SHA1/6/30
 * varsayılanına uyar ve URL kısalarak QR kapasitesi korunur.
 */
export const buildOtpauthUrl = ({ username, secret, issuer = "MyPortfolio" }) =>
  `otpauth://totp/${encodeURIComponent(issuer)}:${encodeURIComponent(
    username
  )}?secret=${secret}&issuer=${encodeURIComponent(issuer)}`;

export default {
  base32Decode,
  generateTotpSecret,
  hotp,
  totpAt,
  verifyTotp,
  buildOtpauthUrl,
};
