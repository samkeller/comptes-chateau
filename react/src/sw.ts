/// <reference lib="webworker" />
import { cleanupOutdatedCaches, precacheAndRoute } from "workbox-precaching";
import { registerRoute } from "workbox-routing";
import { NetworkFirst } from "workbox-strategies";
import { CacheableResponsePlugin } from "workbox-cacheable-response";
import { ExpirationPlugin } from "workbox-expiration";

declare const self: ServiceWorkerGlobalScope;

// Workbox precaching — le manifeste est injecté par vite-plugin-pwa
precacheAndRoute(self.__WB_MANIFEST);
cleanupOutdatedCaches();

// Runtime caching pour les appels API
registerRoute(
    ({ url }) => url.pathname.startsWith("/api/"),
    new NetworkFirst({
        cacheName: "api-cache",
        plugins: [
            new CacheableResponsePlugin({ statuses: [0, 200] }),
            new ExpirationPlugin({ maxEntries: 50, maxAgeSeconds: 3600 }),
        ],
    }),
);

// ── Push notifications ──────────────────────────────────────────────

self.addEventListener("push", (event) => {
    if (!event.data) return;

    const data = event.data.json() as { title?: string; body?: string; url?: string; icon?: string };
    const title = data.title ?? "Les choco-sous";
    const options: NotificationOptions = {
        body: data.body ?? "",
        icon: data.icon ?? "/android-chrome-192x192.png",
        badge: "/android-chrome-192x192.png",
        data: { url: data.url ?? "/" },
    };

    event.waitUntil(self.registration.showNotification(title, options));
});

self.addEventListener("notificationclick", (event) => {
    event.notification.close();
    const url = (event.notification.data as { url?: string })?.url ?? "/";
    event.waitUntil(
        self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((clients) => {
            const existing = clients.find((c) => new URL(c.url).pathname === url);
            if (existing) return existing.focus();
            return self.clients.openWindow(url);
        }),
    );
});
