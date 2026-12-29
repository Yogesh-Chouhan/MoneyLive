/* MoneyLive Offline-First Service Worker */
const CACHE_NAME = "__MONEYLIVE_CACHE_NAME__";
const PRECACHE_URLS = __MONEYLIVE_PRECACHE_URLS__;

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then(async (cache) => {
      const urls = Array.isArray(PRECACHE_URLS) && PRECACHE_URLS.length > 0
        ? PRECACHE_URLS
        : ["./", "./manifest.webmanifest", "./icon-192.png", "./icon-512.png", "./icon.svg"];

      await Promise.allSettled(
        urls.map(async (relUrl) => {
          try {
            const target = new URL(relUrl, self.registration.scope).toString();
            const res = await fetch(target, { cache: "reload" });
            if (res && res.ok) {
              await cache.put(target, res);
            }
          } catch {
            // Skip individual uncached asset cleanly; navigation fallback still works
          }
        })
      );
    })
  );
});

self.addEventListener("activate", (event) => {
  // Note: Only cleans old CacheStorage caches. Never touches IndexedDB user records.
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((k) => k.startsWith("moneylive-app-") && k !== CACHE_NAME)
            .map((k) => caches.delete(k))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener("message", (event) => {
  if (event.data && event.data.type === "SKIP_WAITING") {
    self.skipWaiting();
  }
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;

  const url = new URL(req.url);
  // Never intercept cross-origin requests (Google OAuth, Google Drive API, etc.)
  if (url.origin !== self.location.origin) return;

  // Navigation requests: Network-first when online, fallback to cached shell when offline
  if (req.mode === "navigate") {
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (res && res.ok) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(req, copy));
          }
          return res;
        })
        .catch(async () => {
          const cached = await caches.match(req);
          if (cached) return cached;
          const scopeRoot = new URL("./", self.registration.scope).toString();
          const rootMatch = await caches.match(scopeRoot);
          if (rootMatch) return rootMatch;
          const indexMatch = await caches.match(
            new URL("./index.html", self.registration.scope).toString()
          );
          return (
            indexMatch ||
            new Response("Offline: MoneyLive app shell is not cached yet.", {
              status: 503,
              headers: { "Content-Type": "text/plain; charset=utf-8" },
            })
          );
        })
    );
    return;
  }

  // Static assets (_next/static, icons, fonts, manifest): Cache-first, update cache on fetch
  event.respondWith(
    caches.match(req).then((cached) => {
      if (cached) return cached;
      return fetch(req)
        .then((res) => {
          if (res && res.ok) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(req, copy));
          }
          return res;
        })
        .catch(() => new Response("", { status: 504 }));
    })
  );
});
