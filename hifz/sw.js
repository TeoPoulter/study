"use strict";
// Network first, saved copy when offline. Only this folder's files and the heading font.
const CACHE = "hifz-app-v3";
const FILES = ["/hifz/", "/hifz/core.js?v=3", "/hifz/app.js?v=3", "/hifz/manifest.webmanifest", "/hifz/icon-192.png", "/quran-reader/fonts/scheherazade-new.woff2"];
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
self.addEventListener("push", (e) => {
  let m = {}; try { m = e.data.json(); } catch (x) {}
  e.waitUntil(self.registration.showNotification(m.title || "Time for your hifz", { body: m.body || "", icon: "/hifz/icon-192.png", tag: "hifz", renotify: true }));
});
self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((w) => { const c = w.find((x) => new URL(x.url).pathname.startsWith("/hifz/")); return c ? c.focus() : self.clients.openWindow("/hifz/"); }));
});
