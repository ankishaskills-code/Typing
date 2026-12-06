/* TypeMaster Pro service worker: offline-friendly lessons and practice.
   - Static assets: cache first.
   - Pages and read-only lesson/passage APIs: network first, falling back to cache.
   - Results recorded offline are queued by the app (localStorage) and synced later. */
const VERSION = "tt-v1";
const OFFLINE_API = ["/api/lessons", "/api/passages", "/api/layouts", "/api/settings/public", "/api/auth/me"];

self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith("/_next/static/") || /\.(woff2?|png|svg|ico)$/.test(url.pathname)) {
    event.respondWith(caches.match(req).then((hit) => hit || fetch(req).then((res) => { const copy = res.clone(); caches.open(VERSION).then((c) => c.put(req, copy)); return res; })));
    return;
  }
  const isApi = url.pathname.startsWith("/api/");
  if (isApi && !OFFLINE_API.some((p) => url.pathname.startsWith(p))) return;
  if (!isApi && req.mode !== "navigate") return;
  event.respondWith(
    fetch(req)
      .then((res) => {
        if (res.ok) { const copy = res.clone(); caches.open(VERSION).then((c) => c.put(req, copy)); }
        return res;
      })
      .catch(() => caches.match(req).then((hit) => hit || new Response(isApi ? JSON.stringify({ error: "You are offline" }) : "<h1>You are offline</h1><p>Open a lesson you have visited before, or reconnect.</p>", { status: 503, headers: { "Content-Type": isApi ? "application/json" : "text/html" } }))),
  );
});
