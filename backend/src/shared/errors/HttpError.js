/** Beklenen (istemciye gösterilebilir) hatalar; errorMiddleware statusCode'u okur. */
export class HttpError extends Error {
  constructor(statusCode, message, { code = null, details = null } = {}) {
    super(message);
    this.name = "HttpError";
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
  }
}

export default HttpError;
