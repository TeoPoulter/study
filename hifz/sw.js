"use strict";
// Network first, saved copy when offline. Only this folder's files and the heading font.
const CACHE = "hifz-app-v1";
const FILES = ["/hifz/", "/hifz/app.js?v=1", "/hifz/manifest.webmanifest", "/hifz/icon-192.png", "/quran-reader/fonts/scheherazade-new.woff2"];
self.addEventListener("install", (e) => e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES)).then(() => self.skipWaiting())));
self.addEventListener("activate", (e) => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k.startsWith("hifz-app-") && k !== CACHE) await caches.delete(k);
  await self.clients.claim();
})()));
self.addEventListener("fetch", (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== "GET" || u.origin !== location.origin) return;
  e.respondWith((async () => {
    const c = await caches.open(CACHE), nav = e.request.mode === "navigate", key = nav ? "/hifz/" : e.request;
    try {
      const r = await fetch(e.request, { signal: AbortSignal.timeout(4000) });
      if (r.ok && (!nav || u.pathname === "/hifz/")) await c.put(key, r.clone());
      return r;
    } catch (x) { return (await c.match(key)) || Response.error(); }
  })());
});
