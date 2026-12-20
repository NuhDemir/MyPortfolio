import crypto from "node:crypto";
import { AuthSessionModel } from "./mongoose/AuthSessionModel.js";

/**
 * Oturum deposu: login → oluştur, logout/revoke → sil, protect → varlık kontrolü.
 */
export class AuthSessionRepository {
  async create({ userId, ip, userAgent, expiresAt }) {
    const jti = crypto.randomUUID();
    const session = await AuthSessionModel.create({
      userId,
      jti,
      ip,
      userAgent,
      expiresAt,
    });
    return { id: session.id ?? String(session._id), jti: session.jti };
  }

  async exists(jti) {
    if (!jti) return false;
    const doc = await AuthSessionModel.findOne({ jti }).select({ _id: 1 }).lean();
    return Boolean(doc);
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
