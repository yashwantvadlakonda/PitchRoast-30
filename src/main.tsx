import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { ConvexProvider, ConvexReactClient } from "convex/react";
import App from "./App";
import { ErrorBoundary } from "./components/ErrorBoundary";
import "./index.css";

const convexUrl = import.meta.env.VITE_CONVEX_URL?.trim() ?? "";
const isConvexConfigured =
  convexUrl.startsWith("https://") &&
  !convexUrl.includes("<your-deployment>");

const convex = new ConvexReactClient(
  isConvexConfigured ? convexUrl : "https://placeholder-deployment.convex.cloud",
);

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <ErrorBoundary>
      <ConvexProvider client={convex}>
        <App isConvexConfigured={isConvexConfigured} />
      </ConvexProvider>
    </ErrorBoundary>
  </StrictMode>,
);
