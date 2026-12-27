/**
 * Paylaşımlı sayaç/tekilleştirme deposu. UPSTASH_REDIS_REST_URL + _TOKEN varsa
 * Redis (yeniden başlatmada sıfırlanmaz, çok instance'ta ortaktır), yoksa bellek.
 */
const memory = new Map();
const LIMIT = 20_000;

const sweep = (now) => {
  if (memory.size < LIMIT) return;
  for (const [key, entry] of memory) if (entry.expiresAt <= now) memory.delete(key);
  // Hepsi canlıysa en eskiler atılır; bellek sınırsız büyümez
  for (const key of memory.keys()) {
    if (memory.size < LIMIT) break;
    memory.delete(key);
  }
};

const memoryIncrement = (key, windowMs) => {
  const now = Date.now();
  const current = memory.get(key);
  if (current && current.expiresAt > now) {
    current.hits += 1;
    return { hits: current.hits, expiresAt: current.expiresAt };
  }
  sweep(now);
  const entry = { hits: 1, expiresAt: now + windowMs };
  memory.set(key, entry);
  return { ...entry };
};

export const isExternalStore = () => Boolean(process.env.UPSTASH_REDIS_REST_URL && process.env.UPSTASH_REDIS_REST_TOKEN);

const redis = async (commands) => {
  const response = await fetch(`${process.env.UPSTASH_REDIS_REST_URL}/pipeline`, {
    method: "POST",
    signal: AbortSignal.timeout(1500),
    headers: { Authorization: `Bearer ${process.env.UPSTASH_REDIS_REST_TOKEN}` },
    body: JSON.stringify(commands),
  });
  if (!response.ok) throw new Error(`Upstash HTTP ${response.status}`);
  return (await response.json()).map((item) => item.result);
};

/** Pencere içindeki isabet sayısını artırır. Redis'e ulaşılamazsa belleğe düşer. */
export const increment = async (key, windowMs) => {
  if (!isExternalStore()) return memoryIncrement(key, windowMs);
  try {
    const [, hits, ttl] = await redis([["SET", key, 0, "PX", windowMs, "NX"], ["INCR", key], ["PTTL", key]]);
    return { hits, expiresAt: Date.now() + Math.max(0, ttl) };
  } catch {
    return memoryIncrement(key, windowMs);
  }
};

export const decrement = async (key) => {
  const local = memory.get(key);
  if (local) local.hits = Math.max(0, local.hits - 1);
  if (isExternalStore()) await redis([["DECR", key]]).catch(() => {});
};

export const forget = async (key) => {
  memory.delete(key);
  if (isExternalStore()) await redis([["DEL", key]]).catch(() => {});
};
