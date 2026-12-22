// Recognises short English voice commands ("what's next", "help") on this device.
// Only ever given a short stand-alone utterance, never the recitation itself.
import { pipeline, env } from 'https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.7.5';
env.allowLocalModels = false;
env.backends.onnx.wasm.numThreads = 1;   // iPhone Safari: one thread, less memory
let asr = null, loading = null;
function load() {
  if (!loading) loading = pipeline('automatic-speech-recognition', 'onnx-community/whisper-tiny.en', { dtype: 'q8', device: 'wasm' }).then((p) => { asr = p; self.postMessage({ type: 'ready' }); });
  loading.catch((e) => { loading = null; self.postMessage({ type: 'error', message: String(e && e.message || e) }); });
  return loading;
}
self.onmessage = async (e) => {
  const m = e.data;
  if (m.type === 'load') { load().catch(() => {}); return; }
  if (m.type === 'hear') {
    try { await load(); const out = await asr(m.samples); self.postMessage({ type: 'heard', id: m.id, text: out.text || '' }); }
    catch (err) { self.postMessage({ type: 'heard', id: m.id, text: '', error: String(err && err.message || err) }); }
  }
};
