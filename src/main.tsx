import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { ClerkProvider, useAuth } from "@clerk/react";
import { heIL } from "@clerk/localizations";
import { ConvexProviderWithClerk } from "convex/react-clerk";
import { ConvexReactClient } from "convex/react";
import { BrowserRouter } from "react-router-dom";
import { ToastProvider } from "@/components/ui/toast";
import { ConfirmProvider } from "@/components/ui/confirm";
import { TooltipProvider } from "@/components/ui/tooltip";
import "./index.css";
import App from "./App.tsx";

// The app moved from the Vercel address to amb.nachli.com, and Clerk's
// production sign-in only works on the new domain. Done in the app rather
// than as a server redirect: installed PWAs serve "/" from the service-worker
// cache, so only code that runs in the page reaches them.
if (location.hostname === "ambulance-tracker-sooty.vercel.app") {
  location.replace(`https://amb.nachli.com${location.pathname}${location.search}${location.hash}`);
}

const convex = new ConvexReactClient(import.meta.env.VITE_CONVEX_URL as string);

// --- Service worker registration + auto-update loop -----------------------
// Production only: a SW in dev fights Vite's HMR. The SW calls skipWaiting()
// and clients.claim(), so a new deploy takes control on its own and fires
// "controllerchange"; reload once then so the tab runs the new assets.
if (import.meta.env.PROD && "serviceWorker" in navigator) {
  let refreshing = false;
  // On the very first install the page wasn't controlled, so don't reload then.
  let controlled = navigator.serviceWorker.controller !== null;
  navigator.serviceWorker.addEventListener("controllerchange", () => {
    if (!controlled) {
      controlled = true;
      return;
    }
    if (refreshing) return;
    refreshing = true;
    window.location.reload();
  });

  window.addEventListener("load", () => {
    navigator.serviceWorker
      .register("/sw.js", { scope: "/", updateViaCache: "none" })
      .then((registration) => {
        // An installed PWA may not navigate for weeks — check for updates on
        // startup, every minute, and whenever the app comes back to the front.
        let updateInFlight: Promise<void> | null = null;
        const checkForUpdate = () => {
          if (updateInFlight) return updateInFlight;
          updateInFlight = registration
            .update()
            .then(() => undefined)
            .catch((err) => console.warn("SW update check failed:", err))
            .finally(() => {
              updateInFlight = null;
            });
          return updateInFlight;
        };
        void checkForUpdate();
        window.setInterval(() => void checkForUpdate(), 60 * 1000);
        document.addEventListener("visibilitychange", () => {
          if (document.visibilityState === "visible") void checkForUpdate();
        });
        window.addEventListener("online", () => void checkForUpdate());
      })
      .catch((err) => console.error("SW registration failed:", err));
  });
}
// ---------------------------------------------------------------------------

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <ClerkProvider
      publishableKey={import.meta.env.VITE_CLERK_PUBLISHABLE_KEY as string}
      localization={heIL}
      appearance={{
        variables: {
          colorPrimary: "#be185d",
          colorForeground: "#151515",
          borderRadius: "6px",
          fontFamily: '"Archivo", "Heebo", system-ui, sans-serif',
        },
      }}
      afterSignOutUrl="/"
    >
      <ConvexProviderWithClerk client={convex} useAuth={useAuth}>
        <BrowserRouter>
          <ToastProvider>
            <ConfirmProvider>
              <TooltipProvider delayDuration={300}>
                <App />
              </TooltipProvider>
            </ConfirmProvider>
          </ToastProvider>
        </BrowserRouter>
      </ConvexProviderWithClerk>
    </ClerkProvider>
  </StrictMode>,
);
