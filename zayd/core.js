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

// The same output again for the vowels: [T, 7] = nothing, then fatha, damma, kasra and the three tanwins
export const VOWELS = 'َُِ' + 'ًٌٍ';
export function vowelLogProbs(lp, T, vocab) {
  const V = vocab.length + 1, H = new Float32Array(T * 7), map = new Int8Array(V);
  for (let v = 0; v < V; v++) { const c = vocab[v]; map[v] = c === undefined ? 0 : classOf(c) ? -1 : VOWELS.indexOf(c) + 1; }
  const acc = new Float64Array(7);
  for (let t = 0; t < T; t++) { acc.fill(0); for (let v = 0; v < V; v++) if (map[v] >= 0) acc[map[v]] += Math.exp(lp[t * V + v]); for (let c = 0; c < 7; c++) H[t * 7 + c] = Math.log(acc[c] + 1e-10); }
  return H;
}
// "Aʿūdhu billāhi mina sh-shayṭāni r-rajīm", in any of its usual lengths, however softly it begins. words: what was
// heard, letters only. Returns {end: last frame of it}, {end: -1} while it may still be being said, or null.
const REFUGE = ['عوذبللهمنلشيطنلرجيم', 'عوذبللهلسميعلعليممنلشيطنلرجيم', 'ستعيذبللهمنلشيطنلرجيم'], AFTERIT = 'منهمزهونفخهونفثه';
const starts = (s, P, lost, extra) => { for (let d = 0; d <= extra; d++) for (let k = 0; k <= lost; k++) { const t = s.slice(d); if (t.length < 4) continue; let e = 99; for (const l of [-1, 0, 1]) e = Math.min(e, lev(t, P.slice(k, k + t.length + l))); if (e <= Math.floor(t.length * 0.26) - (t.length < 6 && (d || k > 3) ? 1 : 0)) return true; } return false; };
export function refuge(words, again = false) {
  const w = words.map((x) => x.w), all = w.join(''); if (all.length < 4) return null;
  for (let i = 1; i < w.length; i++) if (lev(w[i].replace(/^.*?(?=ل?رجيم$)/, ''), 'لرجيم') <= 1) { const b = w.slice(0, i).join(''); if (/شيط|شطن|يطن/.test(b) || starts(b, REFUGE[0], 5, 2)) return { end: words[i].b }; }
  if (w.length <= 2 && lev(w[0], 'لرجيم') <= 1) return { end: words[0].b };              // the rest of it was let go already
  if (w.length && /(?:شيطن|شطن)ل?رجي?م$/.test(all)) return { end: words[words.length - 1].b };
  if (again) { let at = -1; w.forEach((x, i) => { if (/نفث|نفس|نفخ|همز/.test(x)) at = i; }); if (at >= 0 && at < 6) return { end: words[at].b }; if (all.length <= 8 && starts(all, AFTERIT, 0, 0)) return { end: -1 }; }
  return /شيط|شطن/.test(all.slice(0, 9)) || REFUGE.some((P) => starts(all, P, 5, 2)) ? { end: -1 } : null;
}
// how well do these frames fit this word, letters and vowels together?
function fits(R, H, lo, hi, word) {
  const y = [0]; for (const ch of word) { const v = VOWELS.indexOf(ch); y.push(v >= 0 ? -1 - v : CLS[ch], 0); }
  const S = y.length, at = (t, k) => k === 0 ? Math.max(H[t * 7], R[t * C + 1]) : k < 0 ? H[t * 7 - k] : R[t * C + k], add = (a, b) => { const m = a > b ? a : b; return m < -1e8 ? m : m + Math.log1p(Math.exp(-Math.abs(a - b))); };
  let D = new Float64Array(S).fill(-1e9), E = new Float64Array(S); D[0] = at(lo, 0); if (S > 1) D[1] = at(lo, y[1]);
  for (let t = lo + 1; t < hi; t++) { for (let s = 0; s < S; s++) { let p = D[s]; if (s) p = add(p, D[s - 1]); if (s > 2 && (s & 1) && y[s] !== y[s - 2]) p = add(p, D[s - 2]); E[s] = p + at(t, y[s]); } const x = D; D = E; E = x; }
  return S > 1 ? add(D[S - 1], D[S - 2]) : D[0];
}
// a question hamza before a word leaves nothing but one more vowel, too little to judge a slip by
const noHamza = (f) => { let i = 0; while (i < f.length - 1 && isVowel(f[i]) && (isVowel(f[i + 1]) || CLS[f[i + 1]])) i++; return f.slice(i); };
// a tanwin before many letters melts into them and sounds like its plain vowel
const PAIRS = new Set(['َ' + 'ً', 'ُ' + 'ٌ', 'ِ' + 'ٍ'].flatMap((p) => [p, p[1] + p[0]]));
const isVowel = (c) => VOWELS.includes(c), bare = (f) => isVowel(f.slice(-1)) ? f.slice(0, -1) : f;
// Two words can have the same letters and differ only in their vowels. Which one was said?
// Returns {by, form}: how much better another such word of the Qur'an fits than the right one.
export function lookalike(q, g, R, H, T, al, i, stopped) {
  const right = q.full && q.full[g], forms = right && q.forms.get(q.W[g]); if (!forms || forms.length < 2 || !i || !al[i - 1]) return null;
  const space = (a, b) => { for (let t = a; t < b; t++) if (R[t * C + 1] > -0.7) return t; return -1; };
  const s0 = space(al[i - 1].b + 1, al[i].a), next = al[i + 1], s1 = space(al[i].b + 1, next ? next.a : Math.min(T, al[i].b + 12));
  // run together with a neighbour: compare the neighbours along with it
  let pre = '', post = '';
  if (s0 < 0) { if (al[i - 1].gap > 2 || al[i - 1].extra) return null; pre = q.full[g - 1]; }
  if (s1 < 0 && !stopped) { if (!next || next.b > T - 3 || next.gap > 2 || next.extra) return null; post = q.full[g + 1]; }
  const lo = pre ? Math.max(0, al[i - 1].a - 2) : Math.max(s0 + 1, al[i].a - 4), hi = post ? Math.min(T, next.b + 2) : s1 > 0 ? s1 : Math.min(T, al[i].b + 10); if (hi - lo < 2) return null;
  const score = (f) => { let v = fits(R, H, lo, hi, pre + f + post); if (stopped && !post && bare(f) !== f) v = Math.max(v, fits(R, H, lo, hi, bare(f)) - 1.5); return v; };
  const e = score(right); let by = -1e9, form = '', small = 1;
  const nr = noHamza(right);
  for (const f of forms) {
    const nf = noHamza(f), last = nf.slice(-1) + nr.slice(-1), same = bare(nf) === bare(nr);         // same: only the ending differs
    if (f === right || nf === nr || isVowel(f[0]) !== isVowel(right[0]) || (same && (nf.length !== nr.length || PAIRS.has(last))) || (stopped && same)) continue;
    // "bihi" and "bihā", "lahu" and "lahā": another person is meant, and the two are heard far apart. Right ones all scored below -4 in 919, his slip 10
    const him = same && /ه.$/.test(nf) && /ه.$/.test(nr) && last.includes('َ') && /^.?[َُِ]{2}$/.test(last);
    const v = (score(f) - e) * (him ? 1.2 : same ? 0.65 : 1); if (v > by) { by = v; form = f; small = him ? 1 : 0.55; }
  }
  if (q.W[g].length <= 2) by *= small;                                    // little words give little to go on
  return by < 500 ? { by, form } : null;                               // more than that: the right word had no room to fit at all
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
  // what was heard after the last word reached, and fits none of the expected words: the first sign of a slip
  if (res.length) {
    let gap = 0, said = '', a = -1, b = -1, prevK = -1; const end = n - EDGE, lastCh = words[res.length - 1].slice(-1);
    for (let t = prevEnd + 1; t < end; t++) {
      const row = (from + t) * C; let mx = -Infinity, k = 0;
      for (let c = 0; c < C; c++) if (R[row + c] > mx) { mx = R[row + c]; k = c; }
      if (k > 1 && k !== prevK) { const ch = LETTERS[k - 2]; if (said || ch !== lastCh) { said += ch; if (a < 0) a = t; b = t; } }
      if (a >= 0) gap += mx - R[row];
      prevK = k;
    }
    let end2 = 0; if (b >= 0) for (let t = b + 1; t < end; t++) { const row = (from + t) * C; if (R[row + 1] > -0.7) { end2 = 1; break; } }
    res.tail = { a: from + a, b: from + b, gap, said, ended: !!end2 };
  }
  return res;
}
const EDGE = 4;                                    // the newest frames change as more is heard: not trusted yet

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
// wordsJson: 114 arrays of normalised ayah strings (revise/quran/words.json)
export function buildQuran(wordsJson, vowelsJson, opts = {}) {
  const W = [], surah = [], ayah = [], wi = [], ayahStart = [], surahStart = [];
  wordsJson.forEach((ay, s) => {
    surahStart.push(W.length);
    ay.forEach((text, a) => {
      let k = 0; ayahStart.push(W.length);
      for (const w of text.split(' ')) { const sk = skeleton(w); if (!sk) continue; W.push(sk); surah.push(s + 1); ayah.push(a + 1); wi.push(k++); }
    });
  });
  surahStart.push(W.length);
  const q = { W, surah, ayah, wi, surahStart, isAyahStart: new Set(ayahStart) };
  if (vowelsJson) {
    const full = []; for (const ay of vowelsJson) for (const text of ay) for (const w of text.split(' ')) if (skeleton(w)) full.push(w);
    if (full.length === W.length) { q.full = full; q.forms = new Map(); full.forEach((f, i) => { const l = q.forms.get(W[i]); if (!l) q.forms.set(W[i], [f]); else if (!l.includes(f)) l.push(f); }); }
    // A wrong case ending (nazlatun for nazlatan) is a common slip that no other word of the Qur'an spells out:
    // offer the other endings of the same kind as look-alikes too.
    if (q.full && (opts.endings ?? globalThis.REVISE_ENDINGS)) { q.synth = new Set(); for (const [sk, l] of q.forms) for (const f of [...l]) {
      const e = f.slice(-1), set = 'ًٌٍ'.includes(e) ? 'ًٌٍ' : 'َُِ'.includes(e) ? 'َُِ' : ''; if (!set || f.length < 4) continue;
      for (const o of set) if (o !== e && !l.includes(f.slice(0, -1) + o)) { l.push(f.slice(0, -1) + o); q.synth.add(f.slice(0, -1) + o); }
    } }
    // and the ending inside a word that carries "his", "their" or "your" (ʿamaluhu for ʿamalihi)
    if (q.synth) { q.inner = new Set(); for (const [sk, l] of q.forms) for (const f of [...l]) {
      const m = /^(.{3,})([َُِ])(ه|ك)([َُِ])(م?)([َُِ]?)$/.exec(f); if (!m || q.synth.has(f)) continue;
      for (const o of 'َُِ') { const x = m[1] + o + m[3] + (m[3] === 'ه' && m[4] !== 'َ' ? (o === 'ِ' ? 'ِ' : 'ُ') : m[4]) + m[5] + m[6]; if (o !== m[2] && !l.includes(x)) { l.push(x); q.inner.add(x); } }
    } }
  }
  return q;
}
export const BASMALA = ['بسم', 'لله', 'لرحمن', 'لرحيم'];

/* ---------------- the tracker ---------------- */
export const DEFAULTS = {
  TH: 10,            // a word whose gap reaches this was not said as written
  TAIL: 3,           // letters of something else after the last expected word before it counts
  GRACE: 0.7,        // seconds of quiet after a wrong word in which he can put it right himself
  NOISY: 30,         // below this many dB between voice and background, a slip has to be heard more than once
  UNSURE: -0.13,     // how sure the model must be of the sound it calls a slip (sureness)
  VOWEL: 11,         // how much better a look-alike word (same letters, other vowels) must fit before it counts
  ENDING: 4,         // the same for a wrong case ending that no other word of the Qur'an has
  LAG: 0.15,         // seconds a word must be behind the live edge before it is judged
  HOLD: 0.12,         // seconds a verdict must stay the same before acting on it
  EDGEHOLD: 0.32,    // the same while the word is still being said: the first guess at a word can change
  MINHEARD: 0.3,     // seconds of something else heard before it can be a mistake
  MAXWIN: 12,        // seconds of speech kept at most
};

// ض and ظ are the same to most ears, and to the recogniser on a phone: hearing one for the other is no slip
const TWINS = [['ض', 'ظ', 0.2], ['ظ', 'ذ', 0.03], ['ز', 'ذ', 0.03]].map(([a, b, k]) => [CLS[a], CLS[b], Math.log(k)]);
function soften(R, T) { for (let t = 0; t < T; t++) for (const [a, b, k] of TWINS) { const i = t * C + a, j = t * C + b, x = R[i], y = R[j]; R[i] = Math.max(x, y + k); R[j] = Math.max(y, x + k); } }
// Takes steady noise (engine, road, rain) out of a stretch of sound: what is always there in each band is subtracted.
export function quieten(x, depth = 1.4, floor = 0.12) {
  const N = 512, H = 128, B = N / 2 + 1, F = Math.max(1, Math.floor((x.length - N) / H) + 1); if (x.length < N * 4) return x;
  const win = new Float32Array(N); for (let i = 0; i < N; i++) win[i] = Math.sqrt(0.5 - 0.5 * Math.cos(2 * Math.PI * i / N));
  const re = new Float32Array(N), im = new Float32Array(N), Re = new Float32Array(F * B), Im = new Float32Array(F * B), M = new Float32Array(F * B);
  for (let f = 0; f < F; f++) { for (let i = 0; i < N; i++) { re[i] = x[f * H + i] * win[i]; im[i] = 0; } fft2(re, im, 1); for (let b = 0; b < B; b++) { const k = f * B + b; Re[k] = re[b]; Im[k] = im[b]; M[k] = Math.hypot(re[b], im[b]); } }
  const noise = new Float32Array(B), col = new Float32Array(F); for (let b = 0; b < B; b++) { for (let f = 0; f < F; f++) col[f] = M[f * B + b]; const s = Float32Array.from(col).sort(); noise[b] = s[Math.floor(F * 0.15)] * 1.6; }
  const y = new Float32Array(x.length), w = new Float32Array(x.length), g0 = new Float32Array(B).fill(floor);
  for (let f = 0; f < F; f++) {
    for (let b = 0; b < B; b++) { const k = f * B + b, m = M[k], want = Math.max(floor, 1 - depth * noise[b] / (m + 1e-9)), g = g0[b] = want > g0[b] ? 0.4 * g0[b] + 0.6 * want : 0.7 * g0[b] + 0.3 * want; re[b] = Re[k] * g; im[b] = Im[k] * g; }
    for (let b = 1; b < B - 1; b++) { re[N - b] = re[b]; im[N - b] = -im[b]; }
    fft2(re, im, -1); for (let i = 0; i < N; i++) { y[f * H + i] += re[i] / N * win[i]; w[f * H + i] += win[i] * win[i]; }
  }
  for (let i = 0; i < y.length; i++) y[i] = w[i] > 0.1 ? y[i] / w[i] : x[i]; return y;
}
function fft2(re, im, dir) {
  const n = re.length; for (let i = 1, j = 0; i < n; i++) { let bit = n >> 1; for (; j & bit; bit >>= 1) j ^= bit; j ^= bit; if (i < j) { let t = re[i]; re[i] = re[j]; re[j] = t; t = im[i]; im[i] = im[j]; im[j] = t; } }
  for (let len = 2; len <= n; len <<= 1) { const a = -2 * Math.PI / len * dir, h = len >> 1; for (let k = 0; k < h; k++) { const wr = Math.cos(a * k), wi = Math.sin(a * k); for (let i = k; i < n; i += len) { const j = i + h, xr = re[j] * wr - im[j] * wi, xi = re[j] * wi + im[j] * wr; re[j] = re[i] - xr; im[j] = im[i] - xi; re[i] += xr; im[i] += xi; } } }
}
// How sure the recitation model is of what it wrote, from 0 (certain) down. Recitation is close to 0, English is not.
export function sureness(R, T) { let s = 0; for (let t = 0; t < T; t++) { let m = -1e9; for (let c = 0; c < C; c++) if (R[t * C + c] > m) m = R[t * C + c]; s += m; } return s / Math.max(1, T); }
/* An āyah (from `from`) was just read to him, and what he says does not fit it: is it the next one, `n` to `end`? One of its first two words is enough. Where the two
   open alike (67:16 and 67:17), what tells them apart is further in: then the letters heard, five or more, must be in the next āyah as they are (one letter off if eight or more), and be like
   nothing in the one that was read (2:73 and 2:74 differ by تعقلون and تعملون: that is a slip, and is corrected). */
