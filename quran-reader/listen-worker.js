// Recognises Qur'an recitation on this device with Tarteel's open-source model (whisper-base-ar-quran).
// A lean pipeline instead of a general library: the encoder only looks at the audio actually given
// (a few seconds, not a padded 30 s), which makes each result several times quicker.
import * as ort from './vendor/ort.webgpu.bundle.min.mjs';

const HERE = new URL('./', self.location.href);
const MODEL = new URL('model/whisper-base-ar-quran/', HERE).href;
const CACHE = 'qr-recitation-model-v2';
ort.env.wasm.wasmPaths = new URL('vendor/', HERE).href;
ort.env.wasm.numThreads = 1;
ort.env.logLevel = 'error';

const SOT = 50258, AR = 50272, TRANSCRIBE = 50359, NOTS = 50363, EOT = 50257;

let enc = null, dec = null, mode = '', gpuNote = '', mel = null, vocab = null, loading = null;

/* ---------------- downloads, kept in the browser's cache after the first time ---------------- */
async function fetchCached(url, onBytes) {
  let cache = null;
  try { cache = await caches.open(CACHE); const hit = await cache.match(url); if (hit) { const b = await hit.arrayBuffer(); onBytes(b.byteLength, b.byteLength, true); return b; } } catch (e) { cache = null; }
  const res = await fetch(url);
  if (!res.ok) throw new Error('HTTP ' + res.status + ' for ' + url);
  const total = +res.headers.get('content-length') || 0;
  let buf;
  if (res.body && res.body.getReader) {
    const reader = res.body.getReader(); const parts = []; let got = 0;
    for (;;) { const { done, value } = await reader.read(); if (done) break; parts.push(value); got += value.length; onBytes(got, total || got, false); }
    buf = new Uint8Array(got); let o = 0; for (const p of parts) { buf.set(p, o); o += p.length; }
    buf = buf.buffer;
  } else buf = await res.arrayBuffer();
  onBytes(buf.byteLength, buf.byteLength, true);
  if (cache) { try { await cache.put(url, new Response(buf.slice(0), { headers: { 'content-type': 'application/octet-stream' } })); } catch (e) {} }
  return buf;
}

async function hasF16GPU() {
  try {
    if (!self.navigator || !navigator.gpu) return false;
    const a = await navigator.gpu.requestAdapter();
    return !!a && a.features.has('shader-f16');
  } catch (e) { return false; }
}

/* ---------------- log-mel spectrogram, exactly as Whisper's feature extractor ---------------- */
let COS = null, SIN = null, WIN = null;
function setupDFT() {
  const N = 400, K = 201;
  COS = new Float32Array(K * N); SIN = new Float32Array(K * N); WIN = new Float32Array(N);
  for (let n = 0; n < N; n++) WIN[n] = 0.5 - 0.5 * Math.cos(2 * Math.PI * n / N);   // periodic Hann
  for (let k = 0; k < K; k++) for (let n = 0; n < N; n++) { const a = 2 * Math.PI * k * n / N; COS[k * N + n] = Math.cos(a); SIN[k * N + n] = Math.sin(a); }
}
function logMel(audio) {
  const N = 400, H = 160, K = 201, pad = 8000;                  // 0.5 s of silence after the audio
  const L = audio.length + pad;
  const x = new Float32Array(L + 400);                           // reflect-pad 200 each side
  const src = (i) => (i < audio.length ? audio[i] : 0);
  for (let i = 0; i < L; i++) x[200 + i] = src(i);
  for (let i = 1; i <= 200; i++) { x[200 - i] = src(i); x[200 + L - 1 + i] = src(L - 1 - i); }
  const frames = 1 + Math.floor((x.length - N) / H) - 1;          // Whisper drops the last frame
  let T = frames - (frames % 2);
  const out = new Float32Array(80 * T);
  const fr = new Float32Array(N), pw = new Float32Array(K);
  let mx = -Infinity;
  for (let t = 0; t < T; t++) {
    const o = t * H;
    for (let n = 0; n < N; n++) fr[n] = x[o + n] * WIN[n];
    for (let k = 0; k < K; k++) {
      let re = 0, im = 0; const b = k * N;
      for (let n = 0; n < N; n++) { const v = fr[n]; re += v * COS[b + n]; im -= v * SIN[b + n]; }
      pw[k] = re * re + im * im;
    }
    for (let m = 0; m < 80; m++) {
      const [st, w] = mel.bands[m]; let s = 0;
      for (let j = 0; j < w.length; j++) s += w[j] * pw[st + j];
      const v = Math.log10(Math.max(s, 1e-10));
      out[m * T + t] = v; if (v > mx) mx = v;
    }
  }
  const floor = mx - 8;
  for (let i = 0; i < out.length; i++) out[i] = (Math.max(out[i], floor) + 4) / 4;
  return { data: out, T };
}

