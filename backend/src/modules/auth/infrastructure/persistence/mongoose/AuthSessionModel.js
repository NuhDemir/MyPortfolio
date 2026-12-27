import mongoose from "mongoose";

/**
 * Oturum kayıtları — her başarılı login bir doküman üretir.
 * protect middleware'i access token'ın `sid` claim'i ile buradaki
 * `jti`'yi eşleştirir; logout/revoke dokümanı siler → token anında geçersiz.
 * `expiresAt` TTL indeksi, refresh token süresi dolan oturumları otomatik temizler.
 */
const authSessionSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    jti: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },
    ip: { type: String, trim: true },
    userAgent: { type: String, trim: true },
    // Refresh token rotation: aktif ve önceki token'ın SHA-256 özeti.
    // Sunulan token hiçbirine (grace penceresi dışında) uymuyorsa → replay.
    refreshHash: { type: String, default: null },
    prevRefreshHash: { type: String, default: null },
    rotatedAt: { type: Date, default: null },
    // Sudo modu: hassas işlemler bu ana kadar yeniden doğrulama istemez
    sudoUntil: { type: Date, default: null },
    createdAt: { type: Date, default: Date.now },
    lastSeenAt: { type: Date, default: Date.now },
    expiresAt: { type: Date, required: true },
  },
  { timestamps: { createdAt: false, updatedAt: false } }
);

// TTL: süresi dolan oturumları MongoDB otomatik siler
authSessionSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export const AuthSessionModel =
  mongoose.models.AuthSession ||
  mongoose.model("AuthSession", authSessionSchema);

export default AuthSessionModel;
