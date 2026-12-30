import { initAntiTamperShield } from "./security/antiTamperShield";
import { initAppAnalytics } from "./analytics/behavioralAnalytics";
import "./index.css";
import "./i18n";
import ReactDOM from "react-dom/client";
import { QueryClientProvider } from "@tanstack/react-query";
import { queryClient } from "./queryClient";
import { App } from "./App";
import { registerServiceWorker } from "./serviceWorkerRegistration";

// Initialize enterprise anti-tamper, domain lock & DevTools shield
initAntiTamperShield();

// Initialize agreement-based first-party behavioral analytics (no cookie banner; respects DNT/GPC and /demo isolation)
initAppAnalytics();

registerServiceWorker();

const rootEl = document.getElementById("root");
if (rootEl) {
  ReactDOM.createRoot(rootEl).render(
    <QueryClientProvider client={queryClient}>
      <App />
    </QueryClientProvider>
  );
}