/* ---------------- tokens back to text (byte-level BPE) ---------------- */
let BYTE_OF = null;
function setupBytes() {
  const bs = []; for (let i = 33; i <= 126; i++) bs.push(i); for (let i = 161; i <= 172; i++) bs.push(i); for (let i = 174; i <= 255; i++) bs.push(i);
  const cs = bs.slice(); let n = 0;
  for (let b = 0; b < 256; b++) if (!bs.includes(b)) { bs.push(b); cs.push(256 + n); n++; }
  BYTE_OF = new Map(); bs.forEach((b, i) => BYTE_OF.set(String.fromCharCode(cs[i]), b));
}
const td = new TextDecoder('utf-8');
function detok(ids) {
  const bytes = [];
  for (const id of ids) { const s = vocab[id]; if (!s) continue; for (const ch of s) { const b = BYTE_OF.get(ch); if (b != null) bytes.push(b); } }
  return td.decode(new Uint8Array(bytes)).trim();
}

/* ---------------- loading ---------------- */
function load(force) {
  if (loading) return loading;
  loading = (async () => {
    setupDFT(); setupBytes();
    const useGPU = force === 'wasm' ? false : await hasF16GPU();
    if (!useGPU) gpuNote = 'no WebGPU with fp16';
    const files = [['mel_filters.json', 6e3], ['vocab.json', 1.04e6], ['onnx/decoder_q8.onnx', 5.28e7], [useGPU ? 'onnx/encoder_fp16.onnx' : 'onnx/encoder_q8.onnx', useGPU ? 4.13e7 : 2.59e7]];
    const got = files.map(() => 0), tot = files.map((f) => f[1]);
    const report = () => postMessage({ type: 'progress', loaded: got.reduce((a, b) => a + b, 0), total: tot.reduce((a, b) => a + b, 0) });
    const bufs = await Promise.all(files.map(([f], i) => fetchCached(MODEL + f, (g, t) => { got[i] = g; tot[i] = Math.max(t, g); report(); })));
    mel = JSON.parse(new TextDecoder().decode(bufs[0]));
    const v = JSON.parse(new TextDecoder().decode(bufs[1]));
    vocab = []; for (const [k, id] of Object.entries(v)) vocab[id] = k;
    dec = await ort.InferenceSession.create(new Uint8Array(bufs[2]), { executionProviders: ['wasm'], graphOptimizationLevel: 'all' });
    if (useGPU) {
      try {
        enc = await ort.InferenceSession.create(new Uint8Array(bufs[3]), { executionProviders: ['webgpu'], graphOptimizationLevel: 'all' });
        mode = 'webgpu';
        await transcribe(new Float32Array(16000), 4);              // warm-up, and proof that it works here
      } catch (e) {
        gpuNote = 'WebGPU failed: ' + String(e && e.message || e).slice(0, 200);
        try { if (enc) await enc.release(); } catch (_) {}
        enc = null;
      }
    }
    if (!enc) {
      const b = useGPU ? await fetchCached(MODEL + 'onnx/encoder_q8.onnx', () => {}) : bufs[3];
      enc = await ort.InferenceSession.create(new Uint8Array(b), { executionProviders: ['wasm'], graphOptimizationLevel: 'all' });
      mode = 'wasm';
      await transcribe(new Float32Array(16000), 4);
    }
    postMessage({ type: 'ready', mode, gpuNote });
  })().catch((e) => {
    loading = null;
    postMessage({ type: 'error', message: String(e && e.message || e) });
  });
  return loading;
}

