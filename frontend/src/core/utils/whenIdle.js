/** İşi sayfa yüklendikten ve ana iş parçacığı boşaldıktan sonra çalıştırır. */
export const whenIdle = (task, timeout = 4000) => {
  const schedule = () => (window.requestIdleCallback ? window.requestIdleCallback(task, { timeout }) : setTimeout(task, 200));
  if (document.readyState === "complete") schedule();
  else window.addEventListener("load", schedule, { once: true });
};

const GESTURES = ["pointerdown", "pointermove", "keydown", "touchstart", "wheel", "scroll"];
/** İlk gerçek ziyaretçi etkileşiminde bir kez çalışır; iptal fonksiyonu döner. */
export const onFirstInteraction = (task) => {
  const cancel = () => GESTURES.forEach((name) => window.removeEventListener(name, run));
  const run = () => {
    cancel();
    task();
  };
  GESTURES.forEach((name) => window.addEventListener(name, run, { passive: true }));
  return cancel;
};

/** Dokunsal geri bildirim; tarayıcı izin vermeden çağrılmaz. */
export const vibrate = (ms) => {
  if (navigator.userActivation?.hasBeenActive && typeof navigator.vibrate === "function") navigator.vibrate(ms);
};
