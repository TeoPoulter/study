// Hands-free revision companion: recognition maths and the recitation tracker.
// No DOM here, so the same code runs in the page, in the worker and in the Node tests.

export const SR = 16000, FPS = 25, HOP = 640;      // model output: 25 frames a second, 640 samples each
const LETTERS = 'بتثجحخدذرزسشصضطظعغفقكلمنهوي';
export const C = LETTERS.length + 2;               // 0 blank (also marks, alef, hamza), 1 space, then letters
const CLS = {}; [...LETTERS].forEach((c, i) => { CLS[c] = i + 2; });
CLS['ى'] = CLS['ي']; CLS['ئ'] = CLS['ي']; CLS['ؤ'] = CLS['و']; CLS['ة'] = CLS['ه'];
export const classOf = (ch) => ch === ' ' ? 1 : (CLS[ch] || 0);
export const skeleton = (w) => { let o = ''; for (const ch of w) { const k = CLS[ch]; if (k) o += LETTERS[k - 2]; } return o; };

/* ---------------- log-mel features, as the model's NeMo front end computes them ---------------- */
const NFFT = 512, WIN = 400, STEP = 160, NMEL = 80, NBIN = 257;
const hann = new Float32Array(NFFT);
for (let i = 0; i < WIN; i++) hann[i + 56] = 0.5 - 0.5 * Math.cos(2 * Math.PI * i / (WIN - 1));
const cosT = new Float64Array(NFFT / 2), sinT = new Float64Array(NFFT / 2), rev = new Uint16Array(NFFT);
for (let i = 0; i < NFFT / 2; i++) { cosT[i] = Math.cos(2 * Math.PI * i / NFFT); sinT[i] = Math.sin(2 * Math.PI * i / NFFT); }
for (let i = 0; i < NFFT; i++) { let r = 0; for (let b = 0; b < 9; b++) r |= ((i >> b) & 1) << (8 - b); rev[i] = r; }
function fftPower(re, im, out) {
  for (let size = 2; size <= NFFT; size <<= 1) {
    const half = size >> 1, stepT = NFFT / size;
    for (let s = 0; s < NFFT; s += size) for (let k = 0; k < half; k++) {
      const c = cosT[k * stepT], sn = sinT[k * stepT], a = s + k, b = a + half;
      const tr = re[b] * c + im[b] * sn, ti = im[b] * c - re[b] * sn;
      re[b] = re[a] - tr; im[b] = im[a] - ti; re[a] += tr; im[a] += ti;
    }
  }
  for (let i = 0; i < NBIN; i++) out[i] = re[i] * re[i] + im[i] * im[i];
}
// samples: Float32Array at 16 kHz. fb: Float32Array(80*257). Returns {data: Float32Array(80*frames), frames}
export function melFeatures(samples, fb) {
  const n = samples.length, frames = 1 + Math.floor(n / STEP);
  const x = new Float32Array(n + NFFT);
  if (n) x[256] = samples[0];
  for (let i = 1; i < n; i++) x[256 + i] = samples[i] - 0.97 * samples[i - 1];
  const out = new Float32Array(NMEL * frames), re = new Float64Array(NFFT), im = new Float64Array(NFFT), pw = new Float64Array(NBIN);
  for (let f = 0; f < frames; f++) {
    const off = f * STEP;
    for (let i = 0; i < NFFT; i++) { re[rev[i]] = x[off + i] * hann[i]; im[rev[i]] = 0; }
    fftPower(re, im, pw);
    for (let m = 0; m < NMEL; m++) {
      let s = 0; const row = m * NBIN;
      for (let b = 0; b < NBIN; b++) { const w = fb[row + b]; if (w) s += w * pw[b]; }
      out[m * frames + f] = Math.log(s + 5.960464477539063e-8);
    }
  }
  for (let m = 0; m < NMEL; m++) {
    let mean = 0; const row = m * frames;
    for (let f = 0; f < frames; f++) mean += out[row + f];
    mean /= frames; let v = 0;
    for (let f = 0; f < frames; f++) { const d = out[row + f] - mean; v += d * d; }
    const sd = Math.sqrt(v / Math.max(1, frames - 1)) + 1e-5;
    for (let f = 0; f < frames; f++) out[row + f] = (out[row + f] - mean) / sd;
  }
  return { data: out, frames };
}

