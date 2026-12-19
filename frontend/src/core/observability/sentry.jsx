import * as Sentry from "@sentry/react";

let initialized = false;
let enabled = false;

export const initClientSentry = () => {
  if (initialized) return enabled;
  initialized = true;

  const dsn = import.meta.env.VITE_SENTRY_DSN?.trim();
  if (!dsn) return false;

  try {
    Sentry.init({
      dsn,
      environment: import.meta.env.MODE || "production",
      integrations: [Sentry.browserTracingIntegration()],
      tracesSampleRate: Number(import.meta.env.VITE_SENTRY_TRACES_RATE ?? 0.2),
      sendDefaultPii: false,
    });
    enabled = true;
  } catch {
    enabled = false;
  }
  return enabled;
};

export const getSentryClientStatus = () => ({
  configured: enabled,
  environment: import.meta.env.MODE || "production",
});

const DefaultFallback = ({ error, resetError }) => (
  <div
    style={{
      minHeight: "60vh",
      display: "grid",
      placeItems: "center",
      padding: "32px",
      fontFamily: "system-ui, -apple-system, sans-serif",
    }}
  >
    <div
      style={{
        maxWidth: 460,
        padding: 24,
        borderRadius: 14,
        border: "1px solid rgba(128,128,128,0.28)",
        background: "var(--ds-surface, #fff)",
        color: "var(--ds-fg, #111)",
      }}
    >
      <h2 style={{ margin: "0 0 8px", fontSize: 18 }}>Beklenmeyen bir hata oluştu</h2>
      <p style={{ margin: "0 0 16px", fontSize: 13.5, opacity: 0.78, lineHeight: 1.5 }}>
        {error?.message || "Arayüz bileşeni beklenmeyen bir durumla karşılaştı."}
      </p>
      <button
        type="button"
        onClick={resetError}
        style={{
          padding: "8px 16px",
          borderRadius: 8,
          border: 0,
          background: "#2563eb",
          color: "#fff",
          fontWeight: 600,
          cursor: "pointer",
        }}
      >
        Tekrar Dene
      </button>
    </div>
  </div>
);

export const AppErrorBoundary = ({ children }) => (
  <Sentry.ErrorBoundary fallback={DefaultFallback}>{children}</Sentry.ErrorBoundary>
);

export default {
  initClientSentry,
  getSentryClientStatus,
  AppErrorBoundary,
};
