import logger from "../logging/logger.js";

/**
 * Harici servis çağrıları için timeout + devre kesici.
 * `threshold` ardışık hata → `cooldownMs` boyunca çağrı yapılmaz, fallback döner.
 */
const breakers = new Map();

const stateOf = (name) => {
  if (!breakers.has(name)) {
    breakers.set(name, { failures: 0, openUntil: 0, lastSuccessAt: null, lastFailureAt: null, lastError: "", lastMs: null });
  }
  return breakers.get(name);
};

export const withBreaker = async (name, task, { timeoutMs = 6000, threshold = 4, cooldownMs = 60_000, fallback } = {}) => {
  const state = stateOf(name);
  const useFallback = (error) => {
    if (fallback === undefined) throw error;
    return typeof fallback === "function" ? fallback(error) : fallback;
  };

  if (state.openUntil > Date.now()) {
    return useFallback(new Error(`${name} geçici olarak devre dışı (circuit open)`));
  }

  const started = Date.now();
  const controller = new AbortController();
  let timer;
  try {
    const result = await Promise.race([
      task({ signal: controller.signal }),
      new Promise((_, reject) => {
        timer = setTimeout(() => {
          controller.abort();
          reject(new Error(`${name} zaman aşımı (${timeoutMs}ms)`));
        }, timeoutMs);
      }),
    ]);
    Object.assign(state, { failures: 0, openUntil: 0, lastSuccessAt: new Date().toISOString(), lastError: "", lastMs: Date.now() - started });
    return result;
  } catch (error) {
    state.failures += 1;
    state.lastFailureAt = new Date().toISOString();
    state.lastError = String(error?.message ?? error).slice(0, 200);
    state.lastMs = Date.now() - started;
    if (state.failures >= threshold) {
      state.openUntil = Date.now() + cooldownMs;
      state.failures = 0;
      logger.warn(`Circuit opened: ${name}`, { error: state.lastError });
    }
    return useFallback(error);
  } finally {
    clearTimeout(timer);
  }
};

export const getBreakerStates = () =>
  Object.fromEntries([...breakers].map(([name, s]) => [name, { ...s, open: s.openUntil > Date.now() }]));

export const resetBreakers = () => breakers.clear();
