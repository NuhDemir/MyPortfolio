import axiosClient from "./axiosClient.js";

/**
 * Ziyaretçi sayfalarının okuma isteği. Sunucu uykudan uyanırken ya da yeniden
 * dağıtılırken gelen geçici hatalarda (ağ, zaman aşımı, 502–504) yeniden dener.
 */
const RETRY_DELAYS_MS = [1500, 4000, 8000];
const TIMEOUT_MS = 30_000;

export const isTransient = (error) =>
  error?.code !== "ERR_CANCELED" && (!error?.response || [502, 503, 504].includes(error.response.status));
export const isNotFound = (error) => error?.response?.status === 404;

const wait = (ms, signal) =>
  new Promise((resolve, reject) => {
    const abort = () => {
      clearTimeout(timer);
      reject(Object.assign(new Error("İptal edildi."), { code: "ERR_CANCELED" }));
    };
    const timer = setTimeout(() => {
      signal?.removeEventListener("abort", abort);
      resolve();
    }, ms);
    if (signal?.aborted) abort();
    else signal?.addEventListener("abort", abort, { once: true });
  });

export const getPublic = async (url, config = {}, delays = RETRY_DELAYS_MS) => {
  for (let attempt = 0; ; attempt += 1) {
    try {
      return await axiosClient.get(url, { timeout: TIMEOUT_MS, ...config });
    } catch (error) {
      if (attempt >= delays.length || !isTransient(error)) throw error;
      await wait(delays[attempt], config.signal);
    }
  }
};
