// Caches the app so "This phone" mode still opens when the PC is off.
const CACHE = "cutless-v7";
const SHELL = ["./", "index.html", "style.css", "app.js", "local.js", "edits.js", "recorder.js", "pro.js", "library.js", "chop.js", "a11y.js", "manifest.json", "icon-192.png", "icon-512.png"];
self.addEventListener("install", e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting())));
self.addEventListener("activate", e => e.waitUntil(self.clients.claim()));
self.addEventListener("fetch", e => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET" || url.pathname.includes("/api/")) return;
  // network first for the app itself (so updates arrive), cache as fallback; cache-first for CDN libraries
  const sameOrigin = url.origin === location.origin;
  if (sameOrigin) {
    e.respondWith(fetch(e.request).then(r => { const c = r.clone(); caches.open(CACHE).then(x => x.put(e.request, c)); return r; })
      .catch(() => caches.match(e.request)));
  } else if (url.hostname.includes("jsdelivr")) {
    e.respondWith(caches.match(e.request).then(hit => hit || fetch(e.request).then(r => {
      const c = r.clone(); caches.open(CACHE).then(x => x.put(e.request, c)); return r; })));
  }
});
