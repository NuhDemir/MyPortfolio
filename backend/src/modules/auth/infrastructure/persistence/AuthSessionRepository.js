import crypto from "node:crypto";
import { AuthSessionModel } from "./mongoose/AuthSessionModel.js";

/**
 * Oturum deposu: login → oluştur, logout/revoke → sil, protect → varlık kontrolü,
 * refresh → rotation + replay tespiti (refreshHash zinciri).
 */
export class AuthSessionRepository {
  async create({ userId, jti = null, ip, userAgent, expiresAt, refreshHash = null }) {
    const sessionId = jti ?? crypto.randomUUID();
    const session = await AuthSessionModel.create({
      userId,
      jti: sessionId,
      ip,
      userAgent,
      expiresAt,
      refreshHash,
    });
    return { id: session.id ?? String(session._id), jti: session.jti };
  }

  async exists(jti) {
    if (!jti) return false;
    const doc = await AuthSessionModel.findOne({ jti }).select({ _id: 1 }).lean();
    return Boolean(doc);
  }

  /** Rotation doğrulaması için tam oturum kaydı (hash'ler dahil). */
  async findByJti(jti) {
    if (!jti) return null;
    const doc = await AuthSessionModel.findOne({ jti })
      .select({
        jti: 1,
        userId: 1,
        refreshHash: 1,
        prevRefreshHash: 1,
        rotatedAt: 1,
        sudoUntil: 1,
      })
      .lean();

    if (!doc) return null;

    return {
      jti: doc.jti,
      userId: String(doc.userId),
      refreshHash: doc.refreshHash ?? null,
      prevRefreshHash: doc.prevRefreshHash ?? null,
      rotatedAt: doc.rotatedAt ?? null,
      sudoUntil: doc.sudoUntil ?? null,
    };
  }

  /**
   * Refresh token rotation: yeni token'ın özetini aktif yap, öncekini prev'e taşı.
   * Çağrı sırası: findByJti ile okunan hash'ler kullanılmalı (atomik olmayan ama
   * tek-admin trafiğinde yarış penceresi önemsiz; grace penceresi de koruyor).
   */
  async rotateRefresh(jti, newRefreshHash, previousRefreshHash) {
    await AuthSessionModel.updateOne(
      { jti },
      {
        $set: {
          refreshHash: newRefreshHash,
          prevRefreshHash: previousRefreshHash ?? null,
          rotatedAt: new Date(),
        },
      }
    );
  }

  async setSudo(jti, sudoUntil) {
    await AuthSessionModel.updateOne({ jti }, { $set: { sudoUntil } });
  }

  async touch(jti) {
    await AuthSessionModel.updateOne({ jti }, { $set: { lastSeenAt: new Date() } });
  }

  async delete(jti) {
    await AuthSessionModel.deleteOne({ jti });
  }

  async deleteAllForUser(userId) {
    await AuthSessionModel.deleteMany({ userId });
  }

  async listForUser(userId) {
    const docs = await AuthSessionModel.find({ userId })
      .sort({ createdAt: -1 })
      .select({ jti: 1, ip: 1, userAgent: 1, createdAt: 1, lastSeenAt: 1, expiresAt: 1 })
      .lean();

    return docs.map((doc) => ({
      jti: doc.jti,
      ip: doc.ip,
      userAgent: doc.userAgent,
      createdAt: doc.createdAt,
      lastSeenAt: doc.lastSeenAt,
      expiresAt: doc.expiresAt,
    }));
  }
}

export default AuthSessionRepository;
