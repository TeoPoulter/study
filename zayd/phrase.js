// Chooses which words of an āyah to play as a correction, and where to cut them out of the reciter's own
// continuous recording, so that joined words stay joined. No DOM here: the test bank uses the same code.
const letters = (t) => (t.match(/[\u0621-\u064A\u0671]/g) || []).length;
const joinsBack = (t) => /^\u0671/.test(t) || /^[\u0621-\u064A]\u0651/.test(t);  // starts with a silent alif, or merged into the word before
// tokens: the āyah's words as written. w: the word to correct (from 0). more: how many words after it.
export function planPhrase(tokens, w, more = 1) {
  const n = tokens.length; let from = w, to = Math.min(n - 1, w + more);
  for (let k = 0; k < 2 && from > 0 && joinsBack(tokens[from]); k++) from--;
  // do not stop on a small word that leans on the next one (في، من، إلى)
  while (to < n - 1 && to - from < 5 && letters(tokens[to]) <= 3) to++;
  if (n - 1 - to === 1 && to - from < 5) to++;                       // one word from the end: finish the āyah
  return { from, to };
}
// The quietest moment near a word boundary. x: samples, sr: sample rate, t: seconds. Returns {t, depth}: how far
// below its surroundings the sound falls there, in dB.
export function quietest(x, sr, t, reach = 0.12) {
  const W = Math.round(sr * 0.01), a = Math.max(0, Math.round((t - reach) * sr)), b = Math.min(x.length - W, Math.round((t + reach) * sr));
  let best = Infinity, at = t; const db = [];
  for (let i = a; i < b; i += W) { let e = 0; for (let k = 0; k < W; k++) e += x[i + k] * x[i + k]; const v = 10 * Math.log10(e / W + 1e-10), c = (i + W / 2) / sr; db.push(v); const s = v + 25 * Math.abs(c - t); if (s < best) { best = s; at = c; } }
  if (!db.length) return { t, depth: 0 };
  const sorted = [...db].sort((p, q) => p - q);
  return { t: at, depth: sorted[Math.floor(sorted.length * 0.85)] - sorted[0] };
}
// Where each word begins and ends in the recording, found by listening to it with the same recogniser ahead of time,
// a stretch of the āyah at a time, so that a correction can start at once. x: samples at 16 kHz; times: [[start, end]]
// per word in seconds, roughly right; words: the letters of each word.
export function stretches(times) {                    // [[first, last]] words: about seven seconds each
  const out = []; for (let a = 0; a < times.length;) { let b = a; while (b + 1 < times.length && times[b + 1][1] - times[a][0] < 7) b++; out.push([a, b]); a = b + 1; }
  return out;
}
// Fills cuts[k], the place to cut before word k (cuts[n] is the end), for one stretch; null where it is not sure.
export async function cutsAhead(cuts, x, times, words, [first, last], infer, align) {
  const n = words.length, SR = 16000, FPS = 25, a = Math.max(0, first - 1), b = Math.min(n - 1, last + 1);
  const t0 = a === 0 ? 0 : Math.max(0, times[a][0] - 0.12), t1 = b === n - 1 ? x.length / SR : Math.min(x.length / SR, times[b][1] + 0.12);
  for (let k = first; k <= last + 1; k++) if (cuts[k] === undefined) cuts[k] = null;
  if (t1 - t0 > 25) return;
  // between the last letter of one word and the first of the next, at the quietest point; the recogniser marks
  // a letter slightly after it begins, so the cut leans early
  const { R, T } = await infer(x.slice(Math.round(t0 * SR), Math.round(t1 * SR))), al = align(R, T, words.slice(a, b + 1)), at = (w) => al[w - a], sure = (w) => at(w) && at(w).gap < 4;
  for (let k = first; k <= last + 1; k++) {
    if (k === 0) { if (sure(0)) cuts[0] = Math.max(0, at(0).a / FPS + t0 - 0.22); continue; }
    if (k === n) { if (sure(n - 1)) cuts[n] = x.length / SR; continue; }
    if (!sure(k - 1) || !sure(k)) continue;
    const p = at(k - 1).b / FPS + t0, q = at(k).a / FPS + t0, z = quietest(x, SR, Math.max(p + 0.03, q - 0.09), Math.min(0.08, Math.max(0.03, (q - p) / 2)));
    cuts[k] = Math.min(Math.max(z.t, p + 0.02), q - 0.02);
  }
}
// Phrases that could be played from cuts that are ready, best first. Slow reciters hold a word for seconds, so
// the length counts in seconds: a correction has to be short, start just before the slip and end on a whole thought.
const LEAD = 3;                                        // words before the slip, at most, as a teacher would go back
const paused = (t) => /[\u06D6-\u06DB]/.test(t);       // a place to stop is marked after this word
export function rankPhrases(cuts, tokens, w, more, lead) {
  const n = tokens.length, out = [], plan = planPhrase(tokens, w, more);
  for (let from = lead ? Math.max(0, w - LEAD) : plan.from; from <= (lead ? w : plan.from); from++) for (let to = w; to <= (lead ? Math.min(n - 1, w + more + 3) : plan.to); to++) {
    if (cuts[from] == null || cuts[to + 1] == null) continue; const len = cuts[to + 1] - cuts[from]; if (len > 14 || len < 0.25) continue;
    let cost = Math.max(0, len - 6 - 1.5 * (more - 1)) + 2.5 * Math.max(0, Math.min(more, n - 1 - w) - (to - w)) + (lead ? 0 : 0.01 * (plan.to - to));
    if (lead) {
      if (from === w && w > 0) cost += 6; cost += 0.7 * Math.max(0, w - 1 - from) + 0.7 * Math.max(0, to - w - more);
      if (from > 0) { if (paused(tokens[from - 1])) cost -= 1; else if (/^\u0671/.test(tokens[from])) cost += 4; else if (joinsBack(tokens[from])) cost += 1.2; }
    }
    if (to < n - 1) { if (paused(tokens[to])) cost -= 0.7; else if (letters(tokens[to]) <= 3) cost += 2; if (n - 2 === to) cost += 0.7; }
    out.push({ from, to, start: cuts[from], end: cuts[to + 1], cost });
  }
  return out.sort((x, y) => x.cost - y.cost);
}
// After a slip, one word to go back to: where the phrase began, or a word or two before the slip when that is far.
// It says where, not what: he knows the rest. Returns {from, to}, never reaching the slip itself unless it opens the āyah.
export function placeWord(tokens, w) {
  if (w === 0) return { from: 0, to: 0 };
  let r = w - 1; while (r > 0 && !paused(tokens[r - 1])) r--;
  if (w - r > 7) { r = Math.max(1, w - 2); while (r > 1 && w - r < 4 && (joinsBack(tokens[r]) || letters(tokens[r]) <= 3)) r--; }
  let to = r; while (to + 1 < w && letters(tokens[to]) <= 3) to++;
  return { from: r, to };
}
// The stretch between two places to stop that word w is in.
export function stretchOf(tokens, w) { let a = w, b = w; while (a > 0 && !paused(tokens[a - 1])) a--; while (b < tokens.length - 1 && !paused(tokens[b])) b++; return [a, b]; }
const plain = (s) => s.replace(/(.)\1+/g, '$1');
// Is this phrase, played back to the recogniser, heard whole: nothing clipped?
export async function heardWhole(x, words, p, { infer, greedy, lev }) {
  const y = x.slice(Math.round(p.start * 16000), Math.round(p.end * 16000)), pad = new Float32Array(y.length + 16000);
  for (let i = 0; i < y.length; i++) pad[i + 4000] = y[i] * Math.min(1, i / 320, (y.length - i) / 800);
  const { R, T } = await infer(pad), got = plain(greedy(R, T).map((g) => g.w).join('')), want = plain(words.slice(p.from, p.to + 1).join(''));
  let best = 99; for (let i = 0; i <= 3; i++) for (let j = 0; j <= 3; j++) best = Math.min(best, lev(got.slice(i, got.length - j), want));   // silence at the edges can be heard as a letter or two
  return best <= (want.length > 7 ? 1 : 0);
}

