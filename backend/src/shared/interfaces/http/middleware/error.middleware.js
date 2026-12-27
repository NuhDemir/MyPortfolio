import logger from "../../../infrastructure/logging/logger.js";
import { captureServerError } from "../../../infrastructure/observability/sentry.js";
import { HttpError } from "../../../errors/HttpError.js";
import { redactText } from "../../../security/redact.js";

export const notFoundMiddleware = (req, _res, next) => next(new HttpError(404, `Not Found - ${req.path}`));

/** Kütüphane hatalarını doğru HTTP durumuna çevirir; bilinmeyen her şey 500'dür. */
const translate = (err, res) => {
  if (err.code === 11000) return new HttpError(409, "Bu değer zaten kullanılıyor.", { code: "DUPLICATE", details: { fields: Object.keys(err.keyPattern ?? {}) } });
  if (err.name === "CastError") return new HttpError(400, "Geçersiz kimlik veya değer.");
  if (err.name === "VersionError") return new HttpError(409, "Kayıt aynı anda başka bir işlemle değişti.", { code: "EDIT_CONFLICT" });
  if (err.name === "ValidationError" && err.errors) {
    return new HttpError(400, "Validation failed", {
      details: { errors: Object.values(err.errors).map((item) => ({ path: String(item.path).split("."), message: item.message })) },
    });
  }
  if (err.name === "MulterError") return new HttpError(400, err.code === "LIMIT_FILE_SIZE" ? "Dosya çok büyük." : "Dosya yüklenemedi.");
  if (err.message === "Origin not allowed by CORS") return new HttpError(403, "Origin not allowed.");
  // body-parser: err.status (400/413); eski kod: res.status(...) + throw
  const status = err.statusCode ?? err.status ?? (res.statusCode >= 400 ? res.statusCode : 500);
  return Object.assign(err, { statusCode: Number.isInteger(status) && status >= 400 ? status : 500 });
};

// eslint-disable-next-line no-unused-vars
export const errorMiddleware = (original, req, res, next) => {
  const err = translate(original, res);
  const { statusCode } = err;
  const isProduction = process.env.NODE_ENV === "production";

  if (statusCode >= 500) captureServerError(original, req, statusCode);
  logger[statusCode >= 500 ? "error" : "warn"]("Request failed", {
    message: redactText(original.message),
    ...(statusCode >= 500 ? { stack: redactText(original.stack ?? "") } : {}),
    statusCode,
    path: req.path,
    requestId: req.id,
  });

  if (res.headersSent) return res.end();
  return res.status(statusCode).json({
    ...(err.details ?? {}),
    // Beklenmeyen hatanın iç ayrıntısı üretimde istemciye gitmez
    message: statusCode >= 500 && isProduction && !(err instanceof HttpError) ? "Beklenmeyen bir sunucu hatası oluştu." : err.message,
    ...(typeof err.code === "string" ? { code: err.code } : {}),
    requestId: req.id,
    ...(!isProduction && statusCode >= 500 ? { stack: original.stack } : {}),
  });
};

export default errorMiddleware;
