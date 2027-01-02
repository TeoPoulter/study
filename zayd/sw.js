// Lets the revision page open and correct with little or no signal, without downloading anything twice.
// LIB: large files that do not change. Raise its number when one does. APP: the small page files, always the
// newest when there is a connection. AUDIO: recitation just used, kept for a week.
// SAVED: recitation the person asked to keep for offline use, until they remove it.
const APP = 'zayd-app-v1', LIB = 'zayd-lib-8b40ceac', AUDIO = 'zayd-audio-v1', SAVED = 'zayd-saved-v1', WEEK = 7 * 86400000, MODEL = 'zayd-model-411e72c6', SMALL = 'zayd-model-411e72c6';
const ROOT = new URL('./', self.location.href).pathname;
const W = 'models/onnx-community/moonshine-base-ONNX/';
const PAGE = ['./', 'app.css', 'app.js', 'core.js', 'phrase.js', 'voice.js', 'commands.js', 'loose.js', 'phrases.js', 'hear.js', 'far.js', 'names.js', 'memory.js', 'known.js', 'reply.js', 'portion.js', 'worker.js', 'english-worker.js', 'manifest.webmanifest', 'theme.css', 'who.js', 'portal.js', 'lang.js'];
const FILES = ['fb.bin', 'vocab.json', 'wbwmap.json', 'fonts/kfgqpc-hafs.woff2', 'quran/words.json', 'quran/vowels.json', 'quran/index.json', 'quran/names-3.bin', 'voice/voice-28.bin',
  'vendor/ort.wasm.bundle.min.mjs', 'vendor/ort-wasm-simd-threaded.mjs', 'vendor/ort-wasm-simd-threaded.wasm',
  'vendor/voice/transformers.min.js', 'vendor/voice/ort-wasm-simd-threaded.jsep.mjs', 'vendor/voice/ort-wasm-simd-threaded.jsep.wasm',
  ...['config.json', 'generation_config.json', 'preprocessor_config.json', 'tokenizer.json', 'tokenizer_config.json', 'onnx/encoder_model_quantized.onnx', 'onnx/decoder_model_merged_quantized.onnx.part0', 'onnx/decoder_model_merged_quantized.onnx.part1'].map((f) => W + f),
  ...Array.from({ length: 114 }, (_, k) => `quran/${String(k + 1).padStart(3, '0')}.json`)];
const isLib = { test: (p) => p.startsWith(ROOT) && /^(?:(?:vendor|models|quran|cuts|fonts|voice)\/|(?:fb\.bin|vocab\.json|wbwmap\.json)$)/.test(p.slice(ROOT.length)) };
const isAudio = (u) => /^(verses\.quran\.com|mirrors\.quranicaudio\.com|download\.quranicaudio\.com|audio\.qurancdn\.com)$/.test(u.hostname) || (u.hostname === 'api.quran.com' && u.pathname.includes('/recitations/'));

