import { rateLimit as expressRateLimit } from "express-rate-limit";
import { decrement, forget, increment } from "../../infrastructure/cache/stateStore.js";

let sequence = 0;
let onLimited = () => {};
/** Güvenlik panosu 429'ları buradan dinler (shared → ops bağımlılığı oluşmaz). */
export const setRateLimitListener = (listener) => {
  onLimited = listener;
};

class SharedStore {
  constructor(prefix) {
    this.prefix = `rl:${prefix}:`;
    this.windowMs = 60_000;
    this.localKeys = false;
  }

  init(options) {
    this.windowMs = options.windowMs;
  }

  async increment(key) {
    const { hits, expiresAt } = await increment(this.prefix + key, this.windowMs);
    return { totalHits: hits, resetTime: new Date(expiresAt) };
  }

  decrement(key) {
    return decrement(this.prefix + key);
  }

  resetKey(key) {
    return forget(this.prefix + key);
  }
}

export const rateLimit = ({ name, message, ...options }) => {
  sequence += 1;
  const label = name ?? `limiter-${sequence}`;
  return expressRateLimit({
    standardHeaders: true,
    legacyHeaders: false,
    store: new SharedStore(label),
    ...options,
    handler: (req, res) => {
      onLimited(req, label);
      res.status(429).json(typeof message === "object" ? message : { message: message ?? "Çok fazla istek gönderildi. Lütfen biraz sonra tekrar deneyin." });
    },
  });
};

export default rateLimit;
