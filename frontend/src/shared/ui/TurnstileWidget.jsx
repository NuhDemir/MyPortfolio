import { useEffect, useRef, useState } from "react";

const SCRIPT_SRC = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";

/**
 * Cloudflare Turnstile widget — VITE_TURNSTILE_SITE_KEY tanımlıysa render edilir.
 * Kod çözüldüğünde `onVerify` çağrılır; token `cf-turnstile-response` olarak
 * backend'e gider (TURNSTILE_SECRET_KEY tanımlıysa orada zorunlu doğrulanır).
 */
const TurnstileWidget = ({ onVerify, theme = "auto" }) => {
  const siteKey = import.meta.env.VITE_TURNSTILE_SITE_KEY;
  const containerRef = useRef(null);
  const widgetIdRef = useRef(null);
  const onVerifyRef = useRef(onVerify);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    onVerifyRef.current = onVerify;
  }, [onVerify]);

  useEffect(() => {
    if (!siteKey || !containerRef.current) return undefined;

    const render = () => {
      if (!window.turnstile || !containerRef.current || widgetIdRef.current !== null) {
        return;
      }
      widgetIdRef.current = window.turnstile.render(containerRef.current, {
        sitekey: siteKey,
        theme,
        callback: (token) => onVerifyRef.current?.(token),
        "expired-callback": () => onVerifyRef.current?.(null),
      });
      setReady(true);
    };

    if (window.turnstile) {
      render();
      return undefined;
    }

    // Script'i bir kez yükle
    if (!document.querySelector(`script[src="${SCRIPT_SRC}"]`)) {
      const script = document.createElement("script");
      script.src = SCRIPT_SRC;
      script.async = true;
      script.defer = true;
      script.addEventListener("load", render);
      document.head.appendChild(script);
    } else {
      // Başka bir widget zaten script'i yükledi; readyState'i bekle
      const poll = setInterval(() => {
        if (window.turnstile) {
          clearInterval(poll);
          render();
        }
      }, 200);
      return () => clearInterval(poll);
    }

    return () => {
      if (widgetIdRef.current !== null && window.turnstile) {
        window.turnstile.remove(widgetIdRef.current);
        widgetIdRef.current = null;
      }
    };
  }, [siteKey, theme]);

  if (!siteKey) {
    return null;
  }

  return <div ref={containerRef} className="comment-form__turnstile" aria-hidden={!ready} />;
};

export default TurnstileWidget;
