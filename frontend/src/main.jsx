import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "./app/App.jsx";
import { AppProviders } from "./app/providers/AppProviders.jsx";
import { AppErrorBoundary } from "./core/observability/AppErrorBoundary.jsx";
import { installErrorMirror } from "./core/observability/clientErrors.js";
import { initClientSentry } from "./core/observability/sentry.js";

installErrorMirror();
initClientSentry();

createRoot(document.getElementById("root")).render(
  <StrictMode>
    <AppErrorBoundary>
      <AppProviders>
        <App />
      </AppProviders>
    </AppErrorBoundary>
  </StrictMode>
);
