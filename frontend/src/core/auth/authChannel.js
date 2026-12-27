/** Sekmeler arası oturum kapatma: bir sekmede çıkış yapılınca diğerleri de girişe döner. */
const channel = typeof BroadcastChannel === "undefined" ? null : new BroadcastChannel("portfolio-auth");
let loggingOut = false;

export const isLoggingOut = () => loggingOut;
/** Çıkış sırasında kuyruktaki isteklerin 401 → refresh döngüsü başlatmasını engeller. */
export const beginLogout = () => {
  loggingOut = true;
};
export const broadcastLogout = () => channel?.postMessage("logout");
export const onRemoteLogout = (handler) => {
  const listener = (event) => event.data === "logout" && handler();
  channel?.addEventListener("message", listener);
  return () => channel?.removeEventListener("message", listener);
};
