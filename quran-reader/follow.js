// Follow my recitation: listens through the microphone, recognises the recitation on this device with
// Tarteel's open-source Qur'an model, finds the place in the whole Qur'an and keeps that word in view.
// Nothing is recorded or sent anywhere.

const LETTER_RE = /[ء-غف-يٱکی]/;
const MARKS_RE = /[ؐ-ًؚ-ٟۖ-ۭـ]/g;
const MAP = { 'ٱ': 'ا', 'أ': 'ا', 'إ': 'ا', 'آ': 'ا', 'ى': 'ي', 'ة': 'ه', 'ؤ': 'و', 'ئ': 'ي', 'ء': '' };

export function norm(w) {
  w = w.replace(/ىٰ/g, 'ى').replace(/ٰ/g, 'ا').replace(MARKS_RE, '');
  let o = '';
  for (const c of w) {
    const m = MAP[c];
    const ch = m === undefined ? c : m;
    if (ch && ch >= 'ء' && ch <= 'ي') o += ch;
  }
  return o;
}
const skel = (w) => w.replace(/ا/g, '');

function lev(a, b) {
  if (a === b) return 0;
  const n = a.length, m = b.length;
  if (!n) return m; if (!m) return n;
  let prev = new Array(m + 1), cur = new Array(m + 1);
  for (let j = 0; j <= m; j++) prev[j] = j;
  for (let i = 1; i <= n; i++) {
    cur[0] = i;
    const ca = a.charCodeAt(i - 1);
    for (let j = 1; j <= m; j++) {
      const c = ca === b.charCodeAt(j - 1) ? 0 : 1;
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + c);
    }
    [prev, cur] = [cur, prev];
  }
  return prev[m];
}
function sim1(a, b) { if (!a || !b) return 0; return 1 - lev(a, b) / Math.max(a.length, b.length); }
export function sim(a, b) {
  if (a === b) return 1;
  return Math.max(sim1(a, b), sim1(skel(a), skel(b)));
}
const matchScore = (s) => (s >= 0.5 ? 2 * s - 1 : Math.max(-1, 2 * s - 1.2));

/* ------------------------------------------------------------------ the Qur'an as one long list of words */
export class Index {
  constructor(words, surahs) {
    this.Q = []; this.S = []; this.A = []; this.W = [];
    const bas = 'بسم الله الرحمان الرحيم'.split(' ');
    for (let s = 1; s <= 114; s++) {
      // a sūrah is usually opened with the basmalah, which is not an āyah (except in al-Fātiḥah)
      if (surahs[s - 1].b) bas.forEach((w, i) => this.push(w, s, 0, i));
      words[s - 1].forEach((line, ai) => line.split(' ').forEach((w, wi) => this.push(w, s, ai + 1, wi)));
    }
    this.N = this.Q.length;
    this.K = this.Q.map(skel);
    this.big = new Map();
    for (let i = 0; i + 1 < this.N; i++) {
      const k = this.K[i] + ' ' + this.K[i + 1];
      let arr = this.big.get(k); if (!arr) this.big.set(k, (arr = [])); arr.push(i);
    }
    this.start = new Map();
    for (let i = 0; i < this.N; i++) { const key = this.S[i] * 1000 + this.A[i]; if (!this.start.has(key)) this.start.set(key, i); }
  }
  push(w, s, a, wi) { this.Q.push(w); this.S.push(s); this.A.push(a); this.W.push(wi); }
  at(s, a, w) { const st = this.start.get(s * 1000 + a); return st == null ? null : st + (w || 0); }
}

/* Local alignment of the heard words H against Q[lo..hi). Gaps are cheap on the Qur'an side (skipped or
   unheard words) and a little dearer on the heard side (noise). Two heard words may make one written word
   and the other way round (e.g. يا أيها / يٰٓأيها). Returns where the latest heard word sits. */
