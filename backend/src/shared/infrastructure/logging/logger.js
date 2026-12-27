import winston from "winston";
import { redact } from "../../security/redact.js";

const enumerateErrorFormat = winston.format((info) => {
  if (info instanceof Error) {
    Object.assign(info, { message: info.message, stack: info.stack });
  }

  return info;
});

export const logger = winston.createLogger({
  level: process.env.NODE_ENV === "production" ? "info" : "debug",
  format: winston.format.combine(
    enumerateErrorFormat(),
    winston.format.timestamp(),
    winston.format.errors({ stack: true }),
    winston.format.splat(),
    winston.format.json()
  ),
  defaultMeta: { service: "portfolio-backend" },
  transports: [
    new winston.transports.Console({
      format: winston.format.combine(
        winston.format.colorize(),
        winston.format.printf(({ level, message, timestamp, stack, service: _service, ...meta }) => {
          // Koşulsuz PII/sır maskeleme: loglar üçüncü tarafta (Render) saklanır
          const extra = Object.keys(meta).length ? ` ${JSON.stringify(redact(meta))}` : "";
          return `${timestamp} ${level}: ${message}${extra}${stack ? `\n${stack}` : ""}`;
        })
      ),
    }),
  ],
});

export default logger;
