import crypto from "node:crypto";

/**
 * 2FA secret'larının MongoDB'de düz metin olarak durmaması için
 * AES-256-GCM tabanlı şifre kutusu. Anahtar, JWT_SECRET'ten scrypt ile
 * türetilir — ayrı bir env değişkeni gerektirmez.
 */

export class SecretBox {
  constructor(secret) {
    if (!secret) {
      throw new Error("SecretBox için bir secret gereklidir (JWT_SECRET)");
    }
    this.key = crypto.scryptSync(secret, "portfolio-2fa-secretbox", 32);
  }

  encrypt(plain) {
    const iv = crypto.randomBytes(12);
    const cipher = crypto.createCipheriv("aes-256-gcm", this.key, iv);
    const encrypted = Buffer.concat([cipher.update(String(plain), "utf8"), cipher.final()]);
    const tag = cipher.getAuthTag();

    return [
      iv.toString("base64"),
      tag.toString("base64"),
      encrypted.toString("base64"),
    ].join(".");
  }

  decrypt(payload) {
    if (!payload || typeof payload !== "string") {
      return null;
    }

    const [ivPart, tagPart, dataPart] = payload.split(".");
    if (!ivPart || !tagPart || !dataPart) {
      return null;
    }

    try {
      const decipher = crypto.createDecipheriv(
        "aes-256-gcm",
        this.key,
        Buffer.from(ivPart, "base64")
      );
      decipher.setAuthTag(Buffer.from(tagPart, "base64"));
      return Buffer.concat([
        decipher.update(Buffer.from(dataPart, "base64")),
        decipher.final(),
      ]).toString("utf8");
    } catch {
      return null;
    }
  }
}

export default SecretBox;
