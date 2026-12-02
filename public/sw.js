// Lightweight offline-resilient Service Worker for Simhastha Kumbh 2027.
// Deliberately avoids caching heavy .hdr and .glb binaries so mobile storage stays tiny.

const CACHE_VERSION = "simhastha-2027-v2";
const PRECACHE_ROUTES = [
  "/en",
  "/hi",
  "/mr",
  "/en/pilgrim-guide",
  "/hi/pilgrim-guide",
  "/mr/pilgrim-guide",
  "/en/snan-calendar",
  "/hi/snan-calendar",
  "/mr/snan-calendar",
  "/manifest.webmanifest",
  "/icons/icon-192.png",
  "/icons/icon-512.png",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_VERSION).then(async (cache) => {
      await Promise.allSettled(
        PRECACHE_ROUTES.map((route) =>
          cache.add(new Request(route, { cache: "reload" }))
        )
      );
      return self.skipWaiting();
    })
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key !== CACHE_VERSION)
            .map((staleKey) => caches.delete(staleKey))
        )
      )
      .then(() => self.clients.claim())
  );
});

function isHeavyOrExcludedAsset(pathname) {
  return (
    pathname.startsWith("/hdri/") ||
    pathname.endsWith(".hdr") ||
    pathname.startsWith("/models/") ||
    pathname.endsWith(".glb") ||
    pathname.endsWith(".gltf") ||
    pathname.startsWith("/videos/") ||
    pathname.startsWith("/_next/webpack") ||
    pathname.startsWith("/api/")
  );
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (isHeavyOrExcludedAsset(url.pathname)) return;

  // Navigation requests: Network-first with cached route / guide fallback when offline
  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response.ok) {
            const copy = response.clone();
            caches
              .open(CACHE_VERSION)
              .then((cache) => cache.put(request, copy))
              .catch(() => {});
          }
          return response;
        })
        .catch(async () => {
          const cached = await caches.match(request);
          if (cached) return cached;
          return (
            (await caches.match("/en/pilgrim-guide")) ||
            (await caches.match("/en")) ||
            new Response("Offline — cached guide pages unavailable", {
              status: 503,
              headers: { "Content-Type": "text/plain; charset=utf-8" },
            })
          );
        })
    );
    return;
  }

  // Static shell bundles, stylesheets, icons, and webp layers: Stale-While-Revalidate
  const isStaticAsset =
    url.pathname.startsWith("/_next/static/") ||
    url.pathname.startsWith("/assets/") ||
    url.pathname.startsWith("/icons/") ||
    url.pathname === "/manifest.webmanifest";

  if (isStaticAsset) {
    event.respondWith(
      caches.open(CACHE_VERSION).then(async (cache) => {
        const cached = await cache.match(request);
        const fetchPromise = fetch(request)
          .then((networkRes) => {
            if (networkRes.ok) {
              cache.put(request, networkRes.clone()).catch(() => {});
            }
            return networkRes;
          })
          .catch(() => undefined);

        return cached || (await fetchPromise) || Response.error();
      })
    );
  }
});
