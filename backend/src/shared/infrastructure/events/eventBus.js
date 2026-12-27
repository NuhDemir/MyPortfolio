import { EventEmitter } from "node:events";

/**
 * Süreç içi olay veriyolu. Modüller birbirini import etmeden haberleşir:
 *   emitEvent("comment.created", { ... })
 * Bildirim, webhook ve SSE akışı "*" kanalını dinler (ops modülü).
 */
const bus = new EventEmitter();
bus.setMaxListeners(100);

export const emitEvent = (type, payload = {}) => {
  bus.emit("*", { type, payload, at: new Date().toISOString() });
};

export const onAnyEvent = (listener) => {
  bus.on("*", listener);
  return () => bus.off("*", listener);
};

export default { emitEvent, onAnyEvent };
