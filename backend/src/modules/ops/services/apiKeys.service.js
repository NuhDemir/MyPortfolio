import crypto from "node:crypto";
import { HttpError } from "../../../shared/errors/HttpError.js";
import { ApiKeyModel } from "../models/index.js";

const sha256 = (value) => crypto.createHash("sha256").update(value).digest("hex");

/** Kapsam → izin verilen metot + yol. Listede olmayan her şey API anahtarına kapalıdır. */
export const API_SCOPES = {
  "metrics:read": { label: "Prometheus ve sistem metrikleri", rules: [["GET", /^\/analytics\/admin\/(metrics|system|optimization)$/]] },
  "analytics:read": { label: "Analitik okuma", rules: [["GET", /^\/analytics\/admin\/(overview|logs|insights)$/]] },
  "content:read": { label: "İçerik dışa aktarma", rules: [["GET", /^\/(blog|projects|resources|about)\/admin\/(export(\/[\w-]+)?|stats|template)$/]] },
  "content:write": { label: "JSON içe aktarma", rules: [["POST", /^\/(blog|projects|resources|about)\/admin\/import$/]] },
  "build:write": { label: "CI build metriği gönderme", rules: [["POST", /^\/ops\/build-metrics$/]] },
};

export const isScopeAllowed = (scopes, method, path) =>
  scopes.some((scope) => API_SCOPES[scope]?.rules.some(([verb, pattern]) => verb === method && pattern.test(path)));

export const createApiKey = async ({ name, scopes, expiresInDays, createdBy }) => {
  const valid = [...new Set(scopes ?? [])].filter((scope) => API_SCOPES[scope]);
  if (!String(name ?? "").trim() || !valid.length) throw new HttpError(400, "Ad ve en az bir geçerli kapsam gerekli.");
  const days = Math.min(365, Math.max(1, Number(expiresInDays) || 90));
  const secret = `pfk_${crypto.randomBytes(24).toString("base64url")}`;
  const doc = await ApiKeyModel.create({
    name,
    scopes: valid,
    prefix: secret.slice(0, 10),
    hash: sha256(secret),
    expiresAt: new Date(Date.now() + days * 86_400_000),
    createdBy,
  });
  return { id: String(doc._id), secret, name: doc.name, scopes: valid, expiresAt: doc.expiresAt };
};

export const listApiKeys = () => ApiKeyModel.find().select("-hash").sort({ createdAt: -1 }).lean();

export const revokeApiKey = async (id) => {
  const doc = await ApiKeyModel.findByIdAndUpdate(id, { $set: { revokedAt: new Date() } }, { returnDocument: "after" });
  if (!doc) throw new HttpError(404, "API anahtarı bulunamadı.");
  return { ok: true };
};

export const authenticateApiKey = async (secret) => {
  if (!/^pfk_[\w-]{32}$/.test(String(secret))) return null;
  const doc = await ApiKeyModel.findOne({ hash: sha256(secret), revokedAt: null }).lean();
  if (!doc || (doc.expiresAt && doc.expiresAt < new Date())) return null;
  if (!doc.lastUsedAt || Date.now() - doc.lastUsedAt.getTime() > 60_000) {
    ApiKeyModel.updateOne({ _id: doc._id }, { $set: { lastUsedAt: new Date() } }).catch(() => {});
  }
  return { id: doc.createdBy, username: `api:${doc.name}`, role: "apikey", scopes: doc.scopes };
};
