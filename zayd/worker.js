// Runs the recitation model on this device. Audio in, letter probabilities out. Nothing leaves the device.
import * as ort from './vendor/ort.wasm.bundle.min.mjs';
import { melFeatures, reduceLogProbs, vowelLogProbs } from './core.js';

const HERE = new URL('./', self.location.href);
// the model comes from this site in parts; each part is kept as soon as it arrives, so a broken download carries on
// two forms of the same model: the first is what earlier visitors already have, and they keep it; the second is a third smaller
const PART = 8388608, FORMS = { v3: { size: 116439240, path: 'model-s/', cache: 'zayd-model-411e72c6' } };
ort.env.wasm.wasmPaths = new URL('vendor/', HERE).href;
ort.env.wasm.numThreads = 1;                          // more when the page allows it, see load
ort.env.logLevel = 'error';
let sess = null, fb = null, vocab = null, loading = null;

async function readModel(onBytes) {
  return readForm('v3', onBytes);

}
// a part as it comes in, so the bar moves on a slow line; one that stops coming is given up and asked for again
async function bytesOf(res, size, more) {
  if (!res.body || !res.body.getReader) { const b = new Uint8Array(await res.arrayBuffer()); more(b.length); return b; }
  const b = new Uint8Array(size), rd = res.body.getReader(); let n = 0, t;
  try {
    for (;;) {
      const r = await Promise.race([rd.read(), new Promise((_, no) => { clearTimeout(t); t = setTimeout(() => no(new Error('stalled')), 25000); })]); clearTimeout(t); if (r.done) break;
      if (n + r.value.length > size) throw new Error('too long'); b.set(r.value, n); n += r.value.length; more(r.value.length);
    }
  } catch (e) { clearTimeout(t); more(-n); rd.cancel().catch(() => {}); throw e; }
  if (n !== size) { more(-n); throw new Error('cut short'); } return b;
}
async function readForm(form, onBytes, tries = 5) {
  const { size: SIZE, path, cache: CACHE } = FORMS[form], PARTS = Math.ceil(SIZE / PART);
  let cache = null; try { cache = await caches.open(CACHE); } catch (e) {}
  const out = new Uint8Array(SIZE), missing = []; let got = 0, failed = null, told = 0; const sizeOf = (k) => Math.min(PART, SIZE - k * PART), more = (n) => { got += n; const now = Date.now(); if (now - told > 250) { told = now; onBytes(got, SIZE); } };
  const take = async (k, res) => { const b = new Uint8Array(await res.arrayBuffer()); if (b.length !== sizeOf(k)) throw new Error('part ' + k); out.set(b, k * PART); got += b.length; return b; };
  for (let k = 0; k < PARTS; k++) { const hit = cache && await cache.match('model/' + k).catch(() => null); let ok = false; if (hit) try { await take(k, hit); ok = true; } catch (e) {} if (!ok) missing.push(k); }
  if (missing.length) onBytes(got, SIZE);
  const next = async () => {
    for (let k; !failed && (k = missing.shift()) !== undefined;) {
      for (let t = 0; ; t++) {
        try {
          const res = await fetch(new URL(path + k, HERE)); if (!res.ok) throw Object.assign(new Error('HTTP ' + res.status), { gone: true });
          const b = await bytesOf(res, sizeOf(k), more); out.set(b, k * PART); onBytes(got, SIZE);
          if (cache) await cache.put('model/' + k, new Response(b, { headers: { 'content-type': 'application/octet-stream' } })).catch(() => {});
          break;
        } catch (e) { if (t >= (e.gone ? 2 : tries) && (navigator.onLine !== false || t > 40)) { failed = e; throw e; } await new Promise((r) => setTimeout(r, Math.min(8000, 1500 * (t + 1)))); }
      }
    }
  };
  await Promise.all([next(), next(), next()]);
  return out;
}
function load(threads = 0) {
  if (loading) return loading;
  const n = self.crossOriginIsolated ? threads || Math.min(4, (navigator.hardwareConcurrency || 2) >> 1) : 1; ort.env.wasm.numThreads = Math.max(1, n);
  loading = (async () => {
    const [f, v] = await Promise.all([fetch(new URL('fb.bin', HERE)).then((r) => r.arrayBuffer()), fetch(new URL('vocab.json', HERE)).then((r) => r.json())]);
    fb = new Float32Array(f); vocab = v;
    let model = await readModel((got, total) => self.postMessage({ type: 'progress', got, total }));
    self.postMessage({ type: 'progress', got: 1, total: 1, starting: true });
    const stuck = n > 1 ? setTimeout(() => self.postMessage({ type: 'onecore' }), 45000) : 0;      // several cores did not start: the page tries again with one
    try {
    sess = await ort.InferenceSession.create(model, { executionProviders: ['wasm'], graphOptimizationLevel: 'disabled' });      // the same answers to the sixth decimal; optimised, it is a twelfth faster but holds 430 MB, not 249, and older phones close the page
    model = null;
    await run(new Float32Array(16000));               // warm up
    } catch (e) { if (n > 1) { self.postMessage({ type: 'onecore' }); return; } throw e; } finally { clearTimeout(stuck); }
    self.postMessage({ type: 'ready', threads: ort.env.wasm.numThreads });
  })();
  loading.catch((e) => { loading = null; self.postMessage({ type: 'error', message: String(e && e.message || e) }); });
  return loading;
}
async function run(samples) {
  const m = melFeatures(samples, fb);
  const out = await sess.run({ features: new ort.Tensor('float32', m.data, [1, 80, m.frames]), lengths: new ort.Tensor('int64', BigInt64Array.from([BigInt(m.frames)]), [1]) });
  const lp = out.log_probs, T = lp.dims[1];
  return { R: reduceLogProbs(lp.data, T, vocab), H: vowelLogProbs(lp.data, T, vocab), T };
}
self.onmessage = async (e) => {
  const m = e.data;
  if (m.type === 'load') { load(m.threads).catch(() => {}); return; }
  if (m.type === 'infer') {
    try { await load(); const t0 = performance.now(); const { R, T, H } = await run(m.samples); self.postMessage({ type: 'result', id: m.id, R, T, H, ms: performance.now() - t0 }, [R.buffer, H.buffer]); }
    catch (err) { self.postMessage({ type: 'result', id: m.id, error: String(err && err.message || err) }); }
  }
};
