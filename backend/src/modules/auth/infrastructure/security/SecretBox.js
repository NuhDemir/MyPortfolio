import crypto from "node:crypto";

/**
 * 2FA secret'ları için AES-256-GCM şifre kutusu — anahtar halkalı (key ring).
 *
 * İlk anahtar yazma için, tümü okuma için kullanılır. Böylece JWT_SECRET
 * değiştiğinde veya yerel/canlı ortam farklı JWT_SECRET kullandığında kayıtlı
 * secret'lar okunamaz hale gelip her TOTP kodu "hatalı" görünmez.
 */
const SALT = "portfolio-2fa-secretbox";

export class SecretBox {
  constructor(secrets) {
    const list = [...new Set((Array.isArray(secrets) ? secrets : [secrets]).filter(Boolean))];
    if (!list.length) {
      throw new Error("SecretBox için bir secret gereklidir (TWO_FACTOR_ENCRYPTION_KEY)");
    }
    this.keys = list.map((secret) => crypto.scryptSync(secret, SALT, 32));
  }

  encrypt(plain) {
    const iv = crypto.randomBytes(12);
    const cipher = crypto.createCipheriv("aes-256-gcm", this.keys[0], iv);
    const encrypted = Buffer.concat([cipher.update(String(plain), "utf8"), cipher.final()]);
    return [iv, cipher.getAuthTag(), encrypted].map((part) => part.toString("base64")).join(".");
  }

  /** { value, keyIndex } — hiçbir anahtar açamıyorsa null. keyIndex > 0 → yeniden şifrele. */
  open(payload) {
    if (!payload || typeof payload !== "string") return null;
    const parts = payload.split(".");
    if (parts.length !== 3 || parts.some((part) => !part)) return null;
    const [iv, tag, data] = parts.map((part) => Buffer.from(part, "base64"));
    if (iv.length !== 12 || tag.length !== 16) return null;

    for (let keyIndex = 0; keyIndex < this.keys.length; keyIndex += 1) {
      try {
        const decipher = crypto.createDecipheriv("aes-256-gcm", this.keys[keyIndex], iv);
        decipher.setAuthTag(tag);
        const value = Buffer.concat([decipher.update(data), decipher.final()]).toString("utf8");
        return { value, keyIndex };
      } catch {
        // sıradaki anahtarı dene
      }
    }
    return null;
  }

  decrypt(payload) {
    return this.open(payload)?.value ?? null;
  }
}

/** Env'den anahtar halkası: özel anahtar → eski anahtarlar → JWT_SECRET (geriye uyumluluk). */
export const resolveTwoFactorKeys = (env = process.env) => [
  env.TWO_FACTOR_ENCRYPTION_KEY,
  ...String(env.TWO_FACTOR_PREVIOUS_KEYS ?? "").split(",").map((key) => key.trim()),
  env.JWT_SECRET,
].filter(Boolean);

export default SecretBox;
