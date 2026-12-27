import logger from "../../../shared/infrastructure/logging/logger.js";
import { redact, redactText } from "../../../shared/security/redact.js";
import { AuditLogModel } from "../models/index.js";

/** Denetim kaydı asla iş akışını bozmaz; hata yalnız loglanır. */
export const recordAudit = (entry) =>
  AuditLogModel.create({ ...entry, path: redactText(entry.path ?? "").slice(0, 300), meta: redact(entry.meta ?? null) }).catch((error) =>
    logger.warn("Audit log yazılamadı", { error: error.message }),
  );

export const auditFromRequest = (req, res, { action, meta } = {}) =>
  recordAudit({
    action: action ?? `${req.method} ${req.baseUrl}${typeof req.route?.path === "string" ? req.route.path : ""}`,
    actorId: String(req.user?.id ?? ""),
    actorName: req.user?.username ?? "",
    actorRole: req.user?.role ?? "",
    method: req.method,
    path: req.originalUrl,
    statusCode: res.statusCode,
    success: res.statusCode < 400,
    ip: req.ip,
    userAgent: (req.get("user-agent") ?? "").slice(0, 240),
    requestId: req.id,
    meta,
  });

export const listAudit = async ({ page = 1, limit = 50, action, actor, success } = {}) => {
  const size = Math.min(200, Math.max(1, Number(limit) || 50));
  const query = {};
  if (typeof action === "string" && action) query.action = { $regex: action.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), $options: "i" };
  if (typeof actor === "string" && actor) query.actorName = actor;
  if (success === "true" || success === "false") query.success = success === "true";
  const [items, total] = await Promise.all([
    AuditLogModel.find(query).sort({ createdAt: -1 }).skip((Math.max(1, Number(page) || 1) - 1) * size).limit(size).lean(),
    AuditLogModel.countDocuments(query),
  ]);
  return { items, total, totalPages: Math.ceil(total / size) };
};