self.addEventListener('install', (e) => {
  self.skipWaiting();
  e.waitUntil((async () => {
    const app = await caches.open(APP); await Promise.all(PAGE.map((u) => app.add(new Request(u, { cache: 'no-cache' })).catch(() => {})));
  })());
});
self.addEventListener('activate', (e) => e.waitUntil((async () => {
  const old = (await caches.keys()).find((k) => /^zayd-lib-v/.test(k) && k !== LIB);       // keep what has not changed
  if (old) { const from = await caches.open(old), to = await caches.open(LIB); for (const q of await from.keys()) if (!/whisper|quran\/index/.test(q.url) && !await to.match(q)) { const x = await from.match(q); if (x) await to.put(q, x); } }
  for (const k of await caches.keys()) if (/^zayd-/.test(k) && ![APP, LIB, AUDIO, SAVED, MODEL, SMALL].includes(k)) await caches.delete(k);
  await tidy(); await self.clients.claim();
})()));
// the page asks for the rest once it is ready, so saving never competes with the first load
self.addEventListener('message', (e) => {
  if (e.data === 'save-rest') e.waitUntil((async () => { await tidy().catch(() => {}); const lib = await caches.open(LIB); for (const u of FILES) if (!await lib.match(u)) await lib.add(u).catch(() => {}); })());
});
const keep = async (name, req) => {
  const c = await caches.open(name), hit = await c.match(req, { ignoreVary: true }); if (hit) return hit;
  const res = await fetch(req); if (res.ok) c.put(req, res.clone()).catch(() => {}); return res;
};
const kept = (r) => +(r.headers.get('x-kept') || 0);
async function tidy() { const c = await caches.open(AUDIO); for (const q of await c.keys()) { const r = await c.match(q); if (r && Date.now() - kept(r) > WEEK) await c.delete(q); } }
async function recitation(req) {
  const s = await (await caches.open(SAVED)).match(req, { ignoreVary: true }); if (s) return s;
  const c = await caches.open(AUDIO), hit = await c.match(req, { ignoreVary: true }); if (hit && Date.now() - kept(hit) < WEEK) return hit;
  if (hit) await c.delete(req, { ignoreVary: true });
  const res = await fetch(req); if (!res.ok || res.type === 'opaque') return res;
  const h = new Headers(res.headers); h.set('x-kept', String(Date.now())); const b = await res.blob(); c.put(req, new Response(b, { headers: h })).catch(() => {}); return new Response(b, { headers: h });
}
// On a computer the page is opened isolated, so the recogniser may use several processor cores and hears a slip
// sooner. It is done here, not by the server, so that a page and the files it loads always agree. A phone keeps to
// one core: less memory.
const COMPUTER = /Macintosh|Windows NT|X11/.test(self.navigator.userAgent) && !/Mobile|Android/.test(self.navigator.userAgent) && !(self.navigator.maxTouchPoints > 1);
function isolate(res) {
  if (!COMPUTER || !res || res.type === 'opaque' || res.type === 'opaqueredirect' || res.status === 304 || res.status === 0 || res.redirected) return res;
  const h = new Headers(res.headers); h.set('Cross-Origin-Embedder-Policy', 'require-corp'); h.set('Cross-Origin-Opener-Policy', 'same-origin'); h.set('Cross-Origin-Resource-Policy', 'same-origin');
  return new Response(res.body, { status: res.status, statusText: res.statusText, headers: h });
}
self.addEventListener('fetch', (e) => {
  const req = e.request, u = new URL(req.url);
  if (req.method !== 'GET' || req.headers.has('range')) return;
  if (isAudio(u)) { e.respondWith(recitation(req)); return; }
  if (u.origin !== self.location.origin || !u.pathname.startsWith(ROOT) || u.pathname.startsWith(ROOT + 'model-s/')) return;
  if (isLib.test(u.pathname)) { e.respondWith(keep(LIB, req).then(isolate)); return; }
  e.respondWith((async () => {                       // newest first, but a weak signal never holds the page up, and one visit never mixes old and new files
    const c = await caches.open(APP), nav = req.mode === 'navigate', key = nav ? './' : req, id = nav ? e.resultingClientId : e.clientId, hit = await c.match(key, { ignoreVary: true });
    if (hit && !nav && saved.has(id)) return hit;
    const net = fetch(req, { cache: 'no-cache' }).then((res) => { if (res.ok) c.put(key, res.clone()).catch(() => {}); return res; });
    if (!hit) return net;
    const late = new Promise((r) => setTimeout(() => r(null), nav ? 2500 : 12000)), res = await Promise.race([net.catch(() => null), late]);
    if (res && (res.ok || res.status === 304)) return res;
    saved.add(id); if (saved.size > 20) saved.delete(saved.values().next().value); return hit;
  })().then(req.destination === 'iframe' ? (r) => r : isolate));
});
const saved = new Set();                               // visits being served from what was kept