// Model log-probabilities [T, 63] -> log-probabilities over our letter classes [T, C]
export function reduceLogProbs(lp, T, vocab) {
  const V = vocab.length + 1, map = new Uint8Array(V);
  for (let i = 0; i < vocab.length; i++) map[i] = classOf(vocab[i]);
  const R = new Float32Array(T * C), acc = new Float64Array(C);
  for (let t = 0; t < T; t++) {
    acc.fill(0);
    for (let v = 0; v < V; v++) acc[map[v]] += Math.exp(lp[t * V + v]);
    for (let c = 0; c < C; c++) R[t * C + c] = Math.log(acc[c] + 1e-10);
  }
  return R;
}

/* ---------------- decoding ---------------- */
// Plain reading of what was said: [{w, a, b}] (letters, first and last frame)
export function greedyWords(R, T, from = 0) {
  const out = []; let cur = '', a = 0, b = 0, prev = -1;
  for (let t = from; t < T; t++) {
    let k = 0, best = -Infinity;
    for (let c = 0; c < C; c++) { const v = R[t * C + c]; if (v > best) { best = v; k = c; } }
    if (k === 1) { if (cur) { out.push({ w: cur, a, b }); cur = ''; } }
    else if (k > 1) { if (k !== prev) { if (!cur) a = t; cur += LETTERS[k - 2]; } b = t; }
    prev = k;
  }
  if (cur) out.push({ w: cur, a, b });
  return out;
}

// How well does the audio fit these expected words? Viterbi alignment to a prefix of them.
// Returns one entry per word reached: {a, b, gap}: frames, and how much worse the expected word scores
// than whatever fits best there (0 means it was said; large means something else was said).
export function forceAlign(R, T, words, from = 0) {
  const seq = [], wid = [];
  words.forEach((w, wi) => { if (wi) { seq.push(1); wid.push(wi); } for (const ch of w) { seq.push(CLS[ch]); wid.push(wi); } });
  const S = 2 * seq.length + 1, n = T - from;
  if (n <= 0 || !seq.length) return [];
  const lab = new Uint8Array(S); for (let i = 0; i < seq.length; i++) lab[2 * i + 1] = seq[i];
  let D = new Float64Array(S).fill(-1e9), E = new Float64Array(S);
  const BP = new Uint8Array(n * S);
  D[0] = R[from * C]; D[1] = R[from * C + lab[1]];
  for (let t = 1; t < n; t++) {
    const row = (from + t) * C, bp = t * S;
    for (let s = 0; s < S; s++) {
      let best = D[s], k = 0;
      if (s > 0 && D[s - 1] > best) { best = D[s - 1]; k = 1; }
      if (s > 1 && (s & 1) && lab[s] !== lab[s - 2] && D[s - 2] > best) { best = D[s - 2]; k = 2; }
      E[s] = best + R[row + lab[s]]; BP[bp + s] = k;
    }
    const tmp = D; D = E; E = tmp;
  }
  let s = 0, best = -Infinity;
  for (let i = 0; i < S; i++) if (D[i] > best) { best = D[i]; s = i; }
  const path = new Int32Array(n);
  for (let t = n - 1; t >= 0; t--) { path[t] = s; s -= BP[t * S + s]; }
  const res = []; let prevEnd = -1;
  const lastState = path[n - 1], reached = lastState > 0 ? wid[(lastState - 1) >> 1] : -1;
  for (let wi = 0; wi <= reached; wi++) {
    let a = -1, b = -1;
    for (let t = prevEnd + 1; t < n; t++) {
      const st = path[t];
      if (st & 1) { const w = wid[st >> 1], isSpace = lab[st] === 1; if (w === wi && !isSpace) { if (a < 0) a = t; b = t; } else if (w > wi) break; }
    }
    if (a < 0) break;
    let gap = 0, said = 0, prevK = -1;                // said: letters heard across this word and the gap before it
    for (let t = (wi ? prevEnd + 1 : a); t <= b; t++) {
      const row = (from + t) * C; let mx = -Infinity, k = 0;
      for (let c = 0; c < C; c++) if (R[row + c] > mx) { mx = R[row + c]; k = c; }
      gap += mx - R[row + lab[path[t]]];
      if (k > 1 && k !== prevK) said++;
      prevK = k;
    }
    res.push({ a: from + a, b: from + b, gap, extra: said - words[wi].length });
    prevEnd = b;
  }
  return res;
}

