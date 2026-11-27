/// <reference lib="webworker" />
import { precacheAndRoute } from "workbox-precaching";
import { registerRoute } from "workbox-routing";
import { CacheFirst } from "workbox-strategies";
import { ExpirationPlugin } from "workbox-expiration";

declare let self: ServiceWorkerGlobalScope & {
  __WB_MANIFEST: Array<{ url: string; revision: string | null }>;
};

// Precache the app shell (injected at build time by vite-plugin-pwa).
precacheAndRoute(self.__WB_MANIFEST);

// Runtime-cache Google Fonts so the app looks right offline.
for (const origin of ["https://fonts.googleapis.com", "https://fonts.gstatic.com"]) {
  registerRoute(
    ({ url }) => url.origin === origin,
    new CacheFirst({
      cacheName: `fonts:${origin}`,
      plugins: [new ExpirationPlugin({ maxEntries: 20, maxAgeSeconds: 60 * 60 * 24 * 365 })],
    }),
  );
}

// Activate each new build immediately; the client reloads on controllerchange
// (see the registration block in main.tsx).
void self.skipWaiting();
self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim());
});
