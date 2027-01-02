// مراجعة (Murājaʿah): works without a connection once it has been opened.
// Pages and code: the network first, so a new release shows straight away; the saved copy when offline or
// when the network takes too long. Fonts, icons and the Recite engine: the saved copy first. Sūrah text:
// the saved copy at once, refreshed in the background. The recitation model is saved by listen-worker.js
// in its own cache, so its requests are left alone here.
const V = 'qr-app-v3';
const SHELL = ['./', 'follow.js', 'lang.js', 'listen-worker.js', 'manifest.webmanifest',
  'fonts/kfgqpc-hafs.woff2', 'fonts/scheherazade-new.woff2',
  'data/index.json', 'data/words.json', 'data/mushaf.json', 'data/mushaf-fit.json',
  'icon-48.png', 'icon-192.png', 'icon-512.png', 'apple-touch-icon.png', 'mark.png', 'mark-dots.png'];
const ROOT = new URL('./', self.location).pathname;          // /quran-reader/

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(V).then((c) => c.addAll(SHELL.map((u) => new Request(u, { cache: 'no-cache' })))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k.startsWith('qr-app-') && k !== V) await caches.delete(k);
    await self.clients.claim();
  })());
});

// the page asks for the whole text to be saved once it has loaded
self.addEventListener('message', (e) => {
  if (e.data && e.data.type === 'fill') e.waitUntil(fillText());
});
let filling = null;
function fillText() {
  if (!filling) filling = (async () => {
    const c = await caches.open(V);
    for (let n = 1; n <= 114; n++) {
      const u = ROOT + 'data/' + String(n).padStart(3, '0') + '.json';
      if (await c.match(u)) continue;
      try { const r = await fetch(u); if (r.ok) await c.put(u, r); } catch (err) { break; }
    }
  })().finally(() => { filling = null; });
  return filling;
}

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin || !url.pathname.startsWith(ROOT)) return;
  const rest = url.pathname.slice(ROOT.length);
  if (rest.startsWith('model/') || rest.startsWith('selftest/') || req.headers.has('range')) return;
  if (req.mode === 'navigate' || rest === '' || rest === 'index.html') { e.respondWith(page(req)); return; }
  if (/\.(m?js|webmanifest)$/.test(rest) && !rest.startsWith('vendor/')) { e.respondWith(networkFirst(req, url.pathname)); return; }
  if (rest.startsWith('data/')) { e.respondWith(savedThenRefresh(e, req, url.pathname)); return; }
  e.respondWith(savedFirst(req, url.pathname));
});

function timeout(ms) { return new Promise((res) => setTimeout(() => res(null), ms)); }

async function page(req) {
  const c = await caches.open(V);
  const net = fetch(req, { cache: 'no-cache' }).then((r) => { if (r.ok) c.put(ROOT, r.clone()); return r; }).catch(() => null);
  const r = await Promise.race([net, timeout(4000)]);
  if (r) return r;
  return (await c.match(ROOT)) || (await net) || new Response('Offline', { status: 503, headers: { 'Content-Type': 'text/plain' } });
}

async function networkFirst(req, key) {
  const c = await caches.open(V);
  const net = fetch(req, { cache: 'no-cache' }).then((r) => { if (r.ok) c.put(key, r.clone()); return r; }).catch(() => null);
  const r = await Promise.race([net, timeout(4000)]);
  if (r) return r;
  return (await c.match(key)) || (await net) || Response.error();
}

async function savedThenRefresh(e, req, key) {
  const c = await caches.open(V);
  const hit = await c.match(key);
  const net = fetch(req, { cache: 'no-cache' }).then((r) => { if (r.ok) c.put(key, r.clone()); return r; }).catch(() => null);
  if (hit) { e.waitUntil(net); return hit; }
  return (await net) || Response.error();
}

async function savedFirst(req, key) {
  const c = await caches.open(V);
  const hit = await c.match(key);
  if (hit) return hit;
  const r = await fetch(req);
  if (r.ok && r.type === 'basic') c.put(key, r.clone());
  return r;
}
