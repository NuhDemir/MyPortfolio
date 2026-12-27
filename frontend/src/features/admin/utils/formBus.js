/** Kısayollar formu tanımadan kaydedebilsin/kapatabilsin diye tek kayıt noktası. */
export const submitActiveForm = () => {
  const main = document.querySelector(".admin-content-area");
  const focused = document.activeElement?.closest?.("form");
  const form = focused && main?.contains(focused) ? focused : main?.querySelector("form[data-editor]") ?? main?.querySelector("form");
  if (!form) return false;
  form.requestSubmit();
  return true;
};
