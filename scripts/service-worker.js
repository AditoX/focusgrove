// The web build injects CACHE and FILES. Only these static assets can enter this cache.
self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(FILES)));
});
self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(
        keys
          .filter((key) => key.startsWith("focusgrove-shell-") && key !== CACHE)
          .map((key) => caches.delete(key)),
      );
      await self.clients.claim();
    })(),
  );
});
self.addEventListener("fetch", (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (
    request.method !== "GET" ||
    url.origin !== self.location.origin ||
    !FILES.includes(url.pathname)
  )
    return;
  if (url.pathname === "/" || url.pathname === "/app/") {
    if (request.mode === "navigate")
      event.respondWith(
        fetch(request).catch(() => caches.match("/", { cacheName: CACHE })),
      );
    return;
  }
  event.respondWith(
    caches
      .match(url.pathname, { cacheName: CACHE })
      .then((hit) => hit || fetch(request)),
  );
});
