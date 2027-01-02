// Which sūrah was named? No DOM here: the test bank uses the same code.
const LET = 'بتثجحخدذرزسشصضطظعغفقكلمنهوي';
// What the recitation model wrote for a sound: letters and, in Latin letters, its vowels.
const VOWEL = 'auiAUI';
export function writeDown(R, H, T) {
  const C = R.length / T; let o = '', p = '';
  for (let t = 0; t < T; t++) {
    let m = R[t * C], k = ''; if (R[t * C + 1] > m) { m = R[t * C + 1]; k = ' '; }
    for (let c = 0; c < LET.length; c++) if (R[t * C + c + 2] > m) { m = R[t * C + c + 2]; k = LET[c]; }
    if (H) for (let v = 1; v < 7; v++) if (H[t * 7 + v] > m) { m = H[t * 7 + v]; k = VOWEL[v - 1]; }
    if (k && k !== p) o += k; p = k;
  }
  return o;
}
// Which sūrah was named? Two ears wrote down what they heard, one in English letters and one in Arabic ones, both
// badly. This table was learnt from many voices saying every sūrah's name, and everyday talk that names none (0).
// "I think we'll read sir Mulk now" -> "mulk": what stands after the word for sūrah, without the politeness around it
function named(en) {
  const t = en.replace(/( ?(for me|to me|now|today|please|thanks|then))+$/, ''), m = /^(?:.*?)\b(?=s[aeiou]+r+[aeiouy]*h?\b|s[aeiou]+r+[aeiou]+[a-z]{3,})/.exec(t);
  return (m ? t.slice(m[0].length) : t).replace(/ /g, '');
}
export function makeNameReader(buffer) {
  const n = new DataView(buffer).getUint32(0, true), h = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, 4, n))), w = new Int8Array(buffer, 4 + n), K = h.classes.length;
  const maps = []; let at = 0; for (const g of h.g) { maps.push(new Map(g.map((s, i) => [s, at + i]))); at += g.length; }
  const pieces = h.k || [4, 3];
  return (en, ar) => {                                // [{n, p}] best first
    const plain = en.normalize('NFD').toLowerCase().replace(/[^a-z ]/g, '').replace(/ +/g, ' ').trim(), s = h.b.slice(), texts = ['^' + plain.replace(/ /g, '') + '$', named(plain).slice(-14) + '$', '^' + (ar || '').replace(/ /g, '') + '$']; if (maps.length === 2) texts.splice(1, 1);
    texts.forEach((t, k) => {
      const seen = new Map(), c = [...t]; for (let i = 0; i < c.length; i++) for (let l = 1; l <= pieces[k] && i + l <= c.length; l++) { const f = maps[k].get(c.slice(i, i + l).join('')); if (f !== undefined) seen.set(f, (seen.get(f) || 0) + 1); }
      let sq = 0; for (const [f, v] of seen) { const x = 1 + Math.log(v); seen.set(f, x); sq += (x * h.i[f]) ** 2; }
      const len = Math.sqrt(sq) || 1; for (const [f, v] of seen) { const x = v / len * h.s[f]; for (let j = 0; j < K; j++) s[j] += x * w[f * K + j]; }
    });
    const top = Math.max(...s); let z = 0; for (let j = 0; j < K; j++) z += (s[j] = Math.exp(s[j] - top));
    return s.map((v, j) => ({ n: h.classes[j], p: v / z })).sort((a, b) => b.p - a.p);
  };
}
