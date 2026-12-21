// Runs the recitation model on this device. Audio in, letter probabilities out. Nothing leaves the device.
import * as ort from '../quran-reader/vendor/ort.webgpu.bundle.min.mjs';
import { melFeatures, reduceLogProbs } from './core.js';

const HERE = new URL('./', self.location.href);
const MODEL = 'https://huggingface.co/mrmuminov/quran-fastconformer-ctc-ar/resolve/main/onnx/model_int8.onnx';
const CACHE = 'revise-model-v1';
ort.env.wasm.wasmPaths = new URL('../quran-reader/vendor/', HERE).href;
ort.env.wasm.numThreads = 1;
ort.env.logLevel = 'error';
let sess = null, fb = null, vocab = null, loading = null;

async function fetchCached(url, onBytes) {
  let cache = null;
  try { cache = await caches.open(CACHE); const hit = await cache.match(url); if (hit) { const b = await hit.arrayBuffer(); onBytes(b.byteLength, b.byteLength); return b; } } catch (e) { cache = null; }
  const res = await fetch(url);
  if (!res.ok) throw new Error('HTTP ' + res.status);
  const total = +res.headers.get('content-length') || 174e6;
  const reader = res.body.getReader(); const parts = []; let got = 0;
  for (;;) { const { done, value } = await reader.read(); if (done) break; parts.push(value); got += value.length; onBytes(got, Math.max(total, got)); }
  const buf = new Uint8Array(got); let o = 0; for (const p of parts) { buf.set(p, o); o += p.length; }
  if (cache) { try { await cache.put(url, new Response(buf.buffer.slice(0), { headers: { 'content-type': 'application/octet-stream' } })); } catch (e) {} }
  return buf.buffer;
}
function load() {
  if (loading) return loading;
  loading = (async () => {
    const [f, v] = await Promise.all([fetch(new URL('fb.bin', HERE)).then((r) => r.arrayBuffer()), fetch(new URL('vocab.json', HERE)).then((r) => r.json())]);
    fb = new Float32Array(f); vocab = v;
    const model = await fetchCached(MODEL, (got, total) => self.postMessage({ type: 'progress', got, total }));
    self.postMessage({ type: 'progress', got: 1, total: 1, starting: true });
    sess = await ort.InferenceSession.create(new Uint8Array(model), { executionProviders: ['wasm'], graphOptimizationLevel: 'all' });
    await run(new Float32Array(16000));               // warm up
    self.postMessage({ type: 'ready' });
  })();
  loading.catch((e) => { loading = null; self.postMessage({ type: 'error', message: String(e && e.message || e) }); });
  return loading;
}
async function run(samples) {
  const m = melFeatures(samples, fb);
  const out = await sess.run({ features: new ort.Tensor('float32', m.data, [1, 80, m.frames]), lengths: new ort.Tensor('int64', BigInt64Array.from([BigInt(m.frames)]), [1]) });
  const lp = out.log_probs, T = lp.dims[1];
  return { R: reduceLogProbs(lp.data, T, vocab), T };
}
self.onmessage = async (e) => {
  const m = e.data;
  if (m.type === 'load') { load().catch(() => {}); return; }
  if (m.type === 'infer') {
    try { await load(); const t0 = performance.now(); const { R, T } = await run(m.samples); self.postMessage({ type: 'result', id: m.id, R, T, ms: performance.now() - t0 }, [R.buffer]); }
    catch (err) { self.postMessage({ type: 'result', id: m.id, error: String(err && err.message || err) }); }
  }
};
