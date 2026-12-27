import { Component } from "react";
import { reportClientError } from "./clientErrors.js";
import { captureClientException } from "./sentry.js";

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

/** Uygulama kökündeki son savunma; hatayı panele ve (yapılandırılmışsa) Sentry'ye bildirir. */
export class AppErrorBoundary extends Component {
  state = { error: null };

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidCatch(error) {
    reportClientError(error);
    captureClientException(error);
  }

  render() {
    return this.state.error ? <DefaultFallback error={this.state.error} resetError={() => this.setState({ error: null })} /> : this.props.children;
  }
}

export default AppErrorBoundary;
