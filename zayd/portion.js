// Part of a sūrah or a juz: "the second half of Sūrah aṭ-Ṭūr", "the last three quarters", "the last ten āyāt", "from āyah 10 to 20".
import { numberIn, surahIn, askedIn, closest } from './commands.js';
const plain = (t) => t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[ʿʾʼ‘’'`]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
const AYAT = '(?:ayahs?|ayat|ayaat|aya|verses?|eyes|ires|iyas|ayers|lines)', JUZ = /\b(?:juz|juzz|jews|juice|jus|joz)\b/;
const num = (s) => numberIn(s.split(' '), true);
function part(t) {
  let m = /\b(?:(first|second|last|final|other|top|bottom|back|front|latter|1st|2nd) half|half ?way|(?:the |from )(?:the )?middle)\b/.exec(t); if (m) return !m[1] ? [0.5, 1] : /first|top|front|1st/.test(m[1]) ? [0, 0.5] : [0.5, 1];
  m = /\b(first|last|final) (?:three|3) (?:quarters?|fourths?)\b/.exec(t); if (m) return m[1] === 'first' ? [0, 0.75] : [0.25, 1];
  m = /\b(first|last|final) (?:two|2) thirds?\b/.exec(t); if (m) return m[1] === 'first' ? [0, 2 / 3] : [1 / 3, 1];
  m = /\b(first|second|third|fourth|last|final) quarter\b/.exec(t); if (m) { const k = { first: 0, second: 1, third: 2 }[m[1]] ?? 3; return [k / 4, (k + 1) / 4]; }
  m = /\b(first|second|middle|third|last|final) third\b/.exec(t); if (m) { const k = { first: 0, second: 1, middle: 1 }[m[1]] ?? 2; return [k / 3, (k + 1) / 3]; }
  if (/\b(?:near|towards?|close to|just before) the end\b|\bthe (?:last|final|end|back) (?:part|bit|section|end)\b|\btail end\b|\bthe end of (?:the )?s[uo]\w*r/.test(t)) return [0.8, 1];
  return null;
}
// -> { frac: [a, b] } | { ayat: n, from: 'first' | 'last' } | { ayah: [a, b] }, with surah or juz when one was named
export function portionIn(text) {
  const t = plain(text).replace(/ (?:to|for) (?:me|us)$/, ''); if (!t || t.split(' ').length > 32 || /\b(?:half|third|quarters?|middle|end) of (?:the |my |his |her |our |their |a )?(?:match|game|day|week|month|year|show|film|movie|season|road|night|street|class|lesson|meeting|book|essay|exam|room|class)\b|\bhalf ?(?:time|past|way (?:there|home))\b|\b(?:watch\w*|scored|match|game|film|telly|tv)\b|\b(?:he|she|they|dad|mum) (?:did|read|does|is|was|scored|played)\b/.test(t)) return null; let p = null, m;
  const f = part(t); if (f) p = { frac: f };
  // "half of Sūrah al-Mulk", "ten āyāt of Sūrah al-Kahf": asked for plainly, and from the start of it
  if (!p && /^(?:(?:ok|okay|so|lets|let s|can we|can i|i want to|just|please|do|read|revise|recite|start|test me on) )*(?:the )?(?:one )?half (?:of |a )?(?:the )?(?:s[uo]r\w* |juz)/.test(t)) p = { frac: [0, 0.5] };
  if (!p && (m = new RegExp(`^(?:(?:ok|okay|so|lets|let s|can we|can i|i want to|just|please|do|read|revise|recite) )*(?!(?:the )?(?:first|last|final|next|other|more|another|skip|\\w+ more)\\b)((?:[a-z]+ )?[a-z0-9]+) ${AYAT} (?:of|from) (?:the )?s[uo]r\\w* `).exec(t))) { const n = num(m[1]); if (n > 1) p = { ayat: n, from: 'first' }; }
  if (!p && (m = new RegExp(`\\b(first|last|final) ((?:[a-z0-9]+ ){1,3})${AYAT}\\b`).exec(t))) { const n = num(m[2].trim()); if (n > 1) p = { ayat: n, from: m[1] === 'first' ? 'first' : 'last' }; }
  if (!p && (m = new RegExp(`\\b(?:from )?${AYAT} ((?:[a-z0-9]+ ){1,3}?)(?:to|till|until|through|up to) (?:${AYAT} )?([a-z0-9]+(?: [a-z0-9]+)?)\\b`).exec(t))) { const a = num(m[1].trim()), b = /^(?:the )?end\b/.test(m[2]) ? 999 : num(m[2]); if (a && b > a) p = { ayah: [a, b] }; }
  if (!p) return null;
  const j = /\b(?:juz|juzz|jews|juice|jus|joz) (?:number )?((?:twenty |thirty )?[a-z0-9]+)\b/.exec(t), jn = j ? num(j[1]) : null; if (jn >= 1 && jn <= 30) return { ...p, juz: jn };
  const jn2 = /\bjuz+ (?:am+a?h?|um+a|em+a)\b/.test(t) ? 30 : /\bjuz+ tabar\w+\b/.test(t) ? 29 : 0; if (jn2) return { ...p, juz: jn2 };
  const named = askedIn(text), after = /\b(?:of|from|in|on) (?:the )?(?!the\b|this\b|that\b|it\b|sura|aya|juz|first|second|last|final|half|middle)([a-z]+(?: [a-z]+)?)$/.exec(t); let s = named && !/^(?:from|please|again|and|the|that|this|you|to|with|bro)\b/.test(named) ? surahIn(named, true) || surahIn(named.split(' ')[0], true) || closest(named.split(' ')) || null : null; if (!s && after) s = surahIn(after[1], true);
  if (!s && (m = /^(?:.*\b(?:do|read|revise|recite|start|test me on|lets do) )?(?:sura\w* )?([a-z]+(?: [a-z]+)?),? (?:the )?(?:from )?(?:the )?(?:first|second|last|final|middle)\b/.exec(t)) && !/\b(?:the|from|me|said|no|do|read|this|that|it|just|then)$/.test(m[1])) s = surahIn(m[1]);
  return { ...p, ...(s ? { surah: s } : JUZ.test(t) ? { juz: 0 } : {}) };
}
// the words it covers, on whole āyāt. q: the Qur'an; [lo, hi): the sūrah or the juz
export function portionSpan(p, q, lo, hi) {
  const starts = []; for (let i = lo; i < hi; i++) if (i === lo || q.wi[i] === 0) starts.push(i); starts.push(hi); const n = starts.length - 1, near = (x) => starts.reduce((a, b) => Math.abs(b - x) < Math.abs(a - x) ? b : a);
  if (p.ayat) return p.from === 'first' ? [lo, starts[Math.min(n, p.ayat)]] : [starts[Math.max(0, n - p.ayat)], hi];
  if (p.ayah) { const a = Math.min(n, Math.max(1, p.ayah[0])), b = Math.min(n, p.ayah[1]); return [starts[a - 1], starts[Math.max(a, b)]]; }
  const a = near(lo + (hi - lo) * p.frac[0]), b = near(lo + (hi - lo) * p.frac[1]); return b > a ? [a, b] : [a, hi];
}
