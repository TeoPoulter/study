// Recognises short English commands on this device. It is only given a short utterance that stood on its own
// after a pause, never the recitation itself.
import * as tf from './vendor/voice/transformers.min.js';
import { makeListener } from './hear.js';
const { env } = tf, HERE = new URL('./', self.location.href);
env.useBrowserCache = false;                          // the page keeps its own offline copy
env.allowRemoteModels = false; env.allowLocalModels = true; env.localModelPath = new URL('models/', HERE).pathname;
env.backends.onnx.wasm.wasmPaths = new URL('vendor/voice/', HERE).href;
env.backends.onnx.wasm.numThreads = 1;               // iPhone Safari: one thread, less memory
// The largest file is stored in two parts, joined again here.
const plainFetch = self.fetch.bind(self);
self.fetch = async (input, init) => {
  const url = String(input && input.url || input);
  if (!url.endsWith('/decoder_model_merged_quantized.onnx')) return plainFetch(input, init);
  const parts = await Promise.all([0, 1].map(async (k) => { const r = await plainFetch(url + '.part' + k); if (!r.ok) throw new Error('HTTP ' + r.status); return r.arrayBuffer(); }));
  const blob = new Blob(parts);
  return new Response(blob, { headers: { 'content-type': 'application/octet-stream', 'content-length': String(blob.size) } });
};
let listen = null, loading = null;
function load() {
  if (!loading) loading = Promise.all([plainFetch(new URL('quran/index.json', HERE)).then((r) => r.json()), plainFetch(new URL('quran/names-3.bin', HERE)).then((r) => r.ok ? r.arrayBuffer() : null).catch(() => null)]).then(([ix, table]) => makeListener(tf, 'onnx-community/moonshine-base-ONNX', { dtype: 'q8', device: 'wasm' }, ix.surahs, table)).then(async (f) => { await f(new Float32Array(16000)).catch(() => {}); listen = f; self.postMessage({ type: 'ready' }); });
  loading.catch((e) => { loading = null; self.postMessage({ type: 'error', message: String(e && e.message || e) }); });
  return loading;
}
self.onmessage = async (e) => {
  const m = e.data;
  if (m.type === 'load') { load().catch(() => {}); return; }
  if (m.type === 'hear') {
    try { await load(); const t0 = performance.now(), out = await listen(m.samples, null, m.sure, m.ar, m.scope); self.postMessage({ type: 'heard', id: m.id, ...out, ms: Math.round(performance.now() - t0) }); }
    catch (err) { self.postMessage({ type: 'heard', id: m.id, text: '', command: null, error: String(err && err.message || err) }); }
  }
};