export function align(ix, H, lo, hi) {
  lo = Math.max(0, lo); hi = Math.min(ix.N, hi);
  const n = H.length, m = hi - lo;
  if (!n || m <= 0) return null;
  const GAP_H = 0.7, GAP_Q = 0.35;
  const D = new Float32Array((n + 1) * (m + 1));
  const C = new Int16Array((n + 1) * (m + 1));   // matched words along the path
  const P = new Uint8Array((n + 1) * (m + 1));   // step taken: 1 match, 2 extra heard word, 3 skipped written word, 4 two heard = one written, 5 one heard = two written
  const idx = (i, j) => i * (m + 1) + j;
  let best = 0, bi = 0, bj = 0, bc = 0;
  const Hs = H.map(skel);
  for (let i = 1; i <= n; i++) {
    for (let j = 1; j <= m; j++) {
      const q = ix.Q[lo + j - 1];
      const s = sim(H[i - 1], q);
      let v = 0, c = 0, p = 0;
      let t = D[idx(i - 1, j - 1)] + matchScore(s);
      if (t > v) { v = t; c = C[idx(i - 1, j - 1)] + (s >= 0.6 ? 1 : 0); p = 1; }
      t = D[idx(i - 1, j)] - GAP_H; if (t > v) { v = t; c = C[idx(i - 1, j)]; p = 2; }
      t = D[idx(i, j - 1)] - GAP_Q; if (t > v) { v = t; c = C[idx(i, j - 1)]; p = 3; }
      if (i >= 2) {          // two heard words = one written word
        const s2 = sim(H[i - 2] + H[i - 1], q);
        if (s2 >= 0.75) { t = D[idx(i - 2, j - 1)] + matchScore(s2) + 0.2; if (t > v) { v = t; c = C[idx(i - 2, j - 1)] + 1; p = 4; } }
      }
      if (j >= 2) {          // one heard word = two written words
        const s3 = sim(H[i - 1], ix.Q[lo + j - 2] + q);
        if (s3 >= 0.75) { t = D[idx(i - 1, j - 2)] + matchScore(s3) + 0.2; if (t > v) { v = t; c = C[idx(i - 1, j - 2)] + 1; p = 5; } }
      }
      D[idx(i, j)] = v; C[idx(i, j)] = c; P[idx(i, j)] = v > 0 ? p : 0;
      // prefer alignments that reach the most recent heard words
      const score = v - (n - i) * 0.15;
      if (score > best) { best = score; bi = i; bj = j; bc = c; }
    }
  }
  if (!bi) return null;
  const trailing = Math.min(1, n - bi);
  const lastSim = sim(H[bi - 1], ix.Q[lo + bj - 1]);
  // walk the path back: the written words that were clearly heard
  const hits = [];
  for (let i = bi, j = bj; i > 0 && j > 0 && D[idx(i, j)] > 0;) {
    const d = P[idx(i, j)];
    if (d === 1) { if (sim(H[i - 1], ix.Q[lo + j - 1]) >= 0.6) hits.push(lo + j - 1); i--; j--; }
    else if (d === 2) i--;
    else if (d === 3) j--;
    else if (d === 4) { hits.push(lo + j - 1); i -= 2; j--; }
    else if (d === 5) { hits.push(lo + j - 1, lo + j - 2); i--; j -= 2; }
    else break;
  }
  return { score: best, matched: bc, end: lo + bj - 1, estimate: Math.min(ix.N - 1, lo + bj - 1 + trailing), heard: n, endI: bi, lastSim, hits };
}

// At a pause the model sometimes says what it heard twice ("ومزاجه من تسنيم ومزاجه من تسنيم"). A repeated
// block of two or more words at the end (plus any fragment of a third copy) is removed.
export function dropRepeat(H) {
  for (let L = Math.floor(H.length / 2); L >= 2; L--) {
    for (let cut = H.length; cut >= 2 * L && cut >= H.length - L; cut--) {
      let same = true;
      for (let i = 0; i < L && same; i++) if (H[cut - 1 - i] !== H[cut - 1 - L - i]) same = false;
      if (same) {
        const tail = H.slice(cut);                       // fragment after the second copy
        const frag = tail.every((w, i) => w === H[cut - 2 * L + i] || (i === tail.length - 1 && H[cut - 2 * L + i].startsWith(w)));
        if (frag) return H.slice(0, cut - L);
      }
    }
  }
  return H;
}

