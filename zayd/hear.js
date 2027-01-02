// Listens to one short utterance and decides whether it is a command. First it writes down what it heard; if that
// is not plainly a command, it asks the same model how well each likely command fits the sound. Used by the page's
// worker and by the test bank.
import { PHRASES, LEADS } from './phrases.js';
import { makeNameReader } from './names.js';
import { byCount, nameless, misheard, understand, sureCommand, commandFrom, NOTNUMBER, GREETING, CHATTER, setSurahs, shortlist, soundOf, surahsNear, numberIn, writtenIn, talkIn, askedIn, turnIn, surahIn, juzIn } from './commands.js';
const ASKED = /^(?:(?:ok|okay|so|right|yeah|um|uh) )?(?:i think|ill|i ll|i will|we ll|well|we will|lets|let s|id|i d|i want|i wanna|im going|i m going|were going|we re going|shall|maybe|today|open|up in|up and|go|co|to|could|cut|port|pro|good|cool|koto|going|quote|cote|code|caught|let|start|stop|star|stot|jump|chump|gem|from|take|can|do)|\bs[aeiouy]+r|^s[eiu]/i;   // words that come before a name
// he is revising a few sūrahs, so a half-heard name is most likely one of them
function within(said, scope) {
  if (!scope || !scope.length || scope.length > 45) return said;
  const k = scope.length <= 14 ? CLOSE : FAR; let z = 0; const out = said.map((q) => ({ n: q.n, p: q.n && scope.includes(q.n) ? q.p * k : q.p })); for (const q of out) z += q.p;
  return out.map((q) => ({ n: q.n, p: q.p / z })).sort((a, b) => b.p - a.p);
}
const CLOSE = +(globalThis.CLOSE || 8), FAR = +(globalThis.FAR || 3);
const SAID = /\bs[aeiouy]+r+(?!e\b|ry\b|y\b)|\b(?:open|opens|opened)\b/i;      // the word for sūrah, however it was written, or a request to open something
const NAME = 0.5, MAYBE = 0.3, SURE = 0.62, FIT = 0.1;                        // how sure of a sūrah before going there, before asking about it, and before going there without asking; and how much the sound's own fit counts
const letters = (t) => t.normalize('NFD').replace(/[^\u0621-\u064A ]/g, '').replace(/[اأإآىءئؤٱـ]/g, '').replace(/ة/g, 'ه').replace(/(.)\1+/g, '$1').trim();
function bareName(ar, surahs, scope) {
  const m = /(?:^| )[^ ]{0,4}ور(?:ه|ت)? ?(?:ل)?([^ ]{2,}(?: [^ ]+)?)$/.exec(letters(ar || '')); if (!m) return 0;
  const hit = surahs.filter((s) => s.ar && (!scope || !scope.length || scope.includes(s.n)) && letters(s.ar).replace(/^ل/, '').replace(/ه$/, '') === m[1].replace(/^ل/, '').replace(/ه$/, '')); return hit.length === 1 ? hit[0].n : 0;
}
const W = 1;                                          // how much the recitation model's ear counts
const clean = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[ʿʾ’']/g, '').replace(/-/g, ' ');
// "help me help me help me" is "help me"
const once = (t) => { const w = t.replace(/[.,!?]+/g, ' ').trim().split(/\s+/); for (let k = 1; k <= w.length / 2; k++) { let n = 0; while (n < w.length && w[n].toLowerCase() === w[n % k].toLowerCase()) n++; if (n === w.length && !(k === 1 && w.length === 2)) return t.split(/\s+/).slice(0, k).join(' '); } return t; };
const LEAD = [[/^(?:go|co|to|could|cut|port|pro|good|cool|koto|going)\b/i, 'Go to '], [/^let/i, "Let's do "], [/^start/i, 'Start '], [/^(?:jump|chump|chomp)/i, 'Jump to '], [/^from/i, 'From ']];
const leadOf = (t) => (LEAD.find(([r]) => r.test(t)) || [0, ''])[1], cap = (t) => t[0].toUpperCase() + t.slice(1);
// The words without the engine before and after them: with a second of it in front, this ear writes nothing at all.
export function trimmed(x) {
  const F = 800, n = Math.floor(x.length / F), e = []; for (let i = 0; i < n; i++) { let v = 0; for (let k = 0; k < F; k++) v += x[i * F + k] ** 2; e.push(Math.sqrt(v / F)); } if (n < 10) return null;
  const s = [...e].sort((a, b) => a - b), bar = Math.max(s[Math.floor(n * 0.92)] * 0.35, s[Math.floor(n * 0.2)] * 1.6), on = (i) => e[i] > bar && (e[i + 1] > bar || e[i - 1] > bar); let a = 0, b = n - 1; while (a < n && !on(a)) a++; while (b > a && !on(b)) b--;
  a = Math.max(0, a - 3); b = Math.min(n, b + 5); return b - a >= 7 && n - (b - a) >= 6 ? x.slice(a * F, b * F) : null;
}
export async function makeListener({ AutoProcessor, AutoTokenizer, AutoModelForSpeechSeq2Seq, Tensor }, id, options, surahs, table = null) {
  const [tk, pr, M] = await Promise.all([AutoTokenizer.from_pretrained(id), AutoProcessor.from_pretrained(id), AutoModelForSpeechSeq2Seq.from_pretrained(id, options)]);
  setSurahs(surahs); const list = Object.entries(PHRASES).flatMap(([n, l]) => l.map((t) => ({ n, t, k: soundOf(t) }))), en = new Map(surahs.map((s) => [s.n, clean(s.en)]));
  const read = table && makeNameReader(table);
  const enc = (t) => [1, ...tk.encode(t, { add_special_tokens: false }), 2];
  async function fit(eo, texts) {                     // log-probability of each text, given the sound
    const S = texts.map(enc), L = Math.max(...S.map((x) => x.length)) - 1, B = S.length, ids = new BigInt64Array(B * L).fill(2n);
    S.forEach((s, b) => s.slice(0, -1).forEach((v, i) => { ids[b * L + i] = BigInt(v); }));
    const [, T, D] = eo.dims, e = new Float32Array(B * T * D); for (let b = 0; b < B; b++) e.set(eo.data, b * T * D);
    const o = await M({ encoder_outputs: new Tensor('float32', e, [B, T, D]), decoder_input_ids: new Tensor('int64', ids, [B, L]) }), V = o.logits.dims[2], d = o.logits.data;
    return S.map((s, b) => { let lp = 0; for (let i = 0; i < s.length - 1; i++) { const r = (b * L + i) * V; let mx = -Infinity; for (let v = 0; v < V; v++) if (d[r + v] > mx) mx = d[r + v]; let z = 0; for (let v = 0; v < V; v++) z += Math.exp(d[r + v] - mx); lp += d[r + s[i + 1]] - mx - Math.log(z); } return lp; });
  }
  let guess = null;                                   // a sūrah he may have named, when it is not sure enough to go there: [n, p]
  const listen = async (x, named = null, sure = -1, ar = '', scope = null, again = false) => {     // sure: how sure the recitation model was of this sound; above -0.06 it was probably recitation, and only a command in plain words counts
                    // named: the sūrah names as the recitation model heard them, [{n, v}] best first
    const inp = await pr(x), es = M.sessions.model, raw = await es.run({ [es.inputNames[0]]: inp.input_values.ort_tensor ?? inp.input_values }), eo = new Tensor(Object.values(raw)[0]);
    let blank = false; const g = await M.generate({ ...inp, encoder_outputs: eo, max_new_tokens: x.length > 16000 * 3.6 ? 48 : 18 }), text = once(tk.decode(g[0], { skip_special_tokens: true }).trim());
    if (/\b(?:first|last) juz[.!?]*$/i.test(misheard(text))) { const c = understand(text).command; if (c && c.name === 'juz') return { text, command: c }; }
    if (!again && !/[a-z0-9]{2}/i.test(text)) { const t = trimmed(x); if (t) return listen(t, named, sure, ar, scope, true); }
    const talk = talkIn(text) || undefined; if (!talk && nameless(text)) return { text, command: commandFrom(text) };      // "this surah is hard": no name to look for
    if (/\bs[ou]ra\w* .*\bnot\b/i.test(misheard(text))) ar = '';      // "al-Qamar, not an-Najm": the name the Arabic ear heard last is the one he does not want
    // a sūrah named, alone or in the middle of a sentence: read the name on its own, by its sound and by both ears
    const plain = sure < -0.06 && !/\bnot\b/i.test(text) && writtenIn(text); if (plain) return { text, command: { name: 'goto', surah: plain }, plain: true };      // the name itself, letter for letter
    const spot = sure < -0.12 ? askedIn(misheard(text)) : null, longer = text.split(/\s+/).length >= 4;
    if (spot && !(commandFrom(text) || {}).surah) {
      const arab = ar.trim().split(/\s+/).slice(-2).join(' '), byEar = read ? read('surah ' + spot, arab) : [], best = byEar.find((q) => q.n), close = surahIn(spot) || surahIn(spot.split(' ')[0]), rough = close || surahIn(spot, true);
      if (best && best.p >= MAYBE) guess = [best.n, best.p];
      if (close && (!read || byEar.some((q) => q.n === close && q.p > 0.05))) return { text, command: { name: 'goto', surah: close } };
      const some = best ? best.p / (1 - (byEar.find((q) => !q.n) || { p: 0 }).p + 1e-6) : 0;      // the word for sūrah was said, so one was named
      if (best && (best.p > 0.7 || (best.p > 0.4 && some > 0.55) || (best.n === rough && best.p > 0.25))) return { text, command: { name: 'goto', surah: best.n } };
    }
    const part = longer && !commandFrom(text) ? juzIn(text) : null; if (part) return { text, command: { name: 'juz', juz: part, part: 'whole' } };
    if (talk) { const c = commandFrom(text); if (!c || c.name === 'resume') return { text, command: c, talk }; }
    const plainly = commandFrom(text); if (plainly && !(plainly.name === 'goto' && plainly.surah)) return { text, command: plainly };
    if (sure < -0.06 && plainly && byCount(text) === plainly.surah) return { text, command: plainly };      // "Sir 36": the sūrah by its number, not the āyah
    { const c = sure < -0.06 && sureCommand(text); if (c) return { text, command: c, plain: true }; }
    if (sure > -0.06) return { text, command: null, recitation: true };
    if (/\b(?:the car|engine|freezing|petrol|the door|the exit|roundabout|the shops?|parking|traffic|dinner|the phone)\b/i.test(text)) return { text, command: null };
    if (GREETING.test(text) || CHATTER.test(text.toLowerCase().replace(/[^a-z ]/g, ' ').replace(/ +/g, ' ').trim())) return { text, command: null };
    // the English ear wrote nothing, but the Arabic one heard the word for sūrah and then exactly a name
    if (!/[a-z0-9]{2}/i.test(text)) { const n = bareName(ar, surahs, scope); if (n) return { text, command: { name: 'goto', surah: n } }; }
    if (!/[a-z0-9]{2}/i.test(text)) { blank = true; }      // no words in it: road noise, a cough, a breath
    if (/^(?:you know|yeah.*|okay|ok|thank you.*|thanks.*|bye.*|hello|hi|mm+|hmm+|um+|uh+|oh|ah+)[.!?, ]*$/i.test(text)) return { text, command: plainly };      // what it writes for sounds that are not words
    if (x.length > 16000 * 3.6) return { text, command: plainly };
    // a sūrah named: the table learnt from many voices says which, and the sound itself settles close ones
    const said = read && !blank && x.length > 16000 * 0.5 ? within(read(text, ar), scope) : null, clear = said && said[0].n && said[0].p > 0.8 && ASKED.test(text), some = said && said.filter((q) => q.n).slice(0, clear ? 3 : 8);      // clear: fewer to compare, so a quicker answer
    const vague = /\b(?:one|first)\b/i.test(text) && !/\b(?:ayah|aya|verse|juz|part|surah)\b/i.test(text);
    const near = shortlist(text, list, clear ? 6 : 22), all114 = read ? null : surahsNear(text, 114), sur = all114 && all114.filter((s, i) => i < 16 || (named && named.slice(0, 10).some((q) => q.n === s.n))), lead = leadOf(text), num = blank ? null : numberIn(text.toLowerCase().replace(/([a-z])-?(\d)/g, '$1 $2').replace(/[^a-z0-9 ]/g, ' ').split(/ +/), true), byNumber = num && !vague && num <= 286 && text.split(/\s+/).length <= 6 && !NOTNUMBER.test(text) ? [num <= 30 && cap(`${lead}juz ${num}.`), cap(`${lead === 'Go to ' ? lead : lead === 'Start ' ? 'Start from ' : lead}ayah ${num}.`)] : [], all = [text || '.', ...near.map((p) => p.t), ...(sur || []).map((s) => cap(`${lead}surah ${en.get(s.n)}.`)), ...byNumber.filter(Boolean), ...(some && some[0].p > 0.08 ? some.flatMap((q) => [cap(`${lead}surah ${en.get(q.n)}.`), cap(`${lead}${en.get(q.n)}.`)]) : [])];
    const SAL = blank ? [] : ['Assalamu alaikum.', 'As-salamu alaykum.', 'Salam alaikum.'], fitted = await fit(eo, [...all, ...SAL]), lp = fitted.slice(0, all.length), sal = Math.max(-99, ...fitted.slice(all.length)), free = lp[0], gen = near.map((p, i) => ({ n: p.n, t: p.t, v: lp[i + 1] })).sort((a, b) => b.v - a.v), top = gen[0], other = gen.find((q) => q.n !== top.n);
    const why = { free: +free.toFixed(1), top: [top.n, top.t, +top.v.toFixed(1)], other: other && +other.v.toFixed(1) };
    // "as-salāmu ʿalaykum" said the English way is written down as nonsense, but nothing else sounds like it: his scored -1 to +10 here, other talk -17 at best
    if (sal - free >= -6 && sal > top.v + 3 && !(said && said[0].n && said[0].p > 0.3 && ASKED.test(text))) return { text: 'Assalamu alaikum', command: null, talk: 'salam' };
    const near1 = top.v - free, lone = other ? top.v - other.v : 9;
    const words = text.split(/\s+/).length, like = blank ? top.v >= -5 && sure < -0.2 : words <= 6 && Math.abs(words - top.t.split(' ').length) <= 2;      // a long sentence is not a short command
    const fluent = free / (text.split(/\s+/).length + 1);        // near 0: it is sure of the English it wrote, so it was probably just talk
    let pick = null; if (some && some[0].p > 0.08) {
      const at = all.length - some.length * 2, sum = some.reduce((a, q) => a + q.p, 0), v = some.map((q, i) => { const a = lp[at + i * 2], b = lp[at + i * 2 + 1], m = Math.max(a, b); return Math.log(q.p) + FIT * (m + Math.log(Math.exp(a - m) + Math.exp(b - m))); }), m = Math.max(...v), z = v.reduce((a, q) => a + Math.exp(q - m), 0);
      pick = some.map((q, i) => ({ n: q.n, p: sum * Math.exp(v[i] - m) / z })).sort((a, b) => b.p - a.p)[0]; why.said = [pick.n, +pick.p.toFixed(2)];
    }
    if (pick && pick.p >= MAYBE && ASKED.test(text) && (SAID.test(text) || fluent < -0.4)) guess = [pick.n, pick.p];
    if (pick && (fluent > (/\bs[aeiouy]+ ?r|chapter/i.test(text) ? -0.2 : -0.3) || (pick.p < 0.85 && !ASKED.test(text)))) pick = null; why.fluent = +fluent.toFixed(2);
    if (pick && pick.p > 0.6 && !(near1 >= -2 && lone >= 4)) return { text, command: { name: 'goto', surah: pick.n }, why };
    if (byNumber.length) {                            // a number was heard: the word before it was juz or āyah
      const at = 1 + near.length + (sur || []).length, j = byNumber[0] ? lp[at] : -99, y = lp[at + (byNumber[0] ? 1 : 0)]; why.num = [num, +j.toFixed(1), +y.toFixed(1)];
      if (Math.max(j, y) - free >= -24 && Math.abs(j - y) >= 1) return { text, command: j > y ? { name: 'juz', juz: num, part: 'whole' } : { name: 'goto', ayah: num }, why };
      return { text, command: plainly && !plainly.surah ? plainly : null, why };
    }
    const loose = (top.t === "I don't know." && top.v < -4) || (fluent < -1.5 && top.v < -5);       // recitation, written down as odd English, drifts towards these
    if (like && !loose && !(fluent > -0.2 && near1 < -3) && top.v > -14 && ((near1 >= -6 && lone >= 2) || (near1 >= -9 && lone >= 6))) return { text, command: { name: top.n }, why };
    if (blank) return { text, command: null, why };
    if (read) {                                       // the name as plainly written counts only if the table agrees it could be that one, or it was said as a number
      if (pick && pick.p > NAME) return { text, command: { name: 'goto', surah: pick.n }, why };
      return { text, command: plainly && (!plainly.surah || numberIn(text.toLowerCase().replace(/[^a-z0-9 ]/g, ' ').split(/ +/), true) === plainly.surah || fluent < -0.2 && said && said.some((q) => q.n === plainly.surah && q.p > 0.2)) ? plainly : null, why };
    }
    if (sur) {
      const s = sur.map((q, i) => ({ ...q, v: lp[1 + near.length + i] - q.d * 7 + (named ? W * Math.max(-3, (named.find((m) => m.n === q.n) || { v: -99 }).v - named[0].v) : 0) })).sort((a, b) => b.v - a.v), a = s[0], b = s[1]; why.sur = s.slice(0, 3).map((q) => [q.n, +q.v.toFixed(1), +q.d.toFixed(2)]);
      const wins = b ? a.v - b.v : 9;
      if ((a.d <= (a.explicit ? 0.6 : 0.36) && wins >= 1.5 && a.v - free >= -30) || (a.v - free >= -24 && wins >= 3.5)) return { text, command: { name: 'goto', surah: a.n }, why };
    }
    return { text, command: plainly, why };
  };
  // Not sure enough to go there, but sure enough to ask: {maybe: n}, and the page says "Do you mean Sūrah …?"
  return async (...a) => { guess = null; const h = await listen(...a), g = guess, c = h.command; return g && !h.talk && !h.recitation && (!c || (c.name === 'goto' && c.surah === g[0] && !c.ayah && g[1] < SURE && !h.plain && surahIn(h.text, true) !== g[0])) ? { ...h, command: null, maybe: g[0] } : c ? { ...h, command: turnIn(h.text, c) } : h; };
}
