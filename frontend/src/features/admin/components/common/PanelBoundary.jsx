import { Component } from "react";
import { reportClientError } from "@core/observability/clientErrors.js";

/** Tek panel/widget çökerse yalnız o alan hata gösterir; sayfanın kalanı çalışır. */
class PanelBoundary extends Component {
  state = { error: null };

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidCatch(error) {
    reportClientError(error);
  }

  componentDidUpdate(previous) {
    if (this.state.error && previous.resetKey !== this.props.resetKey) this.setState({ error: null });
  }

  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div className="ops-boundary" role="alert">
        <strong>{this.props.label ?? "Bu bölüm"} yüklenemedi</strong>
        <span>{this.state.error.message}</span>
        <button type="button" className="admin-btn" onClick={() => this.setState({ error: null })}>Tekrar dene</button>
      </div>
    );
  }
}

export default PanelBoundary;
