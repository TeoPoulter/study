// Runs Tarteel's open-source Qur'an recitation model (whisper-base-ar-quran) in the browser.
// transformers.js is loaded from jsDelivr, pinned to the tested version (its minified file trips GitHub's secret scanner)
import { pipeline, env } from 'https://cdn.jsdelivr.net/npm/@huggingface/transformers@4.3.2/dist/transformers.min.js';

const here = new URL('./', self.location.href);
env.allowLocalModels = false;
env.allowRemoteModels = true;
env.remoteHost = here.href;            // e.g. https://studyinmadinah.uk/quran-reader/
env.remotePathTemplate = '{model}/';
env.useBrowserCache = true;
env.backends.onnx.wasm.wasmPaths = new URL('vendor/', here).href;
const MODEL = 'model/whisper-base-ar-quran';   // served from ./model/whisper-base-ar-quran/

let asr = null;
let loading = null;
let mode = '';
let gpuNote = '';

async function hasWebGPU() {
  try {
    if (!self.navigator || !navigator.gpu) return false;
    const a = await navigator.gpu.requestAdapter();
    return !!a && a.features.has('shader-f16');      // Apple GPUs have it; without it the CPU path is used
  } catch (e) { return false; }
}

function makePipeline(useGPU, onProgress) {
  return pipeline('automatic-speech-recognition', MODEL, useGPU ? {
    // encoder (the heavy, fixed-size part) on the graphics chip; the small step-by-step decoder on the CPU
    device: { encoder_model: 'webgpu', decoder_model_merged: 'wasm' },
    dtype: { encoder_model: 'fp16', decoder_model_merged: 'q8' },
    progress_callback: onProgress
  } : {
    device: 'wasm',
    dtype: 'q8',
    progress_callback: onProgress
  });
}

const OPTS = { language: 'arabic', task: 'transcribe' };

function load(force) {
  if (!loading) {
    const files = {};
    const onProgress = (p) => {
      if (p.status === 'progress' && p.file) {
        files[p.file] = { loaded: p.loaded || 0, total: p.total || 0 };
        let l = 0, t = 0;
        for (const f of Object.values(files)) { l += f.loaded; t += f.total; }
        postMessage({ type: 'progress', loaded: l, total: t });
      }
    };
    loading = (async () => {
      let useGPU = force === 'wasm' ? false : await hasWebGPU();
      if (!useGPU) gpuNote = 'no WebGPU with fp16';
      let p = null;
      if (useGPU) {
        try {
          p = await makePipeline(true, onProgress);
          await p(new Float32Array(16000), { ...OPTS, max_new_tokens: 4 });   // warm-up and check it really works
          mode = 'webgpu';
        } catch (e) {
          gpuNote = String(e && e.message || e).slice(0, 300);
          try { if (p && p.dispose) await p.dispose(); } catch (_) {}
          p = null; useGPU = false;
        }
      }
      if (!p) {
        p = await makePipeline(false, onProgress);
        await p(new Float32Array(16000), { ...OPTS, max_new_tokens: 4 });
        mode = 'wasm';
      }
      asr = p;
      postMessage({ type: 'ready', mode, gpuNote, threads: env.backends.onnx.wasm.numThreads, isolated: self.crossOriginIsolated });
    })().catch((e) => {
      loading = null;
      postMessage({ type: 'error', message: String(e && e.message || e) });
    });
  }
  return loading;
}

self.onmessage = async (e) => {
  const m = e.data;
  if (m.type === 'load') { load(m.force); return; }
  if (m.type === 'run') {
    try {
      await load();
      if (!asr) return;
      const t0 = performance.now();
      const out = await asr(m.audio, { ...OPTS, max_new_tokens: m.maxTokens || 96 });
      postMessage({ type: 'result', id: m.id, text: (out && out.text) || '', ms: performance.now() - t0, mode, endAt: m.endAt, seconds: m.audio.length / 16000 });
    } catch (err) {
      postMessage({ type: 'result', id: m.id, text: '', error: String(err && err.message || err), endAt: m.endAt });
    }
  }
};