export function lev(a, b) {
  if (a === b) return 0;
  let p = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const c = [i];
    for (let j = 1; j <= b.length; j++) c[j] = Math.min(p[j] + 1, c[j - 1] + 1, p[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    p = c;
  }
  return p[b.length];
}

/* ---------------- the Qur'an as one list of words ---------------- */
// wordsJson: 114 arrays of normalised ayah strings (quran-reader/data/words.json)
export function buildQuran(wordsJson) {
  const W = [], surah = [], ayah = [], wi = [], ayahStart = [], surahStart = [];
  wordsJson.forEach((ay, s) => {
    surahStart.push(W.length);
    ay.forEach((text, a) => {
      let k = 0; ayahStart.push(W.length);
      for (const w of text.split(' ')) { const sk = skeleton(w); if (!sk) continue; W.push(sk); surah.push(s + 1); ayah.push(a + 1); wi.push(k++); }
    });
  });
  surahStart.push(W.length);
  return { W, surah, ayah, wi, surahStart, isAyahStart: new Set(ayahStart) };
}
export const BASMALA = ['بسم', 'لله', 'لرحمن', 'لرحيم'];

/* ---------------- the tracker ---------------- */
export const DEFAULTS = {
  TH: 10,            // a word whose gap reaches this was not said as written
  LAG: 0.25,         // seconds a word must be behind the live edge before it is judged
  HOLD: 0.3,         // seconds a verdict must stay the same before acting on it
  MAXWIN: 12,        // seconds of speech kept at most
};

export class Session {
  // q: buildQuran(); infer: async (Float32Array samples) => ({R, T}); range: [firstWord, endWord) memorised
  constructor(q, infer, range, commands = false, opts = {}) {
    this.q = q; this.infer = infer; this.range = range || [0, q.W.length]; this.o = { ...DEFAULTS, ...opts };
    this.buf = new Float32Array(SR * 30); this.len = 0;   // speech kept so far (silences squeezed out)
    this.marks = [];                               // sample offsets in buf where a real pause happened
    this.mode = 'search'; this.base = 0; this.pos = -1; this.insert = null;
    this.bad = null; this.clock = 0;               // seconds of audio pushed in total
    this.vad = { level: 0, floor: 1e-4, hang: 0, sil: 0, speaking: false, pre: new Float32Array(0) };
    this.strikes = 0; this.paused = false; this.lastSpeech = 0; this.fresh = 0;
    this.safe = -1; this.wantCommands = !!commands; this.hold = null; this.checked = null; this.epoch = 0; this.startedFresh = true;
  }
  /* audio in: keeps speech, drops silence (a pause leaves a mark so a new utterance can be recognised) */
  push(x) {
    this.clock += x.length / SR;
    if (this.paused) return;
    const F = 320, v = this.vad;
    let all = x;
    if (v.pre.length) { all = new Float32Array(v.pre.length + x.length); all.set(v.pre); all.set(x, v.pre.length); }
    let i = 0;
    for (; i + F <= all.length; i += F) {
      let e = 0; for (let k = 0; k < F; k++) e += all[i + k] * all[i + k];
      e = Math.sqrt(e / F);
      v.floor = e < v.floor ? e : Math.min(v.floor * 1.003 + 1e-7, 0.05);
      const loud = e > Math.max(v.floor * 3.2, 0.0035);
      if (loud) { v.level = v.level ? v.level * 0.995 + e * 0.005 : e; v.hang = 18; if (v.sil >= 35 && this.len) { this.marks.push(this.len); this.markSeq = (this.markSeq || 0) + 1; } v.sil = 0; v.speaking = true; this.lastSpeech = this.clock; }
      else { v.sil++; if (v.hang > 0) v.hang--; else v.speaking = false; }
      if (loud || v.hang > 0) this._append(all.subarray(i, i + F));
    }
    v.pre = all.slice(i);
  }
  _append(fr) {
    if (this.len + fr.length > this.buf.length) this._drop(this.len + fr.length - this.buf.length + SR);
    this.buf.set(fr, this.len); this.len += fr.length; this.fresh += fr.length;
  }
  _drop(n) {                                        // forget the oldest n samples
    n = Math.min(n, this.len); this.cache = null; if (n) this.startedFresh = false; this.buf.copyWithin(0, n, this.len); this.len -= n;
    this.marks = this.marks.map((m) => m - n).filter((m) => m > 0);
  }
  _overflow() {                                     // too much audio held: let go of the oldest, on a word boundary
    const need = this.len - (this.o.MAXWIN - 3) * SR; let cut = null;
    if (this.mode === 'track' && this.lastAl) for (const w of this.lastAl) if (w.g >= 0 && w.a * HOP >= need) { cut = w; break; }
    if (cut) { this._drop(Math.max(0, cut.a - 3) * HOP); this.base = cut.g; }
    else { this._drop(this.len - 2 * SR); if (this.mode === 'track' && this.pos > this.base) this.base = this.pos; }
    this.lastAl = undefined; this.bad = null;
  }
  get silentFor() { return this.clock - this.lastSpeech; }
  expected(n) {                                     // [{w, g}] g = index in the Qur'an, or -1 for a basmala
    const out = []; let g = this.base;
    if (this.insert && this.insert.at < g) this.insert = null;
    while (out.length < n && g < this.q.W.length) {
      if (this.insert && this.insert.at === g && !this.insert.done) { for (const w of BASMALA) out.push({ w, g: -1 }); this.insert.done = true; }
      out.push({ w: this.q.W[g], g }); g++;
    }
    if (this.insert) this.insert.done = false;
    return out;
  }
  locate(words) {                                   // where in the memorised range do these words come from?
    // after a while with no match in the chosen range, look in the whole Qur'an (recited something else)
    const wide = this.searchAll && (this.range[0] > 0 || this.range[1] < this.q.W.length);
    const key = wide ? 'triAll' : 'tri';
    if (!this[key]) {
      const m = new Map(), W = this.q.W, [a, b] = wide ? [0, W.length] : this.range;
      for (let i = a; i + 2 < b; i++) { const k = W[i] + ' ' + W[i + 1] + ' ' + W[i + 2]; (m.get(k) || m.set(k, []).get(k)).push(i); }
      this[key] = m;
    }
    const tri = this[key];
    const votes = new Map();
    for (let i = 0; i + 2 < words.length; i++) {
      for (const p of tri.get(words[i].w + ' ' + words[i + 1].w + ' ' + words[i + 2].w) || []) {
        const off = p - i, v = votes.get(off) || { n: 0, first: i }; v.n++; votes.set(off, v);
      }
    }
    let best = null, rivals = 0;                    // a phrase found in several places is not an answer yet
    for (const [off, v] of votes) {
      if (!best || v.n > best.n) { best = { off, ...v }; rivals = 0; }
      else if (v.n === best.n) rivals++;
    }
    if (best && rivals && this.pos >= 0) {          // prefer the place just ahead of where we were
      let near = null;
      for (const [off, v] of votes) if (v.n === best.n) { const d = off + v.first - this.pos; if (d >= -40 && d < 400 && (!near || d < near.d)) near = { off, ...v, d }; }
      if (near) return near;
    }
    return best && !rivals ? best : null;           // {off, n, first}: words[first] is Qur'an word off+first
  }
  // Do the words around a and around b share a phrase of three or more words? (mutashabihat)
  similar(a, b) {
    const W = this.q.W, key = (i) => W[i] + ' ' + W[i + 1] + ' ' + W[i + 2], seen = new Set();
    for (let i = Math.max(0, a - 6); i < Math.min(W.length - 2, a + 30); i++) seen.add(key(i));
    for (let i = Math.max(0, b - 6); i < Math.min(W.length - 2, b + 30); i++) if (seen.has(key(i))) return true;
    return false;
  }
  /* one look at the audio. Returns events: located, progress, back, utterance, mistake */
  async cycle() {
    const ev = [];
    if (this.paused || this.len < SR * 0.6) return ev;
    const quiet = Math.min(this.silentFor, 2);
    // new audio, or a pause that lets the last words settle (the audio is the same, so the result is reused)
    if (this.fresh < SR * 0.12 && !(quiet >= 0.2 && quiet < 1.6 && this.clock - (this.lastCycle || 0) >= 0.2)) return ev;
    this.fresh = 0; this.lastCycle = this.clock;
    if (this.len > this.o.MAXWIN * SR) this._overflow();
    const lenAt = this.len; let R, T;
    if (this.cache && this.cache.len === lenAt) { R = this.cache.R; T = this.cache.T; this.cache.quiet = quiet; }
    else { ({ R, T } = await this.infer(this.buf.slice(0, lenAt))); this.cache = { len: lenAt, R, T, quiet }; if (this.len < lenAt) this.cache = null; }
    if (this.paused || T < 8) return ev;
    const now = T / FPS + quiet;
    // in road noise, be slower to call something a mistake: the bar rises as the recitation gets closer to the noise
    const snr = this.vad.level > 0 ? 20 * Math.log10(this.vad.level / Math.max(this.vad.floor, 1e-5)) : 30;
    const o = { ...this.o, TH: this.o.TH * Math.min(1.6, Math.max(1, 1 + (22 - snr) / 20)) };
    this.snr = snr;

    // A short utterance on its own (a pause before it, a pause after it) may be a spoken command in English.
    // Hand it out to be checked; until the answer comes back, nothing in it is judged as recitation.
    const mark = this.marks.length ? this.marks[this.marks.length - 1] : (this.mode === 'search' || this.startedFresh ? 0 : -1);
    const uttDur = mark >= 0 ? (lenAt - mark) / SR : 99;
    if (this.wantCommands && mark >= 0 && uttDur >= 0.3 && uttDur <= 2.9 && this.silentFor >= 0.55 && this.checked !== this.uttId(mark)) {
      this.checked = this.uttId(mark); this.hold = this.checked;
      ev.push({ type: 'utterance', token: this.checked, samples: this.buf.slice(mark, lenAt) });
    }

    if (this.mode === 'search') {
      const g = greedyWords(R, T);
      let found = g.length >= 4 ? this.locate(g) : null;
      let hit = found && found.n >= 2 ? found : null;   // at least four words in a row agree: a short phrase can belong to a similar verse
      if (!hit && g.length >= 6 && (this.range[0] > 0 || this.range[1] < this.q.W.length)) {
        // recited something outside the chosen range: follow it if five words in a row agree elsewhere
        this.searchAll = true; found = this.locate(g); this.searchAll = false;
        hit = found && found.n >= 3 ? found : null;
      }
      // drifting into a similar passage soon after being corrected is a mistake, not a new starting point
      if (hit && this.anchor && this.clock - this.anchor.t < 45) {
        const at = hit.off + hit.first;
        if (Math.abs(at - this.anchor.i) > 40 && !this.q.isAyahStart.has(at) && this.similar(at, this.anchor.i)) {
          this.paused = true; this.bad = null; this.mode = 'track'; this.base = this.anchor.i; this.pos = this.anchor.i;
          ev.push({ type: 'mistake', index: this.anchor.i, heard: g.slice(hit.first, hit.first + 3).map((x) => x.w).join(' '), drift: at });
          return ev;
        }
      }
      if (hit) {
        this.anchor = null;
        const cut = g[hit.first].a; this._drop(Math.max(0, cut - 3) * HOP);
        this.base = hit.off + hit.first; this.mode = 'track'; this.pos = this.base; this.bad = null; this.strikes = 0; this.fresh = SR;
        ev.push({ type: 'located', index: this.base });
      } else if (now > 9) this._drop(4 * SR);
      return ev;
    }

    const exp = this.expected(Math.min(70, Math.ceil(now * 4) + 10));
    const al = forceAlign(R, T, exp.map((e) => e.w));
    let confirmed = 0, bad = -1, open = true;
    for (let i = 0; i < al.length; i++) {
      // a word is finished once the next one has begun, or a pause has followed it
      const done = i < al.length - 1 ? (al[i + 1].b - al[i + 1].a >= 2 || i < al.length - 2) : (quiet >= 0.3 && al[i].b / FPS <= now - o.LAG);
      // already-confirmed words kept as run-up are never judged again; second case: an extra word slipped in
      const wrong = !(exp[i].g >= 0 && exp[i].g < this.safe) && (al[i].gap >= o.TH || (al[i].gap >= 2.5 && al[i].extra >= 2));
      if (!wrong) { if (done && open) confirmed = i + 1; else open = false; }
      else { if (done || al[i].b / FPS <= now - o.LAG || al[i].gap >= o.TH * 2.5) bad = i; break; }
    }
    if (bad < 0) {
      this.bad = null;
      if (confirmed) {
        const g = exp[confirmed - 1].g;
        if (g >= 0 && g + 1 > this.pos) { this.pos = g + 1; this.strikes = 0; this.flex = 0; ev.push({ type: 'progress', index: this.pos }); }
        if (confirmed >= 5 && now > 5) {             // forget what is safely behind us, keeping two words of run-up
          // cut a little before the first letter of a confirmed word, never inside the word after it
          const k = confirmed - 3;
          if (k >= 0 && exp[k].g >= 0) { this._drop(Math.min(lenAt, Math.max(0, al[k].a - 3) * HOP)); this.base = exp[k].g; this.safe = exp[confirmed - 1].g + 1; if (this.insert && this.insert.at < this.base) this.insert = null; this.lastAl = null; }
        }
      }
      if (this.lastAl !== null) this.lastAl = al.map((x, i) => ({ a: x.a, g: exp[i].g }));
      else this.lastAl = undefined;
      return ev;
    }
    // something other than the expected word. If that word on its own fits what was said (it was only stretched
    // over the wrong word after it), the slip is the next word.
    if (bad + 1 < exp.length) {
      const sub = forceAlign(R, T, exp.slice(0, bad + 1).map((e) => e.w));
      const last = sub[bad];
      if (sub.length === bad + 1 && last.gap < o.TH * 0.6 && Math.abs(last.extra) < 2) bad += 1;
    }
    const gi = exp[bad].g, key = gi + ':' + (exp[bad].g < 0 ? bad : '');
    if (!this.bad || this.bad.key !== key) { this.bad = { key, since: this.clock }; return ev; }
    if (this.clock - this.bad.since < o.HOLD) return ev;
    const startF = Math.max(0, (bad ? al[bad - 1].b + 1 : al[bad].a) - 1), heardFor = now - startF / FPS;
    if (heardFor < 0.7 && this.vad.speaking) return ev;
    // the first thing said after a pause might be a command: wait until it is clearly recitation, or checked
    if (this.wantCommands && mark >= 0 && al[bad].a * HOP >= mark - 4 * HOP && (bad === 0 || al[bad - 1].b * HOP < mark + 2 * HOP)) {
      if (this.hold) return ev;
      if (uttDur <= 2.9 && this.checked !== this.uttId(mark)) return ev;
    }

    // 1. a basmala before a new surah
    const target = gi >= 0 ? gi : this.base;
    if (gi >= 0 && this.q.surahStart.includes(gi) && !(this.insert && this.insert.at === gi)) {
      const alt = forceAlign(R, T, [...BASMALA, this.q.W[gi]], startF);
      if (alt.length >= 2 && alt.slice(0, Math.min(alt.length, 4)).every((x) => x.gap < o.TH)) { this.insert = { at: gi }; this.bad = null; return ev; }
    }
    // 2. just after a correction or a prompt: carrying on from anywhere within the words that were played is fine
    const cands = [];
    if (this.flex && target < this.flex) for (let c = target + 1; c <= this.flex && c < this.q.W.length; c++) cands.push(c);
    // 3. went back a little and is repeating (never a mistake)
    const sStart = this.q.surahStart[this.q.surah[target] - 1];        // going back stays inside the surah
    for (let k = 1; k <= 14; k++) if (target - k >= Math.max(this.range[0], sStart)) cands.push(target - k);
    let maybeBack = false;
    // a repeat may begin with the tail of the word before it: also try starting at each of the first words heard
    const onsets = [startF];
    for (const g of greedyWords(R, T, startF).slice(0, 3)) { const a = Math.max(startF, g.a - 2); if (!onsets.includes(a)) onsets.push(a); }
    for (const c of cands) for (const from of onsets) {
      const alt = forceAlign(R, T, this.q.W.slice(c, c + 8), from);
      // two whole words match so far, but a third is needed to be sure: wait for it while it is being said
      let whole = 0; while (whole < alt.length && alt[whole].gap < o.TH * 0.6 && Math.abs(alt[whole].extra) < 2) whole++;
      if (whole >= 2 && whole < 3 && this.vad.speaking && (alt.length === whole || (alt[whole].gap < o.TH && alt[whole].extra < -1))) maybeBack = true;
      const need = 3, letters = this.q.W.slice(c, c + need).join('').length;
      if (alt.length >= need && letters >= 6 && alt.slice(0, need).every((x) => x.gap < o.TH * 0.6 && Math.abs(x.extra) < 2)) {
        this._drop(Math.min(lenAt, startF * HOP)); this.base = c; this.pos = c; this.safe = -1; this.insert = null; this.bad = null; this.fresh = SR;
        ev.push({ type: c > target ? 'progress' : 'back', index: c }); return ev;
      }
    }
    if (maybeBack && heardFor < 6) return ev;
    // 4. already corrected here once and still somewhere else: if that is clearly another place, follow it
    const said = greedyWords(R, T, startF);
    if (this.strikes >= 1 && said.length >= 4) {
      const hit = this.locate(said);
      const at = hit ? hit.off + hit.first : -1;
      if (hit && hit.n >= 2 && at !== target && (this.q.isAyahStart.has(at) || Math.abs(at - target) <= 40 || !this.similar(at, target))) {
        this._drop(Math.min(lenAt, Math.max(0, said[hit.first].a - 2) * HOP)); this.base = hit.off + hit.first; this.pos = this.base; this.safe = -1; this.insert = null; this.bad = null; this.strikes = 0; this.fresh = SR;
        ev.push({ type: 'located', index: this.base }); return ev;
      }
    }
    // 5. a mistake
    const heard = said.slice(0, 3).map((x) => x.w).join(' ');
    this.paused = true; this.bad = null; this.strikes++;
    ev.push({ type: 'mistake', index: target, heard, late: heardFor });
    return ev;
  }
  uttId(mark) { return (mark > 0 ? 'm' + this.markSeq : 'start') + ':' + this.epoch; }
  /* asked for help: also count words already said but not yet confirmed (e.g. the last word of an āyah just finished) */
  async settle() {
    if (this.mode !== 'track' || this.len < SR * 0.3) return this.pos;
    let R, T;                                            // look at everything heard up to this moment
    if (this.cache && this.cache.len === this.len) ({ R, T } = this.cache);
    else { const lenAt = this.len; ({ R, T } = await this.infer(this.buf.slice(0, lenAt))); if (this.len !== lenAt) return this.pos; }
    const exp = this.expected(40), al = forceAlign(R, T, exp.map((e) => e.w));
    let k = 0;
    while (k < al.length && al[k].gap < this.o.TH && al[k].extra > -2) k++;
    for (let m = k - 1; m >= 0; m--) if (exp[m].g >= 0) { if (exp[m].g + 1 > this.pos) this.pos = exp[m].g + 1; break; }
    return this.pos;
  }
  /* the answer for an 'utterance' event: name of the command, or null if it was not one */
  commandResult(token, name) {
    if (this.hold === token) this.hold = null;
    if (name && this.checked === token) { const m = this.marks.length ? this.marks.pop() : 0; this.len = Math.min(this.len, m); this.cache = null; this.bad = null; this.lastAl = undefined; }
  }
  /* after the correction has been played: carry on from the corrected word */
  resume(index, research = false, upto = -1) {
    this.len = 0; this.marks = []; this.fresh = 0; this.bad = null; this.insert = null; this.paused = false; this.cache = null; this.lastAl = undefined; this.hold = null; this.epoch++; this.startedFresh = true;
    this.vad.sil = 0; this.vad.hang = 0; this.vad.pre = new Float32Array(0);
    // right after a correction or prompt, carrying on from anywhere a little ahead is accepted without a fuss
    this.safe = -1; this.flex = Math.min(this.q.W.length - 1, Math.max(upto + 1, index + 20));
    if (research || this.strikes >= 3) { this.anchor = research ? null : { i: index, t: this.clock }; this.mode = 'search'; this.strikes = 0; this.pos = -1; } else { this.base = index; this.mode = 'track'; }
  }
  mute() { this.paused = true; }
  startAt(index) { this.base = index; this.pos = index; this.mode = 'track'; }
}
