const TOAST_EVENT = "admin:toast";

export const showAdminToast = (message, options = {}) => {
  if (typeof window === "undefined") {
    return;
  }

  const normalized =
    typeof options === "string" ? { type: options } : (options || {});

  const detail = {
    message: String(message ?? ""),
    type: normalized.type || "info", // info | success | error
    durationMs:
      typeof normalized.durationMs === "number" ? normalized.durationMs : 2600,
  };

  window.dispatchEvent(new CustomEvent(TOAST_EVENT, { detail }));
};

export const addAdminToastListener = (handler) => {
  if (typeof window === "undefined") {
    return () => undefined;
  }

  const wrapped = (event) => handler?.(event?.detail);
  window.addEventListener(TOAST_EVENT, wrapped);

  return () => window.removeEventListener(TOAST_EVENT, wrapped);
};
