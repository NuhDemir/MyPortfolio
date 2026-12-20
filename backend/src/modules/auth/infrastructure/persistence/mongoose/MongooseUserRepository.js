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
      { new: true }
    );
    return document ? User.fromPersistence(document) : null;
  }

  /** 2FA durumunu (secret/pending/recovery) güncelle. */
  async updateTwoFactor(id, patch) {
    const document = await UserModel.findByIdAndUpdate(
      id,
      { $set: { twoFactor: patch } },
      { new: true }
    );
    return document ? User.fromPersistence(document) : null;
  }

  /** WebAuthn passkey listesini / challenge'ı güncelle. */
  async updateWebAuthn(id, { credentials, challenge }) {
    const patch = {};
    if (credentials !== undefined) patch.webAuthnCredentials = credentials;
    if (challenge !== undefined) patch.webauthnChallenge = challenge;

    const document = await UserModel.findByIdAndUpdate(
      id,
      { $set: patch },
      { new: true }
    );
    return document ? User.fromPersistence(document) : null;
  }

  async updateLastLogin(id) {
    await UserModel.updateOne({ _id: id }, { $set: { lastLogin: new Date() } });
  }
}

export default MongooseUserRepository;
