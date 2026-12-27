import crypto from "node:crypto";
import { HttpError } from "../../../shared/errors/HttpError.js";
import { redact } from "../../../shared/security/redact.js";
import { IdempotencyModel } from "../models/index.js";
import { auditFromRequest } from "../services/audit.service.js";
import { isScopeAllowed } from "../services/apiKeys.service.js";

/** `/api` ve `/api/v1` önekleri aynı kurala düşsün. */
export const apiPath = (req) => req.originalUrl.split("?")[0].replace(/^\/api(\/v1)?(?=\/)/, "").replace(/\/+$/, "") || "/";

/** Demo (viewer) rolünün görebildiği uçlar. Listede olmayan her şey kapalıdır. */
const VIEWER_ALLOWED = [
  /^\/(blog|projects|resources)\/admin\/stats$/,
  /^\/analytics\/admin\/(overview|system|insights)$/,
  /^\/admin\/dashboard$/,
  /^\/ops\/(health-score|integrations|taxonomy\/\w+)$/,
];

/** Geri dönüşü olmayan veya kimlik/veri sızdırabilecek işlemler yeniden doğrulama ister. */
const SUDO_RULES = [
  ["DELETE", /^\/ops\/trash\//],
  ["DELETE", /^\/ops\/media$/],
  ["POST", /^\/ops\/api-keys$/],
  ["GET", /^\/ops\/backup\/(export|download)/],
  ["POST", /^\/ops\/backup\/restore$/],
  ["POST", /^\/ops\/newsletter\/send$/],
  ["GET", /^\/ops\/newsletter\/export$/],
  // 2FA kapatma/kod yenileme burada yok: kendileri kod ister, ikinci kez sormak aynı kodu tüketirdi
  ["POST", /^\/auth\/webauthn\/register\/options$/],
  ["DELETE", /^\/auth\/webauthn\/credentials\//],
];
export const needsSudo = (method, path) => SUDO_RULES.some(([verb, pattern]) => verb === method && pattern.test(path));
export const isViewerAllowed = (method, path) => method === "GET" && VIEWER_ALLOWED.some((pattern) => pattern.test(path));

const READ_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

const startAudit = (req, res) => {
  if (READ_METHODS.has(req.method) && !needsSudo(req.method, apiPath(req))) return;
  res.on("finish", () => auditFromRequest(req, res));
};

/** Idempotency-Key: aynı anahtarla gelen ikinci POST, ilk yanıtın kopyasını alır. */
const applyIdempotency = async (req, res) => {
  const header = req.get("idempotency-key");
  if (!header || req.method !== "POST") return false;
  if (!/^[\w-]{8,100}$/.test(header)) throw new HttpError(400, "Geçersiz Idempotency-Key.");
  const key = crypto.createHash("sha256").update(`${req.user.id}|${apiPath(req)}|${header}`).digest("hex");

  try {
    await IdempotencyModel.create({ key, state: "pending" });
  } catch (error) {
    if (error?.code !== 11000) throw error;
    const existing = await IdempotencyModel.findOne({ key }).lean();
    if (existing?.state !== "done") throw new HttpError(409, "Bu istek zaten işleniyor.", { code: "IDEMPOTENCY_IN_PROGRESS" });
    res.set("Idempotency-Replayed", "true").status(existing.statusCode).json(existing.body);
    return true;
  }

  const originalJson = res.json.bind(res);
  let body = null;
  res.json = (payload) => {
    body = payload;
    return originalJson(payload);
  };
  res.on("close", () => {
    const done = res.writableFinished && res.statusCode < 400;
    // Hatalı istek anahtarı kilitlemesin: kullanıcı düzeltip tekrar gönderebilsin
    const write = done
      ? IdempotencyModel.updateOne({ key }, { $set: { state: "done", statusCode: res.statusCode, body: JSON.parse(JSON.stringify(body ?? null)) } })
      : IdempotencyModel.deleteOne({ key });
    write.catch(() => {});
  });
  return false;
};

/** Tüm yönetim uçlarının tek karar noktası. `protect` sonrasında çalışır. */
export const createAdminGate = ({ sessionRepository }) => {
  const gate = async (req, res, next) => {
    const path = apiPath(req);
    const role = req.user?.role;

    if (role === "viewer") {
      if (!isViewerAllowed(req.method, path)) throw new HttpError(403, "Demo hesabı yalnızca görüntüleyebilir.", { code: "READ_ONLY" });
      const json = res.json.bind(res);
      res.json = (body) => json(redact(JSON.parse(JSON.stringify(body ?? null)), 0, { maxItems: 500, maxDepth: 12 }));
      return next();
    }
    if (role === "apikey") {
      if (!isScopeAllowed(req.user.scopes ?? [], req.method, path)) throw new HttpError(403, "API anahtarının bu işlem için yetkisi yok.", { code: "SCOPE_DENIED" });
      startAudit(req, res);
      return next();
    }
    if (role !== "admin") throw new HttpError(403, "Bu işlemi yapmaya yetkiniz yok.");

    startAudit(req, res);
    if (needsSudo(req.method, path)) {
      const sid = req.tokenDecoded?.sid;
      const session = sid ? await sessionRepository.findByJti(sid) : null;
      if (!session?.sudoUntil || new Date(session.sudoUntil).getTime() < Date.now()) {
        throw new HttpError(403, "Bu işlem için kimliğinizi yeniden doğrulayın.", { code: "SUDO_REQUIRED" });
      }
    }
    if (await applyIdempotency(req, res)) return undefined;
    return next();
  };
  // OpenAPI üretici korumalı uçları bu işaretten tanır
  return Object.assign(gate, { isAdminGate: true });
};