export function search(ix, H, near) {
  if (H.length < 3) return null;
  const votes = new Map();
  const Hs = H.map(skel);
  for (let k = 0; k + 1 < H.length; k++) {
    const arr = ix.big.get(Hs[k] + ' ' + Hs[k + 1]);
    if (!arr || arr.length > 400) continue;            // very common pairs say little
    const w = 1 / Math.sqrt(arr.length);
    for (const p of arr) {
      const b = Math.floor((p - k) / 6);
      votes.set(b, (votes.get(b) || 0) + w);
    }
  }
  const cands = [...votes.entries()].sort((a, b) => b[1] - a[1]).slice(0, 12);
  const res = [];
  for (const [b] of cands) {
    const st = b * 6;
    const r = align(ix, H, st - 12, st + H.length * 2 + 16);
    if (r) res.push(r);
  }
  if (!res.length) return null;
  res.sort((a, b) => b.score - a.score);
  const top = res[0];
  const rival = res.find((r) => Math.abs(r.end - top.end) > 25);
  let pick = top;
  if (rival && top.score - rival.score < 0.8) {
    // the same words occur in more than one place (e.g. the refrain of ar-Raḥmān)
    if (near == null) return { ambiguous: true, ...top };
    const close = res.filter((r) => top.score - r.score < 0.8).sort((a, b) => dist(a.end, near) - dist(b.end, near));
    pick = close[0];
  }
  return pick;
}
const dist = (p, near) => (p >= near ? p - near : (near - p) * 3);

/* ------------------------------------------------------------------ microphone */
const WORKLET = `
class Tap extends AudioWorkletProcessor {
  constructor(o) { super(); this.ratio = sampleRate / 16000; this.acc = 0; this.buf = new Float32Array(320); this.n = 0; }
  process(inputs) {
    const ch = inputs[0] && inputs[0][0];
    if (ch) {
      for (let i = 0; i < ch.length; i++) {
        this.acc += 1;
        if (this.acc >= this.ratio) { this.acc -= this.ratio; this.buf[this.n++] = ch[i]; if (this.n === this.buf.length) { this.port.postMessage(this.buf.slice(0)); this.n = 0; } }
      }
    }
    return true;
  }
}
registerProcessor('qr-tap', Tap);`;