// stop when the model starts repeating itself (it can on unclear audio): drop the repeat
function looping(out) {
  const n = out.length;
  // three copies of the same run of tokens in a row (two can be genuine, e.g. دَكًّا دَكًّا)
  for (let L = 2; L <= 24 && 3 * L <= n; L++) {
    let same = true;
    for (let i = 0; i < L && same; i++) if (out[n - 1 - i] !== out[n - 1 - L - i] || out[n - 1 - i] !== out[n - 1 - 2 * L - i]) same = false;
    if (same) { out.length = n - 2 * L; return true; }
  }
  return false;
}

/* ---------------- recognition: greedy decoding with a key/value cache ---------------- */
async function transcribe(audio, maxTokens) {
  const { data, T } = logMel(audio);
  const eo = await enc.run({ input_features: new ort.Tensor('float32', data, [1, 80, T]) });
  const h = eo.last_hidden_state;
  const names = dec.inputNames;
  const empty = new ort.Tensor('float32', new Float32Array(0), [1, 8, 0, 64]);
  let feeds = { input_ids: new ort.Tensor('int64', BigInt64Array.from([SOT, AR, TRANSCRIBE, NOTS].map(BigInt)), [1, 4]), encoder_hidden_states: h, use_cache_branch: new ort.Tensor('bool', [false], [1]) };
  for (const n of names) if (n.startsWith('past_key_values')) feeds[n] = empty;
  const out = []; let encKV = null;
  for (let step = 0; step < maxTokens; step++) {
    const r = await dec.run(feeds);
    const logits = r.logits; const V = logits.dims[2], L = logits.dims[1];
    const base = (L - 1) * V; const lg = logits.data;
    let best = -Infinity, bi = EOT;
    for (let i = 0; i <= EOT; i++) {                              // text tokens and end-of-text only
      if (step === 0 && (i === 220 || i === EOT)) continue;
      const v = lg[base + i]; if (v > best) { best = v; bi = i; }
    }
    if (step === 0) { encKV = {}; for (const n of names) if (n.includes('.encoder.')) encKV[n] = r[n.replace('past_key_values', 'present')]; }
    const next = { input_ids: new ort.Tensor('int64', BigInt64Array.from([BigInt(bi)]), [1, 1]), encoder_hidden_states: h, use_cache_branch: new ort.Tensor('bool', [true], [1]) };
    for (const n of names) if (n.startsWith('past_key_values')) next[n] = n.includes('.encoder.') ? encKV[n] : r[n.replace('past_key_values', 'present')];
    if (bi === EOT) break;
    out.push(bi);
    if (looping(out)) break;
    feeds = next;
  }
  return detok(out);
}

let queue = Promise.resolve();
self.onmessage = (e) => {
  const m = e.data;
  if (m.type === 'load') { load(m.force); return; }
  if (m.type === 'run') {
    queue = queue.then(async () => {
      try {
        await load();
        if (!enc) return;
        const t0 = performance.now();
        const text = await transcribe(m.audio, m.maxTokens || 96);
        postMessage({ type: 'result', id: m.id, text, ms: performance.now() - t0, mode, endAt: m.endAt, seconds: m.audio.length / 16000 });
      } catch (err) {
        postMessage({ type: 'result', id: m.id, text: '', error: String(err && err.message || err), endAt: m.endAt });
      }
    });
  }
};
