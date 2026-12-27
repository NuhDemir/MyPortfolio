/** Kaydedilmemiş değişiklik kaydı: sekme kapatma, bağlantı ve kısayol geçişleri buradan sorar. */
const dirty = new Set();

export const setDirty = (key, value) => {
  if (value) dirty.add(key);
  else dirty.delete(key);
};
export const hasUnsaved = () => dirty.size > 0;
export const confirmLeave = () => {
  if (!dirty.size) return true;
  const leave = window.confirm("Kaydedilmemiş değişiklikler var. Bu sayfadan ayrılmak istiyor musunuz?\n\n(Yerel taslak saklanır; geri döndüğünüzde yükleyebilirsiniz.)");
  if (leave) dirty.clear();
  return leave;
};

/** AdminLayout bir kez kurar. */
export const installLeaveGuard = () => {
  const beforeUnload = (event) => {
    if (!dirty.size) return;
    event.preventDefault();
    event.returnValue = "";
  };
  const onClick = (event) => {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey) return;
    const link = event.target.closest?.("a[href]");
    if (!link || link.target === "_blank" || link.hasAttribute("download") || link.origin !== window.location.origin || link.pathname === window.location.pathname) return;
    if (!confirmLeave()) {
      event.preventDefault();
      event.stopPropagation();
    }
  };
  window.addEventListener("beforeunload", beforeUnload);
  document.addEventListener("click", onClick, true);
  return () => {
    window.removeEventListener("beforeunload", beforeUnload);
    document.removeEventListener("click", onClick, true);
  };
};