// Which microphone: the one chosen in settings, else the computer's own (not an iPhone over Continuity,
// which macOS may make the default and which drops out when the phone is away), else the system default.
const AVOID = /iphone|ipad|continuity|virtual|zoom|teams|blackhole|soundflower|aggregate|loopback/i;
const PREFER = /built-?in|macbook|internal/i;
export async function listMics() {
  try { return (await navigator.mediaDevices.enumerateDevices()).filter((d) => d.kind === 'audioinput' && d.deviceId !== 'default' && d.deviceId !== 'communications'); }
  catch (e) { return []; }
}
const pickBest = (mics) => mics.find((m) => PREFER.test(m.label) && !AVOID.test(m.label)) || mics.find((m) => m.label && !AVOID.test(m.label));
function withTimeout(p, ms) {
  let t; return Promise.race([p.finally(() => clearTimeout(t)), new Promise((_, rej) => { t = setTimeout(() => { const e = new Error('The microphone did not answer'); e.name = 'TimeoutError'; rej(e); }, ms); })]);
}
class Mic {
  constructor(onChunk, onLost) { this.onChunk = onChunk; this.onLost = onLost; }
  open(deviceId) {
    const audio = { echoCancellation: true, noiseSuppression: true, autoGainControl: true, channelCount: 1 };
    if (deviceId) audio.deviceId = { exact: deviceId };
    const p = navigator.mediaDevices.getUserMedia({ audio });
    // a stream that arrives after we gave up must not stay open
    p.then((st) => { if (this.abandoned && this.abandoned.has(p)) st.getTracks().forEach((t) => t.stop()); }).catch(() => {});
    return withTimeout(p, 3500).catch((e) => { if (e.name === 'TimeoutError') { (this.abandoned = this.abandoned || new Set()).add(p); } throw e; });
  }
  async start(preferred) {
    const before = await listMics();
    const labelled = before.filter((m) => m.label);
    const order = [];
    if (preferred && before.some((m) => m.deviceId === preferred)) order.push(preferred);
    const best = pickBest(labelled); if (best) order.push(best.deviceId);
    order.push(null);
    let stream = null, err = null;
    for (const id of [...new Set(order)]) {
      try { stream = await this.open(id); break; }
      catch (e) { err = e; if (e.name === 'NotAllowedError' || e.name === 'SecurityError') throw e; }
    }
    if (!stream) throw err || new Error('No microphone');
    // first use (names only appear after permission): move off a phone microphone if the computer has one
    if (!preferred) {
      const tr = stream.getAudioTracks()[0];
      if (AVOID.test(tr.label)) {
        const alt = pickBest(await listMics());
        if (alt) { try { const s2 = await this.open(alt.deviceId); stream.getTracks().forEach((t) => t.stop()); stream = s2; } catch (e) {} }
      }
    }
    this.stream = stream;
    const track = stream.getAudioTracks()[0];
    this.label = track.label; this.deviceId = (track.getSettings && track.getSettings().deviceId) || '';
    track.addEventListener('ended', () => { if (this.stream === stream && this.onLost) this.onLost(); });
    const AC = window.AudioContext || window.webkitAudioContext;
    try { this.ctx = new AC({ sampleRate: 16000 }); } catch (e) { this.ctx = new AC(); }
    const url = URL.createObjectURL(new Blob([WORKLET], { type: 'text/javascript' }));
    await this.ctx.audioWorklet.addModule(url);
    URL.revokeObjectURL(url);
    this.src = this.ctx.createMediaStreamSource(this.stream);
    this.node = new AudioWorkletNode(this.ctx, 'qr-tap');
    this.node.port.onmessage = (e) => this.onChunk(e.data);
    const mute = this.ctx.createGain(); mute.gain.value = 0;
    this.src.connect(this.node); this.node.connect(mute); mute.connect(this.ctx.destination);
    if (this.ctx.state === 'suspended') await this.ctx.resume();
  }
  stop() {
    const st = this.stream; this.stream = null;
    try { this.node && this.node.disconnect(); } catch (e) {}
    try { this.src && this.src.disconnect(); } catch (e) {}
    try { st && st.getTracks().forEach((t) => t.stop()); } catch (e) {}
    try { this.ctx && this.ctx.close(); } catch (e) {}
    this.node = this.src = this.ctx = null;
  }
}

