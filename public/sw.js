// Offline support. Online, the network always wins, so a new version shows at once.
// Offline, the last copy this phone saw is used.
const CACHE = "start-hub-v1";
const PAGES = ["./", "./events/", "./community/", "./helper/", "./pitches/", "./board/", "./roles/", "./discover/"];

self.addEventListener("install", (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE);
      const scope = new URL(self.registration.scope);
      const assets = new Set();
      for (const page of PAGES) {
        const url = new URL(page, scope);
        const response = await fetch(url, { cache: "no-cache" });
        if (!response.ok) continue;
        await cache.put(url, response.clone());
        // Save the scripts and styles the page asks for.
        for (const match of (await response.text()).matchAll(/(?:src|href)="([^"]*\/_next\/static\/[^"]+)"/g)) {
          assets.add(new URL(match[1], scope).href);
        }
      }
      await Promise.allSettled([...assets].map((asset) => cache.add(asset)));
      await self.skipWaiting();
    })(),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const names = await caches.keys();
      // Only remove our own old caches: other sites share this address on GitHub Pages.
      await Promise.all(names.filter((n) => n.startsWith("start-hub-") && n !== CACHE).map((n) => caches.delete(n)));
      await self.clients.claim();
    })(),
  );
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET" || !request.url.startsWith(self.registration.scope)) return;
  event.respondWith(
    (async () => {
      const cache = await caches.open(CACHE);
      try {
        const response = await fetch(request);
        if (response.ok) await cache.put(request, response.clone());
        return response;
      } catch (error) {
        const saved = await cache.match(request, { ignoreSearch: request.mode === "navigate" });
        if (saved) return saved;
        if (request.mode === "navigate") {
          const home = await cache.match(self.registration.scope);
          if (home) return home;
        }
        throw error;
      }
    })(),
  );
});
