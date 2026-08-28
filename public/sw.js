// Minimal service worker for Konstruction Platform.
//
// This app is data-driven (Supabase auth + live queries), so a full offline
// app shell isn't meaningful — you can't record a sale without a network.
// This worker's job is narrower: (1) satisfy Chrome's PWA installability
// requirement (a registered service worker with a fetch handler), and
// (2) cache static assets (icons, manifest) so the app opens faster and the
// icon/branding still shows even on a flaky connection.

const CACHE_NAME = "konstruction-platform-static-v1";
const STATIC_ASSETS = [
  "/manifest.json",
  "/icons/icon-192.png",
  "/icons/icon-512.png",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(STATIC_ASSETS))
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
});

self.addEventListener("fetch", (event) => {
  const { request } = event;

  // Only handle GET requests for our own static assets; everything else
  // (API calls, Supabase requests, page navigations) goes straight to the
  // network untouched — this app needs live data, not stale cache.
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  const isStaticAsset = STATIC_ASSETS.some((path) => url.pathname === path);
  if (!isStaticAsset) return;

  event.respondWith(
    caches.match(request).then((cached) => cached || fetch(request))
  );
});