/* ------------------------------------------------------------------ the controller */
export function createFollower(api) {
  const RING = 16000 * 24;
  const ring = new Float32Array(RING);
  let written = 0;                         // total samples received
  let noise = 0.004, lastVoice = -1e9, voiced = 0;
  const frames = new Float32Array(200); let fi = 0, fcount = 0;   // loudness of the last 4 seconds, 20 ms each
  let worker = null, ready = false, busy = false, runId = 0;
  let mic = null, on = false, ix = null;
  let pos = null, misses = 0, pendingJump = null, lastGood = 0, lastAnyResult = 0;
  let timer = 0;
  // mistakes: every written word that recognition matched is noted. Once the reader is two heard words
  // past a short run (1–3 words) that was never matched, with heard words on both sides, those words were
  // skipped or said wrongly. Longer runs are a deliberate move on, not a mistake.
  const HIT = new Set(); let judged = -1, maxHit = -1;
  // how many results went over a word without hearing it (heard words on both sides in the same result).
  // A word cut off at the edge of the listening window never gets here; a word the model once blended into
  // its neighbour (فبأي آلاء heard as بالاء) gets here once. A real slip is gone over in several results.
  const OVER = new Map();
  const LETTERS_RE = /^(الم|المص|الر|المر|كهيعص|طه|طسم|طس|يس|ص|حم|عسق|ق|ن)$/;   // disjoined letters are read as names
  function noteHits(r) {
    if (!r || !r.hits || !r.hits.length) return;
    for (const k of r.hits) { HIT.add(k); if (k > maxHit) maxHit = k; }
    const lo = Math.min(...r.hits), hi = Math.max(...r.hits), got = new Set(r.hits);
    for (let k = lo + 1; k < hi; k++) if (!got.has(k)) OVER.set(k, (OVER.get(k) || 0) + 1);
    if (judged < 0) judged = Math.min(...r.hits);
    judge();
  }
  function judge() {
    const limit = maxHit - 1;
    let k = judged;
    while (k < limit) {
      if (HIT.has(k) || ix.A[k] === 0) { k++; continue; }
      let e = k; while (e < limit && !HIT.has(e)) e++;
      if (e >= limit) break;                                // not closed yet: wait for more
      let after = 0; for (let t = e; t < e + 4; t++) if (HIT.has(t)) after++;
      let over = true; for (let t = k; t < e; t++) if (!((OVER.get(t) || 0) >= 2)) over = false;
      if (e - k <= 3 && after >= 2 && HIT.has(k - 1) && over) {
        for (let t = k; t < e; t++) if (!(ix.W[t] === 0 && ix.A[t] <= 2 && LETTERS_RE.test(ix.Q[t]))) api.mistake && api.mistake(ix.S[t], ix.A[t], ix.W[t]);
      }
      k = e;
    }
    judged = k;
    if (HIT.size > 600) { for (const h of HIT) if (h < judged - 40) HIT.delete(h); for (const h of OVER.keys()) if (h < judged - 40) OVER.delete(h); }
  }
  function resetHits() { HIT.clear(); OVER.clear(); judged = -1; maxHit = -1; }

  function onChunk(buf) {
    // simple voice detector: compare loudness with a slowly learned noise floor
    for (let off = 0; off < buf.length; off += 320) {
      let e = 0; const end = Math.min(buf.length, off + 320);
      for (let i = off; i < end; i++) e += buf[i] * buf[i];
      const rms = Math.sqrt(e / (end - off));
      frames[fi] = rms; fi = (fi + 1) % frames.length; fcount++;
      if (fcount % 10 === 0) {
        // background level = the quietest moments of the last few seconds (there are always gaps between words)
        let mn = Infinity; const k = Math.min(fcount, frames.length);
        for (let i = 0; i < k; i++) if (frames[i] < mn) mn = frames[i];
        noise = Math.min(Math.max(mn, 0.0005), 0.05);
      }
      if (rms > Math.max(0.005, noise * 3)) { lastVoice = performance.now(); voiced++; }
    }
    const n = buf.length, p = written % RING;
    if (p + n <= RING) ring.set(buf, p); else { ring.set(buf.subarray(0, RING - p), p); ring.set(buf.subarray(RING - p), 0); }
    written += n;
  }
  function lastSeconds(sec) {
    const n = Math.min(written, Math.round(sec * 16000));
    const out = new Float32Array(n);
    const startAbs = written - n;
    for (let i = 0; i < n; i++) out[i] = ring[(startAbs + i) % RING];
    return out;
  }

  function tracking() { return pos != null && misses < 3; }

  function tick() {
    if (!on || !ready || busy) return;
    const now = performance.now();
    if (now - lastVoice > 1400) {                         // quiet: nothing to do, keep the place
      if (pos != null) api.setFollow('paused');
      return;
    }
    const sec = tracking() ? 3 : 6;
    if (written < 16000 * 0.8) return;
    const audio = lastSeconds(sec);
    busy = true;
    worker.postMessage({ type: 'run', id: ++runId, audio, maxTokens: tracking() ? 60 : 120 }, [audio.buffer]);
  }

  function onResult(m) {
    busy = false; lastAnyResult = performance.now();
    if (!on) return;
    setTimeout(tick, 0);
    let H = (m.text || '').split(/\s+/).map(norm).filter(Boolean);
    // the model sometimes gets stuck repeating a word on unclear audio: keep at most two in a row
    H = H.filter((w, i) => !(i >= 2 && w === H[i - 1] && w === H[i - 2]));
    H = dropRepeat(H);
    if (!H.length) { misses++; status(); return; }
    let placed = false;
    // confirmed = the place came from recognition a moment ago (not just the āyah on screen at the start).
    // While confirmed, similar āyāt further on (83:7 / 83:18, ...) must clearly beat "still here, with a
    // mistake" before the place moves there, and a jump has to be heard twice.
    const confirmed = pos != null && lastGood > 0 && performance.now() - lastGood < 9000;
    const nearR = pos != null ? align(ix, H, pos - 8, pos + Math.max(26, H.length * 2 + 10)) : null;
    const nearOK = nearR && nearR.matched >= 2;
    const farJump = (r) => pos != null && Math.abs(r.estimate - pos) > 12 && !(nearOK && Math.abs(r.estimate - nearR.estimate) <= 6);
    const beatsNear = (r) => !nearOK || r.score >= nearR.score + 1.3;
    if (pos != null) {
      let r = align(ix, H, pos - 30, pos + 160);
      if (r && farJump(r) && !beatsNear(r)) r = nearR;
      if (r) {
        const ahead = r.estimate - pos;
        // the further from the last place, the more of the heard words must agree
        const need = ahead < -4 ? 3 : ahead > 40 ? 2.6 + (ahead - 40) * 0.01 : 1.4;
        if (ahead < 0 && ahead >= -4 && r.matched >= 2) { placed = true; noteHits(r); }        // a word or two behind: keep the highlight still
        else if (r.matched >= 2 && r.score >= need && (ahead <= 40 || r.matched >= 3)) { setPos(r.estimate, lead(r)); placed = true; noteHits(r); }
        else if (r.matched >= 1 && r.score >= 0.75 && ahead >= -2 && ahead <= 8) { setPos(r.estimate, lead(r)); placed = true; noteHits(r); }   // one clear word right where expected
      }
    }
    // not where we were: look at the words on screen first (that is where the reader is looking), which
    // finds a start part-way into an āyah, or a new place on the page, from the first few words
    if (!placed && api.visibleRange) {
      const vr = api.visibleRange();
      if (vr) {
        const lo = ix.at(vr[0][0], vr[0][1], 0), hi0 = ix.at(vr[1][0], vr[1][1], 0);
        if (lo != null && hi0 != null) {
          const r = align(ix, H, lo - 6, hi0 + 50);
          if (r && r.matched >= 2 && r.score >= 1.5) {
            if (!confirmed || !farJump(r)) { setPos(r.estimate, lead(r)); placed = true; pendingJump = null; noteHits(r); }
            else if (r.matched >= 3 && beatsNear(r)) {
              const strong = r.matched >= 5 && r.score >= 5;
              if (strong || (pendingJump != null && Math.abs(pendingJump - r.estimate) < 14)) { setPos(r.estimate, lead(r)); placed = true; pendingJump = null; noteHits(r); }
              else pendingJump = r.estimate;
            }
          }
        }
      }
    }
    if (!placed && H.length >= 3) {
      const g = search(ix, H, pos);
      if (g && !g.ambiguous && g.matched >= 3 && g.score >= Math.max(2.4, 0.45 * H.length) && (!confirmed || !farJump(g) || beatsNear(g))) {
        const strong = g.matched >= 4 && g.score >= 4.5;
        if (pos == null || misses >= 3 || strong || (pendingJump != null && Math.abs(pendingJump - g.estimate) < 30)) {
          setPos(g.estimate, lead(g)); placed = true; pendingJump = null; noteHits(g);
        } else pendingJump = g.estimate;
      }
    }
    if (placed) { misses = 0; lastGood = performance.now(); } else misses++;
    status();
  }

  function status() {
    if (!on) return api.setFollow('off');
    if (!ready) return;
    api.setFollow(pos == null || misses >= 3 ? 'searching' : 'following', pos == null ? null : { s: ix.S[pos], a: ix.A[pos] });
  }

  // a whole last word means it has been said: show the word being said now (the next one), as the
  // result always arrives a moment after the audio
  function lead(r) { return r.endI === r.heard && r.lastSim >= 0.85 ? 1 : 0; }
  let shown = -1;
  async function setPos(p, ahead) {
    p = Math.max(0, Math.min(ix.N - 1, p));
    if (pos != null && (p < pos - 6 || p > pos + 40)) resetHits();
    pos = p;
    const d = Math.min(ix.N - 1, p + (ahead || 0));
    if (api.reveal) api.reveal(ix.S[p], ix.A[p], ix.W[p]);
    if (d === shown) return;
    shown = d;
    await api.showWord(ix.S[d], ix.A[d], ix.W[d]);
  }

  function ensureModel() {
    if (!worker) {
      worker = new Worker(new URL('./listen-worker.js', import.meta.url), { type: 'module' });
      worker.onmessage = (e) => {
        const m = e.data;
        if (m.type === 'progress') { if (on && !ready) api.setFollow('loading', { loaded: m.loaded, total: m.total }); }
        else if (m.type === 'ready') { ready = true; api.modelReady && api.modelReady(m); api.debug && api.debug('model', m); if (on) status(); }
        else if (m.type === 'error') { if (on) { api.toast('The recitation model could not load. Check the connection and try again.', 4000); stop(); } worker = null; ready = false; }
        else if (m.type === 'result') { api.debug && api.debug('heard', m); onResult(m); }
      };
      worker.postMessage({ type: 'load' });
    }
    if (!ixP) ixP = fetch(api.base + 'data/words.json').then((r) => r.json()).then((w) => { ix = new Index(w, api.surahs()); return ix; }).catch((e) => { ixP = null; throw e; });
    return ixP;
  }
  let ixP = null;

  async function openMic() {
    const m = new Mic(onChunk, micLost);
    mic = m;
    await m.start(api.micId && api.micId());
    if (mic !== m) { m.stop(); return; }                  // stopped while the microphone was opening
    api.micChanged && api.micChanged(m.label, m.deviceId);
  }
  async function micLost() {
    if (!on) return;
    try { mic && mic.stop(); } catch (e) {}
    try { await openMic(); api.toast('Microphone changed to ' + (mic.label || 'another microphone'), 2500); }
    catch (e) { api.toast('The microphone was disconnected', 3000); stop(); }
  }

  async function start(opts) {
    if (on) return;
    on = true;
    api.setFollow(ready ? 'searching' : 'starting');
    const modelP = ensureModel();                          // the model and word list load while the microphone opens
    try {
      if (!(opts && opts.noMic)) await openMic();           // noMic: tests feed audio themselves
    } catch (e) {
      if (!on) return;                                     // stopped meanwhile: nothing to report
      on = false; mic = null;
      api.setFollow('off');
      api.toast(e && e.name === 'NotAllowedError' ? 'Microphone access was not allowed' : e && e.name === 'TimeoutError' ? 'The microphone did not respond. Choose another in Aa → Microphone.' : 'Could not start the microphone', 3500);
      return;
    }
    if (!ready) api.setFollow('loading', null);
    const here = opts && opts.at ? opts.at : api.currentPlace();   // at: start from a given āyah (listen-then-recite)
    try { await modelP; } catch (e) { api.toast('Could not load the word list. Check the connection.', 3000); stop(); return; }
    if (!on) return;
    if (here) { const p = ix.at(here.s, here.a, 0); if (p != null) pos = p; }
    misses = pos == null ? 3 : 0;
    if (ready) status();
    clearInterval(timer);
    timer = setInterval(tick, 40);
  }

  async function switchMic() { if (on && mic) { try { mic.stop(); } catch (e) {} try { await openMic(); } catch (e) { api.toast('Could not use that microphone', 3000); stop(); } } }

  function stop() {
    on = false; clearInterval(timer);
    if (mic) mic.stop(); mic = null;
    busy = false; written = 0; resetHits();
    api.clearWord(); shown = -1;
    api.setFollow('off');
  }

  return {
    start, stop, switchMic,
    prewarm() { ensureModel().catch(() => {}); },
    toggle() { return on ? stop() : start(); },
    get on() { return on; },
    // for tests: feed audio instead of the microphone
    _feed(buf) { onChunk(buf); },
    _hear(text) { busy = true; onResult({ text }); },
    _state() { return { pos, misses, ready, busy, written, place: pos == null ? null : [ix.S[pos], ix.A[pos], ix.W[pos]] }; }
  };
}
