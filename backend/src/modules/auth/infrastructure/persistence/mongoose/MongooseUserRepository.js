import { User } from "../../../domain/entities/User.js";
import { UserRepository } from "../../../domain/repositories/UserRepository.js";
import { UserModel } from "./UserModel.js";

export class MongooseUserRepository extends UserRepository {
  async findByUsername(username) {
    const document = await UserModel.findOne({ username });
    return document ? User.fromPersistence(document) : null;
  }

  async findById(id, { includePassword = false } = {}) {
    const query = UserModel.findById(id);
    if (!includePassword) {
      query.select("-password");
    }
    const document = await query.exec();
    return document ? User.fromPersistence(document) : null;
  }

  async findByEmail(email) {
    const document = await UserModel.findOne({ email });
    return document ? User.fromPersistence(document) : null;
  }

  async findByIdentity(identity) {
    const document = await UserModel.findOne({
      $or: [{ username: identity }, { email: identity }],
    });
    return document ? User.fromPersistence(document) : null;
  }

  async create(userData) {
    const document = await UserModel.create(userData);
    return User.fromPersistence(document);
  }

  /** tokenVersion +1 → tüm eski tokenlar anında geçersiz. */
  async bumpTokenVersion(id) {
    const document = await UserModel.findByIdAndUpdate(
      id,
      { $inc: { tokenVersion: 1 } },
      { returnDocument: "after" }
    );
    return document ? User.fromPersistence(document) : null;
  }

  /** 2FA alanlarını noktalı yolla günceller; verilmeyen alanlara dokunmaz. */
  async updateTwoFactor(id, patch) {
    const $set = Object.fromEntries(
      Object.entries(patch).map(([key, value]) => [`twoFactor.${key}`, value])
    );
    const document = await UserModel.findByIdAndUpdate(id, { $set }, { returnDocument: "after" });
    return document ? User.fromPersistence(document) : null;
  }

  /** Tek kullanımlık yedek kod: hash hâlâ listedeyse sil → true; değilse false. */
  async consumeRecoveryCode(id, hash) {
    const result = await UserModel.updateOne(
      { _id: id, "twoFactor.recoveryCodes": hash },
      { $pull: { "twoFactor.recoveryCodes": hash } }
    );
    return result.modifiedCount === 1;
  }

  /** TOTP adımı bir öncekinden büyükse işaretle → aynı kod ikinci kez geçmez. */
  async consumeTotpStep(id, step) {
    const result = await UserModel.updateOne(
      {
        _id: id,
        $or: [
          { "twoFactor.lastUsedStep": { $lt: step } },
          { "twoFactor.lastUsedStep": { $exists: false } },
          { "twoFactor.lastUsedStep": null },
        ],
      },
      { $set: { "twoFactor.lastUsedStep": step } }
    );
    return result.modifiedCount === 1;
  }

  /** 5 hatalı denemede hesabı 15 dk kilitler (tek atomik güncelleme). */
  async registerFailedLogin(id) {
    await UserModel.updateOne({ _id: id }, [
      { $set: { loginAttempts: { $add: [{ $ifNull: ["$loginAttempts", 0] }, 1] } } },
      {
        $set: {
          lockUntil: {
            $cond: [{ $gte: ["$loginAttempts", 5] }, { $add: ["$$NOW", 15 * 60 * 1000] }, "$lockUntil"],
          },
          loginAttempts: { $cond: [{ $gte: ["$loginAttempts", 5] }, 0, "$loginAttempts"] },
        },
      },
    ], { updatePipeline: true });
  }

  async updatePassword(id, password) {
    await UserModel.updateOne({ _id: id }, { $set: { password, updatedAt: new Date() } });
  }

  async updatePreferences(id, patch) {
    const $set = Object.fromEntries(
      Object.entries(patch).map(([key, value]) => [`preferences.${key}`, value])
    );
    const document = await UserModel.findByIdAndUpdate(id, { $set }, { returnDocument: "after", runValidators: true });
    return document?.preferences ?? null;
  }

  async countAdmins(filter = {}) {
    return UserModel.countDocuments({ role: "admin", isActive: { $ne: false }, ...filter });
  }

  async getPreferences(id) {
    const document = await UserModel.findById(id).select("preferences").lean();
    return document?.preferences ?? {};
  }

  async listLocked() {
    return UserModel.find({ lockUntil: { $gt: new Date() } }).select("username lockUntil").lean();
  }

  /** WebAuthn passkey listesini / challenge'ı güncelle. */
  async updateWebAuthn(id, { credentials, challenge }) {
    const patch = {};
    if (credentials !== undefined) patch.webAuthnCredentials = credentials;
    if (challenge !== undefined) patch.webauthnChallenge = challenge;

    const document = await UserModel.findByIdAndUpdate(
      id,
      { $set: patch },
      { returnDocument: "after" }
    );
    return document ? User.fromPersistence(document) : null;
  }

  async updateLastLogin(id) {
    await UserModel.updateOne({ _id: id }, { $set: { lastLogin: new Date(), loginAttempts: 0 }, $unset: { lockUntil: 1 } });
  }
}

export default MongooseUserRepository;
