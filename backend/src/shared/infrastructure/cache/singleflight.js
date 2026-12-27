/** Aynı anahtar için eşzamanlı çağrılar tek promise'i paylaşır (cache stampede koruması). */
export const createSingleflight = () => {
  const inFlight = new Map();
  return (key, task) => {
    const pending = inFlight.get(key);
    if (pending) return pending;
    const promise = Promise.resolve()
      .then(task)
      .finally(() => inFlight.delete(key));
    inFlight.set(key, promise);
    return promise;
  };
};

export default createSingleflight;