export function movedOn(W, heard, n, from = n, end = n + 1) {
  const h = (heard || '').split(' ').filter((w) => w.length > 2), x = (heard || '').replace(/ /g, ''); if (!(n < W.length) || !(h.length || x.length > 4)) return false; const read = W.slice(from, n);
  if (h.some((w) => [n, n + 1].some((i) => (w === W[i] && !read.includes(w)) || (W[i] && W[i].length > 3 && lev(w, W[i]) <= Math.max(1, Math.floor(W[i].length * 0.3)))))) return true;
  const off = x.length > 4 ? within(x, W.slice(n, end + 1).join('')) : 9; return off <= (x.length > 7 ? 1 : 0) && within(x, read.join('')) > (x.length > 5 ? 2 : 1);
}
// the fewest letters to change for `x` to be found somewhere in `s`
function within(x, s) {
  let row = new Array(s.length + 1).fill(0); for (let i = 1; i <= x.length; i++) { const next = [i]; for (let j = 1; j <= s.length; j++) next.push(Math.min(row[j - 1] + (x[i - 1] === s[j - 1] ? 0 : 1), row[j] + 1, next[j - 1] + 1)); row = next; }
  return Math.min(...row);
}
export class Session {
  // q: buildQuran(); infer: async (Float32Array samples) => ({R, T}); range: [firstWord, endWord) memorised
  constructor(q, infer, range, commands = false, opts = {}) {
    this.q = q; this.infer = async (x, keep) => { const r = await infer(x); if (keep) r.raw = r.R.slice(); soften(r.R, r.T); return r; }; this.range = range || [0, q.W.length]; this.o = { ...DEFAULTS, ...opts };
    this.buf = new Float32Array(SR * 30); this.len = 0;   // speech kept so far (silences squeezed out)
    this.rests = [];                               // shorter stops for breath: patience, never commands
    this.marks = [];                               // sample offsets in buf where a real pause happened
    this.mode = 'search'; this.base = 0; this.pos = -1; this.insert = null;
    this.bad = null; this.clock = 0;               // seconds of audio pushed in total
    this.vad = { low: 1, lows: [], n: 0, level: 0, floor: 1e-4, hang: 0, sil: 0, speaking: false, pre: new Float32Array(0) };
    this.strikes = 0; this.paused = false; this.lastSpeech = 0; this.fresh = 0;
    this.vowelled = new Set(); this.vhits = new Map(); this.seen = new Set(); this.safe = -1; this.wantCommands = !!commands; this.hold = null; this.checked = null; this.epoch = 0; this.startedFresh = true;
  }
  /* audio in: keeps speech, drops silence (a pause leaves a mark so a new utterance can be recognised) */
  push(x) {
    this._keep(x); this.clock += x.length / SR;
    const F = 320, v = this.vad; if (this.paused) { this._room(x); return; }
    let all = x;
    if (v.pre.length) { all = new Float32Array(v.pre.length + x.length); all.set(v.pre); all.set(x, v.pre.length); }
    let i = 0;
    for (; i + F <= all.length; i += F) {
      let e = 0; for (let k = 0; k < F; k++) e += all[i + k] * all[i + k];
      e = Math.sqrt(e / F);
      // the background: it creeps up slowly, but never past the quietest moments of the last ten seconds (a long stretch
      // without a breath used to lift it until quiet words were left out)
      this._quiet(e); (v.es ||= []).push(e); if (v.es.length > 150) v.es.splice(0, 75);
      const loud = e > Math.max(v.floor * 3.2, 0.0035, v.level * 0.05);
      if (loud) { v.level = v.level ? v.level * 0.995 + e * 0.005 : e; v.hang = v.floor * 3.2 > v.level * 0.12 ? 45 : 18; if (v.sil >= 11 && this.len) this.rests.push(this.len); if (v.sil >= 35 && this.len) { this.marks.push(this.len); this.markSeq = (this.markSeq || 0) + 1; } if (v.sil >= 27 || !(this.saidFrom >= 0)) { if (v.sil >= 27 && this.saidFrom >= 0 && this.askedFrom !== this.saidFrom && this.lastSpeech > this.saidFrom) { (this.missed ||= []).push({ from: this.saidFrom, to: this.lastSpeech, pos: this.saidPos }); if (this.missed.length > 3) this.missed.shift(); } this.saidFrom = this.clock - (all.length - i) / SR; this.saidPos = this.pos; if (v.sil >= (this.longest ? 140 : 70) || !(this.talkFrom >= 0) || this.saidFrom - this.talkFrom > (this.longest || 9)) { this.talkFrom = this.saidFrom; this.talkPos = this.pos; } } v.sil = 0; v.speaking = true; this.lastSpeech = this.clock; }
      else { v.sil++; if (v.hang > 0) v.hang--; else v.speaking = false; }
      if (loud || v.hang > 0) this._append(all.subarray(i, i + F));
    }
    v.pre = all.slice(i);
  }
  _quiet(e) {
    const v = this.vad; if (e < v.low) v.low = e; if (++v.n >= 50) { v.lows.push(v.low); if (v.lows.length > 10) v.lows.shift(); v.low = 1; v.n = 0; }
    v.floor = e < v.floor ? e : Math.min(v.floor * 1.003 + 1e-7, 0.05, 1.3 * Math.min(v.low, ...v.lows) + 1e-5);
  }
  // The model has written nothing for over a second, yet the sound is taken for speech: it is steady and well below his voice,
  // so it is the car, got louder. The background is set to it at once, or every stop after it would go unnoticed.
  _steady(R, T) {
    const v = this.vad; if (!v.speaking || !v.es) return; let n = 0; for (; n < T; n++) { const at = (T - 1 - n) * C; let c = 1; while (c < C && (c === 1 || R[at + c] <= R[at])) c++; if (c < C) break; }
    if (n < 27 || sureness(R.subarray((T - n) * C), n) > -0.04) return;      // a long-held vowel writes nothing either, but then it is sure of it
    n = Math.min(75, Math.floor(n * 50 / FPS) - 4); if (n < 50 || v.es.length < n) return; const e = v.es.slice(-n).sort((a, b) => a - b), lo = e[Math.floor(n * 0.2)], hi = e[Math.floor(n * 0.85)];
    if (hi > v.level * 0.4 || lo < hi * 0.4 || lo <= v.floor * 1.15) return; v.floor = lo; v.lows = [lo / 1.3]; v.low = 1; v.n = 0; v.hang = 0; v.speaking = false; v.sil = n; this.lastSpeech = Math.min(this.lastSpeech, this.clock - n / 50); if (!(this.lastSpeech - this.saidFrom > 0.25)) { this.asked = this.sentenceAt = this.shortAt = this.lastSpeech; this.saidFrom = this.talkFrom = undefined; } this.steadied = (this.steadied || 0) + 1;
  }
  // while something is being read to him: nothing is listened to, but if the car has got louder meanwhile, that is known when he speaks
  _room(x) { for (let i = 0; i + 320 <= x.length; i += 320) { let e = 0; for (let k = 0; k < 320; k++) e += x[i + k] * x[i + k]; this._quiet(Math.sqrt(e / 320)); } }
  // the sound as it came, silences and soft first letters included, for the command listener: the last forty-five seconds
  _keep(x) {
    const N = 45 * SR; if (!this.raw) { this.raw = new Float32Array(N); this.rawAt = 0; }
    for (let i = 0; i < x.length; i++) { this.raw[this.rawAt] = x[i]; if (++this.rawAt === N) this.rawAt = 0; }
  }
  _heard(from, to) {                                // seconds on the clock
    const N = this.raw.length, a = Math.max(0, Math.round((this.clock - from) * SR)), b = Math.max(0, Math.round((this.clock - to) * SR)), n = Math.min(a, N) - b, out = new Float32Array(Math.max(0, n));
    for (let i = 0; i < n; i++) out[i] = this.raw[(((this.rawAt - Math.min(a, N) + i) % N) + N) % N]; return out;
  }
  // Longer than a command, and not recitation: a whole sentence spoken to the page ("I'm thinking, let's read from Sūrah al-Mulk")
  async _sentence(ev) {
    if (!this.wantCommands || this.hold || !(this.saidFrom >= 0) || this.silentFor > 7 || this.sentenceAt === this.lastSpeech) return;
    // talking on and on, with only short stops: it is written down a piece at a time, so that nothing he says is lost
    const since = Math.max(this.talkFrom, this.wroteTo ?? 0), owed = this.lastSpeech - since;
    if (this.longest && this.silentFor < 0.9) { if (!(owed > 14 && this.silentFor >= 0.45) && !(owed > 24 && this.silentFor >= 0.16)) return; }
    else if (this.silentFor < 0.9) return;
    const part = this.longest && (this.silentFor < 0.9 || this.lastSpeech - this.talkFrom > 28) && owed > 1.2;
    if (part) {
      const from = Math.max(since, this.lastSpeech - 28), to = this.lastSpeech, x = this._heard(from - 0.2, to + 0.15), { R, T } = await this.infer(x.slice(-11 * SR)); this.sentenceAt = to;
      if (this.paused || sureness(R, T) > -0.3) return; this.wroteTo = to; this.asked = to; this.askedFrom = this.saidFrom; this.home = { token: 'sentence:' + to.toFixed(2), pos: this.talkPos, to };
      ev.push({ type: 'utterance', token: this.home.token, samples: x, long: true, end: to }); return;
    }
    const most = this.longest || 11, from = this.lastSpeech - this.talkFrom <= most ? this.talkFrom : this.longest && this.lastSpeech - this.saidFrom > most ? this.lastSpeech - most : this.saidFrom, d = this.lastSpeech - from; this.sentenceAt = this.lastSpeech;
    if (d < 1.6 || d > most || (this.asked === this.lastSpeech && d < 3.6)) return;                   // a short one has been listened to already
    const moved = this.pos !== this.talkPos && this.talkPos >= 0 && this.pos >= 0; if (moved && !this.longest) return;      // he was reciting and it was followed
    const x = this._heard(from - 0.25, this.lastSpeech + 0.3), at = this.lastSpeech.toFixed(2), z = await this.infer(x.slice(-11 * SR), true), { R, T } = z;
    const sure = sureness(R, T); if (this.paused || sure > (moved ? -0.3 : this.longest && this.pos < 0 ? -0.1 : -0.2)) return; this.wroteTo = +at; this.home = { token: 'sentence:' + at, pos: this.talkPos, to: +at };
    this.asked = +at === +this.lastSpeech.toFixed(2) ? this.lastSpeech : this.asked; this.askedFrom = this.saidFrom;
    ev.push({ type: 'utterance', token: 'sentence:' + at, samples: x, long: true, end: +at, z: x.length <= 11 * SR ? z : null });
  }
  _append(fr) {
    if (this.len + fr.length > this.buf.length) { this._drop(this.len + fr.length - this.buf.length + SR); this.lastAl = undefined; if (this.mode === 'track') { this.lastPlace = this.pos; this.mode = 'search'; this.twins = []; } }
    this.buf.set(fr, this.len); this.len += fr.length; this.fresh += fr.length;
  }
  _drop(n) {                                        // forget the oldest n samples
    n = Math.min(n, this.len); this.cache = null;
    if (n > 0) { const L = 50 * HOP, k = this.lead || new Float32Array(0), a = new Float32Array(Math.min(L, k.length + n)), m = Math.min(a.length, n); a.set(this.buf.subarray(n - m, n), a.length - m); if (a.length > m) a.set(k.subarray(k.length - (a.length - m)), 0); this.lead = a.slice(a.length % HOP); }   // kept for a second listen
    if (n) this.startedFresh = false; this.buf.copyWithin(0, n, this.len); this.len -= n;
    this.marks = this.marks.map((m) => m - n).filter((m) => m > 0); this.rests = this.rests.map((m) => m - n).filter((m) => m > 0);
  }
  // Before speaking up: listen once more with what came just before (or a moment of silence) in front.
  // The model reads the edge of a window less surely, and a real slip still shows in both.
  async _second(lenAt, exp, bad, o) {
    const k = this.lead && this.lead.length >= 10 * HOP ? this.lead : new Float32Array(10 * HOP), x = new Float32Array(k.length + lenAt); x.set(k); x.set(this.buf.subarray(0, lenAt), k.length);
    const n = k.length / HOP, { R, T } = await this.infer(x), al = forceAlign(R, T, exp.map((e) => e.w), Math.max(0, n - 2));
    for (let i = 1; i <= bad; i++) if (!al[i] || al[i].gap >= o.TH * 0.7 || Math.abs(al[i].extra) >= 2) return false;
    return !!al[bad] && al[bad].gap < o.TH * 0.7 && !(al.length === bad + 1 && al.tail && al.tail.gap >= o.TH && al.tail.said.length >= 3);
  }
  _overflow() {                                     // too much audio held: let go of the oldest, on a word boundary
    const need = this.len - (this.o.MAXWIN - 3) * SR; let cut = null;
    if (this.mode === 'track' && this.lastAl) for (const w of this.lastAl) if (w.g >= 0 && w.a * HOP >= need) { cut = w; break; }
    const l = this.mode === 'track' && this.lastAl && this.len - this.lastLen < 1.2 * SR ? this.lastAl[this.lastAl.length - 1] : null;
    if (cut) { this._drop(Math.max(0, cut.a - 3) * HOP); this.base = cut.g; }
    else if (l && l.g >= 0) {                         // one word held for many seconds: keep its start and its end
      const from = (l.a + 62) * HOP, n = (l.b - 25) * HOP - from;
      if (n > SR) { this.buf.copyWithin(from, from + n, this.len); this.len -= n; const move = (m) => m > from + n ? m - n : Math.min(m, from); this.marks = this.marks.map(move); this.rests = this.rests.map(move); }
      if (l.a > 6) { this._drop((l.a - 3) * HOP); this.base = l.g; } this.cache = null;
      if (this.len > (this.o.MAXWIN + 6) * SR) { this._drop(this.len - 5 * SR); this.lastPlace = this.pos; this.mode = 'search'; this.twins = []; }
    }
    else { this._drop(this.len - 5 * SR); if (this.mode === 'track') { this.lastPlace = this.pos; this.mode = 'search'; this.twins = []; } }      // sound was missed (a busy phone): find the place again, never judge what was not heard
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
  // Finds the place from as little as three or four words: likely places come from pairs of words, and each is then
  // checked against the sound itself, so one misheard letter does not hide it.
  place(R, T, g) {
    if (g.length < 2) return null;
    if (!this.pairs) { const m = new Map(), W = this.q.W; for (let i = this.range[0]; i + 1 < this.range[1]; i++) { const k = W[i] + ' ' + W[i + 1]; if (k.length < 6) continue; (m.get(k) || m.set(k, []).get(k)).push(i); } this.pairs = m; }
    const votes = new Map();
    for (let i = 0; i + 1 < g.length; i++) { const l = this.pairs.get(g[i].w + ' ' + g[i + 1].w); if (!l || l.length > 60) continue; for (const p of l) { const v = votes.get(p - i) || { n: 0, first: i }; v.n += 1 / Math.sqrt(l.length); votes.set(p - i, v); } }
    if (!votes.size) return null;
    const list = [...votes].sort((x, y) => y[1].n - x[1].n).slice(0, 14).map(([off, v]) => {
      const c = off + v.first, al = forceAlign(R, T, this.q.W.slice(c, c + 9), Math.max(0, g[v.first].a - 2)); let k = 0, gap = 0, letters = 0;
      while (k < al.length && al[k].gap < this.o.TH * 0.6 && Math.abs(al[k].extra) < 2) { gap += al[k].gap; letters += this.q.W[c + k].length; k++; }
      return { off, first: v.first, k, gap, letters, reach: al.length, c };
    }).sort((x, y) => y.k - x.k || x.gap - y.gap);
    const best = list[0], next = list.find((x) => x.off !== best.off);
    const enough = best.k >= 4 || (best.k === 3 && best.letters >= 10 && (this.q.isAyahStart.has(best.c) || best.letters >= 13))
      || (best.k === 2 && best.reach === 2 && best.letters >= 8 && this.q.isAyahStart.has(best.c) && !this.vad.speaking && best.gap < 1 && (this.pairs.get(this.q.W[best.c] + ' ' + this.q.W[best.c + 1]) || []).length === 1);   // a short āyah, then a breath
    if (!enough) return null;
    // the same words can stand in several places: start with one of them and keep the others in mind
    const same = (x) => { for (let i = 0; i < best.k; i++) if (this.q.W[x.c + i] !== this.q.W[best.c + i]) return false; return true; };
    if (list.some((x) => x.off !== best.off && x.k >= best.k - 1 && x.gap < best.gap + 6 && !same(x))) return null;
    if (next && best.k < 4) return null;
    const all = (this.pairs.get(this.q.W[best.c] + ' ' + this.q.W[best.c + 1]) || []).filter((c) => same({ c }));
    if (all.length > 1) {
      const near = this.lastPlace >= 0 ? all.reduce((m, c) => Math.abs(c - this.lastPlace) < Math.abs(m - this.lastPlace) ? c : m) : best.c;
      const c = Math.abs(near - this.lastPlace) < 600 ? near : best.c;
      return { off: c - best.first, first: best.first, n: best.k - 2, twins: all.filter((x) => x !== c).map((x) => x - c) };
    }
    return { off: best.off, first: best.first, n: best.k - 2 };
  }
  // Do the words around a and around b share a phrase of three or more words? (mutashabihat)
  similar(a, b) {
    const W = this.q.W, key = (i) => W[i] + ' ' + W[i + 1] + ' ' + W[i + 2], seen = new Set();
    for (let i = Math.max(0, a - 6); i < Math.min(W.length - 2, a + 30); i++) seen.add(key(i));
    for (let i = Math.max(0, b - 6); i < Math.min(W.length - 2, b + 30); i++) if (seen.has(key(i))) return true;
    return false;
  }
  _restCut() { this.restFrom = Math.min(this.restFrom || 0, this.len); this.restAt = 0; }      // the sound was cut short by something else
  _restDrop(n) { this._drop(n); this.restFrom = Math.max(0, (this.restFrom || 0) - n); this.restAt = 0; }
  // Resting, and he recites without a word about carrying on: three words in a row from around his place are enough, or two
  // letter for letter that begin an āyah there. English, the radio and a passage from elsewhere leave it resting. Returns the word he began from, or -1.
  async _woken() {
    if (!(this.pos >= 0) || this.len < SR * 0.9 || this.len - (this.restAt || 0) < SR * 0.5 && !(this.silentFor >= 0.3 && this.restAt !== this.len)) return -1;
    const n = this.len, { R, T } = await this.infer(this.buf.slice(0, n)); this.restAt = n; if (!this.asleep || this.paused || this.len < n) return -1;
    const g = greedyWords(R, T), W = this.q.W, lo = Math.max(0, Math.min(this.q.surahStart[this.q.surah[Math.min(this.pos, W.length - 1)] - 1], this.pos), this.pos - 45), hi = Math.min(W.length, this.pos + 16), same = (a, b) => a === b || (Math.min(a.length, b.length) >= 3 && lev(a, b) <= (Math.max(a.length, b.length) >= 5 ? 1 : 0)); let best = null;
    for (let f = 0; f < g.length - 1; f++) for (let c = lo; c < hi; c++) {
      let k = 0, m = 0, exact = true; while (f + k < g.length && c + k < W.length && same(g[f + k].w, W[c + k])) { exact = exact && g[f + k].w === W[c + k]; m += W[c + k++].length; }
      if (!(k >= 3 && m >= 9) && !(k === 2 && m >= 7 && exact && this.q.isAyahStart.has(c))) continue;
      const far = Math.abs(c - this.pos); if (!best || k > best.k || (k === best.k && far < best.far)) best = { k, c, f, far };
    }
    if (!best) return -1;
    this.asleep = false; this.hold = null; this.epoch++; this.checked = this.told = null; this._drop(Math.max(0, g[best.f].a - 3) * HOP); this.marks = []; this.rests = []; this.restFrom = 0;
    this.base = this.pos = best.c; this.mode = 'track'; this.safe = -1; this.flex = 0; this.startedFrom = best.c; this.far = -1; this.strikes = 0; this.twins = []; this.insert = null; this.bad = null; this.lastAl = undefined; this.fresh = SR; this.startedFresh = true;
    return best.c;
  }
  /* one look at the audio. Returns events: located, progress, back, utterance, mistake */
  async cycle() {
    const ev = []; if (!this.paused) await this._sentence(ev); if (ev.length) return ev;
    if (this.asleep) {                               // resting: nothing is judged, but a command can still be heard, and reciting on from his place wakes it
      const back = await this._woken(); if (back >= 0) ev.push({ type: 'awake', index: back }); if (!this.asleep || this.paused) return ev;
      const from = this.restFrom || 0, d = (this.len - from) / SR;
      if (this.len > from && this.silentFor >= 0.55 && !this.hold) {
        const x = this.buf.slice(from, this.len); this.restFrom = this.len; this.restKept = this.clock;      // kept a little longer: a short āyah and the next make a place between them
        if (d >= 0.3 && d <= 3.6 && this.wantCommands) { this.hold = this.checked = 'rest:' + (this.restSeq = (this.restSeq || 0) + 1); ev.push({ type: 'utterance', token: this.hold, samples: x }); }
      } else if (this.len > SR * 7) this._restDrop(this.len - SR * 3);
      else if (this.len && this.len === from && !this.hold && this.clock - this.restKept > 6) this._restDrop(this.len);
      return ev;
    }
    if (this.paused || this.len < SR * 0.6) return ev;
    const quiet = Math.min(this.silentFor, 2);
    // new audio, or a pause that lets the last words settle (the audio is the same, so the result is reused)
    // a word already in doubt is looked at until that is settled: he may have stopped on it, and a slow phone gets to it late
    if (this.fresh < SR * 0.19 && !(quiet >= 0.2 && (quiet < 1.6 || ((this.bad || (this.lastCycle || 0) < this.lastSpeech + 1.25) && this.silentFor < 8)) && this.clock - (this.lastCycle || 0) >= 0.2)) return ev;
    this.fresh = 0; this.lastCycle = this.clock;
    if (this.len > this.o.MAXWIN * SR) this._overflow();
    const lenAt = this.len; let R, T, H;
    if (this.cache && this.cache.len === lenAt) { R = this.cache.R; T = this.cache.T; H = this.cache.H; this.cache.quiet = quiet; }
    else { ({ R, T, H } = await this.infer(this.buf.slice(0, lenAt))); this.cache = { len: lenAt, R, T, H, quiet }; if (this.len < lenAt) this.cache = null; }
    if (this.paused || T < 8) return ev;
    if (this.saidFrom >= 0) { const n = Math.min(T, Math.round((this.lastSpeech - this.saidFrom) * FPS)); if (n >= 3) { let least = 0; for (let k = 0; k <= Math.min(T - n, Math.round(FPS * 0.45)); k++) least = Math.min(least, sureness(R.subarray((T - n - k) * C), n)); this.tail = { from: this.saidFrom, s: least }; } }
    this._steady(R, T);
    const now = T / FPS + quiet;
    // in road noise, be slower to call something a mistake: the bar rises as the recitation gets closer to the noise
    const snr = this.vad.level > 0 ? 20 * Math.log10(this.vad.level / Math.max(this.vad.floor, 1e-5)) : 30;
    const o = { ...this.o, TH: this.o.TH * Math.min(1.6, Math.max(1, 1 + (22 - snr) / 20)) };
    this.snr = snr;

    // A short utterance on its own (a pause before it, a pause after it) may be a spoken command in English.
    // Hand it out to be checked; until the answer comes back, nothing in it is judged as recitation.
    const mark = this.marks.length ? this.marks[this.marks.length - 1] : (this.mode === 'search' || this.startedFresh ? 0 : -1);
    const uttDur = mark >= 0 ? (lenAt - mark) / SR : 99;
    if (this.wantCommands && mark >= 0 && uttDur >= 0.3 && uttDur <= 3.6 && this.silentFor >= 0.55 && this.checked !== this.uttId(mark) && this.asked !== this.lastSpeech) {
      this.checked = this.uttId(mark);
      // plainly the words expected here (or a repeat of the last few): recitation, so nothing to ask
      let recited = false;
      if (this.mode === 'track') { const from = Math.max(0, Math.round(mark / HOP) - 1), g = this.pos >= 0 ? this.pos : this.base;
        for (let c = g; c >= Math.max(0, g - 8) && !recited; c--) { const a = forceAlign(R, T, this.q.W.slice(c, c + 14), from); let k = 0, n = 0; while (k < a.length && a[k].gap < o.TH * 0.6 && Math.abs(a[k].extra) < 2) n += this.q.W[c + k++].length; recited = k === a.length && n >= 5 && !(a.tail && a.tail.said.length >= 3); } }
      if (!recited && this.mode === 'track') recited = this.nearby(greedyWords(R, T, Math.max(0, Math.round(mark / HOP) - 1)).map((x) => x.w).join(''));
      if (!recited) {                                 // and work out now where he had got to, so help comes at once if it was a command
        const f = Math.round(mark / HOP); this.told = null;
        if (this.mode === 'track') { const a = f > 4 ? forceAlign(R, f, this.expected(40).map((e) => e.w)) : [], x = this.expected(40); let k = 0, p = this.pos; while (k < a.length && a[k].gap < o.TH && a[k].extra > -2) k++; for (let m = k - 1; m >= 0; m--) if (x[m].g >= 0) { p = Math.max(p, x[m].g + 1); break; } this.told = { len: mark, pos: p }; }
        this.hold = this.checked; this.asked = this.lastSpeech; this.askedFrom = this.saidFrom; ev.push({ type: 'utterance', token: this.checked, samples: this.saidFrom >= 0 && Math.abs(this.lastSpeech - this.saidFrom - uttDur) < 1.2 ? this._heard(this.saidFrom - 0.12, this.lastSpeech + 0.15) : this.buf.slice(mark, lenAt) }); }
    }

    // Whatever the marks and the matching above made of it: a short piece said on its own, that does not sound like
    // recitation, is always asked about. English scores below -0.1 on this ear, recitation above -0.05.
    if (this.wantCommands && !this.hold && !ev.length && this.saidFrom >= 0 && this.asked !== this.lastSpeech && this.shortAt !== this.lastSpeech && this.silentFor >= 0.4 && this.silentFor < 4) {
      const whole = this.lastSpeech - this.saidFrom, tail = whole > 3.6 ? this._after(R, T, lenAt) : 0, d = tail || whole;      // tail: asked straight after reciting, with hardly a stop between
      if (d >= 0.25 && d <= 3.6) {
        this.askedFrom = this.saidFrom; const at = this.shortAt = this.lastSpeech, x = this._heard(at - d - 0.12, at + 0.15), y = new Float32Array(x.length + 9600); y.set(x, 4800); const z = await this.infer(y, true);
        if (this.paused || this.hold) return ev;
        const su = sureness(z.R, z.T); if (su < -0.08) {
          const from = Math.max(0, lenAt - Math.round((d + 0.3) * SR)), f = Math.floor(from / HOP); this.told = null;
          if (this.mode === 'track') { const x = this.expected(40), a = f > 4 ? forceAlign(R, Math.min(f, T), x.map((e) => e.w)) : []; let k = 0, p = Math.min(this.pos, this.saidPos ?? this.pos); while (k < a.length && a[k].gap < o.TH && a[k].extra > -2) k++; for (let m = k - 1; m >= 0; m--) if (x[m].g >= 0) { p = Math.max(p, Math.min(x[m].g + 1, this.pos)); break; } this.told = { len: this.len, pos: p }; } if (this.told && mark >= 0 && !tail) this.checked = this.uttId(mark);
          this.hold = 'short:' + at.toFixed(2); this.cutAt = { token: this.hold, from: Math.min(this.len, from), to: this.len, talk: su < -0.15 && !(this.mode === 'track' && this.nearby(greedyWords(z.R, z.T).map((w) => w.w).join('').replace(/^بس?(?=.{3})/, ''))), epoch: this.epoch }; this.asked = at; ev.push({ type: 'utterance', token: this.hold, samples: x, z }); return ev;
        }
      }
    }
    // he said something and went straight on before it could be looked at: it is looked at now
    const ms = this.missed && this.missed[0]; if (ms && this.wantCommands && !this.hold && !ev.length) {
      this.missed.shift(); const d = ms.to - ms.from;
      if (d >= 0.25 && d <= 3.6 && this.clock - ms.to < 6) {
        const x = this._heard(ms.from - 0.12, ms.to + 0.15), y = new Float32Array(x.length + 9600); y.set(x, 4800); const z = await this.infer(y, true); if (this.paused || this.hold) return ev;
        if (sureness(z.R, z.T) < -0.1) { this.told = this.mode === 'track' && ms.pos >= 0 ? { len: this.len, pos: Math.min(this.pos, ms.pos) } : null; this.hold = 'missed:' + ms.to.toFixed(2); ev.push({ type: 'utterance', token: this.hold, samples: x, end: ms.to, z }); return ev; }
      }
    }
    // He is talking, not reciting: nothing in it is followed, placed or judged
    if (this.wantCommands && this.longest) {
      const n = Math.min(T, 6 * FPS), su = n >= 4.5 * FPS && this.lastSpeech - this.talkFrom > 4 ? sureness(R.subarray((T - n) * C, T * C), n) : 0;
      if (su < -0.37 && !this._near(greedyWords(R.subarray((T - n) * C, T * C), n).map((w) => w.w))) {
        this.english = true; this.blurred = this.clock; if (this.len > 8 * SR) { this._drop(this.len - 6.2 * SR); if (this.mode === 'track') this.base = this.pos; } this.lastAl = undefined; this.bad = null; this.twins = []; return ev;
      }
      if (this.english) { this.english = false; if (this.len > 2 * SR) { this._drop(this.len - 1.8 * SR); if (this.mode === 'track') this.base = this.pos; this.lastAl = undefined; this.bad = null; return ev; } }
    }
    if (this.mode === 'search') {
      const g = greedyWords(R, T);
      // he spoke over what was being read to him: the place is known, so three words of it are enough, and a passage elsewhere
      // that ends the way he ended it (سبيلا for مآبا) does not take it over
      const beside = this.beside >= 0 && g.length >= 3 ? this._beside(g) : null;
      if (beside) { this.beside = -1; this.anchor = null; this._drop(Math.max(0, g[beside.first].a - 3) * HOP); this.base = this.pos = beside.at; this.mode = 'track'; this.bad = null; this.strikes = 0; this.fresh = SR; this.twins = []; this.foundAt = this.base; ev.push({ type: 'located', index: this.base }); return ev; }
      let found = g.length >= 4 ? this.locate(g) : null;
      let hit = found && found.n >= 2 ? found : this.place(R, T, g);   // at least four words in a row agree: a short phrase can belong to a similar verse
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
      // he was being followed, other words came where the next were due, and he is found a little further on: he left some out
      if (hit && this.pos >= 0 && hit.off + hit.first >= this.pos + 3 && hit.off + hit.first <= this.pos + 40 && this.q.surah[hit.off + hit.first] === this.q.surah[this.pos] && this._wasDoubted(this.pos, snr, 8)) {
        const was = this.pos, left = !(await this._said(was, hit.off + hit.first)); if (this.paused || this.len < lenAt) return ev;
        if (left) { this.paused = true; this.bad = null; this.mode = 'track'; this.base = was; this.strikes++; ev.push({ type: 'mistake', index: was, heard: g.slice(hit.first, hit.first + 3).map((x) => x.w).join(' '), late: now }); return ev; }
      }
      if (hit) {
        this.anchor = null; this.beside = -1;
        const cut = g[hit.first].a; this._drop(Math.max(0, cut - 3) * HOP);
        this.base = hit.off + hit.first; this.mode = 'track'; this.pos = this.base; this.bad = null; this.strikes = 0; this.fresh = SR; this.twins = hit.twins || []; this.foundAt = this.base;
        ev.push({ type: 'located', index: this.base });
      } else if (now > 9) this._drop(4 * SR);
      return ev;
    }

    const exp = this.expected(Math.min(70, Math.ceil(now * 4) + 10));
    const al = forceAlign(R, T, exp.map((e) => e.w));
    // at the start of a sūrah a basmalah may come first: expect it as soon as three of its words are heard
    if (!this.insert && this.pos >= 0 && this.q.surah[this.pos] !== 1 && (this.q.surah[this.pos] !== 9 || !this.q.surahStart.includes(this.pos)) && (this.q.surahStart.includes(this.pos) || this.startedFrom === this.pos || this.clock - (this.refugeAt ?? -99) < 8)) {
      const n = exp.findIndex((e) => e.g === this.pos);
      if (n >= 0) { const a = forceAlign(R, T, [...exp.slice(0, n).map((e) => e.w), ...BASMALA]).slice(n, n + 4); if (a.filter((x) => x.gap < o.TH * 0.7 && Math.abs(x.extra) < 2).length >= 3) { this.insert = { at: this.pos }; this.bad = null; this.fresh = SR; return ev; } }
    }
    // for some seconds nothing could be made out (a blurred stretch): listen to the latest part alone, and if he is
    // plainly a little further on, go with him. What was never clear is not judged.
    if (al.length < 2 && T > 5 * FPS && this.pos >= 0 && this.clock - (this.blur || 0) > 0.9 && greedyWords(R, T).some((x) => x.w.length > 1)) {
      this.blur = this.clock; const from = lenAt - Math.round(3.6 * SR), x = await this.infer(this.buf.slice(from, lenAt)), g = greedyWords(x.R, x.T); if (this.paused || this.len < lenAt) return ev;
      for (let j = 0; j < Math.min(3, g.length); j++) for (let c = this.pos; c < Math.min(this.q.W.length, this.pos + 12); c++) {
        const a = forceAlign(x.R, x.T, this.q.W.slice(c, c + 8), Math.max(0, g[j].a - 1)); let k = 0, n = 0; while (k < a.length && a[k].gap < o.TH * 0.6 && Math.abs(a[k].extra) < 2) n += this.q.W[c + k++].length;
        if (k >= 2 && n >= 7 && k >= a.length - 1) {
          // other words were already being heard where the next one was due: nothing was blurred there, so it is still due
          const was = this.pos; if (c >= was + 3 && this._wasDoubted(was, snr, 4) && !(await this._said(was, c))) {
            if (this.paused || this.len < lenAt) return ev; this.paused = true; this.bad = null; this.strikes++; ev.push({ type: 'mistake', index: was, heard: g.slice(j, j + 3).map((w) => w.w).join(' '), late: now }); return ev; }
          if (this.paused || this.len < lenAt) return ev;
          this._drop(from + Math.max(0, g[j].a - 3) * HOP); this.base = c; this.pos = c; this.safe = -1; this.insert = null; this.bad = null; this.fresh = SR; this.lastAl = null; ev.push({ type: 'progress', index: c }); return ev; }
      }
    }
    // a quiet that the microphone cannot see (an echoing room, engine hum): the model hears no letters for a while
    const end = al.length ? al[al.length - 1] : null, still = !!end && end.extra >= 0 && end.gap < 3 && T - EDGE - end.b >= 18 && !(al.tail && al.tail.said);
    if (al.length || T <= 60 || greedyWords(R, T).length) this.blank = -1; else if (!(this.blank >= 0)) this.blank = this.clock;      // now and then the model returns nothing at all for a window full of words: look again
    if (this.blank >= 0 && this.clock - this.blank >= 0.7) { this.blank = -1; this._drop(lenAt - SR); this.rests = [2 * HOP]; return ev; }
    let confirmed = 0, bad = -1, open = true;
    for (let i = 0; i < al.length; i++) {
      // a word is finished once the next one has begun, or a pause has followed it
      const done = i < al.length - 1 ? (al[i + 1].b - al[i + 1].a >= 2 || i < al.length - 2) : still || (quiet >= 0.3 && al[i].b / FPS <= now - o.LAG);
      // already-confirmed words kept as run-up are never judged again; second case: an extra word slipped in
      const rest = i > 0 && this.rests.some((m) => m >= (al[i - 1].b - 6) * HOP && m <= (al[i].a + 6) * HOP);     // first word after a breath: a cough or a false start may sit in front of it
      let wrong = !(exp[i].g >= 0 && (exp[i].g < this.safe || this.sure.get(exp[i].g) >= 2)) && (al[i].gap >= o.TH * (i === 0 ? 1.6 : rest ? 1.3 : 1) || (al[i].gap >= (rest || i === 0 ? 5 : 2.5) && al[i].extra >= (rest || i === 0 ? 3 : 2)));
      // he has stopped, and what stands where the word should be is far shorter and other letters altogether
      if (!wrong && i > 0 && i === al.length - 1 && this.silentFor > 1.2 && exp[i].g >= this.safe && exp[i].w.length >= 3 && (al[i].gap >= 4 || al[i].extra <= -2)) {
        const s0 = greedyWords(R, T, al[i - 1].b + 1).map((x) => x.w).join(''), w = exp[i].w, n = s0.length, on = w + (exp[i + 1] ? exp[i + 1].w : '');
        if ((n >= 3 || (n === 2 && al[i].gap >= 8)) && lev(s0, w) >= Math.max(2, w.length * 0.6) && lev(s0, w.slice(0, n)) >= n * 0.6 && lev(s0, on.slice(0, n)) >= n * 0.5) wrong = true;
      }
      if (!wrong) {
        if (done && open && al[i].gap >= o.TH * 0.6 && exp[i].g >= this.safe) {       // nearly a slip: a moment more of sound settles it either way
          if (!this.pend || this.pend.g !== exp[i].g) this.pend = { g: exp[i].g, t: this.clock };
          if (this.clock - this.pend.t < 1.1) open = false;
        }
        if (done && open) confirmed = i + 1; else open = false;
      }
      else { if (done || this.silentFor > 1.2 || al[i].b / FPS <= now - o.LAG || al[i].gap >= o.TH * 2.5) bad = i; break; }
    }
    // the first word or two after a pause may be English: they do not count as recited until more has followed, or it has been checked
    if (confirmed && this.wantCommands && mark >= 0 && uttDur <= 3.6 && (this.hold || this.checked !== this.uttId(mark))) {
      let n = confirmed; while (n > 0 && al[n - 1].a * HOP >= mark - 4 * HOP) n--;
      if (confirmed > n && (confirmed - n < 2 || exp.slice(n, confirmed).reduce((k, e) => k + e.w.length, 0) < 7)) confirmed = n;
    }
    for (let i = 0; i < confirmed; i++) if (exp[i].g >= 0 && al[i].gap < o.TH * 0.3 && Math.abs(al[i].extra) < 2) this.sure.set(exp[i].g, (this.sure.get(exp[i].g) || 0) + 1);      // heard clearly twice: a later blur does not undo it
    const tl = al.tail;
    if (bad < 0 && tl && al.length && al.length < exp.length && tl.gap >= o.TH && (tl.said.length >= o.TAIL || (tl.said.length >= 2 && tl.ended))) { bad = al.length; al.push({ a: tl.a, b: tl.b, gap: tl.gap, extra: 0, tail: tl.said }); }
    // the same when he has stopped on it: two letters are enough if they are not how the next word begins
    if (bad < 0 && tl && al.length && al.length < exp.length && this.silentFor > 1.2 && tl.gap >= 4 && tl.said.length >= 2 && exp[al.length].g >= this.safe && exp[al.length].w.length >= 3) { const n = tl.said.length, w = exp[al.length].w + (exp[al.length + 1] ? exp[al.length + 1].w : ''); if (lev(tl.said, w.slice(0, n)) >= n * 0.6 && lev(tl.said, w.slice(0, n + 1)) >= n * 0.6 && lev(tl.said, w.slice(1, n + 1)) >= n * 0.6) { bad = al.length; al.push({ a: tl.a, b: tl.b, gap: Math.max(tl.gap, o.TH), extra: 0, tail: tl.said }); } }
    if (bad < 0) {
      this.bad = null;
      const slip = H && this.q.forms && confirmed ? await this._vowels(R, H, T, exp, al, confirmed, o, snr, lenAt) : null;
      if (this.paused || this.len < lenAt) return ev;
      if (slip) { this.paused = true; this.strikes++; this.vowelled.add(slip.g); this.pos = Math.max(this.pos, slip.g); ev.push({ type: 'mistake', index: slip.g, heard: slip.form, vowel: true, late: (T - slip.a) / FPS }); return ev; }
      if (confirmed >= 4 && exp[confirmed - 1].g < 0 && exp[confirmed] && this.insert && exp[confirmed].g === this.insert.at) {      // the basmalah is finished: the sūrah begins
        const at = this.insert.at; this._drop(Math.min(lenAt, Math.max(0, al[confirmed - 1].b - 2) * HOP));
        this.base = at; this.safe = -1; this.insert = null; this.lastAl = undefined; this.fresh = SR; if (at > this.pos) { this.pos = at; ev.push({ type: 'progress', index: at }); } return ev;
      }
      if (confirmed) {
        const g = exp[confirmed - 1].g;
        if (g >= 0 && g + 1 > this.pos) { if (this.pos > 0 && this.q.surah[g + 1] !== this.q.surah[this.pos - 1]) this.came = this.q.surahStart[this.q.surah[g + 1] - 1]; if (this.twins && this.twins.length) for (let i = Math.max(this.pos, 0); i <= g; i++) this.twins = this.twins.filter((d) => this.q.W[i + d] === this.q.W[i]); this.lastPlace = g; this.pos = g + 1; this.far = Math.max(this.far ?? -1, this.pos); this.strikes = 0; this.flex = 0; ev.push({ type: 'progress', index: this.pos }); }
        // a sūrah is finished and he has stopped: listen afresh from there, so old sound cannot blur the new
        const last = al[confirmed - 1], m = Math.max(this.rests.length ? this.rests[this.rests.length - 1] : 0, confirmed === al.length && !al.tail && (still || T - last.b > 28) ? (last.b + 10) * HOP : 0);        // over road noise no silence is ever measured: a second with no letters in it will do
        if (this.q.surahStart.includes(this.pos) && m > 2 * HOP && lenAt - m > 0.2 * SR && g >= 0 && g + 1 === this.pos && last.b * HOP < m + 2 * HOP && (confirmed === al.length || al[confirmed].a * HOP >= m - 2 * HOP) && !(al.tail && al.tail.said.length >= 2 && al.tail.a * HOP < m - 4 * HOP)) {
          this._drop(m - 2 * HOP); this.base = this.pos; this.safe = this.pos; this.stopAt = this.pos; if (!this.rests.length) this.rests = [2 * HOP]; this.lastAl = null; this.fresh = SR; if (this.insert && this.insert.at < this.base) this.insert = null;
        } else if ((confirmed >= 5 && now > 5)) {             // forget what is safely behind us, keeping two words of run-up
          // cut a little before the first letter of a confirmed word, never inside the word after it
          const k = confirmed - 3;
          if (k >= 0 && exp[k].g >= 0) { this._drop(Math.min(lenAt, Math.max(0, al[k].a - 3) * HOP)); this.base = exp[k].g; this.safe = exp[confirmed - 1].g + 1; if (this.insert && this.insert.at < this.base) this.insert = null; this.lastAl = null; }
        }
      }
      // the words due now stand there letter for letter, and the start of the window was lost, so they were laid over the ones before
      // them, which sound alike (وَٱلسَّٰبِحَٰتِ سَبۡحٗا and فَٱلسَّٰبِقَٰتِ سَبۡقٗا): they are those due, not a poor look at the old ones
      if (exp[0].g >= 0 && exp[0].g < this.pos && !(confirmed && exp[confirmed - 1].g >= this.pos) && al.length <= this.pos - exp[0].g + 1) {
        const gw = greedyWords(R, T), h = this._run(gw, this.pos, this.pos + 1, 2, 7);
        if (h && gw.slice(0, h.i).reduce((n, x) => n + x.w.length, 0) < 3 && !this._run(gw, Math.max(0, exp[0].g - 1), this.pos, 2, 7)) { this._drop(Math.min(lenAt, Math.max(0, gw[h.i].a - 2) * HOP)); this.base = this.pos; this.safe = -1; this.insert = null; this.fresh = SR; this.lastAl = undefined; return ev; }
      }
      this.lastLen = lenAt; if (this.lastAl && al.length < this.lastAl.length - 1) { /* a poor look at the same sound: the one before stands */ } else if (this.lastAl !== null) this.lastAl = al.map((x, i) => ({ a: x.a, b: x.b, g: exp[i].g }));
      else this.lastAl = undefined;
      return ev;
    }
    // something other than the expected word. If that word on its own fits what was said (it was only stretched
    // over the wrong word after it), the slip is the next word.
    if (bad + 1 < exp.length && !al[bad].tail) {
      const sub = forceAlign(R, T, exp.slice(0, bad + 1).map((e) => e.w));
      const last = sub[bad];
      if (sub.length === bad + 1 && last.gap < o.TH * 0.6 && Math.abs(last.extra) < 2) bad += 1;
    }
    if (!al[bad]) al[bad] = { a: al[bad - 1].b + 1, b: al[bad - 1].b + 1, gap: o.TH, extra: 0 };
    const gi = exp[bad].g, key = gi + ':' + (exp[bad].g < 0 ? bad : '');
    // the basmalah was blurred, and the sūrah's own words are already being said, letter for letter: it has begun
    if (gi < 0 && this.insert) { const gw = greedyWords(R, T), h = this._run(gw, this.insert.at, this.insert.at + 5, 2, 7); if (h) { this._drop(Math.min(lenAt, Math.max(0, gw[h.i].a - 2) * HOP)); this.base = this.pos = h.c; this.safe = -1; this.insert = null; this.bad = null; this.fresh = SR; this.lastAl = undefined; ev.push({ type: 'progress', index: h.c }); return ev; } }
    // words from further on, letter for letter, straight after the last word that was right: what stands between was left out. There is
    // nothing to wait for, and the next look may have lost the start of it
    const left = gi >= 0 && bad > 0 ? this._leftOut(R, T, al, exp, bad, gi, snr) : null;
    if (left) {
      const there = await this._said(left.at, left.to); if (this.paused || this.len < lenAt) return ev;
      if (!there) { this.paused = true; this.bad = null; this.strikes++; this.pos = Math.min(this.pos, left.at); ev.push({ type: 'mistake', index: left.at, heard: greedyWords(R, T, al[bad - 1].b).slice(0, 3).map((x) => x.w).join(' '), late: (T - al[bad - 1].b) / FPS }); return ev; }
    }
    const clear = al[bad].gap >= o.TH * 2.2 && (!al[bad].tail || al[bad].tail.length >= 4);      // no doubt: act on the first look
    if (!this.bad || this.bad.key !== key) { this.bad = { key, since: this.clock }; this.inDoubt = { g: gi, t: this.clock }; if (!clear) return ev; }
    else if (this.clock - this.bad.since < (al[bad].b >= T - EDGE - 3 && al[bad].gap < o.TH * 1.8 ? o.EDGEHOLD : o.HOLD) && !clear) return ev;
    const startF = Math.max(0, (bad ? (al[bad].tail ? al[bad].a : al[bad - 1].b + 1) : al[bad].a) - 1), heardFor = (T - startF) / FPS;
    if (heardFor < o.MINHEARD && this.vad.speaking) return ev;
    const first = greedyWords(R, T, startF)[0], afterPause = this.rests.some((m) => m >= startF * HOP - 0.5 * SR && m <= Math.max(startF * HOP + 0.5 * SR, first ? first.a * HOP + 0.3 * SR : 0));
    // the first thing said after a pause might be a command: wait until it is clearly recitation, or checked
    if (this.wantCommands && mark >= 0 && al[bad].a * HOP >= mark - 4 * HOP && (bad === 0 || al[bad - 1].b * HOP < mark + 2 * HOP)) {
      if (this.hold) return ev;
      if (uttDur <= 3.6 && this.checked !== this.uttId(mark)) return ev;
    }

    // the window opened in the middle of a word: what is left of it is no slip if the words after it are right
    const n1 = al[bad + 1], n2 = al[bad + 2];
    const whole0 = bad > 0 && al[0].a >= 3 && al.slice(0, bad).every((x) => x.gap < 1.5 && !x.extra) && exp.slice(0, bad).reduce((n, x) => n + x.w.length, 0) >= 2;      // the word it opened on is whole
    if ((bad === 0 || (startF < 12 && !whole0)) && gi >= 0 && n1 && n2 && n1.gap < o.TH * 0.3 && n2.gap < o.TH * 0.3 && Math.abs(n1.extra) < 2 && Math.abs(n2.extra) < 2) {
      const bit = greedyWords(R, n1.a, bad ? startF : 0).map((x) => x.w).join(''), w = exp[bad].w;
      if (bit.length <= 2 || (bit.length < w.length && w.endsWith(bit.slice(-2)))) { this.safe = Math.max(this.safe, gi + 1); this.bad = null; return ev; }
    }
    if (gi >= 0 && bad && !al[bad].tail && heardFor < 2.5) {
      // one letter is too little to judge (مَآ and the like, joined to the word before): the next word will tell
      if (exp[bad].w.length === 1 && exp[bad + 1] && !al[bad + 1]) return ev;
      // still in the middle of the word, and so far it is nearly right
      const bit = greedyWords(R, T, al[bad - 1].b + 1).map((x) => x.w).join(''), w = exp[bad].w;
      if (al[bad].extra < 0 && al[bad].b >= T - 25 && bit.length >= 3 && bit.length <= w.length && lev(bit, w.slice(0, bit.length)) <= bit.length / 3 && this.vad.speaking) return ev;
    }
    // the end of a sūrah and then a basmalah, of which only the end may be clear: the next sūrah is beginning
    const nextStart = this.q.surahStart.find((c) => c >= this.pos - 1);
    if (gi !== -1 && nextStart >= 0 && nextStart - this.pos <= 1 && gi >= nextStart - 12 && gi <= nextStart + 2 && this.q.surah[nextStart] !== 9) {
      const gw = greedyWords(R, T), e = gw[gw.length - 1], f = gw[gw.length - 2], ends = (w, x) => w && Math.min(lev(w.w, x), lev(w.w.slice(-x.length), x)) <= 1;
      if (ends(e, 'لرحيم') && (f && (ends(f, 'لرحمن') || ends(f, 'لرحن')) || !this.q.W.slice(nextStart - 4, nextStart).some((w) => lev(w, 'لرحيم') < 3))) { if (T - e.b < 8) return ev; this._drop(Math.min(lenAt, (e.b + 1) * HOP)); this.base = nextStart; this.pos = nextStart; this.safe = -1; this.insert = null; this.bad = null; this.fresh = SR; this.lastAl = undefined; ev.push({ type: 'progress', index: nextStart }); return ev; }
      if (gw.some((w) => /^ب?سم/.test(w.w) && w.a > startF - 12) && heardFor < 6 && T - e.b < 40) return ev;                         // it has only begun
    }
    // words already heard clearly a moment ago are missing now: the model has blurred the start of the window, he has not slipped
    if (gi >= 0 && (gi < this.safe || this.sure.get(gi) >= 2) && !this.rests.some((m) => m >= startF * HOP)) {
      for (const g of greedyWords(R, T, startF)) for (const c of [gi, gi + 1, gi + 2]) {
        const a = forceAlign(R, T, this.q.W.slice(c, c + 6), Math.max(0, g.a - 2)); let k = 0, n = 0; while (k < a.length && a[k].gap < o.TH * 0.5 && Math.abs(a[k].extra) < 2) n += this.q.W[c + k++].length;
        if (k && n >= 5 && k >= a.length - 1 && c + k >= gi && c <= this.pos) { this._drop(Math.min(lenAt, Math.max(0, g.a - 3) * HOP)); this.base = c; this.bad = null; this.fresh = SR; this.lastAl = undefined; return ev; }
      }
      if (heardFor < 4.5) return ev;
      const from = Math.max(0, lenAt - 2.5 * SR); this._drop(Math.round(from / HOP) * HOP); this.base = Math.max(gi, this._oneBack()); this.bad = null; this.fresh = SR; this.lastAl = undefined; this.blurred = this.clock; return ev;      // start afresh from what he is saying now
    }
    if (gi >= 0) {
      const gw = greedyWords(R, T), W = this.q.W;
      // several words in a row, letter for letter, from one of the other places it might have been
      if (this.twins) for (const d of this.twins) { const h = (this.clock - (this.blurred ?? -99) < 14 ? this._run(gw, gi + d - 1, gi + d + 12, 2, 7) : this._run(gw, gi + d - 1, gi + d + 9, 4, 12)); if (h) { this._drop(Math.min(lenAt, Math.max(0, gw[h.i].a - 2) * HOP)); this.base = this.pos = h.c; this.safe = -1; this.twins = []; this.insert = null; this.bad = null; this.fresh = SR; this.lastAl = undefined; ev.push({ type: 'located', index: h.c }); return ev; } }
      // somebody else was talking a moment ago: what he recited meanwhile was not heard, and is no slip
      if (this.clock - (this.blurred ?? -99) < 14) {
        const h = this._run(gw, gi + 1, gi + 32, 2, 8); if (h) { this._drop(Math.min(lenAt, Math.max(0, gw[h.i].a - 2) * HOP)); this.base = this.pos = h.c; this.safe = -1; this.insert = null; this.bad = null; this.fresh = SR; this.lastAl = undefined; this.blurred = -99; ev.push({ type: 'located', index: h.c }); return ev; }
        const last = gw[gw.length - 1]; if (this.vad.speaking && last && last.w.length >= 4 && W.slice(gi + 1, gi + 32).some((w) => w === last.w || (w.startsWith(last.w) && T - last.b < 12))) return ev;
      }
    }
    // 0. the same words stand elsewhere too, and what follows there fits: it was that place all along
    if (this.twins && this.twins.length && gi >= 0) {
      let undecided = false; const good = (a) => a.reduce((n, x) => n + (x.gap < o.TH * 0.6 && Math.abs(x.extra) < 2), 0), here = good(al);
      if (this.base >= 0) for (const d of this.twins) { const n = Math.max(0, bad - 3), b = forceAlign(R, T, exp.slice(0, n).map((e) => e.w).concat(this.q.W.slice((exp[n].g < 0 ? gi : exp[n].g) + d, gi + d + 30))); if (good(b) >= here + 2) { this.base += d; this.pos = gi + d; this.safe = gi + d; this.twins = []; this.insert = null; this.bad = null; this.fresh = SR; this.lastAl = null; ev.push({ type: 'located', index: gi + d }); return ev; } }
      for (const d of this.twins) {
        const lead = bad > 0 && exp[bad - 1].g === gi - 1 ? 1 : 0;           // from the word before, which both places share
        const alt = forceAlign(R, T, this.q.W.slice(gi + d - lead, gi + d + 8), lead ? al[bad - 1].a : startF); let whole = 0;
        while (whole < alt.length && alt[whole].gap < o.TH * 0.8 && Math.abs(alt[whole].extra) < 2) whole++;
        const tl2 = alt.tail; whole -= lead;
        if (whole >= 1 && (whole >= 2 || this.q.W[gi + d].length >= 3) && !(tl2 && tl2.gap >= o.TH && tl2.said.length >= 3)) { this.base += d; this.pos = gi + d; this.safe = -1; this.twins = []; this.insert = null; this.bad = null; this.fresh = SR; this.lastAl = null; ev.push({ type: 'located', index: gi + d }); return ev; }
        if (whole >= 0 && alt.length === whole + lead + 1 && alt[whole + lead].gap < o.TH * 0.6) undecided = true;
      }
      if (undecided && heardFor < 1.6) return ev;
    }
    // 0b. he stopped, and picked up again from a little earlier: split the sound at the stop and look at each side alone
    if (gi >= 0 && this.rests.length) {
      const back = this._pickedUp(R, T, exp, o, startF, gi);
      if (back === 'wait' && this.silentFor < 2.2) return ev;      // quiet by now: no more is coming that would tell
      if (back && back !== 'wait') {
        this._drop(Math.min(lenAt, Math.max(0, back.f - 2) * HOP)); this.base = back.c; this.safe = -1; this.insert = null; this.bad = null; this.fresh = SR; this.lastAl = undefined;
        if (back.c < this.pos) { this.pos = back.c; ev.push({ type: 'back', index: back.c }); } else this.pos = back.c;
        return ev;
      }
    }
    // 1a. the sūrah was finished and the basmalah begun, but its letters were taken for the last short words
    { const n = exp.findIndex((e) => e.g >= 0 && this.q.surahStart.includes(e.g)), at = n >= 0 ? exp[n].g : -1;
      if (n >= 0 && n <= bad + 8 && this.q.surah[at] !== 9 && this.q.surah[at] !== 1 && !(this.insert && this.insert.at === at)) {
        const good = (a) => a.reduce((k, x) => k + (x.gap < o.TH * 0.6 && Math.abs(x.extra) < 2), 0), alt = forceAlign(R, T, [...exp.slice(0, n).map((e) => e.w), ...BASMALA, ...exp.slice(n, n + 12).map((e) => e.w)]);
        if (alt.length >= n + 2 && good(alt.slice(n, n + 4)) >= 2 && good(alt) >= good(al) + (n ? 2 : 1)) { this.insert = { at }; this.bad = null; return ev; }
      } }
    // 1b. the first word of a sūrah was drawn out until nothing could be made of it, but the words after it are clear
    if (gi >= 0 && this.q.surahStart.includes(gi) && bad <= 1) {
      const a = forceAlign(R, T, this.q.W.slice(gi + 1, gi + 8), Math.max(0, (al[bad].a || 0) - 2)); let k = 0; while (k < a.length && a[k].gap < o.TH * 0.6 && Math.abs(a[k].extra) < 2) k++;
      if (k >= 3) { this._drop(Math.min(lenAt, Math.max(0, a[0].a - 3) * HOP)); this.base = gi + 1; this.pos = gi + 1; this.safe = -1; this.insert = null; this.bad = null; this.fresh = SR; this.lastAl = undefined; ev.push({ type: 'progress', index: gi + 1 }); return ev; }
      if (k >= 1 && k >= a.length - 1 && heardFor < 3) return ev;
    }
    // 1. a basmala before a new surah
    const target = gi >= 0 ? gi : this.base;
    if (gi >= 0 && this.q.surahStart.includes(gi) && this.q.surah[gi] !== 9 && this.q.surah[gi] !== 1 && !(this.insert && this.insert.at === gi)) {
      const alt = forceAlign(R, T, [...BASMALA, this.q.W[gi]], startF);
      if (alt.length >= 2 && alt.slice(0, Math.min(alt.length, 4)).every((x) => x.gap < o.TH)) { this.insert = { at: gi }; this.bad = null; return ev; }
    }
    // seeking refuge before he begins, or before he begins again: never part of what is judged
    if (heardFor < 12 && !this.q.W.slice(Math.max(0, target - 6), target + 8).some((w) => /شيطن|رجيم|عوذ/.test(w))) {
      const r = refuge(greedyWords(R, T, Math.max(0, startF - 12)), this.clock - (this.refugeAt ?? -99) < 8);
      if (r && r.end >= 0) { this.refugeAt = this.clock; const n = Math.min(lenAt, (r.end + 1) * HOP), k = Math.max(0, n - 12 * HOP); this._drop(k); this.buf.fill(0, 0, n - k); this.lead = null; this.base = target;      // a little silence in front, so the first word after it is heard whole
        this.safe = -1; this.insert = gi < 0 ? { at: target } : null; this.bad = null; this.fresh = SR; this.lastAl = undefined; return ev; }
      if (r && heardFor < 9 && (this.vad.speaking || this.silentFor < 1.8)) return ev;            // it is still being said
    }
    // 2. just after a correction or a prompt: carrying on from anywhere within the words that were played is fine
    const cands = [];
    if (this.flex && target < this.flex) for (let c = target + 1; c <= this.flex && c < this.q.W.length; c++) cands.push(c);
    // 3. went back a little and is repeating (never a mistake)
    const sStart = this._floor(target);        // going back stays inside the surah
    for (let k = 1; k <= 14; k++) if (target - k >= Math.max(this.range[0], sStart)) cands.push(target - k);
    // the same words come just ahead as well (a refrain): then it is not a step back
    const ahead3 = (c) => { for (let k = 1; k <= 4; k++) if ([0, 1, 2].every((n) => this.q.W[c + n] === this.q.W[target + k + n])) return true; return false; };
    for (let k = cands.length - 1; k >= 0; k--) if (cands[k] < target && ahead3(cands[k])) cands.splice(k, 1);
    // ... or has moved on to the opening of another sūrah, or back to an earlier āyah: that is a choice, not a slip
    {
      const from = [startF]; for (const x of greedyWords(R, T, startF).slice(0, 2)) from.push(Math.max(startF, x.a - 2));
      for (let m = bad - 1; m >= Math.max(0, bad - 3); m--) if (al[m] && exp[m].g >= 0 && this.q.isAyahStart.has(exp[m].g)) from.push(Math.max(0, al[m].a - 2));
      // nothing in the window fits what is due, and the due word (or the one before it, stretched) was laid over the middle of what was said: the word it cuts, and what the window opens on, are where he began
      if (exp.slice(0, bad).reduce((n, x) => n + x.w.length, 0) < 3 || (bad === 1 && al[0].extra >= 4)) greedyWords(R, T).forEach((x, i) => { if (x.a < startF && (!i || x.b >= startF)) from.push(Math.max(0, x.a - 2)); });
      // the basmalah may have been stretched over the last words of the āyah before it
      for (const x of greedyWords(R, T, al[Math.max(0, bad - 3)].a)) if (x.a < startF && x.w[0] === 'ب' && this._opening(R, T, x.a, target, sStart, true)) from.unshift(x.a);
      for (const m of this.rests.slice(-2)) { const f = Math.max(0, Math.round(m / HOP) - 1); if (f < startF && T - f < 200) from.push(f); }      // or from where he last stopped
      this.stopped = afterPause;
      let j = this._answered(R, T); if (!j) for (const f of new Set(from)) { const k = this._opening(R, T, f, target, sStart); if (k && k !== 'wait') { j = k; break; } j = j || k; }
      // people move on after a stop or at the end of an āyah, not in the middle of a phrase
      const likely = afterPause || this.strikes > 0 || [-1, 0, 1, 2].some((d) => this.q.isAyahStart.has(target + d));
      if (j === 'wait' && likely && heardFor < (this.vad.speaking ? this.torn === this.clock ? 11 : 7 : 2.5) && this.silentFor < 1.9) return ev;
      if (j && j !== 'wait') {
        this._drop(Math.min(lenAt, Math.max(0, j.f - 1) * HOP)); this.base = j.c; this.pos = j.c; this.safe = -1; this.insert = null; this.bad = null; this.strikes = 0; this.twins = []; this.fresh = SR; this.lastAl = undefined;
        ev.push({ type: 'located', index: j.c }); return ev;
      }
    }
    let maybeBack = false, repeating = false, nearBack = null;
    // the first letters heard may be the start of a word just recited: someone repeating without a pause
    const soFar = greedyWords(R, T - 4, startF).map((x) => x.w).join('');
    // (a pause may leave the tail of a word in front, and a letter may be misheard)
    if (heardFor < 4.5) for (const c of cands) if (c <= target && !repeating) {
      const ahead = this.q.W.slice(c, c + 6).join('');
      for (let d = 0; d <= (afterPause ? 3 : 1) && !repeating; d++) {
        const s = soFar.slice(d, d + 12); if (s.length < (afterPause ? 3 : 2)) break;
        for (let u = 0; u <= 2; u++) {
          const w = ahead.slice(u), e = Math.min(lev(s, w.slice(0, s.length)), lev(s, w.slice(0, s.length + 1)), lev(s, w.slice(0, Math.max(1, s.length - 1))));
          if ((e === 0 && u + d < s.length) || (s.length >= 4 && e <= s.length * (afterPause ? 0.26 : 0.2))) { repeating = true; break; }
        }
      }
    }
    if (afterPause && soFar.length < 5 && heardFor < 1.6) return ev;   // too little to tell a run-up from a slip
    // a repeat may begin with the tail of the word before it: also try starting at each of the first words heard
    const onsets = [startF];
    for (const g of greedyWords(R, T, startF).slice(0, 3)) { const a = Math.max(startF, g.a - 2); if (!onsets.includes(a)) onsets.push(a); }
    for (const c of cands) for (const from of onsets) {
      const alt = forceAlign(R, T, this.q.W.slice(c, c + 8), from);
      // two whole words match so far, but a third is needed to be sure: wait for it while it is being said
      let whole = 0; while (whole < alt.length && alt[whole].gap < o.TH * 0.6 && Math.abs(alt[whole].extra) < 2) whole++;
      if (whole >= 2 && whole < 3 && this.vad.speaking && (alt.length === whole || (alt[whole].gap < o.TH && alt[whole].extra < -1))) { maybeBack = true; if (c <= target && c > target - 7 && from <= startF + 12 && this.q.W[c].length + this.q.W[c + 1].length >= 5 && (!nearBack || from < nearBack.from)) nearBack = { c, from }; }
      // straight after a pause, people often take a run-up: while what is heard still fits an earlier word, wait
      if (c <= target && afterPause && alt.length && (whole >= 1 || (alt.length === 1 && alt[0].gap < o.TH * 0.6)) && alt.length <= whole + 1) repeating = true;
      const once = c <= target && afterPause && quiet >= 0.4 && alt.length === 1 && whole === 1 && this.q.W[c].length >= 4;   // one word said again, then a stop
      const need = once ? 1 : afterPause ? 2 : 3, letters = this.q.W.slice(c, c + need).join('').length;
      if (alt.length >= need && letters >= (once ? 4 : need === 2 ? 7 : c < target && this.q.isAyahStart.has(c) ? 5 : 6) && alt.slice(0, need).every((x) => x.gap < o.TH * 0.6 && Math.abs(x.extra) < 2)) {
        this._drop(Math.min(lenAt, startF * HOP)); this.base = c; this.pos = c; this.safe = -1; this.insert = null; this.bad = null; this.fresh = SR;
        ev.push({ type: c > target ? 'progress' : 'back', index: c }); return ev;
      }
    }
    if (maybeBack && heardFor < 6) return ev;
    if (nearBack && heardFor < 9) {                   // two of the last few words said again and held: he is going over them
      this._drop(Math.min(lenAt, Math.max(0, nearBack.from - 1) * HOP)); this.base = nearBack.c; this.pos = nearBack.c; this.safe = -1; this.insert = null; this.bad = null; this.fresh = SR; ev.push({ type: 'back', index: nearBack.c }); return ev;
    }
    // what he said after it is what comes after it: he has gone on, not back
    if (repeating) { let n = 0, k = bad + 1; for (; k < al.length && al[k].gap < o.TH * 0.3 && (k < al.length - 1 ? Math.abs(al[k].extra) < 2 : !al[k].extra); k++) n += exp[k].w.length; if (k - bad - 1 >= 3 && n >= 6) repeating = false; }
    // it looked like a run-up, but he has stopped for two seconds and what he said is no earlier words of the ayah: then it is not one
    if (repeating && this.silentFor > 1.9 && soFar.length >= 4) { let fits = false; for (const c of cands) { if (c < target - 4 && this.silentFor > 2.3) continue; const w = this.q.W.slice(c, c + 6).join(''); for (const l of [-1, 0, 1]) if (c <= target && lev(soFar, w.slice(0, soFar.length + l)) <= soFar.length * 0.34) fits = true; } if (!fits) repeating = false; }
    // he has stopped, and what he said after the last right word is the end of this āyah, letter for letter, with a word or two before it left out ("lam yakun lahū aḥad")
    if (repeating && this.silentFor > 1.9 && gi > 0 && bad > 0 && this._endOnly(R, T, al[bad - 1].b, gi)) repeating = false;
    if (repeating && heardFor < 4.5) return ev;
    // 4. already corrected here once and still somewhere else: if that is clearly another place, follow it
    const said = greedyWords(R, T, startF);
    if (this.strikes >= 1 && said.length < 4 && said.length > 1 && this.vad.speaking && heardFor < 3.2) return ev;      // corrected a moment ago and still elsewhere: hear enough to know where
    if (this.strikes >= 1 && said.length >= 4) {
      const hit = this.locate(said);
      const at = hit ? hit.off + hit.first : -1;
      if (hit && hit.n >= 2 && at !== target && (this.q.isAyahStart.has(at) || Math.abs(at - target) <= 40 || !this.similar(at, target))) {
        this._drop(Math.min(lenAt, Math.max(0, said[hit.first].a - 2) * HOP)); this.base = hit.off + hit.first; this.pos = this.base; this.safe = -1; this.insert = null; this.bad = null; this.strikes = 0; this.fresh = SR;
        ev.push({ type: 'located', index: this.base }); return ev;
      }
    }
    // 4c. only just started, and the place is still in doubt because these words open several āyāt: look again first
    if (this.twins && this.twins.length && !this.doubted && gi - this.foundAt <= 6) { this.doubted = true; this.twins = []; this.mode = 'search'; this.bad = null; this.fresh = SR; this.lastAl = undefined; return ev; }
    // or what he has said since it was found, the word in question and all, stands word for word in another place: that is where he is
    if (this.foundAt >= 0 && gi >= this.foundAt - 1 && gi - this.foundAt <= 8 && this.base >= this.foundAt - 2) {
      const gw = greedyWords(R, T), W = this.q.W, at = this._elsewhere(gw, target); if (at) { this._drop(Math.min(lenAt, Math.max(0, gw[at.first].a - 2) * HOP)); this.base = this.pos = this.foundAt = at.c; this.safe = -1; this.insert = null; this.bad = null; this.twins = []; this.fresh = SR; this.lastAl = undefined; ev.push({ type: 'located', index: at.c }); return ev; }
    }
    // 4e. he noticed it himself: after the wrong word he is already saying the right one, or the words that lead to it
    if (gi >= 0) {
      let begun = false;
      for (const m of this.rests) {
        if (m < startF * HOP + 0.1 * SR || m > lenAt - 0.1 * SR) continue;
        const at = Math.max(startF, Math.round(m / HOP) - 1), s0 = greedyWords(R, T - 2, at).map((x) => x.w).join('');
        if (s0.length < 3 && lenAt - m < 0.6 * SR) { begun = true; continue; }
        for (const c of [gi, gi - 1, gi - 2, gi - 3]) {
          if (c < 0) continue; const w = this.q.W.slice(c, c + 6).join('');
          for (let d = 0; d < 2; d++) { const s = s0.slice(d), e = s.length < 2 ? 9 : lev(s, w.slice(0, s.length)); if (e === 0 || (s.length >= 5 && e <= s.length * 0.2)) begun = true; }
          for (const from of [at, at + 4]) {
            const a = forceAlign(R, T, this.q.W.slice(c, c + 6), from); let k = 0, n = 0; while (k < a.length && a[k].gap < o.TH * 0.5 && Math.abs(a[k].extra) < 2) n += this.q.W[c + k++].length;
            if (k && n >= 4 && k >= a.length - 1 && c + k > gi && !(a.tail && a.tail.said.length >= 3)) { this._drop(Math.min(lenAt, Math.max(0, a[0].a - 2) * HOP)); this.base = c; this.safe = -1; this.insert = null; this.bad = null; this.fresh = SR; this.lastAl = undefined; if (c < this.pos) { this.pos = c; ev.push({ type: 'back', index: c }); } return ev; }
          }
        }
      }
      if (begun && heardFor < 4) return ev;
    }
    // the words are run together so the breaks fall in the wrong place (وَنَلْعَنَهُمْ as "ون لعني"): as long as the letters nearly fit, hear a little more
    if (gi > 0 && this.vad.speaking && heardFor < 2.6) {
      const s = said.map((x) => x.w).join(''), prev = this.q.W[gi - 1], e = this.q.W.slice(gi, gi + 4).join(''); let near = false;
      if (s.length >= 5) for (let b = 0; b <= 2 && !near; b++) { const w = prev.slice(prev.length - b) + e; if (b > prev.length || !b && said[0].w.length >= this.q.W[gi].length - 1) continue; for (const l of [-1, 0, 1]) if (lev(s, w.slice(0, s.length + l)) <= Math.min(2, s.length * 0.34)) near = true; }
      if (near) return ev;
    }
    // he stopped straight after the wrong word: a moment to put it right himself
    if (gi >= 0 && this.silentFor > 0.1 && this.silentFor < o.GRACE && heardFor < 3) return ev;
    if (gi >= 0 && this.rests.some((m) => m >= startF * HOP + 0.15 * SR && lenAt - m < 0.35 * SR)) return ev;          // and he has just begun again: hear what it is
    // the last words heard are, exactly and in order, words from just before here or from here on: he has gone over them again
    { const r = this._again(R, T, target, al, exp); if (r && r.wait) { if (this.vad.speaking && heardFor < 4) return ev; } else if (r) { this._drop(Math.min(lenAt, Math.max(0, r.a - 2) * HOP)); this.base = this.pos = r.c; this.safe = -1; this.insert = null; this.bad = null; this.fresh = SR; this.lastAl = undefined; ev.push({ type: 'back', index: r.c }); return ev; } }
    // one word so far, and it is a word he said a moment ago: he may be starting the phrase again. The next word tells.
    if (heardFor < 12) { const gw = greedyWords(R, T, Math.max(0, startF - 2)); const long = gw.filter((x) => x.w.length > 2); if (!(this.silentFor >= 1.5 && long.length && this.q.W.slice(target + 1, target + 4).includes(long[0].w)) && long.length === 1 && gw.length < 4 && long[0].w.length >= 4 && this.q.W.slice(Math.max(0, target - 14), target).includes(long[0].w)) return ev; }
    // the same with two words that are not yet both out (وَأَنَّ ٱلۡ…): another moment tells
    if (this.vad.speaking && heardFor < 2.2) { const gw = greedyWords(R, T, Math.max(0, startF - 2)), W = this.q.W; if (gw.length === 2 && gw[1].w.length >= 2) for (let c = Math.max(sStart, target - 8); c < target; c++) if (W[c].length > 1 && W[c] === gw[0].w && W[c + 1][0] === gw[1].w[0]) return ev; }
    // the word due is written there, all but its last letter, between the one before it and the one after it
    if (gi > 0 && this.q.W[gi].length >= 5) { const gw = greedyWords(R, T), W = this.q.W; if (gw.some((x, i) => i && i + 1 < gw.length && gw[i - 1].w === W[gi - 1] && gw[i - 1].w.length >= 3 && x.w.length >= W[gi].length - 1 && W[gi].startsWith(x.w) && gw[i + 1].w.length >= 3 && lev(gw[i + 1].w, W[gi + 1]) <= 1)) { this.bad = null; this.safe = Math.max(this.safe, gi + 1); if (gi + 1 > this.pos) { this.pos = gi + 1; ev.push({ type: 'progress', index: this.pos }); } return ev; } }
    // 5. a mistake
    if (startF < 75 || (al[bad].gap < o.TH * 1.6 && !al[bad].tail)) {
      const fine = await this._second(lenAt, exp, bad, o); if (this.paused || this.len < lenAt) return ev;
      if (fine) { this.bad = null; if (gi >= 0) { this.safe = Math.max(this.safe, gi + 1); if (gi + 1 > this.pos) this.pos = gi + 1; } return ev; }
    }
    // over road noise, one hearing is not enough: listen again with the steady noise taken out, and from another starting point
    if (snr < o.NOISY) {
      const words = exp.slice(0, bad + 1).map((e) => e.w), raw = this.buf.slice(0, lenAt);
      const right = ({ R, T }, from, first) => { const a = forceAlign(R, T, words.slice(first), from); if (a.length < words.length - first) return false; const w = a[bad - first]; for (let i = Math.max(1, bad - first - 1); i <= bad - first; i++) if (a[i].gap >= o.TH * 0.8 || Math.abs(a[i].extra) >= 2) return false; return w.gap < o.TH * 0.7 && !(a.tail && a.tail.gap >= o.TH * 1.5 && a.tail.said.length >= 4); };
      let fine = right(await this.infer(quieten(raw)), 0, 0);
      if (!fine && bad >= 2) { const i = bad - 1, cut = Math.max(0, al[i].a - 4); if (cut > 6) fine = right(await this.infer(raw.slice(cut * HOP)), 0, i); }
      if (this.paused || this.len < lenAt) return ev;
      if (fine) { this.bad = null; if (gi >= 0) { this.safe = Math.max(this.safe, gi + 1); if (gi + 1 > this.pos) { this.pos = gi + 1; ev.push({ type: 'progress', index: this.pos }); } } return ev; }
    }
    // a word said softly after a stop may have been taken for silence and never looked at: listen to the sound as it came
    if (gi >= 0 && bad && (afterPause || this.rests.length) && await this._heardAll(al, exp, bad, o)) { if (this.paused || this.len < lenAt) return ev; this.bad = null; this.safe = Math.max(this.safe, gi + 1); if (gi + 1 > this.pos) { this.pos = gi + 1; ev.push({ type: 'progress', index: this.pos }); } return ev; }
    if (this.paused || this.len < lenAt) return ev;
    // a passenger or the radio: the recitation model is never as sure of it as it is of recitation, right or wrong
    if (sureness(R.subarray(Math.max(0, startF) * C, T * C), T - Math.max(0, startF)) < (this.silentFor > 2 && heardFor < 3 ? -0.2 : o.UNSURE)) {
      if (heardFor < 4.5) return ev;
      const from = Math.max(0, lenAt - 2.5 * SR); this._drop(Math.round(from / HOP) * HOP); this.base = Math.max(0, gi, this._oneBack()); this.bad = null; this.fresh = SR; this.lastAl = undefined; this.blurred = this.clock; return ev;
    }
    // is it English he is saying? Then it is heard out and asked about, not judged
    if (this.wantCommands && this.saidFrom >= 0 && this.lastSpeech - this.saidFrom >= 0.35 && (this.vad.speaking || this.silentFor < 0.55) && heardFor < 9 && this.askedFrom !== this.saidFrom) {
      const z = await this.infer(this._heard(Math.max(this.saidFrom - 0.12, this.clock - 4), this.clock)); if (this.paused) return ev; if (sureness(z.R, z.T) < -0.24 && !this._near(greedyWords(z.R, z.T).map((w) => w.w))) { if (this.doubtFrom !== this.saidFrom) { this.doubtFrom = this.saidFrom; this.doubtAt = this.clock; } if (this.clock - this.doubtAt < 0.8) return ev; }
    }
    let heard = said.slice(0, 3).map((x) => x.w).join(' '), slip = target;
    // the word before was let through on its first letter alone (بِمَا for بَصِيرٌ): it is the one that went wrong
    if (gi > 0 && gi === target && bad > 0 && gi - 1 >= (this.startedFrom ?? 0) && this.q.surah[gi - 1] === this.q.surah[gi] && exp[bad - 1].g === gi - 1 && al[bad - 1] && this.q.W[gi - 1].length >= 3) {
      const w = this.q.W[gi - 1], gw = greedyWords(R, T, Math.max(0, al[bad - 1].a - 2)), s = gw.map((x) => x.w).join(''); let e = 99;
      for (let d = 0; d <= 2; d++) for (const l of [-1, 0, 1]) e = Math.min(e, lev(s.slice(d, d + w.length + l), w));
      if (s.length >= w.length && e > w.length * 0.5) { slip = gi - 1; heard = gw.slice(0, 3).map((x) => x.w).join(' '); this.pos = Math.min(this.pos, slip); }
    }
    // he ended the ayah on another word (لظلمين for لفسقين) and stopped: that word is the slip, not the ayah after it
    if (slip === target && target > 0 && this.q.isAyahStart.has(target) && this.q.surah[target - 1] === this.q.surah[target] && target - 1 >= (this.startedFrom ?? 0)) {
      const h = said[0] ? said[0].w : '', w = this.q.W[target - 1], d = Math.min(lev(h, w), lev(h, w.replace(/^ل/, ''))); if (h.length >= 4 && d >= 2 && d <= Math.max(h.length, w.length) * 0.6 && d / Math.max(h.length, w.length) < lev(h, this.q.W[target]) / Math.max(h.length, this.q.W[target].length)) { slip = target - 1; this.pos = Math.min(this.pos, slip); }
    }
    this.paused = true; this.bad = null; this.strikes++;
    // only the end of a basmalah was clear before the sūrah's first word: that is no slip
    if (this.q.surahStart.includes(slip) && this.q.surah[slip] !== 1) {
      const gw = greedyWords(R, T), m = gw.findIndex((x, i) => i && lev(x.w, 'لرحيم') <= 1 && /رحم/.test(gw[i - 1].w));
      if (m > 0) { this._drop(Math.min(lenAt, (gw[m].b + 1) * HOP)); this.base = this.pos = slip; this.safe = -1; this.insert = null; this.bad = null; this.fresh = SR; this.lastAl = undefined; this.paused = false; return ev; }
    }
    ev.push({ type: 'mistake', index: slip, heard, late: heardFor });
    return ev;
  }
  // Words with the right letters: were the vowels right too? Looked at while the next words are said, and once
  // more with other sound in front before speaking up. A word is only ever corrected once for this.
  async _vowels(R, H, T, exp, al, n, o, snr, lenAt) {
    if (snr < 14) return null;
    for (let i = 1; i < n; i++) {
      const g = exp[i].g; if (g < 0 || exp[i - 1].g < 0 || this.vowelled.has(g) || al[i].b > T - 12 || al[i].gap > 4 || Math.abs(al[i].extra) > 1 || al[i].b - al[i].a < 3) continue;
      const id = g + ':' + this.epoch; if (this.seen.has(id)) continue;
      const stop = this.rests.some((m) => m >= (al[i].b - 4) * HOP && m <= ((al[i + 1] ? al[i + 1].a : T) + 4) * HOP), l = lookalike(this.q, g, R, H, T, al, i, stop);
      // the same answer from several looks, each with more sound around it, is as good as one strong one
      const th = l && this.q.inner && this.q.inner.has(l.form) ? o.VOWEL * 0.65 : l && this.q.synth && this.q.synth.has(l.form) ? o.ENDING : snr > 26 ? o.VOWEL * 0.6 : o.VOWEL;
      if (l && l.by >= th * 0.8) { const n = (this.vhits.get(id) || 0) + 1; this.vhits.set(id, n); if (n >= 4) { this.seen.add(id); return { g, form: l.form, a: al[i].a, by: l.by }; } }
      if (l && snr > 26 && l.by >= 3) { const k = id + l.form, n = (this.vhits.get(k) || 0) + 1; this.vhits.set(k, n); if (n >= 5) { this.seen.add(id); return { g, form: l.form, a: al[i].a, by: l.by }; } }
      if (!l || l.by < th) { if (al[i].b < T - (l ? 60 : 100) || (l && l.by < 0 && al[i].b < T - 24)) this.seen.add(id); continue; }
      const k = this.lead && this.lead.length >= 10 * HOP ? this.lead : new Float32Array(10 * HOP), x = new Float32Array(k.length + lenAt); x.set(k); x.set(this.buf.subarray(0, lenAt), k.length);
      const y = await this.infer(x), m = k.length / HOP, b = forceAlign(y.R, y.T, exp.slice(0, Math.max(n, al.length)).map((e) => e.w), Math.max(0, m - 2)); if (!b[i]) continue;
      const l2 = lookalike(this.q, g, y.R, y.H, y.T, b, i, stop); if (l2 && l2.by >= (this.q.synth && this.q.synth.has(l2.form) ? o.ENDING : o.VOWEL) * 0.75) return { g, form: l2.form, a: al[i].a, by: l.by };
    }
    return null;
  }
  // Asked "do you mean this sūrah?", he answers by reciting it: a few letters of its opening are enough, and the first short word may be lost
  _answered(R, T) {
    if (!(this.meant >= 0) || this.q.surah[this.pos] === this.q.surah[this.meant]) return null;
    const gw = greedyWords(R, T - 2), w = this.q.W.slice(this.meant, this.meant + 9).join('');
    for (let i = 0; i < gw.length; i++) { const x = gw.slice(i).map((g) => g.w).join(''), L = x.length; if (L < 5 || L > 30) continue; for (let d = 0; d <= 3; d++) if (lev(x, w.slice(d, d + L)) <= Math.floor(L / 7)) return { c: this.meant, f: gw[i].a, basmala: false }; }
    return null;
  }
  // The place of the first word left out, if three words or more from further on follow the last right word at once; or null
  _endOnly(R, T, from, gi) {
    const W = this.q.W, said = greedyWords(R, T, from + 1).map((x) => x.w); let e = gi; while (e + 1 < W.length && !this.q.isAyahStart.has(e + 1)) e++;
    if (!said.length || said.join('').length < 2 || !said.every((w, k) => w === W[e - said.length + 1 + k])) return false;
    const c = e - said.length + 1; return c > gi && c <= gi + 2 && !W.slice(Math.max(0, gi - 6), gi).includes(said[0]);      // and not a word he has just been through
  }
  _leftOut(R, T, al, exp, bad, gi, snr) {
    if (snr < 20 || this.flex || (this.twins && this.twins.length) || this.clock - (this.blurred ?? -99) < 14) return null;
    const W = this.q.W, gw = greedyWords(R, T), ends = [al[bad - 1].b, al[bad] && !al[bad].tail ? al[bad].b : -99];
    for (let i = 0; i + 3 <= gw.length; i++) {
      if (!ends.some((b) => gw[i].a >= b - 2 && gw[i].a - b <= 30)) continue;
      for (let c = gi + 2; c < Math.min(W.length - 3, gi + 32); c++) {
        let k = 0, n = 0; while (i + k < gw.length && gw[i + k].w === W[c + k]) n += gw[i + k++].w.length;
        if (k < 3 || n < 9 || i + k < gw.length - 1) continue;
        // not if they stand near here as well, before the place or at it
        const key = (x) => W[x] === W[c] && W[x + 1] === W[c + 1]; let twice = false; for (let x = Math.max(0, gi - 40); x < c; x++) if (key(x)) twice = true;
        if (twice) return null;
        return { at: gi > 0 && this.q.isAyahStart.has(gi - 1) && exp[bad - 1].g === gi - 1 && this.sure.get(gi - 1) === undefined ? gi - 1 : gi, to: c };
      }
    }
    return null;
  }
  // Other words were being heard where this one was due, a moment ago, and there was no noise, prompt or passenger to explain them
  _wasDoubted(g, snr, secs) { const d = this.inDoubt; return !!d && d.g >= g && d.g <= g + 1 && this.clock - d.t < secs && snr >= 20 && !this.flex && this.clock - (this.blurred ?? -99) >= 14; }
  // Any of the longer words from one place up to another, in the sound as it came with nothing taken out as silence: then they were not left out
  async _said(from, to) {
    const { R, T } = await this.infer(this._heard(this.clock - Math.min(11.5, this.clock - 0.1), this.clock)), due = this.q.W.slice(from, to).filter((w) => w.length >= 4), past = this.q.W.slice(Math.max(0, from - 4), from);
    return greedyWords(R, T).some((x) => x.w.length >= 4 && due.some((w) => { const e = lev(x.w, w); return e <= (w.length > 5 ? 2 : 1) && !past.some((v) => lev(x.w, v) <= e); }));
  }
  // Is the word in doubt there after all, in the sound as it came, with nothing taken out as silence?
  async _heardAll(al, exp, bad, o) {
    const d = Math.min(11.5, this.clock - 0.1), lead = exp[bad - 1]; if (d < 2 || lead.g < 0 || lead.w.length < 3) return false;
    const { R, T } = await this.infer(this._heard(this.clock - d, this.clock)), gw = greedyWords(R, T), words = exp.slice(bad - 1, bad + 3).map((e) => e.w);
    const due = exp[bad].w; if (due.length >= 4 && exp[bad + 2] && gw.some((x, i) => x.w === due && i + 2 < gw.length && gw[i + 1].w === exp[bad + 1].w && exp[bad + 2].w.startsWith(gw[i + 2].w))) return true;
    for (let i = gw.length - 1; i >= 0; i--) {
      if (lev(gw[i].w.slice(0, lead.w.length), lead.w) > (lead.w.length > 4 ? 2 : 1)) continue;
      const a = forceAlign(R, T, words, Math.max(0, gw[i].a - 2)); if (a.length < 3) return false;
      return a.slice(1, 3).every((x) => x.gap < o.TH * 0.6 && Math.abs(x.extra) < 2);
    }
    return false;
  }
  // Do the letters heard since frame f spell an opening (of any sūrah, or of an earlier āyah of this one)?
  // {c: where, f} once enough has been said, 'wait' while it could still become one, null if not.
  _opening(R, T, f, target, sStart, only) {
    const q = this.q, W = q.W, words = greedyWords(R, T - 2, f), s = words.map((x) => x.w).join(''); if (s.length < 3) return null;
    if (!this.opens) { this.opens = q.surahStart.map((c) => ({ c, w: W.slice(c, c + 9).join('') })); }
    const B = BASMALA.join(''), fit = (x, w) => { let e = 99; for (const d of [-1, 0, 1]) e = Math.min(e, lev(x, w.slice(0, Math.max(1, x.length + d)))); return e <= (x.length < 6 ? 0 : x.length < 9 ? 1 : x.length * 0.2); };
    let x = s, basmala = false, on = f;
    if (s.length >= B.length + 2 && lev(s.slice(0, B.length), B) <= 4) { basmala = true; let b = 99, at = 0; for (let k = B.length - 3; k <= B.length + 3; k++) { const e = lev(s.slice(0, k), B); if (e < b) { b = e; at = k; } } x = s.slice(at); let n = 0; for (const w of words) { if (n >= at - 1) { on = w.a; break; } n += w.w.length; } }
    else if (fit(s, B)) return only && s.length < 5 ? null : 'wait';
    if (only && !basmala) return null;
    const list = this.opens.concat(basmala ? [] : this._starts(sStart, target)), hits = list.filter((v) => Math.abs(v.c - target) > 2 && (basmala || x.length < 9 || (target > v.c && target - v.c < 45) || !this.similar(v.c, target)) && (fit(x, v.w) || (x.length >= 4 && fit(x, v.w.slice(1)))));
    if (!hits.length) return x.length < 3 && basmala ? 'wait' : null;
    // much the same words are due here anyway (وَٱلَّيۡلِ إِذَا يَغۡشَىٰهَا and وَٱلَّيۡلِ إِذَا يَغۡشَىٰ): he has gone nowhere
    // unless it is the āyah he has just finished, and that fits two letters better than what is due (لَّا يَنۡهَىٰكُمُ after إِنَّمَا يَنۡهَىٰكُمُ): he is saying it again
    const near = (w, k = 0) => Math.min(...[x, x.slice(1)].map((y) => Math.min(lev(y, w.slice(0, y.length)), k ? lev(y, w.slice(1, 1 + y.length)) : 99))), over = hits.length === 1 && !basmala && target > hits[0].c && target - hits[0].c < 45 ? near(hits[0].w, 1) : 99; const most = x.length > 14 ? 3 : 1; let doubt = false;
    if (!basmala) for (let c = Math.max(0, target - 8); c <= target + 8; c++) { const w = W.slice(c, c + 8).join(''), e0 = over <= most && c > target + 2 ? near(w) : lev(x, w.slice(0, x.length)); if (e0 > x.length * 0.3 || (over <= most && c !== target && e0 > over)) continue; const e = over <= most ? near(w) : 0; if (e <= over) return null; if (e < over + 2) doubt = true; }
    if (doubt) { this.torn = this.clock; return 'wait'; }
    if (hits.length === 1 && x.length >= (hits[0].more ? 12 : basmala ? 6 : this.silentFor > 0.4 || this.stopped ? 7 : 9)) return { c: hits[0].c, f: on, basmala };
    return 'wait';
  }
  _starts(from, to) {                              // earlier āyāt he could return to; a refrain says nothing about where he is
    const l = [], n = new Map(), end = this.q.surahStart.find((c) => c > to) || this.q.W.length, open = (c) => this.q.W.slice(c, c + 3).join(' ');
    for (let c = from; c < end; c++) if (this.q.isAyahStart.has(c)) n.set(open(c), (n.get(open(c)) || 0) + 1);
    for (let c = to - 15; c >= Math.max(this.range[0], from + 1) && l.length < 60; c--) if (this.q.isAyahStart.has(c) && n.get(open(c)) === 1) l.push({ c, w: this.q.W.slice(c, c + 9).join('') });
    // the long āyah he is in, or has just finished, always counts: where it opens like another (لَقَدۡ كَانَ فِي), more of it has to be heard
    let c = to - 1; while (c > from && !this.q.isAyahStart.has(c)) c--; if (c > from && c <= to - 15 && c >= this.range[0] && n.get(open(c)) > 1) l.push({ c, w: this.q.W.slice(c, c + 9).join(''), more: true });
    return l;
  }
  get safe() { return this._safe; }
  set safe(v) { this._safe = v; if (v === -1) this.sure = new Map(); }
  _pickedUp(R, T, exp, o, startF, gi) {
    let wait = false; const W = this.q.W, sStart = this._floor(gi);
    for (let n = this.rests.length - 1; n >= 0 && n >= this.rests.length - 3; n--) {
      const f = Math.round(this.rests[n] / HOP); const cut = f < 6 && this.stopAt === this.base;                             // the window begins at the stop: what came before is settled
      if ((f < 6 && !cut) || f > T - 5) continue;
      const g = greedyWords(R, T - EDGE, Math.max(0, f - 2));
      if (cut && !g.length) { wait = wait || T - f < 25; continue; }
      const A = cut ? [] : forceAlign(R, f, exp.map((e) => e.w)); let k = 0;
      while (k < A.length && (k === 0 || (A[k].gap < o.TH && Math.abs(A[k].extra) < 3))) k++;      // the first word may have lost its start
      if (k < A.length && A.length >= 2 && A.slice(-2).every((x) => x.gap < o.TH * 0.6 && Math.abs(x.extra) < 2)) k = A.length;
      if (k === 1 && A[0].gap >= o.TH) continue;
      if (!cut && (!k || exp[k - 1].g < 0 || k < A.length - 1)) continue;                    // the part before the stop has to be right
      if (A.tail && A.tail.gap >= o.TH && A.tail.said.length >= 4) continue;
      if (!cut && greedyWords(R, f, A[k - 1].b + 1).map((x) => x.w).join('').length >= 4) continue;       // something else was already said before the stop
      if (!g.length) { wait = wait || T - f < 25; continue; }
      const next = cut ? this.base : exp[k - 1].g + 1, s0 = g.map((x) => x.w).join('').slice(0, 16); let best = null;
      for (let c = next; c >= Math.max(this.range[0], sStart, next - 16); c--) {
        const ahead = W.slice(c, c + 7).join('');
        for (let d = 0; d <= 3; d++) { const s = s0.slice(d); if (s.length < 3) break;
          for (let u = 0; u <= (c === next ? 0 : 2); u++) { const w = ahead.slice(u); let e = 99; for (const x of [-1, 0, 1]) e = Math.min(e, lev(s, w.slice(0, Math.max(1, s.length + x)))); const cost = (e + (d + u) * 0.4) / s.length; if (!best || cost < best.cost - 1e-9) best = { c, cost, n: s.length, e }; } }
      }
      if (s0.length < 5 && T - f < 40) { wait = true; continue; }                  // too little since the stop to tell
      if (best && best.n >= 6 && best.cost <= 0.27 && (best.c < next || best.cost <= 0.12)) return { c: best.c, f };
      if (best && best.n >= 6 && best.cost <= 0.4 && T - f < 62) { wait = true; continue; }
      if ((!best && T - f < 45) || (best && best.n < 6 && best.cost <= 0.34)) wait = true;
    }
    return wait ? 'wait' : null;
  }
  // roughly the words around here, misheard in places? Then it was recitation, not a command
  // the last run of at least n heard words (len letters) that stand one after another between lo and hi
  _run(gw, lo, hi, n, len) {
    const W = this.q.W; for (let i = gw.length - n; i >= 0; i--) for (let c = Math.max(0, lo); c < Math.min(hi, W.length); c++) {
      let k = 0, l = 0; while (i + k < gw.length && (gw[i + k].w === W[c + k] || (i + k === gw.length - 1 && gw[i + k].w.length > 2 && (W[c + k] || '').startsWith(gw[i + k].w)))) l += gw[i + k++].w.length; if (k >= n && l >= len) return { i, c };
    }
    return null;
  }
  _elsewhere(gw, target) {
    const W = this.q.W; for (let first = 0; first <= 1; first++) for (const cut of [0, 1]) {
      const w = gw.slice(first, gw.length - cut).map((x) => x.w); if (w.length < 4 || w.join('').length < 14) continue; let at = -1, n = 0;
      for (let c = this.range[0]; c + w.length <= this.range[1]; c++) { if (W[c] !== w[0]) continue; let k = 1; while (k < w.length && W[c + k] === w[k]) k++; if (k === w.length) { n++; at = c; } }
      if (n === 1 && Math.abs(at - target) > w.length + 2) return { c: at, first };
    }
    return null;
  }
  _again(R, T, target, al = [], exp = []) {
    const gw = greedyWords(R, T), q = this.q, W = q.W, n = gw.length, floor = this._floor(target); let wait = false;
    // the same word said over and over while he thinks of the next
    for (const c of [target - 1, target]) if (c >= 0 && W[c].length > 1) {
      const same = (w, last) => w === W[c] || (W[c].length > 3 && lev(w, W[c]) <= 1) || (last && W[c].startsWith(w)), on = n > 2 && (W[c + 1] || '').startsWith(gw[n - 1].w) && !same(gw[n - 1].w) ? 1 : 0, z = n - on;      // on: and he has gone on to it
      let k = z; while (k > 0 && same(gw[k - 1].w, !on && k === z)) k--;
      if (z - k >= 2 && gw.slice(k, z).some((x) => x.w.startsWith(W[c])) && gw[k].w.length > 1) return { a: gw[n - 1].a, c: c + on };
    }
    // the word where the match begins is the one he said the first time, not a second saying of it: nothing was gone over
    const first = (p, a) => { const i = exp.findIndex((x) => x.g === p); return i >= 0 && i < al.length && p < target && Math.abs(al[i].a - a) <= 5; };
    for (let e = n - 1; e >= Math.max(0, n - 5); e--) {
      const all = gw.slice(e).map((x) => x.w).join('');
      for (let d = 0; d <= Math.max(0, gw[e].w.length - 3); d++) {       // two words may have run together
        const t = all.slice(d); if (t.length < 5) break;
        for (let p = Math.max(target, Math.min(target + 16, this.far ?? -1)); p >= Math.max(0, target - 14); p--) {       // or words further on that he has been past already
          if (p < floor || q.surah[p] > q.surah[target]) continue; if (first(p, gw[e].a) && !gw.slice(0, e).some((x) => x.w.length > 2 && lev(x.w, gw[e].w) <= 1)) continue; let ahead = '', k = p, past = 0; while (ahead.length < t.length && k < W.length) { ahead += W[k]; if (k === target) past = ahead.length; k++; }
          if (p === target && p > this.base && (this.far ?? -1) < target && !gw.slice(Math.max(0, e - 3), e).some((x) => x.w === W[p - 1] || (x.w.length > 2 && lev(x.w, W[p - 1]) <= 1))) continue;      // the word before was left out
          const same = (len) => len >= 7 && ahead.slice(0, len) === t.slice(0, len);
          // all of it as written; or all but the last letter, when what was asked for is already behind him
          const rest = t.slice(past), next = ahead.slice(past), near = past && t.slice(0, past) === ahead.slice(0, past) && past >= 4 && rest.length >= 5 && lev(rest, next.slice(0, rest.length)) <= 1;      // what was asked for is said, and nearly all of the next word
          // over a road one letter in nine is misheard; and the first five letters of the āyah are enough to wait for the next word
          const loose = p <= target - 2 && k <= target + 1 && t.length >= 9 && lev(t, ahead.slice(0, t.length)) <= (t.length >= 15 ? 2 : 1);
          if (!loose && p < target && q.wi[p] === 0 && t.length >= 5 && t.length < 9 && lev(t, ahead.slice(0, t.length)) <= (t.length > 6 ? 1 : 0)) wait = true;
          if (t.length > 5 && (loose || near || (past && t.length >= past + 3 && ahead.slice(0, t.length) === t) || same(t.length) || (past && t.length - 1 >= past + 3 && same(t.length - 1)))) { if (k - p < 2) continue; return { a: gw[e].a, c: p }; }
        }
      }
    }
    // gone back to the very start of a long āyah, further than the words looked at above. Its first letters are easily lost, and an opening
    // is like nothing further on in its own āyah (2 places in 15,868), so a letter or two misheard does not hide it
    // (and the same when that āyah has only just been finished, and the first word or two of the next are due)
    const s1 = target - q.wi[target], s0 = q.wi[target] < 3 && s1 > floor ? s1 - 1 - q.wi[s1 - 1] : s1; if (s0 >= floor && s0 < target - 14) { const ahead = W.slice(s0, s0 + 9).join('');
      for (let e = Math.max(0, n - 6); e < n; e++) { const t = gw.slice(e).map((x) => x.w).join(''), L = t.length; if (L < 5 || L > 34) continue;
        for (let x = 0; x <= Math.min(3, W[s0].length - 2); x++) { const d = lev(t, ahead.slice(x, x + L)); if (L >= 9 && n - e > 1 && d <= (L >= 15 ? 2 : 1)) return { a: gw[e].a, c: s0 }; if (L < 9 && (d <= (L > 6 ? 1 : 0) || (d <= 2 && t.slice(0, 3) === ahead.slice(x, x + 3)))) wait = true; } } }
    return wait ? { wait } : null;
  }
  nearby(s, g = this.pos >= 0 ? this.pos : this.base) {
    // most of it in one unbroken run of letters that stand right here: recitation, however blurred the rest
    const one = s.replace(/(.)\1+/g, '$1'), here = this.q.W.slice(Math.max(0, g - 10), g + 4).join('').replace(/(.)\1+/g, '$1'), need = Math.max(4, Math.ceil(one.length * 0.6));
    for (let i = 0; i + need <= one.length; i++) if (here.includes(one.slice(i, i + need))) return true;
    if (s.length < 5) return false;
    for (let c = Math.max(0, g - 14); c <= g + 3; c++) { const w = this.q.W.slice(c, c + 12).join('');
      for (let u = 0; u <= 2; u++) for (let d = 0; d <= 1; d++) { const x = s.slice(d); for (const l of [-1, 0, 1]) if (lev(x, w.slice(u, u + x.length + l)) <= x.length * 0.3) return true; } }
    return false;
  }
  // do these letters stand somewhere close by, before or after? Then it is recitation, however unsure it sounds
  _near(words) {
    const W = this.q.W.slice(Math.max(0, this.pos - 40), this.pos + 80); if (words.some((x) => x.length >= 4 && W.some((w) => w.length >= 4 && lev(w, x) <= (x.length > 5 ? 1 : 0)))) return true;
    const s = words.join('').slice(0, 14); if (s.length < 4) return false; const t = W.join(''), most = Math.floor(s.length * 0.3);
    for (let i = 0; i + s.length <= t.length; i++) if (lev(t.slice(i, i + s.length), s) <= most) return true; return false;
  }
  // Recitation, a breath, and then something that does not sound like recitation: how many seconds of it there are at the end, or 0
  _after(R, T, len) {
    const still = Math.min(this.silentFor, this.vad.hang > 0 ? 9 : 0.36), end = T - Math.round(still * FPS); let d = 0;
    for (let k = this.rests.length - 1; k >= 0; k--) { const r = this.rests[k], s = (len - r) / SR - still, f = Math.ceil(r / HOP); if (s > 3.6) break; if (s < 0.25 || end - f < 5) continue; if (sureness(R.subarray(f * C), end - f) > -0.1 && (s < 0.4 || greedyWords(R, end, f).length)) break; d = s; }      // no letters in it at all is no recitation either
    return d;
  }
  // How far back he can have gone: the start of this sūrah, or, when the one before has only just been finished, the start of that:
  // people say the last āyah of a sūrah again, and the next sūrah has not begun
  _floor(target) {
    const n = this.q.surah[target], s = this.q.surahStart[n - 1], before = n > 1 ? this.q.surahStart[n - 2] : 0;
    return n > 1 && ((target - s < 3 && this.lastPlace >= before && this.lastPlace < s) || (target - s < 8 && this.came === s && this.lastPlace >= s && this.lastPlace < s + 8)) ? before : s;
  }
  _oneBack() { return this.q.surahStart.includes(this.pos) ? this.pos : this.pos - 1; }      // never into the sūrah before
  uttId(mark) { return (mark > 0 ? 'm' + this.markSeq : 'start') + ':' + this.epoch; }
  // He has only just stopped, and what he said does not sound like recitation: the sound of it, so that the other ear can
  // begin before it is certain that he has finished. Given once for each stop.
  probe() {
    const d = this.lastSpeech - this.saidFrom, t = this.tail; if (this.paused || this.asleep || this.hold || !this.wantCommands || !(d >= 0.35 && d <= 3.6) || this.silentFor < 0.24 || this.silentFor > 1 || this.probed === this.lastSpeech || !t || t.from !== this.saidFrom || (d > 1.3 && t.s > -0.06)) return null;
    this.probed = this.lastSpeech; return { at: this.lastSpeech, sure: t.s, samples: this._heard(this.saidFrom - 0.12, this.lastSpeech + 0.15) };
  }
  /* asked for help: also count words already said but not yet confirmed (e.g. the last word of an āyah just finished) */
  async settle() {
    if (this.mode === 'track' && this.told && this.told.len === this.len) { this.pos = this.told.pos; this.told = null; return this.pos; }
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
  commandResult(token, name, english = false) {        // english: the words were written down, so it was no recitation
    const h = this.home; if (h && h.token === token) {                 // that was talk: he is where he was before it
      this.home = null; if (!name && english && this.lastSpeech <= h.to + 0.4 && !(h.pos >= 0 && this.pos - h.pos >= 4 && this.pos - h.pos < 200)) { this.len = 0; this._restCut(); this.lead = null; this.marks = []; this.rests = []; this.cache = null; this.bad = null; this.lastAl = undefined; if (h.pos >= 0 && this.mode === 'track') this.base = this.pos = h.pos; }
    }
    if (this.hold === token) this.hold = null; if (name) this.talkFrom = this.saidFrom = undefined;
    const c = this.cutAt; if (c && c.token === token) {                // English is never judged as recitation, whatever was asked
      if (!name && !(english && c.talk)) return; this.cutAt = null; if (c.epoch === this.epoch && this.len >= c.to) { this.buf.copyWithin(c.from, c.to, this.len); this.len -= c.to - c.from; this._restCut(); this.marks = this.marks.filter((m) => m < c.from); if (this.len > c.from) this.marks.push(c.from); this.rests = this.rests.filter((m) => m <= c.from); this.cache = null; this.bad = null; this.lastAl = undefined; if (this.told) { if (!name) this.pos = Math.max(this.told.pos, Math.min(this.pos, this.told.pos)); this.told.len = this.len; } }
      return;
    }
    if (name && this.checked === token) { const m = this.marks.length ? this.marks.pop() : 0; this.len = Math.min(this.len, m); this._restCut(); this.cache = null; this.bad = null; this.lastAl = undefined; }
  }
  /* after the correction has been played: carry on from the corrected word */
  _beside(g) {
    const W = this.q.W, lo = Math.max(0, this.beside - 6), hi = Math.min(W.length, this.beside + 26), same = (a, b) => a === b || (Math.min(a.length, b.length) >= 3 && lev(a, b) <= (Math.max(a.length, b.length) >= 5 ? 1 : 0)); let best = null;
    for (let f = 0; f < Math.min(3, g.length - 2); f++) for (let c = lo; c < hi; c++) { let k = 0, n = 0; while (f + k < g.length && c + k < W.length && same(g[f + k].w, W[c + k])) n += W[c + k++].length; if (k >= 3 && n >= 8 && (!best || k > best.k)) best = { k, first: f, at: c }; }
    return best;
  }
  resume(index, research = false, upto = -1) {
    this.beside = research ? index : -1;
    this.doubted = false; this.startedFrom = index; this.far = -1;
    this.len = 0; this._restCut(); this.lead = null; this.marks = []; this.rests = []; this.fresh = 0; this.bad = null; this.insert = null; this.paused = false; this.missed = null; this.cache = null; this.lastAl = undefined; this.hold = null; this.epoch++; this.startedFresh = true;
    this.told = null;      // where he was at his last question is no longer where he is: kept, it took him back two āyāt as soon as he fell quiet
    this.vad.sil = 0; this.vad.hang = 0; this.vad.pre = new Float32Array(0);
    // right after a correction or prompt, carrying on from anywhere a little ahead is accepted without a fuss
    this.safe = -1; this.flex = Math.min(this.q.W.length - 1, Math.max(upto + 2, index + (this.strikes ? 20 : 5)));
    this.twins = [];
    if (research || this.strikes >= 3) { this.anchor = research ? null : { i: index, t: this.clock }; this.mode = 'search'; this.strikes = 0; this.pos = -1; } else { this.base = index; this.pos = index; this.mode = 'track'; }
  }
  mute() { this.paused = true; }
  rest(on) { this.told = null; this.asleep = on; this.restFrom = this.restAt = 0; this.cutAt = null; this.paused = false; this.hold = null; this.len = 0; this.lead = null; this.marks = []; this.rests = []; this.cache = null; this.bad = null; }
  startAt(index) { this.base = index; this.pos = index; this.mode = 'track'; }
}
