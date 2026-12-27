/** Telemetri/log/denetim için KOŞULSUZ PII ve sır maskeleme (env'e bağlı değildir). */
const SENSITIVE_KEY = /pass(word)?|secret|token|authorization|cookie|api[-_]?key|e-?mail|recovery|^code$|^ip$|ipaddress|credential|phone/i;
const EMAIL = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi;
const IPV4 = /\b(?:\d{1,3}\.){3}\d{1,3}\b/g;
const BEARER = /\bBearer\s+[\w.~+/=-]+/gi;
const JWT = /\beyJ[\w-]+\.[\w-]+\.[\w-]+/g;
const MONGO = /(mongodb(?:\+srv)?:\/\/)[^@\s]+@/gi;
const QUERY_SECRET = /([?&](?:token|code|key|secret|email)=)[^&\s#]+/gi;

export const redactText = (value) =>
  String(value)
    .replace(MONGO, "$1[redacted]@")
    .replace(BEARER, "Bearer [redacted]")
    .replace(JWT, "[jwt]")
    .replace(QUERY_SECRET, "$1[redacted]")
    .replace(EMAIL, "[email]")
    .replace(IPV4, "[ip]");

export const redact = (value, depth = 0, limits = {}) => {
  const { maxItems = 50, maxDepth = 6 } = limits;
  if (value === null || value === undefined) return value;
  if (typeof value === "string") return redactText(value);
  if (typeof value !== "object" || value instanceof Date) return value;
  if (depth > maxDepth) return "[truncated]";
  if (Array.isArray(value)) return value.slice(0, maxItems).map((item) => redact(item, depth + 1, limits));
  return Object.fromEntries(
    Object.entries(value).map(([key, item]) => [key, SENSITIVE_KEY.test(key) ? "[redacted]" : redact(item, depth + 1, limits)]),
  );
};

export default redact;
