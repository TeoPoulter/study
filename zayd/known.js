// What he says he has memorised, and which sūrah to suggest from it.
import { numberIn, surahIn } from './commands.js';
const plain = (t) => t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[ʿʾʼ‘’'`]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
const J = '(?:juz|juzz|juzes|juzs|jews?|juices?|jus|just|jooz|joos|ajza|ajzaa|parts?|years|paras?)', AMMA = /\b(?:juz |just |jews |juice )?am+a\b/, TAB = /\btabara[kc]a?\b/;
const words = (s) => s.split(' ').filter(Boolean);
const range = (a, b) => { const l = []; for (let i = Math.min(a, b); i <= Math.max(a, b); i++) l.push(i); return l; };
const ok = (n) => n >= 1 && n <= 30;
const numbers = (s) => { const out = []; for (const x of s.split(/\band\b|\bplus\b/)) { const w = words(x); for (let i = 0; i < w.length; i++) { const n = numberIn(w.slice(i, i + 2), true), one = numberIn([w[i]], true); if (one === null) continue; if (one >= 20 && one % 10 === 0 && n !== null && n > one && n < one + 10 && !/^\d/.test(w[i])) { out.push(n); i++; } else out.push(one); } } return out.filter(ok); };
// "the last five juz", "juz 28, 29 and 30", "from Sūrah Mulk to the end", "all of it" -> { juz: [...] } or { surah: [...] }
const ORD = { first: 1, second: 2, third: 3, fourth: 4, fifth: 5, sixth: 6, seventh: 7, eighth: 8, ninth: 9, tenth: 10, eleventh: 11, twelfth: 12, thirteenth: 13, fourteenth: 14, fifteenth: 15, sixteenth: 16, seventeenth: 17, eighteenth: 18, nineteenth: 19, twentieth: 20, thirtieth: 30 };
// "the last four juz", said quickly, is written down as one word: "the last forges", "the last forgers"
const FOURJUZ = /\b(last|first|final) (?:for(?:ges?|gers?|gers|ged|tress(?:es)?|ces|jus|juz|gis|gus)|four?j\w+|(?:for|fore) (?:juz|juice|jews?|just|jus|jaws?|jooz|joes|judge?s?|years))\b/gi;
// "the last ten surahs" is not ten juz; "the three quls"; "from the back up to Surah an-Nabaʾ"
function bySurahs(text, asked) {
  const t = plain(text), n0 = t.split(' ').length; if (n0 > 24 || (!asked && !/\b(?:i (?:only |just |already )?know|memori[sz]\w*|by heart|hifz)\b/.test(t)) || /\b(?:lets|let us|can we|take me|test me|read me|what|which|where|how|give me|start|recite|revise)\b/.test(t)) return null;
  const S = '(?:surahs?|suras|sura|surat|serves|service|sewers|sores|source|soras|saurus|soers|sirs)', got = new Set(); let left = t;
  const take = (re, f) => { const m = re.exec(left); if (m) { const l = f(m); if (l) { l.forEach((x) => got.add(x)); left = left.replace(m[0], ' '); } } }, num = (x) => /couple/.test(x) ? 2 : /few/.test(x) ? 5 : numberIn(words(x).slice(-2), true) ?? numberIn(words(x).slice(-1), true);
  take(new RegExp('\\b(?:last|final|bottom) ((?:[a-z]+ )?[a-z0-9]+)(?: or so)?(?: (?:small|short|little))? ' + S + '\\b'), (m) => { const n = num(m[1]); return n > 0 && n < 100 ? range(115 - n, 114) : null; });
  take(new RegExp('\\b(?:know|memori[sz]ed|done|have|like|about|only|just|maybe) ((?:twenty |thirty |forty )?[a-z0-9]+)(?: (?:small|short|little))? ' + S + '\\b'), (m) => { const n = num(m[1]); return n > 1 && n < 60 ? range(115 - n, 114) : null; });
  take(/\b(three|3|four|4|the) (?:quls?|quals?|cools?|calls|kuls?|gulls|cools|quills|cruel)\b/, (m) => /four|4/.test(m[1]) ? [109, 112, 113, 114] : [112, 113, 114]);
  take(/\b(?:from )?(?:the )?(?:back|end|bottom|nas|surah nas|an nas)(?: of the quran)? (?:up |back |all the way )*(?:to|until|till) (?:surah? )?(.+)$/, (m) => { const a = surahIn(m[1], true); return a ? range(a, 114) : null; });
  take(/\b(?:everything|all|all of it|every surah?) (?:after|from) (?:surah? )?(.+)$/, (m) => { const a = surahIn(m[1], true); return a ? range(a, 114) : null; });
  // "Yaseen, Mulk, Waqiah and juz amma": the sūrahs count as well as the juz
  take(/^(?:(?:from|i|know|ive|got|done|just|only) )*(?:surah? )?([a-z ]{3,20}?) (?:onwards?|and (?:below|after|down|onwards?)|down(?:wards?)?)$/, (m) => { const a = surahIn(m[1], true); return a >= 36 ? range(a, 114) : null; });
  if (!got.size && asked) {
    const l = text.split(/,|\band\b|\bplus\b/i).map((x) => plain(x).replace(/^(?:(?:i|ive|know|just|only|like|have|memori[sz]ed|done|also|um|uh|maybe) )+/, '')).filter(Boolean), num1 = (x) => numberIn(words(x), true);
    if (l.length > 1 && l.every((x) => words(x).length < 3 && ok(num1(x)))) return { juz: [...new Set(l.map(num1))].sort((a, b) => a - b) };
    if (l.length > 1 && l.some((x) => new RegExp('\\b' + J + '\\b').test(x)) && !/\b(?:first|last|half|from|except|to|until|till|up)\b/.test(t)) { const s = [], j = []; for (const x of l) { const k = known1(x, true); if (k && k.juz) j.push(...k.juz); else if (k && k.surah && k.surah.length === 1) s.push(...k.surah); } if (s.length && j.length) return { juz: [...new Set(j)].sort((a, b) => a - b), surah: [...new Set(s)].sort((a, b) => a - b) }; }
    const m = /^(?:(?:from|surah?|i|know|just|only|like) )*([a-z ]{3,20}?) (?:to|till|until|down to|through to) (?:surah? )?([a-z ]{3,20})$/.exec(t), a = m && !/\b(?:up|way|done|ve|got|have|been|am|m)\b/.test(m[1]) && surahIn(m[1], true), b = a && surahIn(m[2], true); if (a && b && a !== b && !new RegExp('\\b' + J + '\\b').test(t)) return { surah: range(a, b) };
    if (/^(?:(?:i|ive|know|just|only|like|not much|um|uh) )*(?:a few|few|some|a couple(?: of)?) (?:of the )?(?:(?:small|short|little) )?surahs?$/.test(t)) return { surah: range(110, 114) };
    if (/^(?:(?:yeah|yes|i|ive|have|already|just) )*(?:completed|finished|done) (?:it|all of it|it all|the lot|everything)(?: (?:all|now|alhamdulillah|already|mashallah))*$/.test(t)) return { juz: range(1, 30) };
  }
  if (!got.size) return null; let juz = null;
  for (const x of left.split(/\b(?:and|plus|also|with|then)\b/)) { const y = x.trim().replace(/^(?:(?:i|ive|know|just|only|like|the|have|memori[sz]ed|done|also|um|uh) ?)+/, ''); if (y.length < 3) continue; const k = known1(y, true); if (k && k.surah && k.surah.length < 4) k.surah.forEach((z) => got.add(z)); if (k && k.juz && /\bju\w{1,3}\b|\bam+a\b/.test(y)) juz = k.juz; }
  return { ...(juz ? { juz } : {}), surah: [...got].sort((a, b) => a - b) };
}
export function parseKnown(text, asked = false) {
  text = text.replace(FOURJUZ, '$1 four juz').replace(/\b(?:surah? )?(?:ad?[ -]?)?dh?uha\b/gi, 'surah ad-duha');
  if (/\b(?:no,? actually|actually,? no|i mean|no,? wait|wait,? no)\b/i.test(text) && /\bsura/i.test(text) && !/\bmemor/i.test(text)) return null;       // he changed his mind about where to go, he is not listing what he knows
  // a long explanation: the last sentence of it that says what he knows
  if (text.trim().split(/\s+/).length > 14) { const l = text.split(/[.?!;]+/).map((x) => x.trim()).filter(Boolean); if (l.length > 1) for (const x of l.reverse()) { const k = x.split(/\s+/).length > 1 && /\b(?:ju\w{1,3}|jews?|juices?|surah?|quran|koran|memor\w*)\b/i.test(x) && parseKnown(x, asked || /\bmemor/i.test(text)); if (k) return k; } }
  { const m = /^(.*\b(?:whole|all|everything|entire)\b.*?)\b(?:except|apart from|but not|minus|besides)(?: for)?\b(.+)$/i.exec(text), a = m && parseKnown(m[1], asked) , b = m && a && a.juz && parseKnown(m[2], true); if (b) return { juz: a.juz.filter((x) => !(b.juz || []).includes(x)), ...(b.surah ? { not: b.surah } : {}) }; }
  const few = bySurahs(text, asked); if (few) return few;
  if (/\b(?:a|an|one|two|just|few|couple|half a)(?: of)? (?:sec|secs|seconds?|moments?|minutes?|mins?|mo|tick)\b|^\W*(?:hold on|hang on|bear with me|wait)\W*$/i.test(text)) return null;   // "give me a second" is not the second juz
  text = text.replace(/\b(?:alhamdu ?lillah|al-hamdu lillah|inshallah|mashallah|thank god|so far|basically|i think|i guess|probably|roughly|around|about)\b/gi, ' ').replace(/ and (?:a half|half a (?:juz|just))\b/gi, '').replace(/\b(?:the )?(?:twenty[ -])?(\w+)(?: (?:juz|just|jews|one))?(?=\W*$)/i, (m, w) => ORD[w.toLowerCase()] && asked && !/\b(?:last|first) \w+$/i.test(m) && !/^(?:first)$/i.test(w) ? 'juz ' + (ORD[w.toLowerCase()] + (/twenty/i.test(m) ? 20 : 0)) : m);
  if (asked) {
    const b = plain(text), num = numberIn(words(b.replace(/^(?:(?:um|uh|the|just|only|i|ive|have|know|done|memori[sz]ed|got|like) )*(?:last |final )?/, '')), true);
    if (/^(?:(?:um|uh|the|just|only|i|ive|have|know|done|memori[sz]ed|got|like) )*(?:last |final )?[a-z0-9]+(?: [a-z0-9]+)?$/.test(b) && ok(num) && !/\bju\w{1,3}\b/.test(b) && (/\b(?:last|final)\b/.test(b) || b.split(' ').length <= 2)) return { juz: range(31 - num, 30) };
    if (/^(?:(?:um|uh|the|just|only|i|ive|have|know|done|memori[sz]ed) )*(?:first )[a-z0-9]+(?: [a-z0-9]+)?$/.test(b)) { const n = numberIn(words(b.replace(/^.*\bfirst /, '')), true); if (ok(n)) return { juz: range(1, n) }; }
    const m = /\bfrom ((?:twenty |thirty )?[a-z0-9]+) (?:to|till|until|onwards?)(?: ((?:twenty |thirty )?[a-z0-9]+))?$/.exec(b); if (m) { const x = numberIn(words(m[1]), true), y = m[2] ? numberIn(words(m[2]), true) || (/end/.test(m[2]) ? 30 : null) : 30; if (ok(x) && ok(y)) return { juz: range(x, y) }; }
    if (/\bhalf (?:of )?(?:the )?(?:quran|koran|it)\b|^(?:half|halfway)$/.test(b)) return { juz: range(16, 30) };
    if (/\blast quarter\b/.test(b)) return { juz: range(23, 30) };
    if (/\b(?:small|short|little|tiny) (?:ones|surahs?|suras?)\b/.test(b)) return { surah: range(93, 114) };
  }
  // several things at once: "juz amma and Surah Mulk", "the first ten and the last five"
  const parts = text.split(/,|\band\b|\bplus\b|\bas well as\b/i).filter((x) => /[a-z0-9]/i.test(x)); if (parts.length > 1 && (/\bsura\w*\b/i.test(text) && /\b(?:juz|juzz|jews|juice|just|jus)\b/i.test(text) || /\bfirst\b.*\blast\b|\blast\b.*\bfirst\b/i.test(text)) && (asked || known1(text, false))) {
    const got = parts.map((x) => parseKnown(x.trim(), true)).filter(Boolean); if (got.length > 1) { const j = [...new Set(got.flatMap((g) => g.juz || []))].sort((a, b) => a - b), s = [...new Set(got.flatMap((g) => g.surah || []))].sort((a, b) => a - b); return { ...(j.length ? { juz: j } : {}), ...(s.length ? { surah: s } : {}) }; }
  }
  return known1(text, asked);
}
function known1(text, asked = false) {
  const t = plain(text); if (!t || t.split(' ').length > (asked ? 40 : 18)) return null;
  if (!asked && (/\b(?:if|when|like|imagine|example|suppose|should|say)\b/.test(t) || !/\b(?:memori[sz]\w*|hifz|by heart|ha(?:f|ff)i[zsd]h?a?|i know (?:the|juz|from|up to|all)|i(?:ve| have) (?:done|finished|completed|learn(?:t|ed)))\b/.test(t))) return null;
  if (/\b(?:let s|lets|go to|take me|start (?:from|with|at)|begin|read me|test me|can we|what|which|where|why|how)\b/.test(t) && !/\bi (?:start|started|began|have|ve|know|ve done)\b/.test(t)) return null;
  if (/\b(?:whole|entire|all of the|complete|full|all the) (?:thing|quran|koran|quraan|mushaf|book)\b|\b(?:im|i am|ive|i have) (?:an? |already |finished )*(?:ha(?:f|ff)i[zsd]h?a?|hifz|half is|have his)\b|\ball (?:thirty|30)\b|\b(?:finished|completed|memori[sz](?:ed|ing)|know) (?:memori[sz]ing )?(?:the (?:whole |full )?(?:quran|koran)|(?:all of )?it all|all of it|everything)\b/.test(t) || (asked && /^(?:(?:um|uh|yeah|i know|ive done|i have done|ive memori[sz]ed) )*(?:everything|all of it|the whole thing|it all|the quran|all)$/.test(t))) return { juz: range(1, 30) };
  let m = new RegExp('\\b(last|final|first|bottom|top)\\b ?(?:the )?((?:[a-z0-9]+ ){0,3}?)' + J + '\\b').exec(t);
  if (m) { const n = numberIn(words(m[2]), true) || (/\bcouple\b/.test(m[2]) ? 2 : /\bfew\b/.test(m[2]) ? 3 : /\bhalf\b/.test(m[2]) ? 0 : 1); if (ok(n)) return { juz: /first|top/.test(m[1]) ? range(1, n) : range(31 - n, 30) }; }
  m = new RegExp('\\b(?:from |between )?' + J + ' (?:number )?([a-z0-9]+(?: (?:one|two|three|four|five|six|seven|eight|nine))?) (?:to|till|until|through|up to|onwards?|and)\\b ?(.*)$').exec(t);
  if (m && !/^and /.test(t.slice(m.index + m[0].length - m[2].length - 4)) && /\b(?:to|till|until|through|onwards?)\b/.test(m[0].slice(0, m[0].length - m[2].length))) { const a = numberIn(words(m[1]), true), b = /\bend\b/.test(m[2]) || !m[2] ? 30 : AMMA.test(m[2]) ? 30 : TAB.test(m[2]) ? 29 : numbers(m[2])[0]; if (ok(a) && ok(b)) return { juz: range(a, b) }; }
  const to = /\bfrom (?:surah |sura |surat )?(.+?) (?:to|till|until|onwards?|down|all the way|and down|up)\b ?(.*)$/.exec(t);
  if (to) { const a = surahIn(to[1], /surah?/.test(to[0])); const rest = to[2].replace(/^(?:to|till|until|down|all the way|the way) /g, '').replace(/^(?:to |till )/, '').replace(/^surah? /, ''), b = !rest || /\bend\b|\bbottom\b/.test(rest) ? 114 : surahIn(rest, true); if (a && b) return { surah: range(a, b) }; }
  const up = /\b(?:up to|down to|until|till|all the way to) (?:surah? )?(.+)$/.exec(t); if (up) { const a = surahIn(up[1], true); if (a) return { surah: a >= 36 ? range(a, 114) : range(1, a) }; }
  if (new RegExp('\\b' + J + '\\b').test(t) || AMMA.test(t) || TAB.test(t)) {
    const l = new Set(); if (AMMA.test(t)) l.add(30); if (TAB.test(t)) l.add(29);
    const count = new RegExp('\\b((?:[a-z0-9]+ )?[a-z0-9]+) ' + J + '\\b(?! (?:number )?\\d)').exec(t), after = new RegExp('\\b' + J + ' (.+)$').exec(t), list = after ? numbers(after[1]) : [];
    if (list.length) list.forEach((n) => l.add(n)); else if (count) { const n = numberIn(words(count[1]).slice(-2), true) ?? numberIn(words(count[1]).slice(-1), true) ?? (/\bcouple\b/.test(t) ? 2 : /\bfew\b/.test(t) ? 3 : null); if (ok(n)) range(31 - n, 30).forEach((x) => l.add(x)); }
    if (l.size) return { juz: [...l].sort((a, b) => a - b) };
  }
  if (/\b(?:not (?:much|a lot|many)|(?:a few|some|a couple(?: of)?|just the|only the|the)(?: of)?(?: the)? (?:very )?(?:short|small|little)\b|very little)/.test(t)) return { surah: range(93, 114) };
  if (!asked || /\b(?:idea|ideas|suggest\w*|recommend\w*|give|tell|ask|stop|pause|next|ayah|pick|picked|choose|you)\b/.test(t)) return null;
  const s = new Set(); for (const x of text.split(/,|\band\b|\bplus\b|\bthen\b|[.;]/i)) { const p = plain(x).replace(/^(?:(?:um|uh|so|yeah|like|well|i|ive|have|know|done|memori[sz]ed|just|only|also|got|finished|maybe) )+/, ''), named = /^surah? /.test(p), n = p && p.split(' ').length < 5 ? surahIn(p.replace(/^sura[ht]? /, ''), named) : null; if (n) s.add(n); }
  return s.size ? { surah: [...s].sort((a, b) => a - b) } : null;
}
export const unknown = (text) => /^(?:(?:um|uh|oh|well|ok|okay|no|nah) )*(?:nothing|none|nothing yet|i (?:dont|do not) know|not sure|im not sure|it doesnt matter|doesnt matter|never ?mind|forget it|dont worry|leave it|skip(?: it)?|whatever|no)(?: (?:yet|really|thanks|thank you|about it|that))*$/.test(plain(text));
// every sūrah that lies in what he knows. info: [{ n, juz, last, words }] (first and last juz)
export function knownSurahs(k, info) { const j = new Set(k.juz || []), s = new Set(k.surah || []), not = new Set(k.not || []); return info.filter((x) => !not.has(x.n) && (s.has(x.n) || (j.has(x.juz) && j.has(x.last)) || (j.size > 1 && j.has(x.juz) && x.n > 1 && x.words > 900))).map((x) => x.n); }
// The one he has left longest, long enough to be worth a sitting, and not one just offered. want: shorter or longer than
// the last one offered, easier, one he slips in, or from one juz.
export function choose(k, info, stand, offered, { want = '', than = 0, juz = 0 } = {}, roll = Math.random) {
  const mine = new Set(knownSurahs(k, info)), all = info.filter((x) => (juz ? x.juz === juz || x.last === juz : mine.has(x.n))), S = new Map(all.map((x) => [x.n, stand(x.n)]));
  let l = all.filter((x) => !offered.includes(x.n)); if (!l.length) return null; const asis = l;
  if (want === 'short') { l = l.filter((x) => x.words < (than ? than * 0.75 : 160)); if (!l.length) l = [...asis].sort((a, b) => a.words - b.words).slice(0, 1); if (than && l[0].words >= than) return null; const worth = l.filter((x) => x.words >= Math.min(60, than * 0.2)); if (worth.length) l = worth; }
  else if (want === 'long') { l = l.filter((x) => x.words > (than ? than * 1.3 : 500)); if (!l.length) l = [...asis].sort((a, b) => b.words - a.words).slice(0, 1); if (than && l[0].words <= than) return null; }
  else if (want === 'weak') { const w = l.filter((x) => S.get(x.n).slips > 0); if (w.length) return w.sort((a, b) => S.get(b.n).slips / b.words - S.get(a.n).slips / a.words)[0].n; }
  else if (want === 'easy') { const w = l.filter((x) => S.get(x.n).share > 0.8 && !S.get(x.n).slips); l = w.length ? w : l.filter((x) => x.words < (than ? than * 0.75 : 200)); if (!l.length) return null; const worth = l.filter((x) => x.words >= 40); if (worth.length) l = worth; }
  else { const long = l.filter((x) => x.words >= 90); if (long.length) l = long; }
  const old = (x) => Math.min(60, S.get(x.n).days ?? 60); return l.map((x) => [x.n, old(x) + roll() * 25]).sort((a, b) => b[1] - a[1])[0][0];
}