// Says the same recording a little faster without changing the voice: short overlapping pieces are laid closer
// together, each moved to where it lines up best with the one before (WSOLA). rate: 1 to 1.25.
export function quicken(x, sr, rate, ease = 0) {               // ease: seconds at the start left as they were recorded, so the first word is easy to catch
  if (!(rate > 1.03)) return x;
  if (ease && x.length > (ease + 0.4) * sr) { const k = Math.round(ease * sr), tail = quicken(x.subarray(k), sr, rate), y = new Float32Array(k + tail.length); y.set(x.subarray(0, k)); y.set(tail, k); return y; }
  const N = Math.round(sr * 0.03) & ~1, H = N >> 1, S = Math.round(sr * 0.008), step = sr > 24000 ? 4 : 2, out = new Float32Array(Math.ceil(x.length / rate) + N), win = new Float32Array(N);
  for (let i = 0; i < N; i++) win[i] = 0.5 - 0.5 * Math.cos(2 * Math.PI * i / N);
  let last = 0, o = 0;
  for (let i = 0; i < H; i++) out[i] = x[i] || 0;
  for (let i = H; i < N; i++) out[i] = (x[i] || 0) * win[i];
  for (o = H; ; o += H) {
    const want = Math.round(o * rate), next = last + H; if (want + S + N >= x.length || next + H >= x.length) break;
    let best = -Infinity, at = want;
    const score = (p, k) => { let c = 0, e = 1e-9; for (let i = 0; i < H; i += k) { c += x[p + i] * x[next + i]; e += x[p + i] * x[p + i]; } return c / Math.sqrt(e); };
    for (let p = Math.max(0, want - S); p <= want + S; p += step) { const c = score(p, step); if (c > best) { best = c; at = p; } }
    const mid = at; best = -Infinity; for (let p = Math.max(0, mid - step); p <= mid + step; p++) { const c = score(p, 2); if (c > best) { best = c; at = p; } }
    for (let i = 0; i < N; i++) out[o + i] += x[at + i] * win[i];
    last = at;
  }
  // the end is kept as it was recorded
  const rest = last + H; let n = Math.min(out.length - o, x.length - rest); for (let i = 0; i < n; i++) out[o + i] = i < H ? out[o + i] + x[rest + i] * (1 - win[H + i]) : x[rest + i];
  return out.subarray(0, o + n);
}
// How much to quicken, from his pace and the reciter's (letters a second). Never slower than the recording.
export const paceFor = (his, reciters) => his > 0 && reciters > 0 ? Math.min(1.25, Math.max(1, his / reciters)) : 1;
