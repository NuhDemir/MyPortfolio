/** Kodu /sandbox.html içindeki yalıtılmış worker'da çalıştırır → { logs, error }. */
export const runInSandbox = (code) =>
  new Promise((resolve) => {
    const id = crypto.randomUUID();
    const frame = document.createElement("iframe");
    frame.setAttribute("sandbox", "allow-scripts"); // allow-same-origin yok: siteye erişemez
    frame.hidden = true;
    frame.title = "Kod çalıştırma alanı";
    frame.src = "/sandbox.html";
    const finish = (result) => {
      clearTimeout(timer);
      window.removeEventListener("message", onMessage);
      frame.remove();
      resolve(result);
    };
    const onMessage = (event) => {
      if (event.source === frame.contentWindow && event.data?.id === id) finish({ logs: event.data.logs ?? [], error: event.data.error ?? null });
    };
    const timer = setTimeout(() => finish({ logs: [], error: "Çalıştırma alanı yanıt vermedi." }), 8000);
    window.addEventListener("message", onMessage);
    frame.onload = () => frame.contentWindow.postMessage({ id, code }, "*");
    document.body.append(frame);
  });
