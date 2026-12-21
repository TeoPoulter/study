// Lets the revision page work with little or no signal: the page, the Qur'an data and the recitation
// audio it has used are kept on the device. The recitation model is cached separately by worker.js.
const SHELL = 'revise-shell-v1', AUDIO = 'revise-audio-v1';
self.addEventListener('install', (e) => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));

const isAudio = (u) => /^(verses\.quran\.com|mirrors\.quranicaudio\.com|download\.quranicaudio\.com|audio\.qurancdn\.com)$/.test(u.hostname) ||
  (u.hostname === 'api.quran.com' && u.pathname.includes('/recitations/'));
const isShell = (u) => (u.origin === self.location.origin && (u.pathname.startsWith('/revise/') || u.pathname.startsWith('/quran-reader/data/') || u.pathname.startsWith('/quran-reader/vendor/') || u.pathname.startsWith('/quran-reader/fonts/'))) ||
  u.hostname === 'cdn.jsdelivr.net';

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || req.headers.has('range')) return;
  const u = new URL(req.url);
  if (isAudio(u)) {                                    // recordings and timings never change: keep the first copy
    e.respondWith(caches.open(AUDIO).then(async (c) => {
      const hit = await c.match(req, { ignoreVary: true });
      if (hit) return hit;
      const res = await fetch(req);
      if (res.ok) c.put(req, res.clone()).catch(() => {});
      return res;
    }));
  } else if (isShell(u)) {                             // use the saved copy at once, refresh it in the background
    e.respondWith(caches.open(SHELL).then(async (c) => {
      const hit = await c.match(req, { ignoreVary: true });
      const fresh = fetch(req).then((res) => { if (res.ok) c.put(req, res.clone()).catch(() => {}); return res; });
      if (hit) { fresh.catch(() => {}); return hit; }
      return fresh;
    }));
  }
});
