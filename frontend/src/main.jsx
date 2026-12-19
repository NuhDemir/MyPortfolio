// src/main.jsx
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "./app/App.jsx";
import { AppProviders } from "./app/providers/AppProviders.jsx";
import { AppErrorBoundary, initClientSentry } from "./core/observability/sentry.jsx";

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
