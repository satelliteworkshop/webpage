const version = "wsw27-shell-v1";
const files = ["index.html", "model.js", "app.js", "style.css"].map(
  (f) => new URL(f, self.location.href).href,
);
self.addEventListener("install", (event) =>
  event.waitUntil(caches.open(version).then((cache) => cache.addAll(files))),
);
self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (
    request.method !== "GET" ||
    !request.url.startsWith(self.registration.scope)
  )
    return;
  const key = request.mode === "navigate" ? files[0] : request.url;
  if (!files.includes(key)) return;
  event.respondWith(
    fetch(request)
      .then(async (response) => {
        if (response.ok) {
          const cache = await caches.open(version);
          await cache.put(key, response.clone());
        }
        return response;
      })
      .catch(() => caches.match(key, { cacheName: version })),
  );
});
