// Hands-free revision: choosing what to revise, the listening session, corrections in a real reciter's voice,
// spoken commands and the review afterwards. The recitation tracker itself is in core.js.
import { Session, DEFAULTS, buildQuran, skeleton, forceAlign, greedyWords, lev, sureness, movedOn } from './core.js';
import { writeDown } from './names.js';
import { loadVoice, canSay, clip, leftClip, slipsClip, reply } from './voice.js';
import { placeWord, stretchOf, rankPhrases, heardWhole, stretches, cutsAhead, quicken, paceFor } from './phrase.js';
import { parseKnown, unknown, choose, knownSurahs } from './known.js';
import { answerTo } from './reply.js';
import { portionSpan, portionIn } from './portion.js';
import { whose, whichOf, explains, resaid, mineDone, readMine, unname, BETWEEN, GOESON, LETSLIP, juzIn, surahIn, writtenIn, misheard, closes, remark, sentences, talkIn, sureCommand, commandFrom, setSurahs, asksWhat, saysYes, saysNo, understand, friendly } from './commands.js';
import { addressed, whoIs } from './loose.js';
import { writtenDown, meaning, canAsk } from './far.js';
import * as memory from './memory.js';
import { mine } from './who.js';
import { report, onFlush } from './portal.js';

const $ = (id) => document.getElementById(id);
// Settings kept on this device. A damaged one is as good as none: it must never keep the page from opening.
const ALLOWED = { scope: ['all', 'juz', 'surahs'], part: ['whole', 'first', 'second'], level: ['gentle', 'normal', 'strict'], mode: ['revise', 'test', 'turns'], tone: ['soft', 'softer', 'none'], fix: ['place', 'words'], give: ['one', 'few', 'long'], mine: ['on', 'repeat'], quiet: ['wait', 'nudge'] };
const sound0 = (k, v, d) => { if (v === undefined) return false; if (ALLOWED[k]) return ALLOWED[k].includes(v); const obj = !!v && typeof v === 'object' && !Array.isArray(v); if (d === null) return v === null || (k === 'last' ? obj && Number.isInteger(v.i) : k === 'live' ? obj && Array.isArray(v.log) : typeof v === 'string'); if (k === 'history') return Array.isArray(v) && v.every((x) => x && typeof x === 'object' && Array.isArray(x.log)); if (v === null || Array.isArray(v) !== Array.isArray(d) || typeof v !== typeof d) return false; if (typeof v !== 'number') return true; if (!Number.isFinite(v)) return false; return k === 'juz' ? v >= 1 && v <= 30 && v % 1 === 0 : k === 'from' || k === 'to' ? v >= 1 && v <= 114 && v % 1 === 0 : k === 'volume' ? v >= 0.2 && v <= 4 : true; };
const store = { get: (k, d) => { try { const t = localStorage.getItem(mine(k)); if (t === null) return d; const v = JSON.parse(t); return sound0(k, v, d) ? v : d; } catch (e) { return d; } }, set: (k, v) => { try { localStorage.setItem(mine(k), JSON.stringify(v)); } catch (e) {} } };
const el = (tag, cls, text) => { const x = document.createElement(tag); if (cls) x.className = cls; if (text !== undefined) x.textContent = text; return x; };
const plural = (n, one, many) => `${n.toLocaleString('en-GB')} ${n === 1 ? one : many}`;
const RECITERS = [[6, 'Sheikh Mahmoud Khalil al-Husary'], [12, 'Sheikh al-Husary, teaching pace'], [9, 'Sheikh Muhammad Siddiq al-Minshawi'], [7, 'Sheikh Mishari al-Afasy'], [2, 'Sheikh Abdul Basit, murattal'], [3, 'Sheikh Abdur-Rahman as-Sudais'], [10, 'Sheikh Saud ash-Shuraym'], [4, 'Sheikh Abu Bakr ash-Shatri'], [5, 'Sheikh Hani ar-Rifai'], [11, 'Sheikh Muhammad at-Tablawi'], [1001, 'Sheikh Ahmad an-Nufais']];
const choice = { scope: store.get('scope', 'juz'), juz: store.get('juz', 30), part: store.get('part', 'whole'), from: store.get('from', 67), to: store.get('to', 114), reciter: store.get('reciter', 6), mode: store.get('mode', 'revise') };
const setting = { level: store.get('level', 'normal'), tone: store.get('tone', 'soft'), volume: store.get('volume', 1), text: store.get('text', false), recap: store.get('recap', true), fix: store.get('fix', 'place'), give: store.get('give', 'few'), mine: store.get('mine', 'on'), quiet: store.get('quiet', 'wait'), slow: store.get('slow', false) };
const GIVES = { one: 0, few: 2, long: 5 };              // how many words come after the first when he is stuck
const LEVELS = { gentle: { TH: 14, TAIL: 4 }, normal: {}, strict: { TH: 8.5 } };
if (!RECITERS.some(([id]) => id === choice.reciter)) choice.reciter = 6;

let q = null, index = null, worker = null, ready = false, session = null, running = false;
let drill = null, resting = false, voiceStart = false;
let utterances = [], hearMs = [], lastHeard = '', lastMistake = { i: -1, t: 0 };
let ctx = null, stream = null, node = null, wake = null, log = [], startedAt = 0, hint = { pos: -1, n: 0, asks: 0 }, busy = false, inferMs = [];
let mutedFor = 0, lastSamples = 0, reopening = false, needTap = false, ticker = 0, seen = new Set(), span = null;
const pending = new Map(); let seq = 0;

/* ---------------- model ---------------- */
const pull = { at: 0, from: 0, got: 0 };           // how fast the first download is going
function ensureWorker() {
  if (worker) return;
  worker = new Worker(new URL('./worker.js', import.meta.url), { type: 'module' });
  worker.onmessage = (e) => {
    const m = e.data;
    if (m.type === 'progress' && !m.starting) {
      const p = m.got / m.total; $('fill').style.setProperty('--p', p.toFixed(3)); $('startlabel').textContent = `Getting ready… ${Math.round(100 * p)}%`;
      const now = performance.now(); if (!pull.at || m.got < pull.got) { pull.at = now; pull.from = m.got; } pull.got = m.got; const secs = (now - pull.at) / 1000, rate = (m.got - pull.from) / Math.max(1, secs), left = (m.total - m.got) / Math.max(1, rate);
      $('note').textContent = `One download of ${Math.round(m.total / 1048576)} MB, the first time only. It stays on this device after that.${secs > 6 && left > 45 ? ` About ${left < 90 ? 'a minute' : Math.round(left / 60) + ' minutes'} left.` : ''}`;
    } else if (m.type === 'ready') { ready = true; store.set('had', true); cores = m.threads; if (!start.busy) $('startlabel').textContent = 'Start'; $('note').textContent = ''; $('start').disabled = false; saveRest(); loadVoice(VOICE); }
    else if (m.type === 'error') { $('startlabel').textContent = 'Not ready yet'; $('note').textContent = 'The download stopped. Check your connection; it carries on from where it was.'; setTimeout(() => worker && worker.postMessage({ type: 'load', threads: navigator.maxTouchPoints > 1 ? 1 : store.get('threads', 0) }), 8000); }
    else if (m.type === 'onecore') { store.set('threads', 1); restartWorker(); }
    else if (m.type === 'result') { const p = pending.get(m.id); pending.delete(m.id); if (p) m.error ? p.reject(new Error(m.error)) : p.resolve(m); }
  };
  worker.postMessage({ type: 'load', threads: navigator.maxTouchPoints > 1 ? 1 : store.get('threads', 0) });
}
// everything is on this device from an earlier visit, so a tap on Start need not wait for the model to load
const early = () => !!q && store.get('had', false);
let cores = 0;
function restartWorker() {                            // the recogniser stopped answering: start a fresh one from the saved copy
  if (worker) worker.terminate(); worker = null; for (const p of pending.values()) p.reject(new Error('restarted')); pending.clear(); ensureWorker();
}
function infer(samples) {
  return new Promise((resolve, reject) => {
    const id = ++seq, late = setTimeout(() => { if (pending.has(id)) restartWorker(); }, 30000);
    pending.set(id, { resolve: (m) => { clearTimeout(late); inferMs.push(Math.round(m.ms)); if (inferMs.length > 400) inferMs.splice(0, 200); resolve({ R: m.R, T: m.T, H: m.H }); }, reject: (e) => { clearTimeout(late); reject(e); } });
    worker.postMessage({ type: 'infer', id, samples }, [samples.buffer]);
  });
}
// looking for clean cuts is never in the way of listening: it waits its turn
async function inferLater(samples) { for (let k = 0; k < 40 && running && !busy && (pending.size || (session && session.hold)); k++) await new Promise((r) => setTimeout(r, 50)); return infer(samples); }
// everything the page needs without signal, saved quietly once it is ready
function saveRest() { if (navigator.serviceWorker) navigator.serviceWorker.ready.then((r) => r.active && r.active.postMessage('save-rest')).catch(() => {}); }

/* ---------------- English commands (a separate small model) ---------------- */
let english = null, englishReady = false, heardSeq = 0, englishState = 'not started'; const hearing = new Map();
let cmdTimer = 0; const TAP = matchMedia('(hover: hover) and (pointer: fine)').matches ? 'press the space bar' : 'tap anywhere';
function showCmd(note, ms = 0) {
  clearTimeout(cmdTimer);
  $('cmdline').textContent = note !== undefined ? note : resting ? 'Recite, say “carry on”, or tap' : englishState === 'ready' ? `Say “what’s next”, or ${TAP}` : TAP[0].toUpperCase() + TAP.slice(1) + ' for the next word';
  if (ms) cmdTimer = setTimeout(() => showCmd(), ms);
}
function ensureEnglish() {
  if (english) return;
  english = new Worker(new URL('./english-worker.js', import.meta.url), { type: 'module' }); englishState = 'loading';
  english.onerror = (e) => { englishState = 'failed: ' + (e.message || 'worker error'); showCmd(); };
  english.onmessage = (e) => {
    const m = e.data;
    if (m.type === 'ready') { englishReady = true; englishState = 'ready'; if (session) session.wantCommands = true; showCmd(); }
    else if (m.type === 'error') { englishState = 'failed: ' + m.message; showCmd(); setTimeout(() => english && english.postMessage({ type: 'load' }), 15000); }
    else if (m.type === 'heard') { const p = hearing.get(m.id); hearing.delete(m.id); if (p) p(m); }
  };
  english.postMessage({ type: 'load' });
}
// Two ears for English: the small one in the page, quick and always there, and for the signed-in owner a large one on the
// site's own server, which writes a sentence down as well as dictation does. Plain requests ("what's next") are answered
// from the first; for anything else the second has the last word, and with no signal the first is all there is.
const QUICK = new Set(['score', 'next', 'nextayah', 'ayah', 'more', 'whole', 'start', 'before', 'where', 'left', 'louder', 'quieter', 'pause', 'resume']);
// what the page's own ear wrote, read for the newer requests and friendly lines too, so they work with no signal
function plainly(m) {
  if (m.text && !m.recitation && (m.command || {}).name === 'goto') { const u = understand(m.text).command; if (u && u.name === 'return') return { ...m, command: u, plain: true }; }      // "the wrong sūrah" names none
  if (m.command || m.recitation || !m.text) return m; const c = understand(m.text).command; if (c && ['page', 'read', 'check', 'return', 'test', 'free'].includes(c.name)) return { ...m, command: c, plain: true };
  const id = m.talk ? '' : friendly(m.text); return id && canSay([id]) ? { ...m, reply: id } : m;
}
// with no better ear to ask, whatever sense can be made of it
// A sūrah's name got at only by its rough sound, which the closer listening did not bear out, is asked about and not opened.
const LEADS = /\b(?:s[aeiou]+r\w*|go|let'?s|do|open(?:s|ed)?|up (?:in|and)|start|read|recite|try|move|jump|switch|from|test|co(?:de|te|at|tt|urt)\w*|kot\w*|goat)\b/i;      // words that come before a name, and what "open sūrah" and "go to sūrah" are written down as
function carefully(m) {
  const r = roughly(m), c = r.command; if (m.command || !c || c.name !== 'goto' || !c.surah || c.ayah) return r;
  const top = (m.why && m.why.said) || []; if ((top[0] === c.surah && top[1] >= 0.25) || writtenIn(m.text) === c.surah) return r;
  return LEADS.test(m.text) ? { ...m, maybe: m.maybe || c.surah } : m;
}
function roughly(m) { if (m.command || m.recitation || !m.text) return m; const u = understand(m.text), c = u.command; return c ? { ...m, command: c, plain: true } : m; }
// hello, salam, how are you: said on its own and heard plainly, it is answered at once
const greets = (t) => t && t.trim().split(/\s+/).length <= 6 && !understand(t).command ? ({ hello: 'hello', salam: 'salam', how: 'how' })[talkIn(misheard(t))] : null;
function sureOf(m) { const c = m && m.text && !m.recitation && !(farEar() && canAsk() && (m.text.trim().split(/\s+/).length > 6 || (m.command && m.command.name !== (understand(m.text).command || {}).name && !seen.size))) ? sureCommand(m.text) : null; if (!c) return false; if (!m.command || m.command.name !== c.name) { m.command = c; m.plain = true; } return true; }
let quick = 0, headStart = null;                                // what the page's own ear was given a moment before it was certain he had finished
function beginEarly() { if (!running || busy || !session || hearing.size) return; const p = session.probe(); if (!p) return; const far = p.sure < -0.25 && farEar() && canAsk() && utterances.length < 40 ? writtenDown(p.samples, recId, likely()) : null; headStart = { at: p.at, far, heard: hear(p.samples, { sure: p.sure }) }; }
// A longer piece of talk: the last thing he says is what he wants. If that is no request, he is telling it something.
function decided(text) {
  if (explains(text)) return { meant: 'feedback' };
  if (whose(text)) return { reply: 'whose' };
  { const again = resaid(text); if (again) { const u = understand(again); if (u.talk) return { talk: u.talk, again: true }; if (u.command) return { command: u.command }; } }
  if (closes(text)) return { closing: true }; { const c = text.split(/\s+/).length < 16 && understand(text).command; if (c && (c.name === 'portion' || c.name === 'test')) return { command: c }; } if (RECALL.test(text)) return { recall: true }; if (asksWhat(text)) return { asks: true }; const l = sentences(text), n = text.trim().split(/\s+/).length; if (n < 15 && /\b(?:(?:did(?:n'?t| not)|do(?:n'?t| not)|can'?t) (?:you )?(?:understand|hear|get|catch) (?:that|me|it|what i)|not responding)\b/i.test(text) && !/\bi (?:did|do|can)(?:n'?t| not)\b/i.test(text)) return { reply: 'again2' }; if (n < 8) return null; const last = l[l.length - 1] || '';
  if (l.length > 1) { if (asksWhat(last)) return { asks: true }; const c = understand(last).command; if (c && last.split(/\s+/).length > 1 && !remark(last)) return { command: c }; }
  return remark(text) && !(l.length === 1 && understand(text).command) ? { meant: 'feedback' } : null;
}
// where things stand, for the better listener
const nowIs = () => drill && drill.mode === 'test' ? `He is being tested${drill.count ? `, place ${drill.k + 1} of ${drill.count},` : ''} in ${surahName(q.surah[Math.max(0, trail)])}.` : drill && drill.mode === 'turns' ? 'They are taking turns, an ayah each.' : session && session.pos >= 0 && seen.size ? `He is reciting ${surahName(q.surah[spot()])}, ayah ${q.ayah[spot()]}.` : movedTo >= 0 ? `${surahName(q.surah[movedTo])} has just been opened. He has not started.` : 'He has not started reciting.';
async function attend(e) {
  if (e.samples.length < 4000) return { text: '', command: null };
  // its name said first is taken off, and remembered: then it knows he means it
  let named = false; const strip = (r) => { if (!r || !r.text || r.recitation) return r; const x = unname(r.text); if (!x.named) return r; named = true; return /[a-z]{2}/i.test(x.text) ? { ...r, text: x.text } : r; };
  const m = await attended(e, strip); if (m.command && !m.far && HALFSAID.test(m.text || '')) return { ...m, command: null };
  if (named && !m.recitation) { m.named = true; m.bare = unname(m.text).named; } return m;
}
async function attended(e, strip) {
  const sec = e.samples.length / 16000, begun = headStart && Math.abs(headStart.at - (e.end || session.lastSpeech)) < 0.03 && sec < 4.5, asked = begun && headStart.far ? headStart.far : farEar() && canAsk() ? writtenDown(e.samples, recId, likely()) : null, better = asked && asked.then(strip), near = (sec > 11.5 ? Promise.resolve({ text: '', command: null }) : begun ? headStart.heard.then((m) => sureOf(m) || (!m.recitation && greets(m.text)) ? (e.head = true, m) : hear(e.samples, e.z)) : hear(e.samples, e.z)).then(strip).then(plainly);
  // whichever ear is sure of it first
  if (better) { const r = await Promise.race([better, wondering() ? new Promise((z) => setTimeout(z, 3500, null)) : near.then(() => null)]); if (r && r.text && !r.unsure) { if (wondering() && !closes(r.text) && (parseKnown(r.text, true) || answerTo(r.text) || KNOWS.test(r.text))) { const u = understand(r.text); return { text: r.text, command: u.command, talk: u.talk, far: 1 }; } const d = decided(r.text); if (d) return { text: r.text, far: 1, command: null, ...d }; const u = understand(r.text); if (u.command || u.talk || (parting && r.text.split(/\s+/).length < 7)) return { text: r.text, command: u.command, talk: u.talk, far: 1 }; } }
  const m = await near; if (m.recitation) return m; { const t = greets(m.text); if (t) return { ...m, command: null, talk: t }; }
  const alone = async () => { const x = sec > 11.5 ? plainly(await hear(e.samples.slice(-160000))) : m, d = x.text && !x.recitation && decided(x.text); if (!d && x.command && x.command.name === 'goto' && x.command.surah && !LEADS.test(x.text) && !((understand(x.text).command || {}).surah)) return { ...x, command: null };      // "I'll put it in here" sounded like a name: without the better ear to say so, nothing is opened
    return d ? { ...x, command: null, talk: null, reply: null, ...d } : carefully(x); }; if (!better) return alone();
  if (sureOf(m)) return m;
  const mine = session, letGo = setTimeout(() => { if (session === mine) mine.commandResult(e.token, null); }, 2500);          // what he recites meanwhile is not kept waiting
  try {
    const own1 = m.text ? roughly(m).command : null, r = own1 && seen.size && (understand(m.text).command || {}).name === own1.name ? await Promise.race([better, new Promise((z) => setTimeout(() => z(null), 600))]) : await better; if (!r) return alone(); if (wondering() && (r.unsure || !r.text) && !(m.command || {}).name) return { text: '', command: null, far: 1 };      // "hmm" is no yes
    if (r.unsure) { const a = roughly(m).command, b = understand(r.text).command; if (!a || !b || a.name !== b.name) return a && m.command ? m : { text: '', command: null, far: 1 }; }      // the better ear is slow today: what was heard here will do
    if (!r.text) return m.command && (m.plain || (commandFrom(m.text) && understand(m.text).command)) ? m : { text: '', command: null, far: 1 };
    const d = decided(r.text); if (d) return { text: r.text, far: 1, command: null, ...d };
    const u = understand(r.text), out = { text: r.text, command: u.command, talk: u.talk, far: 1 }; if ((u.command && !(u.loose && r.text.split(/\s+/).length > 7)) || u.talk || asksWhat(r.text)) return out;
    const quickly = friendly(r.text); if (quickly && canSay([quickly])) { out.reply = quickly; return out; }
    if (r.text.split(/\s+/).length < 2 || !/[a-z]{2}/i.test(r.text)) return out;
    const o = openNow(), a = await meaning(r.text, lastSaid.t > Date.now() - 30000 ? lastSaid.text : '', recId, o ? o.kind : '', nowIs()); if (!a || a.do === 'none') return out; out.meant = a.do; if (u.command && u.command.name !== a.do && a.do !== 'reply') out.command = null;
    if (a.do === 'goto' && (a.n || a.ayah) && a.n <= 114) out.command = { name: 'goto', ...(a.n ? { surah: a.n } : {}), ...(a.ayah ? { ayah: a.ayah } : {}) };
    else if (a.do === 'juz' && a.n >= 1 && a.n <= 30) out.command = { name: 'juz', juz: a.n, part: 'whole' };
    else if (a.do === 'page') out.command = { name: 'page', ...(a.n ? { n: Math.min(604, a.n) } : { rel: a.id === 'previous' ? -1 : a.id === 'this' ? 0 : 1 }) };
    else if (a.do === 'read') out.command = { name: 'read', ayah: a.n || 1 };
    else if (a.do === 'say' && a.id && canSay([a.id])) out.reply = a.id;
    else if (QUICK.has(a.do) || ['score', 'wrong', 'check', 'return', 'mistakes', 'last', 'reciter', 'slower', 'faster', 'turns', 'solid', 'nextsurah', 'prevsurah', 'surah'].includes(a.do) || (a.do === 'stop' && /\b(?:stop|finish|done|end|enough)/i.test(r.text))) out.command = { name: a.do };
    else if (a.do === 'test') { if (!u.command || u.command.name !== 'test') { const p = a.part && portionIn(a.part); out.command = { name: 'test', of: a.surah ? 'surah' : a.juz ? 'juz' : ['surah', 'juz', 'all'].includes(a.id) ? a.id : null, ...(a.surah && a.surah < 115 ? { surah: a.surah } : a.juz && a.juz < 31 ? { juz: a.juz } : {}), ...(a.count > 1 ? { count: a.count } : {}), ...(p ? { portion: p } : {}) }; } }
    else if (a.do === 'part') { const p = portionIn(a.part || r.text); if (p) out.command = { name: 'portion', portion: p, ...(a.surah && a.surah < 115 ? { surah: a.surah } : {}) }; }
    else if (a.do === 'another') out.another = true;
    else if (['hello', 'how', 'thanks', 'fine', 'salam'].includes(a.do) || (a.do === 'say' && ['hello', 'how', 'thanks', 'fine', 'salam'].includes(a.id))) out.talk = a.do === 'say' ? a.id : a.do;
    else if (a.do === 'free') out.command = { name: 'free' };
    else if (a.do === 'reply' && a.id) out.act = a.id;
    else if (a.do === 'suggest') out.asks = true;
    else if (a.do === 'bye') out.closing = true;
    else if (canSay([a.do]) && a.do !== 'jannah') out.reply = a.do;
    return out;
  } finally { clearTimeout(letGo); }
}
function hear(samples, z = null) {                    // z: what the recitation model already made of the same sound
  const t0 = performance.now(), nothing = { text: '', command: null };
  return new Promise((done) => { const id = ++heardSeq; hearing.set(id, (m) => { hearMs.push(Math.round(performance.now() - t0)); done(m); });
    // a sūrah's name is Arabic: the recitation model listens for it too
    const padded = new Float32Array(samples.length + 9600); padded.set(samples, 4800);
    Promise.race([z && z.sure ? Promise.resolve({ ar: '', sure: z.sure }) : (z && z.raw ? Promise.resolve({ R: z.raw, H: z.H, T: z.T }) : infer(padded)).then(({ R, H, T }) => ({ ar: writeDown(R, H, T), sure: sureness(R, T) })), new Promise((r) => setTimeout(r, 600))]).catch(() => null).then((a) => english.postMessage({ type: 'hear', id, samples, ar: a ? a.ar : '', sure: a ? a.sure : -1, scope: surahsInScope() }, [samples.buffer]));
    setTimeout(() => { if (hearing.delete(id)) { hearMs.push(-1); done(nothing); } }, 9000); });
}

/* ---------------- what to revise ---------------- */
async function loadData() {
  const [w, ix, v] = await Promise.all([fetch('quran/words.json').then((r) => r.json()), fetch('quran/index.json').then((r) => r.json()), fetch('quran/vowels.json').then((r) => r.ok ? r.json() : null).catch(() => null)]);
  q = buildQuran(w, v, { endings: true }); index = ix; setSurahs(ix.surahs); wheel.name();
  fetch('wbwmap.json').then((r) => r.json()).then((m) => { wbwMap = m; }).catch(() => {});
}
// pages of the Madinah muṣḥaf
const pageStart = (n) => firstWordOf(...index.pages[n - 1]), pageOf = (i) => { let n = 1; while (n < 604 && pageStart(n + 1) <= i) n++; return n; };
const joined = (t) => t.replace(/-/g, '-\u2060').replace(/\b(Juz|Yā) (?=\S)/g, '$1\u00a0');      // a name is never split over two lines
const titled = (t) => { $('scopeline').textContent = joined(t); };
const surahName = (n) => index.surahs[n - 1].en;
function firstWordOf(s, a) { let i = q.surahStart[s - 1]; while (i < q.W.length && q.ayah[i] < a) i++; return i; }
// the words to listen for, as [first, end)
// the sūrahs being revised now; none when it is the whole Qur'an
function surahsInScope() { if (!q || !span || span[1] - span[0] > 40000) return null; const s = new Set(); for (let i = span[0]; i < span[1]; i += 1) s.add(q.surah[i]); return [...s]; }
function rangeWords(c = choice) {
  if (c.scope === 'all') return [0, q.W.length];
  if (c.scope === 'juz') {
    const at = (x) => x ? firstWordOf(x[0], x[1]) : q.W.length, a = at(index.juz[c.juz - 1]), h = at(index.half[c.juz - 1]), b = at(index.juz[c.juz]);
    return c.part === 'first' ? [a, h] : c.part === 'second' ? [h, b] : [a, b];
  }
  if (c.scope === 'span') return c.span;
  return [q.surahStart[Math.min(c.from, c.to) - 1], q.surahStart[Math.max(c.from, c.to)] ?? q.W.length];
}
function rangeSurahs() { const [a, b] = rangeWords(); return [q.surah[a], q.surah[b - 1]]; }
const saveChoices = () => { for (const k of Object.keys(choice)) store.set(k, choice[k]); };
const ref = (i) => ({ s: q.surah[i], a: q.ayah[i], w: q.wi[i] });
const place = (i) => { const r = ref(i); return `${surahName(r.s)} ${r.s}:${r.a}`; };
function scopeName(c = choice) {
  if (c.scope === 'span') return c.label || 'Your selection';
  if (c.scope === 'all') return 'Whole Qur’an';
  if (c.scope === 'juz') return `Juz ${c.juz}` + (c.part === 'first' ? ', first half' : c.part === 'second' ? ', second half' : '');
  const a = Math.min(c.from, c.to), b = Math.max(c.from, c.to); return a === b ? surahName(a) : `${surahName(a)} to ${surahName(b)}`;
}
const ayahEnd = (i) => { let j = i; while (j + 1 < q.W.length && q.surah[j + 1] === q.surah[i] && q.ayah[j + 1] === q.ayah[i]) j++; return j; };

/* ---------------- real recitation audio, cut by word timings (Quran.com) ---------------- */
const timings = new Map(), players = new Map();
// Sheikh Ahmad an-Nufais comes from mp3quran.net, a file for each sūrah: the āyah is asked for by its place in that file ("…061.mp3#from-to").
// quran/nufais/: for each āyah its first and last byte, then the start and end of every word in hundredths of a second (tools/revise/reciter.mjs).
const SURAHFILES = { 1001: ['quran/nufais/', 'https://cdn.mp3quran.net/audio/ahmad-nufais/r1/'] };
const shelfKey = (url) => url.replace('#', '?bytes=');
const inHand = new Map();      // the āyāt ahead, as they were downloaded, for when the signal goes
async function sound(url) {
  const at = /^(.+)#(\d+)-(\d+)$/.exec(url); if (!at) return fetch(url);
  if (inHand.has(url)) return new Response(inHand.get(url), { headers: { 'content-type': 'audio/mpeg' } });
  const kept = await caches.open(SHELF).then((c) => c.match(shelfKey(url))).catch(() => null); if (kept) return kept;
  const r = await fetch(at[1], { headers: { Range: `bytes=${at[2]}-${at[3]}` } }); if (r.status !== 206) throw new Error('audio ' + r.status); return new Response(await r.blob(), { headers: { 'content-type': 'audio/mpeg' } });
}
// nothing may hold a session up: a request or a recording that takes too long counts as failed
const within = (p, ms) => new Promise((done, fail) => { const t = setTimeout(() => fail(new Error('too slow')), ms); p.then((v) => { clearTimeout(t); done(v); }, (e) => { clearTimeout(t); fail(e); }); });
const fromQuranCom = (rec, s) => within(fetch(`https://api.quran.com/api/v4/recitations/${rec}/by_chapter/${s}?fields=segments&per_page=300`).then((r) => r.json()), 9000).then((d) => {
    const m = new Map();
    for (const f of d.audio_files) { const url = f.url.startsWith('//') ? 'https:' + f.url : f.url.startsWith('http') ? f.url : 'https://verses.quran.com/' + f.url; m.set(+f.verse_key.split(':')[1], { url, seg: f.segments || [] }); }
    return m;
  });
async function surahTimings(s) {
  const rec = choice.reciter, key = rec + ':' + s, own = SURAHFILES[rec];
  if (own && !timings.has(key)) timings.set(key, within(fetch(`${own[0]}${s}.json`).then((r) => r.json()), 9000).then(async (d) => new Map([...(d.includes(null) ? await fromQuranCom(9, s).catch(() => []) : []), ...d.map((x, k) => {
    if (!x) return null; const seg = []; for (let n = 2; n < x.length; n += 2) seg.push([seg.length + 1, x[n] * 10, x[n + 1] * 10]); return [k + 1, { url: `${own[1]}${String(s).padStart(3, '0')}.mp3#${x[0]}-${x[1]}`, seg, from: Math.max(0, Math.min(0.33, x[2] / 100 - 0.08)), pad: 0.33 }];
  }).filter(Boolean)])).catch((e) => { timings.delete(key); throw e; }));
  if (!timings.has(key)) timings.set(key, fromQuranCom(rec, s).catch((e) => { timings.delete(key); throw e; }));
  return timings.get(key);
}
function buffer(url) {                             // a recording, decoded and ready to cut from
  let b = players.get(url);
  if (b) { players.delete(url); players.set(url, b); return b; }                   // most recently used last
  b = within(sound(url).then((r) => { if (!r.ok) throw new Error('audio ' + r.status); return r.arrayBuffer(); }), 9000).then((a) => within(ctx.decodeAudioData(a), 6000));
  b.catch(() => players.delete(url)); players.set(url, b);
  b.then((x) => { held.set(url, x.duration * x.numberOfChannels); trim(); }).catch(() => {});
  return b;
}
// decoded sound is large: on a long session only the last few minutes of it are held, so a phone never runs short
const held = new Map(), HOLD_SECONDS = 240;
function trim() {
  let sum = 0; for (const [u] of players) sum += held.get(u) || 0;
  for (const u of [...players.keys()]) { if (sum <= HOLD_SECONDS && players.size <= 60) break; if (players.size <= 3) break; sum -= held.get(u) || 0; players.delete(u); held.delete(u); }
}
async function prefetch(i) {                      // have this ayah and the next ready before they are needed
  try { for (const j of [i, Math.min(q.W.length - 1, ayahEnd(i) + 1)]) { const r = ref(j), t = (await surahTimings(r.s)).get(r.a); if (t && ctx) buffer(t.url).catch(() => {}); } } catch (e) {}
  stash(i);
}
// The next few minutes are kept on the device, one āyah at a time, so a tunnel or a dead spot is never noticed. It is only what
// would have been downloaded a little later anyway.
const stashed = new Set(); let stashing = false;
async function stash(i) {
  if (stashing || navigator.onLine === false) return; stashing = true;
  try {
    for (let j = Math.min(q.W.length - 1, ayahEnd(i) + 1), mine = session; j < Math.min(q.W.length, i + 170) && running && session === mine; j = ayahEnd(j) + 1) {
      const r = ref(j), t = (await surahTimings(r.s)).get(r.a); if (!t || stashed.has(t.url)) continue;
      cutsFor(choice.reciter, r.s); const res = await within(sound(t.url), 15000); if (!res.ok) break; const got = await within(res.arrayBuffer(), 15000); stashed.add(t.url); if (t.url.includes('#')) { inHand.set(t.url, got); if (inHand.size > 60) { const old = inHand.keys().next().value; inHand.delete(old); stashed.delete(old); } }
    }
  } catch (e) {} finally { stashing = false; }
}
// ---- corrections that sound natural ----
// The reciter's own recording is used when the words can be cut out at real pauses (a phrase, or the whole
// āyah): nothing is clipped. Otherwise the words are played one by one from Quran.com's word-by-word audio,
// each a clean recording of that word on its own. Loudness is matched so the two sound alike.
const cutTables = new Map(); let wbwMap = null;
function cutsFor(rec, s) {
  if (SURAHFILES[rec]) return Promise.resolve(null); const key = rec + ':' + s;
  if (!cutTables.has(key)) cutTables.set(key, fetch(`cuts/${rec}/${String(s).padStart(3, '0')}.json`).then((r) => r.ok ? r.json() : null).catch(() => null));
  return cutTables.get(key);
}
function wordAudioUrls(s, a, w0, w1) {              // our words w0..w1 (from 0) -> Quran.com word files
  const m = wbwMap && wbwMap[s + ':' + a], pos = [];
  for (let w = w0; w <= w1; w++) { const p = m ? m[w] : [w + 1, w + 1]; for (let k = p[0]; k <= p[1]; k++) if (pos[pos.length - 1] !== k) pos.push(k); }
  const z = (n) => String(n).padStart(3, '0');
  return pos.map((k) => `https://audio.qurancdn.com/wbw/${z(s)}_${z(a)}_${z(k)}.mp3`);
}
function speechBounds(buf, from = 0, to = buf.duration) {                          // where the speech starts and ends, and how loud it is
  const sr = buf.sampleRate, x = buf.getChannelData(0).subarray(Math.floor(from * sr), Math.ceil(to * sr)), W = Math.round(sr * 0.01), n = Math.floor(x.length / W), db = new Float32Array(n);
  let peak = -120;
  for (let i = 0; i < n; i++) { let e = 0; for (let k = 0; k < W; k++) { const v = x[i * W + k]; e += v * v; } db[i] = 10 * Math.log10(e / W + 1e-12); if (db[i] > peak) peak = db[i]; }
  let a = 0, b = n - 1; while (a < n && db[a] < peak - 35) a++; while (b > a && db[b] < peak - 35) b--;
  let e = 0, c = 0; for (let i = a; i <= b; i++) if (db[i] > peak - 20) { e += Math.pow(10, db[i] / 10); c++; }
  return { from: Math.max(from, from + a * 0.01 - 0.03), to: Math.min(to, from + (b + 1) * 0.01 + 0.06), rms: Math.sqrt(e / Math.max(1, c)) };
}
const TARGET_RMS = 0.08;
let master = null, sounding = null;
function out() { if (!master || master.context !== ctx) { master = ctx.createGain(); master.gain.value = setting.volume; master.connect(ctx.destination); } return master; }
// Between readings nothing plays for minutes, and a car, a Bluetooth speaker or the phone itself lets the way out go to sleep: the first
// half second of the next reading was then lost. A rumble far too soft and low to be heard keeps it open.
let lastOut = 0;
function stayAwake() {
  try {
    // 16 Hz, below anything an ear or a phone's speaker can make out. It was a soft hiss once, and on a phone turned right up it was heard: "like the sea".
    const n = Math.round(ctx.sampleRate), b = ctx.createBuffer(1, n, ctx.sampleRate), d = b.getChannelData(0); for (let i = 0; i < n; i++) d[i] = 0.0008 * Math.sin(2 * Math.PI * 16 * i / n);
    const s = ctx.createBufferSource(); s.buffer = b; s.loop = true; s.connect(ctx.destination); s.start();
  } catch (e) {}
}
// ---- behind another app ----
// He opens his map and the page goes behind it. An iPhone then stops the page's sound graph, though the microphone and the page itself
// go on: one session was recorded for half an hour with nobody listening. A graph that ends in a stream and not in the loudspeaker is
// left alone (WebKit's own test, suspend-context-while-backgrounded), so a second one listens along and takes over when the first falls
// silent. What is said to him then goes through an ordinary audio element, which may play while the microphone is on.
const outOfWay = () => iOS && ctx && ctx.state !== 'running';
let spare = null, mainAt = 0, voiceEl = null;
const nosound = () => URL.createObjectURL(new Blob([Uint8Array.from('524946462c00000057415645666d7420100000000100010040'.match(/../g), (x) => parseInt(x, 16)), Uint8Array.from('1f0000803e0000020010006461746108000000'.match(/../g), (x) => parseInt(x, 16)), new Uint8Array(8)], { type: 'audio/wav' }));
function unlockVoice() { if (!iOS) return; try { voiceEl ||= new Audio(); voiceEl.playsInline = true; voiceEl.src = nosound(); voiceEl.play().catch(() => {}); } catch (e) {} }
async function openSpare(c, s) {
  try {
    await c.audioWorklet.addModule(URL.createObjectURL(new Blob([WORKLET], { type: 'application/javascript' }))); if (stream !== s) { c.close().catch(() => {}); return; }
    const me = spare = { c, held: [], node: new AudioWorkletNode(c, 'cap') }; me.node.port.onmessage = (e) => {
      if (spare !== me) return; const now = Date.now(); if (now - mainAt < 350) { me.held.push([now, e.data]); if (me.held.length > 8) me.held.shift(); return; }
      for (const [t, x] of me.held) if (t > mainAt + 60) onSamples(x); me.held.length = 0; note1('second ear'); onSamples(e.data);      // what was said while it was noticed
    };
    c.createMediaStreamSource(s).connect(me.node).connect(c.createMediaStreamDestination()); if (c.state !== 'running') c.resume().catch(() => {});
  } catch (e) { c.close().catch(() => {}); }
}
const states = []; const note1 = (x) => { if (running && states.length < 200 && (!states.length || states[states.length - 1][1] !== x)) states.push([Date.now() - startedAt, x]); };      // for whoever looks at why a session went quiet
function closeSpare() { if (!spare) return; try { spare.node.disconnect(); spare.c.close().catch(() => {}); } catch (e) {} spare = null; }
function playAway(x, sr, gain, fadeIn = 0.02) {
  const n = x.length, b = new ArrayBuffer(44 + n * 2), v = new DataView(b), w = (o, t) => { for (let i = 0; i < t.length; i++) v.setUint8(o + i, t.charCodeAt(i)); }, a = Math.max(1, fadeIn * sr), z = 0.05 * sr;
  w(0, 'RIFF'); v.setUint32(4, 36 + n * 2, true); w(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true); v.setUint32(24, sr, true); v.setUint32(28, sr * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); w(36, 'data'); v.setUint32(40, n * 2, true);
  for (let i = 0; i < n; i++) v.setInt16(44 + i * 2, Math.max(-1, Math.min(1, x[i] * gain * Math.min(1, i / a, (n - i) / z))) * 32767, true);
  const el = voiceEl ||= new Audio(), url = URL.createObjectURL(new Blob([b], { type: 'audio/wav' })), ms = n / sr * 1000; el.src = url; const me = sounding = { stop() { el.pause(); if (me.end) me.end(); } }; lastOut = soundTill = performance.now() + ms + 300;
  return new Promise((done) => { const t = setTimeout(() => me.end(), ms + 900); me.end = () => { clearTimeout(t); me.end = null; el.onended = null; URL.revokeObjectURL(url); done(); }; el.onended = () => me.end && me.end(); el.play().catch(() => {}); });
}
function hush() { try { sounding && sounding.stop(); } catch (e) {} sounding = null; }
// sound still on its way to a Bluetooth speaker when the browser says it has finished
const tailOff = () => new Promise((r) => setTimeout(r, 70 + 1000 * Math.min(0.45, ctx ? (ctx.outputLatency || ctx.baseLatency || 0) : 0)));
// his pace, in letters a second over the last stretch he recited without stopping: a quick reciter gets a quick correction
const paceLog = [];
function notePace(i) { const now = Date.now(), l = paceLog[paceLog.length - 1]; if (l && i <= l.i) { paceLog.length = 0; } paceLog.push({ i, t: now }); while (paceLog.length > 60 || now - paceLog[0].t > 60000) paceLog.shift(); }
function hisPace() { let n = 0, ms = 0; for (let k = 1; k < paceLog.length; k++) { const a = paceLog[k - 1], b = paceLog[k], d = b.t - a.t; if (d > 2500 || b.i - a.i > 8) continue; for (let i = a.i; i < b.i; i++) n += q.W[i].length; ms += d; } return ms > 6000 ? n / ms * 1000 : 0; }
function faster(buf, from, to, rate) {
  if (!(rate > 1.03)) return null; const sr = buf.sampleRate, x = buf.getChannelData(0).subarray(Math.floor(from * sr), Math.floor(to * sr)), y = quicken(x, sr, rate, 0.6), b = ctx.createBuffer(1, y.length, sr); b.getChannelData(0).set(y); return b;
}
let onNow = null, broken = null;                       // what is being read to him, and a reading that a voice broke off
function playBuffer(buf, from, to, rms, fadeIn = 0.02) {
  const dur = Math.max(0.12, to - from), rested = performance.now() - lastOut > 2500 ? 0.18 : 0.03, now = ctx.currentTime + rested, src = ctx.createBufferSource(), g = ctx.createGain();
  const level = Math.max(0.4, Math.min(4, TARGET_RMS / Math.max(rms, 1e-4)));
  if (outOfWay()) { onNow = { buf, from, to: from + dur, rms, t: performance.now() + 60 }; return playAway(buf.getChannelData(0).subarray(Math.floor(from * buf.sampleRate), Math.ceil((from + dur) * buf.sampleRate)), buf.sampleRate, level * setting.volume, fadeIn); }
  src.buffer = buf; g.gain.setValueAtTime(0, now); g.gain.linearRampToValueAtTime(level, now + fadeIn);
  g.gain.setValueAtTime(level, now + Math.max(fadeIn, dur - 0.05)); g.gain.linearRampToValueAtTime(0, now + dur);
  src.connect(g).connect(out()); src.start(now, from, dur); sounding = src; lastOut = soundTill = performance.now() + (dur + rested) * 1000 + 200; onNow = { buf, from, to: from + dur, rms, t: performance.now() + rested * 1000 };
  return new Promise((done) => { let t = setTimeout(done, (dur + rested) * 1000 + 250); src.onended = () => { clearTimeout(t); done(); }; });
}
// the span of the reciter's recording to play for words w0..w1 of an āyah, or null if it would clip a word
function reciterSpan(tab, w0, w1, n) {
  if (!tab || !tab.c || tab.c.length !== n + 1) return null;
  const clean = (k) => tab.k[k] === '1' && tab.c[k] !== null;
  let ws = w0; while (ws > 0 && !clean(ws)) ws--;
  let we = w1 + 1; while (we < n && !clean(we)) we++;
  const back = w0 - ws, ahead = we - (w1 + 1);
  if (back > 3 && !(ws === 0 && w0 <= 5)) return null;     // would replay too much of what was just said
  if (ahead > 4 && !(we === n && ahead <= 6)) return null;  // would run on too long
  if (we - ws > 10) return null;
  return { from: tab.c[ws] / 1000, to: tab.c[we] / 1000, words: we - ws };
}
const played = []; played.push = (x) => { x.t = Date.now() - startedAt; return Array.prototype.push.call(played, x); }; let noVoice = 0;
// ---- the phrase to play: the word, joined to what it belongs with, and the word after it ----
const tokensOf = async (s, a) => (await ayahText(s, a)).split(' ').filter(hasLetter);
const phrases = new Map(), low = new Map();
function at16k(url, buf) {                            // the recogniser listens at 16 kHz
  if (low.has(url)) return low.get(url);
  const x = buf.getChannelData(0), k = buf.sampleRate / 16000, n = Math.floor(x.length / k), y = new Float32Array(n);
  for (let i = 0; i < n; i++) { const a = Math.floor(i * k), b = Math.max(a + 1, Math.floor((i + 1) * k)); let v = 0; for (let j = a; j < b; j++) v += x[j]; y[i] = v / (b - a); }
  low.set(url, y); if (low.size > 4) low.delete(low.keys().next().value); return y;
}
// Where the reciter's recording of an āyah can be cut, worked out a few words ahead of the recitation, so that
// a correction starts the moment it is needed.
const sheets = new Map();
function sheetFor(s, a) {
  const key = [choice.reciter, s, a].join(':'); if (sheets.has(key)) return sheets.get(key);
  const work = (async () => {
    const t = (await surahTimings(s)).get(a); if (!t) return null;
    const [buf, tokens] = await Promise.all([buffer(t.url), tokensOf(s, a)]), m = new Map();
    for (const g of t.seg) { const z = g.map(Number), [w, b, e] = z.length === 4 ? [z[0], z[2], z[3]] : z, o = m.get(w); m.set(w, o ? [o[0], e / 1000] : [b / 1000, e / 1000]); }
    const times = [...m.keys()].sort((x, y) => x - y).map((k) => m.get(k)); if (times.length !== tokens.length) return null;
    return { url: t.url, dur: buf.duration, times, tokens, words: tokens.map(skeleton), cuts: [], parts: stretches(times), done: new Map() };
  })().catch(() => { sheets.delete(key); return null; });
  sheets.set(key, work); if (sheets.size > 12) sheets.delete(sheets.keys().next().value); return work;
}
async function cutAround(i, w0, w1) {                 // the cuts for words w0..w1 of the āyah word i is in
  const r = ref(i), c = await sheetFor(r.s, r.a); if (!c) return null;
  for (const [k, st] of c.parts.entries()) {
    if (st[1] < w0 || st[0] > w1) continue;
    if (!c.done.has(k)) c.done.set(k, buffer(c.url).then((buf) => cutsAhead(c.cuts, at16k(c.url, buf), c.times, c.words, st, inferLater, forceAlign)).catch(() => { c.done.delete(k); }));
    await c.done.get(k);
  }
  return c;
}
let aheadOf = -1;
async function lookAhead(i) {                         // while he recites: the words around him, then the ones coming
  if (!ctx || Math.abs(i - aheadOf) < 3 && aheadOf >= 0) return; aheadOf = i;
  try { const w = q.wi[i], left = ayahEnd(i) - i; await cutAround(i, w - 4, w + 9); if (left < 6 && ayahEnd(i) + 1 < q.W.length) await cutAround(ayahEnd(i) + 1, 0, 6); } catch (e) {}
}
// lead: a correction starts a word or more before the slip
async function phraseFor(i, more, lead = 0) {
  const key = [choice.reciter, i, more, lead].join(':'); if (phrases.has(key)) return phrases.get(key);
  const work = (async () => {
    const w = q.wi[i], c = await cutAround(i, w - 4, w + more + 5); if (!c) return null;
    const x = at16k(c.url, await buffer(c.url)), list = rankPhrases(c.cuts, c.tokens, w, more, lead);
    for (const p of list.slice(0, 3)) if (p.cost <= list[0].cost + 4 && await heardWhole(x, c.words, p, { infer: inferLater, greedy: greedyWords, lev })) return { ...p, url: c.url };
    return list[0] ? { ...list[0], url: c.url } : null;
  })().catch(() => null);
  phrases.set(key, work); if (phrases.size > 80) phrases.delete(phrases.keys().next().value); return work;
}
// the same without the last check that nothing is clipped: used when that check would keep him waiting
async function quickFor(i, more, lead = 0) {
  const r = ref(i), c = await sheetFor(r.s, r.a).catch(() => null), p = c && rankPhrases(c.cuts, c.tokens, r.w, more, lead)[0]; return p ? { ...p, url: c.url } : null;
}
// plays the word at i and `more` words after it. Returns the last word played.
// one word (or two small ones) that says where to go back to after a slip. Returns the word to listen from.
async function playPlace(i) {
  const r = ref(i), first = i - r.w, tokens = await tokensOf(r.s, r.a), p = placeWord(tokens, r.w);
  const c = await Promise.race([cutAround(i, p.from - 1, p.to + 1), new Promise((z) => setTimeout(() => z(null), 700))]).catch(() => null);
  if (c && c.cuts[p.from] != null && c.cuts[p.to + 1] != null && c.cuts[p.to + 1] - c.cuts[p.from] < 6) { const buf = await buffer(c.url), b = speechBounds(buf, c.cuts[p.from], Math.min(buf.duration, c.cuts[p.to + 1])); played.push({ i, how: 'place', from: p.from, to: p.to }); await playBuffer(buf, b.from, b.to, b.rms); }
  else for (const url of wordAudioUrls(r.s, r.a, p.from, p.to)) { if (over && over.done) break; const buf = await buffer(url), b = speechBounds(buf); played.push({ i, how: 'place', url }); await playBuffer(buf, b.from, b.to, b.rms, 0.015); }
  return first + p.from;
}
// the āyah read to him: all of a short one; of a long one, the stretch he is in, up to the next place to stop
async function playStretch(i) {
  const r = ref(i), first = i - r.w, t = (await surahTimings(r.s)).get(r.a), tokens = await tokensOf(r.s, r.a); if (!t) return playPhrase(i, 0, { whole: true });
  const whole = await buffer(t.url), [a, b] = stretchOf(tokens, r.w); if (whole.duration < 14 || (a === 0 && b === tokens.length - 1)) return playPhrase(i, 0, { whole: true });
  const c = await cutAround(i, a, b); if (!c || c.cuts[a] == null || c.cuts[b + 1] == null) return playPhrase(i, 0, { whole: true });
  const s = speechBounds(whole, c.cuts[a], Math.min(whole.duration, c.cuts[b + 1])); played.push({ i, how: 'stretch', from: a, to: b }); await playBuffer(whole, s.from, s.to, s.rms); return first + b;
}
async function playPhrase(i, more, { whole = false, single = false, lead = 0 } = {}) {
  if (!ctx) return i;
  const r = ref(i), first = i - r.w, last = ayahEnd(i), n = last - first + 1, asked = performance.now();
  try {
    const t = (await surahTimings(r.s)).get(r.a);
    if (t && !single && !lead && r.w === 0 && more >= n - 1) whole = true;      // "alif lām mīm": an āyah that short is always given in full, never the end of it
    if (whole && t) { const buf = await buffer(t.url), b = speechBounds(buf, t.from || 0, buf.duration - (t.pad || 0)); played.push({ i, how: 'ayah' }); await playBuffer(buf, b.from, b.to, b.rms); return last; }
    if (!single && t) {
      const soon = (p, ms) => Promise.race([p, new Promise((z) => setTimeout(() => z(null), ms))]), checked = phraseFor(i, more, lead);
      let p = await soon(checked, 60) || await soon(quickFor(i, more, lead), 60) || await soon(checked, 2200);
      if (!p && more > 1) p = await soon(phraseFor(i, 1, lead), 300);                // the shorter phrase is often ready already
      if (!p) { const tabs = await cutsFor(choice.reciter, r.s), span = reciterSpan(tabs && tabs[r.a - 1], r.w, Math.min(n - 1, r.w + more), n); if (span && span.to - span.from <= 7) p = { start: span.from, end: span.to, url: t.url, to: Math.min(n - 1, r.w + more) }; }
      if (p) {
        const buf = await buffer(p.url), b = speechBounds(buf, p.start, Math.min(p.end, buf.duration)), start = b.from, end = b.to, w0 = p.from >= 0 ? p.from : r.w; let n = 0; for (let k = w0; k <= p.to; k++) n += q.W[first + k].length;
        const rate = setting.slow ? 1 : paceFor(hisPace(), n / Math.max(0.2, end - start)), quick = faster(buf, start, end, rate); played.push({ i, how: 'phrase', from: p.from, to: p.to, rate: +rate.toFixed(2), wait: Math.round(performance.now() - asked) });
        await (quick ? playBuffer(quick, 0, quick.duration, b.rms) : playBuffer(buf, start, end, b.rms)); return first + p.to;
      }
    }
  } catch (e) {}
  const j = single ? i : Math.min(last, i + more), had = played.length;    // each word on its own: the last resort
  for (const url of wordAudioUrls(r.s, r.a, r.w, q.wi[j])) { if (over && over.done) break; try { const buf = await buffer(url), b = speechBounds(buf); played.push({ i, how: 'word', url }); await playBuffer(buf, b.from, b.to, b.rms, 0.015); await new Promise((x) => setTimeout(x, 40)); } catch (e) { if (had === played.length) break; } }
  if (had === played.length && !(over && over.done) && Date.now() - noVoice > 6000) { noVoice = Date.now(); await say('No signal for the reciter. I have marked it for later.', ['nosignal']); }
  return j;
}
// is the reciter's āyah here, or can it be in a few seconds?
async function canPlay(i, ms) { try { const r = ref(i), t = (await within(surahTimings(r.s), ms)).get(r.a); if (!t) return true; await within(buffer(t.url), ms); return true; } catch (e) { return false; } }
const ayahStart = (i) => i - q.wi[i];
// where to take up again: an āyah that was as good as finished is finished, and one broken off is begun again
const pickUp = (i) => { const a = ayahStart(i), e = ayahEnd(i); return i > a && e - i <= 1 ? Math.min(q.W.length - 1, e + 1) : a; };
function beep(list, level) {                          // short, gentle tones
  if (outOfWay()) { const sr = 24000, x = []; let ph = 0; for (const [f, d] of list) for (let i = 0; i < d * sr; i++) { ph += 2 * Math.PI * f / sr; x.push(Math.sin(ph)); } return playAway(Float32Array.from(x), sr, level * setting.volume, 0.012); }
  const t = ctx.currentTime + 0.005, g = ctx.createGain(), o = ctx.createOscillator(); o.type = 'sine'; let at = t;
  g.gain.setValueAtTime(0, t); for (const [f, d] of list) { o.frequency.setValueAtTime(f, at); g.gain.linearRampToValueAtTime(level, at + 0.012); at += d; }
  g.gain.setValueAtTime(level, at - 0.05); g.gain.exponentialRampToValueAtTime(0.0008, at + 0.08); o.connect(g).connect(out()); o.start(t); o.stop(at + 0.1); lastOut = performance.now() + (at - t) * 1000 + 100;
  return new Promise((r) => setTimeout(r, (at - t) * 1000 + 40));
}
const tone = () => setting.tone === 'none' ? Promise.resolve() : beep([[587, 0.08], [440, 0.1]], setting.tone === 'softer' ? 0.09 : 0.2);
const gotIt = () => beep([[880, 0.05]], 0.05);        // heard a command
const chime = () => beep([[523, 0.09], [659, 0.09], [784, 0.12]], 0.1);
// clips: the same thing in the recorded voice. The device's own voice is never used: what was not recorded is shown, not said.
const VOICE = 'voice/voice-28.bin'; let lastSaid = { t: 0, text: '' }; const spoken = [], spokenAt = [];
// the same thing said in more than one way, never the same way twice running
const WAYS = { again2: ['again2', 'again3', 'again4', 'again5'], right: ['right', 'right2', 'right3', 'right4'], anytime: ['anytime', 'anytime2'], hear: ['hear', 'here2'], slipped: ['slipped', 'slipped2'], sorry2: ['sorry2', 'sorry3'], noted: ['noted', 'noted2', 'noted3', 'noted4'], ready2: ['ready2', 'go2', 'go3'] }, used = {};
const vary = (id) => { const l = (WAYS[id] || []).filter((x) => canSay([x])); if (l.length < 2) return id; const n = used[id] = used[id] === undefined ? Math.floor(Math.random() * l.length) : (used[id] + 1) % l.length; return l[n]; };
async function say(text, clips = []) {                // English and names only, never Qur'an text
  if (!running || !session || !ctx || over) return speak(text, clips); return (await readTo(() => speak(text, clips))).cut;
}
async function speak(text, clips) {
  if (over) over.talk = true;
  lastSaid = { t: Date.now(), text: text || clips.join(' '), clips }; if (running) { spokenAt.push(Date.now() - startedAt); if (spokenAt.length > 400) spokenAt.shift(); spoken.push(clips); if (spoken.length > 400) spoken.shift(); }
  if (clips.length && !canSay(clips)) await Promise.race([loadVoice(VOICE), new Promise((r) => setTimeout(r, 2500))]);
  clips = clips.map(vary); if (ctx && canSay(clips)) try { const list = await Promise.all(clips.map((i) => clip(ctx, i))), my = turn; for (const b of list) { if (turn !== my || (over && over.done)) return; const s = speechBounds(b); await playBuffer(b, s.from, s.to, s.rms, 0.01); } return; } catch (e) {}
  if (text && running) showCmd(text, 5000);
}

/* ---------------- microphone ---------------- */
const WORKLET = `class Cap extends AudioWorkletProcessor{constructor(){super();this.r=sampleRate/16000;this.acc=0;this.buf=new Float32Array(1600);this.n=0;this.prev=0;}
process(inp){const x=inp[0]&&inp[0][0];if(!x)return true;for(let i=0;i<x.length;i++){this.acc+=1;if(this.acc>=this.r){this.acc-=this.r;const f=this.acc/this.r;this.buf[this.n++]=x[i]*(1-f)+this.prev*f;if(this.n===1600){this.port.postMessage(this.buf.slice());this.n=0;}}this.prev=x[i];}return true;}}
registerProcessor('cap',Cap);`;
// Phones may ask for permission every time the microphone is opened, so one that is still good is never opened twice:
// it is paused between sessions, and let go when the page is left or after a few minutes.
let kept = null, micTimer = 0;
const micLive = () => !!kept && kept.getAudioTracks().some((x) => x.readyState === 'live');
async function askMic() {
  let asked = false; try { asked = (await navigator.permissions.query({ name: 'microphone' })).state === 'prompt'; } catch (e) {}
  const s = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true, channelCount: 1 } });
  store.set('asks', asked ? store.get('asks', 0) + 1 : 0); return s;
}
// iPhone Safari asks again on every visit until the site is set to Allow, which only its owner can do: say how, once it has been a nuisance
const iOS = /iPhone|iPad/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
function micTip() { $('mictip').hidden = !(iOS && store.get('asks', 0) >= 2); }
function freeMic() { clearTimeout(micTimer); if (running || start.busy || !kept) return; kept.getTracks().forEach((x) => { x.onended = null; x.stop(); }); kept = null; }
async function openMic() {
  // iPhone Safari only lets audio start straight from the tap, so the audio context comes first
  const AC = window.AudioContext || window.webkitAudioContext;
  unlockVoice(); let c2 = null; if (iOS && AC.prototype.createMediaStreamDestination) try { c2 = new AC(); c2.resume().catch(() => {}); } catch (e) {}
  const c = new AC(), resumed = c.resume().catch(() => {}); let s;
  clearTimeout(micTimer);
  try { if (micLive()) { s = kept; s.getAudioTracks().forEach((x) => { x.enabled = true; }); } else s = kept = await askMic(); }
  catch (e) { c.close().catch(() => {}); if (c2) c2.close().catch(() => {}); throw e; }
  ctx = c; stream = s; closeSpare(); mainAt = Date.now(); if (c2) { if (c2.audioWorklet) openSpare(c2, s); else c2.close().catch(() => {}); }
  await Promise.race([resumed, new Promise((r) => setTimeout(r, 1500))]); if (ctx.state !== 'running') ctx.resume().catch(() => {});
  const src = ctx.createMediaStreamSource(stream), mute = ctx.createGain(); mute.gain.value = 0;
  if (ctx.audioWorklet && window.AudioWorkletNode) {
    await ctx.audioWorklet.addModule(URL.createObjectURL(new Blob([WORKLET], { type: 'application/javascript' })));
    node = new AudioWorkletNode(ctx, 'cap');
    node.port.onmessage = (e) => { mainAt = Date.now(); onSamples(e.data); };
  } else {                                           // older browsers: same 16 kHz chunks, from the main thread
    node = ctx.createScriptProcessor(4096, 1, 1);
    const r = ctx.sampleRate / 16000; let acc = 0, prev = 0, out = new Float32Array(1600), n = 0;
    node.onaudioprocess = (e) => {
      const x = e.inputBuffer.getChannelData(0);
      for (let i = 0; i < x.length; i++) { acc += 1; if (acc >= r) { acc -= r; const f = acc / r; out[n++] = x[i] * (1 - f) + prev * f; if (n === 1600) { onSamples(out); out = new Float32Array(1600); n = 0; } } prev = x[i]; }
    };
  }
  src.connect(node).connect(mute).connect(ctx.destination); stayAwake();
  for (const x of stream.getAudioTracks()) x.onended = () => { if (running && stream === s) reopenMic(); };
  lastSamples = soundAt = Date.now(); mutedFor = 0; leakSeen = voice = room = 0; lastLoud = -1e9; startRecording(stream);
}
let soundAt = 0, dead = 0;                              // a microphone that is there but gives nothing at all, not even the hiss of a quiet room
function onSamples(x) {
  lastSamples = Date.now();
  if (!session || !running) return;
  if (busy || resting || x.some((v) => v !== 0)) { if (!busy && !resting) { if (soundAt && Date.now() - soundAt > 1500 && !dead) store.set('gated', true); dead = 0; } soundAt = Date.now(); }      // gated: here complete silence is only somebody being quiet
  overReciter(x); session.push(x); level(x); if (beats.length) { const l = beats; beats = []; l.forEach((f) => f()); }
  if (document.visibilityState !== 'visible') often();
}
// While an āyah is being read to him he can simply start reciting: the reciter stops and it listens. The browser takes
// the reciter's own sound out of the microphone; where it cannot (some car speakers), what leaks in during the first
// second sets the bar, and it stays out of the way.
let over = null, room = 0, leakSeen = 0, tookOver = -1, voice = 0, lastLoud = -1e9, talkSince = 0;           // leakSeen: what leaked in while he was silent earlier in this session, so the next time it can listen almost at once
function overReciter(x) {
  let e = 0; for (let k = 0; k < x.length; k++) e += x[k] * x[k]; e = Math.sqrt(e / x.length); const now = performance.now(), loud = e > Math.max(0.018, voice * 0.4);
  if (loud && (!over || over.his)) { if (now - lastLoud > 700) { talkSince = session.clock; } lastLoud = now; }
  // room: the steady sound of the place when nobody speaks (an engine, a road). It is not the reciter leaking in, and he can be heard over it.
  if (!over) { if (e > 0.02 && !(session.silentFor > 0.3)) voice = voice ? voice * 0.95 + e * 0.05 : e; if (session.silentFor > 0.4 && !session.paused) room = room ? room * 0.9 + e * 0.1 : e; return; }
  if (over.done) return; const t = now - over.t0; over.all.push(e);
  // still finishing what he was saying when it began: that is not reciting over it until he has paused, or kept on for a while
  if (over.his) { over.still = loud ? 0 : (over.still || 0) + 1; if (over.still >= 2) { leftover = { from: talkSince, to: session.clock }; request(over, talkSince, session.clock - 0.2); over.his = false; over.from = t; over.run = 0; } else if (t < 1300) return; }
  if (!over.his && t - (over.from || 0) < (leakSeen ? 250 : 600)) { over.leak = Math.max(over.leak, e); return; }
  // the reciter's own sound, where it leaks in, is there nearly all the time he reads; a cough or a word is not. So one
  // loud moment never sets the bar: it is what is there most of the time now, or what was there on the quietest reading before.
  const past = (v) => Math.sqrt(Math.max(0, v * v - 1.7 * room * room)), low = past([...over.all].sort((a, b) => a - b)[Math.floor(over.all.length * 0.35)]), leak = Math.max(room * 2.4, Math.min(past(over.leak) * 5, low * 8, leakSeen ? past(leakSeen) * 5 : 9));
  // nothing of the reciter comes back through the microphone, and it is quiet: then a low voice counts too, a little later
  const bar = Math.max(0.018, voice * 0.2, leak, over.his && !leakSeen ? voice * 0.5 : 0), soft = !over.his && Math.max(0.009, voice * 0.09, leak);
  if (e > bar) { if (!over.run && !over.his) talkSince = session.clock; over.run++; } else over.run = Math.max(0, over.run - 1); 
  if (soft && soft < bar && e > soft) { if (!over.low) over.lowAt = session.clock; over.low = (over.low || 0) + 1; } else over.low = Math.max(0, (over.low || 0) - 0.5);
  if (!over.his) murmur(e, Math.max(0.004, low * 4, leak * 0.8));
  if (over.run >= 3 || over.low >= 6) { if (over.run < 3) talkSince = over.lowAt; over.done = true; const n = onNow, left = n ? n.from + (performance.now() - n.t) / 1000 : 0; broken = n && n.to - left > 2.5 && left - n.from > 0.8 ? { ...n, left, at: Date.now(), pos: -1, times: broken && Date.now() - broken.at < 60000 ? broken.times + 1 : 1 } : null; hush(); }
}
// Something said under his breath while he is being read to: too soft to stop the reading for, but if it was plainly a request, it is done.
function murmur(e, bar) {
  const o = over; if (e > bar) { if (!o.mFrom) o.mFrom = session.clock; o.mTo = session.clock; return; }
  if (!o.mFrom || session.clock - o.mTo < 0.35) return; const from = o.mFrom, to = o.mTo; o.mFrom = 0; if (to - from <= 3.6) request(o, from, to);
}
function request(o, from, to) {
  if (to - from < 0.35 || to - from > 6 || o.asking || !englishReady || (o.asked = (o.asked || 0) + 1) > 6) return;
  o.asking = true; const mine = session, my = turn; hear(session._heard(from - 0.25, to + 0.2)).then((m) => { o.asking = false; if (!running || session !== mine || turn !== my || over !== o || o.done || !(sureOf(m)) || ownVoice(m.command)) return; leftover = null; o.done = true; hush(); gotIt(); command(m.command, m.text); });
}
// Plays, and says whether he began reciting over it. his: he already was when it began, so what comes in is him.
// "Surah Al-Mulk, ayah twelve", heard straight after the page said just that, out of a loud speaker
const ownVoice = (c) => !!(c && c.name === 'goto' && c.surah && Date.now() - lastSaid.t < 9000 && lastSaid.clips && lastSaid.clips.includes('s' + c.surah));
let doneAt = 0;                                       // up to where what he said has been dealt with
let leftover = null;                                  // what he was still saying when an answer began: heard once the answer is over
const hearLeft = () => { const l = leftover; leftover = null; if (l && l.live && session && session.clock - l.from < 9) return session.push(session._heard(l.from - 0.4, session.clock)); if (l && session && l.to - l.from > (l.auto ? 0.3 : 0.7) && session.clock - l.from < 30) { session.push(session._heard(l.from - 0.4, l.to + 0.1)); session.push(new Float32Array(9600)); } };
// Something he said while a few words of English were being spoken to him, too short or too early to stop them: from when, or nothing.
// The page's own voice, where it leaks in, is there from its first moment; his begins later, or is far louder than any leak heard before.
function spokenOver(o) {
  const a = o.all, bar = Math.max(0.018, voice * 0.22, room * 2.4, leakSeen ? leakSeen * 5 : 0), on = a.map((e) => e > bar), n = on.filter(Boolean).length; if (n < 2 || o.his) return -1;
  const first = on.findIndex((v, k) => v && (on[k + 1] || k === on.length - 1)); if (first < 0) return -1;
  if (!leakSeen) { const top = Math.max(...a), before = a.slice(0, first); if (first < 2 || Math.max(...before) > top * 0.3) return -1; } return first;
}
async function readTo(play) {
  if (!(leftover && leftover.auto)) leftover = null; const c0 = session ? session.clock : 0, early = session && lastLoud > 0 && talkSince > doneAt + 0.05 && talkSince <= c0 ? talkSince : -1, loudAt = c0 - (performance.now() - lastLoud) / 1000; over = {      // early: he said more between asking and being answered
    t0: performance.now(), leak: 0, all: [], run: 0, done: false, his: performance.now() - lastLoud < 350 }; const mine = over; if (early >= 0 && !mine.his) request(mine, early, loudAt); let upto; try { upto = await play(); } finally { if (over === mine) over = null; } if (!mine.done && !leftover && mine.mFrom && !mine.asking && session && session.clock - mine.mTo < 1) leftover = { from: mine.mFrom, to: mine.mTo, live: true }; { const talk = mine.talk, k = talk && !mine.done && !leftover && !mine.asking && session ? spokenOver(mine) : -1; if (k >= 0) { const last = mine.all.length - 1, live = [last, last - 1, last - 2].some((j) => mine.all[j] > Math.max(0.018, voice * 0.22)); leftover = { from: c0 + Math.max(0, k * 0.1 - 0.1), to: session.clock, live, auto: true }; mine.his = true; if (early >= 0 && leftover.from - loudAt < 0.8) leftover.from = early; } else if (talk && !mine.done && early >= 0 && !mine.asking && session && (!leftover || leftover.from > early)) { const l = Math.max(loudAt, leftover ? leftover.to : 0); leftover = { from: early, to: l + 0.1, live: !!(leftover && leftover.live), auto: true }; } else if (talk && leftover) leftover.auto = true; }
  if (mine.talk && mine.done && session) leftover = { from: early >= 0 && talkSince - loudAt < 0.8 ? early : talkSince, to: session.clock, live: true, auto: true };
  if (!mine.done && !mine.his && mine.all.length > 4) { const l = Math.max(1e-4, mine.leak); leakSeen = leakSeen ? Math.min(leakSeen, l) : l; } return { upto, cut: mine.done };
}
// he knows it now and is already reciting: listen from there, wherever near it he picks up
// Somebody else was talking, or it was not meant for the page: the reading goes on from the last small gap before it was broken off.
async function readOn() {
  const b = broken, mine = session; if (!b || b.pos < 0 || b.times > 4 || Date.now() - b.at > 14000) return; for (let k = 0; k < 60 && running && session === mine && broken === b && session.silentFor < 0.9; k++) await new Promise((z) => setTimeout(z, 100));
  if (!running || session !== mine || broken !== b || busy || resting || session.silentFor < 0.9) return; const my = ++turn; busy = true; session.mute(); status('Listen', b.pos);
  const d = b.buf.getChannelData(0), sr = b.buf.sampleRate, w = Math.round(sr * 0.05); let at = Math.max(b.from, b.left - 1), least = Infinity; for (let i = Math.round(Math.max(b.from, b.left - 2.6) * sr); i < (b.left - 0.4) * sr; i += w >> 1) { let e = 0; for (let k = 0; k < w; k += 4) e += d[i + k] * d[i + k]; if (e < least) { least = e; at = i / sr; } }
  const got = await readTo(() => playBuffer(b.buf, at, b.to, b.rms, 0.08)); if (!got.cut) await tailOff(); if (!running || session !== mine || turn !== my) return; if (got.cut) return carryOn(b.pos);
  session.lastPlace = tookOver = b.pos; session.resume(b.pos, true); busy = false; hearLeft(); status('Listening', b.pos);
}
function carryOn(i) { if (broken) broken.pos = i; session.lastPlace = tookOver = i; session.resume(i, true); catchUp(); busy = false; delete $('session').dataset.mood; status('Listening', i); prefetch(i); }
const catchUp = () => { const from = leftover ? Math.min(talkSince, leftover.from) : talkSince; leftover = null; if (session) session.push(session._heard(session.clock - Math.min(9, Math.max(1.5, session.clock - from + 0.4)), session.clock)); };      // what he said while it was being noticed

// the bars move with the voice, so it is clear at a glance that it can hear
let shown = 0;
function level(x) {
  let e = 0; for (let k = 0; k < x.length; k += 4) e += x[k] * x[k];
  const v = Math.min(1, Math.max(0, (10 * Math.log10(4 * e / x.length + 1e-9) + 55) / 40));
  shown = Math.max(v, shown * 0.82); $('bars').style.setProperty('--level', shown.toFixed(2));
}
async function freshMic() {
  let ok = !iOS; try { ok = (await navigator.permissions.query({ name: 'microphone' })).state === 'granted'; } catch (e) {} if (!running || reopening) return; if (!ok) { showCmd('I cannot hear the microphone. End the session and start again', 9000); return; }
  const old = kept; kept = null; if (old) old.getTracks().forEach((x) => { x.onended = null; x.stop(); }); reopenMic();
}
function closeMic(keepSound = false) { stopRecording(); closeSpare(); try { if (!running && kept) { kept.getAudioTracks().forEach((t) => { t.enabled = false; }); clearTimeout(micTimer); micTimer = setTimeout(freeMic, 180000); } node && node.disconnect(); if (!keepSound && ctx) ctx.close().catch(() => {}); } catch (e) {} stream = node = null; if (!keepSound) ctx = null; }
// a phone call, Siri or a change of Bluetooth device can take the microphone away: get it back and keep the place
async function reopenMic() {
  if (reopening || !running) return; reopening = true;
  try {
    closeMic(); await openMic();
    if (!running) { closeMic(); return; }
    needTap = ctx.state !== 'running';
    if (!needTap) { if (session.pos >= 0) session.resume(session.pos); busy = false; delete $('session').dataset.mood; status('Listening', spot()); if (drill) { drill.k--; ask(); } }
  } catch (e) { needTap = true; }
  if (needTap && running) status('Paused. Tap anywhere to carry on', session.pos >= 0 ? session.pos - 1 : -1);
  reopening = false;
}
let awayAt = 0;
async function imBack() {                             // after a call: so he knows it is listening again without looking
  if (!running || needTap || drill || busy || resting || !session || session.pos < 0) return; const mine = session, my = ++turn, at = session.pos; busy = true; session.mute();
  const got = await readTo(() => speak('', ['imback'])); if (!running || session !== mine || turn !== my) return; if (got.cut) return carryOn(at); await tailOff(); if (!running || session !== mine || turn !== my) return;
  session.resume(at); busy = false; status('Listening', spot());
}
async function keepAwake() { try { wake = await navigator.wakeLock.request('screen'); } catch (e) {} }

/* ---------------- recorded sessions: on unless turned off, and always said on the page (under Start, and while it records) ---------------- */
let owner = false, recorder = null, recId = '', recN = 0;
const farEar = () => owner || (sharing() && !!recId);      // the best ear for everyone who has not turned it off, signed in or not
// open to the public (the host's switch, off for now): nothing is recorded until he has said yes
const ASKS = 'ask' in document.documentElement.dataset;
const sharing = () => false;      // this copy records nothing
const drain = () => {}, send = () => {}, sendLog = () => {}, startRecording = () => {}, stopRecording = () => {}, showShare = () => {};

/* ---------------- the session ---------------- */
let placed = -2, seenAt = -1;
// the word he is on: the last one said, or the first of a new āyah
const spot = () => !session || session.pos < 0 ? -1 : q.wi[session.pos] === 0 ? session.pos : session.pos - 1;
function status(main, i = -1) {
  if ($('state').textContent !== main) $('state').textContent = main;
  if (i >= 0) along(i);
  const at = i >= 0 ? q.surah[i] * 1000 + q.ayah[i] : -1; if (at === placed) return; placed = at;
  const box = $('where'); box.textContent = '';
  if (i < 0) { box.append('Start reciting'); box.append(el('small', '', choice.scope === 'all' ? 'or say “juz twenty-seven”' : 'or say “start me off”')); $('bar').hidden = true; return; }
  const r = ref(i); box.append(surahName(r.s)); box.append(el('small', '', 'āyah ' + r.a)); showText(r.s, r.a);
}
// the bar glides across the sūrah a word at a time; the thin line under it is the whole selection
let barSurah = 0;
function along(i) {
  const s = q.surah[i], a = q.surahStart[s - 1], n = q.surahStart[s] - a, total = index.surahs[s - 1].v, bar = $('bar');
  if (barSurah !== s || bar.hidden) { barSurah = s; bar.hidden = false; $('barname').textContent = surahName(s); drawMarks(); }
  bar.style.setProperty('--p', Math.min(1, (i - a + 1) / n).toFixed(4)); $('barleft').textContent = q.ayah[i] >= total ? 'last āyah' : `${total - q.ayah[i]} left`;
  if (span) bar.style.setProperty('--all', Math.min(1, Math.max(0, (i - span[0] + 1) / (span[1] - span[0]))).toFixed(4));
  $('text').querySelectorAll('span[data-w]').forEach((x) => { if (+x.dataset.w <= q.wi[i] && !(session && session.pos === i)) x.className = 'on'; });
}
function drawMarks() {
  const box = $('barmarks'); box.textContent = ''; if (!barSurah) return; const a = q.surahStart[barSurah - 1], n = q.surahStart[barSurah] - a;
  for (const x of log) if (q.surah[x.i] === barSurah) { const m = el('i', x.kind); m.style.left = (100 * (x.i - a) / n).toFixed(2) + '%'; box.append(m); }
}
async function showText(s, a) {                      // the words appear only once they have been recited
  const box = $('text'); if (!setting.text) { box.hidden = true; return; }
  const key = s + ':' + a; box.dataset.key = key; const text = await ayahText(s, a).catch(() => ''); if (box.dataset.key !== key) return;
  box.hidden = false; box.textContent = ''; let k = 0; for (const tok of text.split(' ')) { const x = el('span', '', tok); if (hasLetter(tok)) x.dataset.w = k++; box.append(x, ' '); }
  if (spot() >= 0) along(spot());
}
const slipped = new Set();
function reached(i) {
  if (i < 0) return; const key = q.surah[i] * 1000 + q.ayah[i];
  if (seenAt >= 0 && i > seenAt) for (let k = seenAt; k <= i; k++) if (k === ayahEnd(k) && (k < i || i === ayahEnd(i))) { const r = ref(k), id = r.s + ':' + r.a; if (seen.has(r.s * 1000 + r.a) && !counted.has(id + '@' + visit)) { counted.add(id + '@' + visit); memory.recited(r.s, r.a, slipped.has(id)); } }
  if (!seen.has(key)) { seen.add(key); keepLive(); }
  if (i < seenAt) visit++; passed(i); seenAt = i;
}
let counted = new Set(), visit = 0, said = new Set();
function passed(i) { let k = seenAt >= 0 && i > seenAt && i - seenAt <= 60 ? seenAt + 1 : seenAt < 0 && i - ayahStart(i) <= 60 ? ayahStart(i) : i; for (; k <= i; k++) said.add(k + '@' + visit); }
const record = () => ({ at: startedAt, mins: Math.round((Date.now() - startedAt) / 60000), secs: Math.round((Date.now() - startedAt) / 1000), scope: scopeName(), choice: { ...choice }, ayat: seen.size, log, end: seenAt });
const tell = (final = false) => { if (final && running && session && session.pos - 1 > seenAt && session.pos - 1 - seenAt <= 60) passed(session.pos - 1); if (q && startedAt) report({ at: startedAt, said, log, q }, final); };
onFlush(() => { if (running) tell(true); });
const keepLive = () => { store.set('live', record()); };
setInterval(() => { if (running) tell(); }, 30000);
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden' && running) tell(); });  // so a session survives the page being closed on it
const clock = (s) => { const h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60, z = (n) => String(n).padStart(2, '0'); return (h ? h + ':' + z(m) : m) + ':' + z(Math.floor(s) % 60); };
// Somebody who taps twice: the second tap lands on whatever has just taken the place of the first. On a phone "End session" stands where
// Start was, so a double tap on Start ended the session before it began. A quick second tap on the same spot does nothing if the screen changed in between.
let changedAt = -1e9, tapped = { t: -1e9, x: 0, y: 0 };
document.addEventListener('click', (e) => {
  if (!e.detail) return; const now = performance.now(), again = now - tapped.t < 700 && Math.hypot(e.clientX - tapped.x, e.clientY - tapped.y) < 48 && changedAt > tapped.t; tapped = { t: now, x: e.clientX, y: e.clientY };
  if (again) { changedAt = now + 1; e.preventDefault(); e.stopPropagation(); }      // and the third tap is no different from the second
}, true);
function show(view) {
  if ($(view).hidden) changedAt = performance.now();
  for (const id of ['home', 'session', 'sum']) $(id).hidden = id !== view;
  document.body.classList.toggle('rv-on', view === 'session');
  if (view !== 'session') window.scrollTo(0, 0);
}
async function start(from = -1) {
  if (running || !(ready || early()) || start.busy) { if (!start.busy) start.then = null; return; }
  if (typeof from !== 'number') from = -1;
  start.busy = true; ++turn; hush(); saveChoices(); $('startlabel').textContent = 'Starting…';
  try { await openMic(); } catch (e) {
    $('note').textContent = e && e.name === 'NotAllowedError' ? 'The microphone is off for this site. Allow it in your browser’s settings for this page, then tap Start.' : e && e.name === 'NotFoundError' ? 'No microphone was found. Connect one and try again.' : 'The microphone could not start. Close anything else using it and try again.';
    start.busy = false; $('startlabel').textContent = 'Start'; return;
  }
  // tapped before the listening had finished loading: it goes on by itself, and a sound says when he can begin
  const soon = !ready; if (soon) { $('startlabel').textContent = 'Nearly ready…'; for (let k = 0; k < 900 && !ready; k++) await new Promise((r) => setTimeout(r, 100)); }
  start.busy = false; $('startlabel').textContent = ready ? 'Start' : 'Getting ready…'; if (!ready || !ctx) { closeMic(); return; }
  if (soon) chime();
  $('note').textContent = ''; keepAwake(); span = rangeWords(); chat.t = 0; chat.kind = '';
  session = new Session(q, infer, span, englishReady, LEVELS[setting.level] || {}); if (farEar()) session.longest = 40;
  firm = backAt = -1; nudge = null; foundAt = -1; done1 = { name: '', from: 0, to: 0 }; lastMistake = { i: -1, t: 0, n: 0 }; log = []; said = new Set(); seen = new Set(); slipped.clear(); tookOver = trail = -1; doneAt = 0; letGo = false; kept1 = null; lastLoud = -1e9; leftover = null; blessed = false; review = open = null; offered.length = 0; finished = false; parting = heardOut = null; heardEnd = { i: -1, t: 0 }; astray = null; recovered = unsure = 0; counted = new Set(); visit = 0; seenAt = -1; startedAt = Date.now(); hint = { pos: -1, n: 0, asks: 0 }; inferMs = []; states.length = 0; utterances = []; hearMs = []; played.length = spoken.length = 0; busy = false; needTap = false; away = false; resting = false; running = true; touched = Date.now(); movedTo = -1; placed = -2; barSurah = 0; drill = null;
  titled(drillName() || scopeName()); $('clock').textContent = '0:00'; $('bar').hidden = true; $('text').hidden = true; delete $('session').dataset.mood; $('textbtn').setAttribute('aria-pressed', String(setting.text));
  show('session'); status('Listening'); showCmd(); mediaKeys();
  ticker = setInterval(tick, 1000); headStart = null; clearInterval(quick); quick = setInterval(often, 50); loop();
  // a session broken off part-way, not long ago: offered once, and reciting anything else is as good as a no
  { const l = store.get('last', null), mine = session; if (l && choice.mode === 'revise' && from === -1 && l.i > span[0] + 8 && l.i < span[1] - 8 && Date.now() - l.at < 2592e5 && Date.now() - l.at > 9e5) setTimeout(() => { if (running && session === mine && !seen.size && !utterances.length && !busy && session.silentFor !== undefined && !(session.saidFrom >= 0 && session.silentFor < 0.6)) wonder('lastq', () => command({ name: 'last' }), goOn); }, 900); }
  if (from >= 0) { session.lastPlace = tookOver = from; session.resume(from, true); status('Carry on from', from); prefetch(from); }      // he may pick up a little before it or after: it finds him
  if (start.then) { const c = start.then; start.then = null; command(c); return; }
  if (choice.mode !== 'revise') { drill = { mode: choice.mode, k: -1, queue: null }; ask(); }
}
const drillName = () => ({ test: 'Test me', turns: 'Take turns', weak: 'Weak spots' })[choice.mode];
function often() { if (leftover && leftover.auto && !busy && !resting && !over && session && !session.paused) hearLeft(); beginEarly(); }
function tick() {
  note1(document.visibilityState + ' ' + (ctx ? ctx.state : 'none') + (Date.now() - lastSamples > 2000 ? ' no sound' : ''));
  $('clock').textContent = clock((Date.now() - startedAt) / 1000); $('session').classList.toggle('dim', !busy && Date.now() - touched > 25000);
  if (document.visibilityState !== 'visible' && !reopening && ctx && ctx.state !== 'running') ctx.resume().catch(() => {});
  if (document.visibilityState !== 'visible') { stoppedFor = 0; if (!reopening && !needTap && Date.now() - lastSamples < 1500) watch(); return; }
  if (reopening || needTap) return;
  stoppedFor = ctx && ctx.state !== 'running' ? stoppedFor + 1 : 0; if (stoppedFor > 3 && !busy) { stoppedFor = 0; reopenMic(); return; }      // back in front, and the sound has not come back by itself
  if (ctx && ctx.state !== 'running') ctx.resume().catch(() => {});
  mutedFor = stream && stream.getAudioTracks().some((x) => x.muted) ? mutedFor + 1 : 0;
  if (mutedFor > 2 && micLive()) {                       // a call or Siri has the microphone: it comes back by itself, so do not ask for it again
    if (!away) { away = true; awayAt = Date.now(); session.mute(); status('Waiting for the microphone', spot()); } lastSamples = Date.now(); return;
  }
  if (away) { away = false; const long = Date.now() - awayAt > 6000; reopenMic().then(() => { if (long) imBack(); }); return; }
  if (Date.now() - lastSamples > 4000) { if (dead++ && dead < 6 && !iOS) freshMic(); else reopenMic(); }
  // first the sound is set up again; if that does not help, the microphone is asked for afresh, where that needs no answer from him
  else if (!busy && !resting && soundAt && Date.now() - soundAt > [15000, 8000][dead] && dead < 2 && !store.get('gated', false)) { soundAt = Date.now(); if (iOS) { dead = 2; showCmd('If it does not hear you, end the session and start again', 9000); } else if (dead++) freshMic(); else reopenMic(); }      // an iPhone may refuse to start its sound again without a tap, so there he is only told
  watch();
  // stopped for a moment: have the next words cut and ready, in case they are needed
  if (!busy && !resting && session && session.pos >= 0 && session.silentFor > 0.7 && session.silentFor < 3 && session.mode === 'track') phraseFor(session.pos, 1);
}
// Nothing may leave him talking to a page that has stopped listening. If it has been busy with no sound playing, or paused with
// nothing to wait for, or waiting for an answer that never came, it goes back to listening by itself.
let stoppedFor = 0, busyFor = 0, pausedFor = 0, heldFor = 0, recovered = 0, soundTill = 0;
function watch() {
  if (!session || resting) return; const quietNow = performance.now() > soundTill; busyFor = busy && quietNow ? busyFor + 1 : 0; pausedFor = !busy && session.paused ? pausedFor + 1 : 0; heldFor = !busy && session.hold ? heldFor + 1 : 0;
  if (busyFor > 11 || pausedFor > 4 || heldFor > 11) { recovered++; busyFor = pausedFor = heldFor = 0; over = null; ++turn; hush(); const i = session.pos >= 0 ? session.pos : trail; session.hold = null; if (i >= 0) session.resume(i, false, i + 1); else session.resume(0, true); busy = false; delete $('session').dataset.mood; status('Listening', spot()); }
}
// a page behind another has its timers slowed to one a second or less, but the microphone's own messages keep coming
let beats = []; const beat = () => new Promise((r) => { const t = setTimeout(go, 40); function go() { clearTimeout(t); r(); } if (document.visibilityState !== 'visible') beats.push(go); });
async function loop() {
  const mine = session;
  while (running && mine === session) {
    let evs = [];
    { const o = openNow(); session.meant = o && o.meant ? q.surahStart[o.meant - 1] : -1; }
    try { evs = busy ? [] : await session.cycle(); } catch (e) { console.warn(e); await new Promise((r) => setTimeout(r, 400)); }
    for (const e of evs) try { await handle(e); } catch (x) { console.warn(x); busy = false; if (session.paused) session.resume(Math.max(0, session.pos)); }
    await wrapUp().catch(() => {});
    await (evs.length ? new Promise((r) => setTimeout(r, 0)) : beat());
  }
}
// practising one āyah: he has said the last of it and stopped. Its final word is only sure once he falls quiet, so it is counted then.
async function wrapUp() {
  if (nudge && running && !busy && !resting && !session.hold && Date.now() - nudge.t > 1900 && session.silentFor > 1.6) { const x = nudge; nudge = null; if (session.pos <= x.i) { lastMistake = { i: -1, t: 0, n: 0 }; return handle({ ...x.e, later: true }); } }
  if (kept1 && running && !busy && !resting && !session.hold && Date.now() - kept1.t > 2500 && session.silentFor > 1.8) { const x = kept1; kept1 = null; if (letGo === 'ayah') return handle({ ...x.e, later: true }); }
  // tested: he has done what was asked, or read on past it, and has stopped at the end of an āyah. In the middle of one he is only stuck, and is left alone.
  if (drill && drill.mode === 'test' && drill.goal) {
    const d = drill, x = session, n = x.silentFor > 4 ? 2 : 1; if (!running || busy || resting || x.pos < d.goal - 3 || !(x.silentFor > 2.4) || x.silentFor > 20 || x.hold || (d.wrapped === x.lastSpeech && d.tries >= n)) return;
    d.wrapped = x.lastSpeech; d.tries = n; await x.settle(); if (!running || session !== x || drill !== d || busy || x.pos < d.goal - (n > 1 ? 1 : 0)) return;
    if (!(x.pos >= q.W.length || q.wi[x.pos] === 0 || (n > 1 && ayahEnd(x.pos) === x.pos))) return; reached(Math.min(x.pos, q.W.length) - 1); d.praise = !log.slice(d.logged).some((y) => y.kind === 'mistake'); return ask(true);
  }
  // only if he has asked for it in the settings: his āyah is not finished and he has gone quiet, so he is told that there is more of it
  if (setting.quiet === 'nudge' && turning() && !busy && !resting && !session.hold && session.silentFor > 8 && session.silentFor < 20 && session.pos > nextAyah(drill.queue[drill.k]) && session.pos < nextAyah(nextAyah(drill.queue[drill.k])) && drill.told !== session.lastSpeech) { drill.told = session.lastSpeech; const mine = session, my = ++turn; busy = true; session.mute(); await say('', ['bitmore']); await tailOff(); if (!running || session !== mine || turn !== my) return; return chatted(false); }
  // its āyah was broken off by something he said, and he has not begun his own: it reads it again
  if (turning() && drill.cutAt === drill.queue[drill.k] && !busy && !resting && !open) { const his = nextAyah(drill.cutAt); if (session.pos > his || trail > drill.cutAt) drill.cutAt = -1; else if (!session.hold && session.silentFor > 2.6 && session.silentFor < 20) { drill.k--; drill.cutAt = -1; return ask(); } }
  // he recited the reciter's āyah himself and has stopped: the next one is the reciter's
  if (turning() && drill.reread && !busy && !resting && !session.hold && session.silentFor > 5 && session.silentFor < 20 && trail === nextAyah(drill.queue[drill.k]) && session.pos === trail) return turnFrom(trail);
  const d = drill, x = session; if (!running || busy || resting || !d || !d.goal || x.pos < 0 || x.pos < d.goal - 3 || !(x.silentFor > 0.7) || x.silentFor > 20 || x.hold || d.wrapped === x.lastSpeech) return;
  d.wrapped = x.lastSpeech; const to = d.goal; await x.settle(); if (running && session === x && drill === d && !busy && d.goal === to && x.pos >= to) { reached(to - 1); ask(true); }
}
// where else do these words come, right after the same lead-in? The āyah it was mixed up with.
function mixedWith(i, heard) {
  const h = (heard || '').split(' ').filter((w) => w.length > 1); if (!h.length || i < 2) return -1; const W = q.W;
  for (let k = 2; k < W.length - 2; k++) if (W[k - 1] === W[i - 1] && Math.abs(k - i) > 6 && (W[k] === h[0] || (h[0].length >= 4 && lev(W[k], h[0]) <= 1)) && W[k] !== W[i] && (W[k - 2] === W[i - 2] || (h[1] && W[k + 1] === h[1]))) return k;
  return -1;
}
let lastAsk = { t: 0, n: 0, x: null };
function same(a, b) {                                 // is one the other, give or take a tenth of a second?
  if (!a) return false; const env = (x) => { const o = []; for (let i = 0; i + 800 <= Math.min(x.length, 16000); i += 800) { let e = 0; for (let k = 0; k < 800; k++) e += x[i + k] * x[i + k]; o.push(Math.sqrt(e)); } return o; }, p = env(a), q2 = env(b);
  for (let d = -4; d <= 4; d++) { let n = 0, xy = 0, xx = 1e-9, yy = 1e-9; for (let i = 0; i < p.length; i++) { const v = q2[i + d]; if (v === undefined) continue; n++; xy += p[i] * v; xx += p[i] * p[i]; yy += v * v; } if (n >= 5 && xy / Math.sqrt(xx * yy) > 0.985 && Math.abs(Math.log(xx / yy)) < 0.35) return true; } return false;
}
// Is the place he would be sent back to one he already said rightly, and from which the Qur'an goes on in several ways?
// Then hearing it again tells him nothing.
const nearly = (heard, w) => (heard || '').split(' ').some((h) => h.length > 2 && (lev(h, w) <= Math.max(1, Math.floor(w.length * 0.34)) || (h.length === w.length && [...h].sort().join('') === [...w].sort().join(''))));
// heard to the end, and then said from its own beginning: the opening of that āyah, and not of the next
const fromItsStart = (heard, n) => { const a = ayahStart(n), b = n + 1, h = (heard || '').split(' ').filter((w) => w.length > 2), at = (w, i) => q.W[i] && (w === q.W[i] || (q.W[i].length > 3 && lev(w, q.W[i]) <= Math.max(1, Math.floor(q.W[i].length * 0.3)))); const c = nextAyah(b), like = (w, i) => q.W[i] && at(w, i); if (c >= 0 && [a, a + 1].some((i) => like(q.W[i], c) || like(q.W[i], c + 1))) return false;      // the āyah after next opens like it: he may have left one out
  return h.some((w) => (at(w, a) || at(w, a + 1)) && ![b, b + 1, b + 2].some((i) => at(w, i))); };
// Talk in the car lost him, and two or three words he shares with another āyah found him there. What he says next is not in that āyah but
// goes on from where he was: the place is wrong, not he.
let astray = null;
const wentOn = (heard, a) => { const h = (heard || '').split(' ').filter(Boolean), fits = (w, i) => q.W[i] && w.length > 2 && lev(w, q.W[i]) <= (q.W[i].length > 3 ? Math.max(1, Math.floor(q.W[i].length * 0.3)) : 0); if (h.length < 2) return -1;
  for (let i = Math.max(0, a.from - 1); i <= a.from + 12 && i + 1 < q.W.length; i++) if (q.surah[i] === q.surah[a.from] && h.every((w, k) => fits(w, i + k))) {
    if (h.length < 3) { let n = 0; for (let k = q.surahStart[q.surah[i] - 1]; q.surah[k] === q.surah[i] && n < 2; k++) if (q.W[k] === q.W[i] && q.W[k + 1] === q.W[i + 1]) n++; if (n > 1) return -1; }      // two words of a refrain say nothing about where he is
    return i;
  }
  return -1; };
let heardEnd = { i: -1, t: 0 };                       // the end of the āyah, if the last thing read to him went that far
// was a word left out? What was heard fits the word after the one that was due
const missedWord = (m) => !m.vowel && !nearly(m.heard, q.W[m.i]) && !!q.W[m.i + 1] && nearly(m.heard, q.W[m.i + 1]);
const goesOn = (heard, n, from) => movedOn(q.W, heard, n, from, ayahEnd(n));
async function tellsNothing(i, heard) {
  const r = ref(i), first = i - r.w; let from; try { from = first + placeWord(await tokensOf(r.s, r.a), r.w).from; } catch (x) { return false; } if (from >= i) return false;
  const W = q.W, n = i - from, h = (heard || '').split(' ').filter((w) => w.length > 1)[0] || ''; let many = 0;
  for (let k = n; k < W.length; k++) { if (k === i || W[k] === W[i]) continue; let same = 0; while (same < n && W[k - 1 - same] === W[i - 1 - same]) same++; if (same < n) continue; many++; if (h && (W[k] === h || (h.length >= 3 && lev(W[k].slice(0, h.length + 1), h) <= 1))) return true; }
  return many >= 5;
}
// Where he really is. English can be taken for a word of the Qur'an a few ayat back, and what the reciter just read can leak in:
// going back counts only once he has recited on from there.
let firm = -1, backAt = -1;
function settle(i, sure = false) { if (sure || firm < 0 || i >= firm || Math.abs(i - firm) > 80) { firm = i; backAt = -1; return; } if (backAt < 0 || i < backAt) backAt = i; else if (i - backAt >= 5) { firm = i; backAt = -1; } }
// the Qur'an he quoted inside a sentence of English: the place after it
function quoted(text) {
  const bare = (t) => t.replace(/[\u064b-\u065f\u0670\u0640\u06d6-\u06ed]/g, '').replace(/[اأإآٱءئؤىةه]/g, ''), l = (text.match(/[\u0600-\u06ff]+/g) || []).map(bare).filter((x) => x.length > 1); if (l.length < 2 || firm < 0) return -1;
  let best = -1; for (let i = Math.max(0, firm - 60); i < Math.min(q.W.length, firm + 60); i++) { let k = i, n = 0, end = -1; for (const w of l) { for (let d = 0; d < 3; d++) if (lev(bare(q.W[k + d] || ''), w) <= (w.length > 4 ? 1 : 0)) { n++; k += d + 1; end = k; break; } } if (n >= Math.max(2, l.length * 0.6) && (best < 0 || Math.abs(end - firm) < Math.abs(best - firm))) best = end; } return best;
}
// "can you...", or "aʿūdhu billāh" as an English ear writes it: no request, whatever it sounds like
const HALFSAID = /^\W*(?:(?:can|could|will|would) you|(?:so,? |oh,? )?(?:error|our (?:who|boo)|a ?ooh?d\w*|audhu\w*|a'?udhu\w*|awoo\w*) (?:that |to )?(?:be|bill?\w*|we|will|the)\b.*)\W*$/i;
const NOWORDS = /^\W*(?:u+h*m+|u+h+|e+r+m*|a+h+)\W*$/i;      // "um...": he is still thinking
let kept1 = null;                                     // "let me finish the āyah first": the first slip of the āyah, kept until he has
let letGo = false;                                    // "just listen": for this session only
let nudge = null;                                     // a slip he has only had the tone for: given in full if he does not put it right
async function handle(e) {
  if (!running) return; const mine = session, my = e.type === 'mistake' ? ++turn : turn, here = () => running && session === mine && (e.type !== 'mistake' || turn === my);
  if (e.type !== 'utterance') broken = null;
  if (e.type === 'located' || e.type === 'progress' || e.type === 'back') { settle(e.index, e.type === 'located'); if (nudge && (e.type === 'located' || e.index > nudge.i)) nudge = null; }
  if (e.type === 'awake') { if (!resting) return; resting = false; settle(e.index, true); seenAt = e.index; delete $('session').dataset.mood; status('Listening', e.index); showCmd(); prefetch(e.index); return; }      // he rested, and has simply recited on: that is "carry on"
  if (e.type === 'located' && open && open.meant === q.surah[e.index]) open = null;      // he answered by reciting it
  if (e.type === 'located') { astray = trail >= 0 && Math.abs(e.index - trail) > 14 && (movedTo < 0 || Math.abs(e.index - movedTo) > 14) ? { from: trail, to: e.index, t: Date.now() } : null; tookOver = -1; foundAt = e.index; status('Listening', e.index); seenAt = e.index; prefetch(e.index); lookAhead(e.index); }
  else if (e.type === 'progress') {
    // tested, and reciting somewhere else: it stays where the question is, and gives it again
    if (drill && drill.mode === 'test' && drill.at >= 0) { const d = drill; if (e.index < d.at || e.index > d.far + 40) { if (++d.off >= 4 && !busy) { d.off = 0; d.k--; d.wrong = true; for (const x of log.splice(d.logged)) if (x.kind !== 'mistake') log.push(x); else { const z = ref(x.i); slipped.delete(z.s + ':' + z.a); memory.forgive(z.s, z.a); } drawMarks(); ask(); } return; } d.off = 0; d.far = Math.max(d.far, e.index); }
    if (kept1 && !busy && e.index > kept1.end) { const x = kept1; kept1 = null; return handle({ ...x.e, later: true }); }
    if (turning() && !busy && trail < e.index && trail > drill.queue[drill.k] && e.index <= nextAyah(drill.queue[drill.k]) && e.index >= nextAyah(drill.queue[drill.k]) - 2) drill.reread = true;      // he has recited the reciter's āyah himself
    // "aʿūdhu billāh" at the start of a sūrah is not the last āyah of the one before it
    const done = q.wi[e.index] === 0 && q.surah[e.index - 1] !== q.surah[e.index] && !(trail > e.index - 40 && trail < e.index) ? e.index : e.index - 1;
    follow(done); trail = e.index; open = null; atTheEnd(e.index); lookAhead(e.index); notePace(e.index); if (done < e.index) reached(done); status('Listening', done); if (q.wi[e.index] === 0 || q.wi[e.index - 1] === 0) prefetch(e.index);
    if (drill && drill.goal && e.index >= drill.goal && drill.mode !== 'test') ask(true);      // tested, he may read on for as long as he likes: see wrapUp
  }
  else if (e.type === 'back' && drill && drill.mode === 'solid' && e.index <= drill.i + 1 && trail >= drill.goal - 1 && drill.goal && !drill.whole && !inDrill(drill)) {      // he went straight round again: the last one counts, and nothing stops him
    const d = drill; paceLog.length = 0; visit++; seenAt = trail = e.index; d.clean++; hint = { pos: -1, n: 0, asks: 0 }; if (d.clean >= d.need) return solid(); status(`${d.clean} of ${d.need}, again`, d.i);
  }
  else if (e.type === 'back') { paceLog.length = 0; visit++; seenAt = e.index; status('Listening', e.index); }
  // the words heard are the very words of this place: no slip, only a late start
  else if (e.type === 'mistake' && !e.vowel && !e.later && ((h) => h.length > 1 && h[0] === q.W[e.index] && h[1] === q.W[e.index + 1])((e.heard || '').split(' '))) { session.resume(Math.min(q.W.length - 1, e.index + 2), true); return; }
  else if (e.type === 'mistake' && /(?:^| )(?:ل?سلم ?)?عليكم?$/.test(e.heard || '') && !q.W.slice(Math.max(0, e.index - 1), e.index + 3).some((w) => /عليك/.test(w))) { session.resume(e.index, false, e.index + 1); return; }      // "as-salāmu ʿalaykum" is no slip
  // tested, and it began with something else altogether: that is the wrong place, not a slip
  else if (e.type === 'mistake' && !e.vowel && drill && drill.mode === 'test' && drill.at >= 0 && drill.far <= drill.at + 1 && e.index <= drill.at + 2 && !busy) { const d = drill; d.off = 0; d.k--; d.wrong = true; busy = false; ask(); }
  // he asked for a sūrah, another was opened, and he begins the one he meant: told once, he says the same again. He is right and the place is
  // wrong, so it stops correcting and finds him. What was noted against that place is taken back.
  else if (e.type === 'mistake' && !drill && !e.later && !e.vowel && movedTo >= 0 && trail <= movedTo + 2 && Math.abs(e.index - movedTo) <= 2 && Math.abs(lastMistake.i - e.index) <= 2 && Date.now() - lastMistake.t < 60000 && (e.heard || '').split(' ').length > 1 && ![-1, 0, 1, 2].some((k) => q.W[e.index + k] && nearly(e.heard, q.W[e.index + k]))) {
    for (let was; (was = log.findLastIndex((x) => x.kind === 'mistake' && Math.abs(x.i - movedTo) <= 2 && Date.now() - startedAt - x.t < 90000)) >= 0;) { const r = ref(log[was].i); log.splice(was, 1); slipped.delete(r.s + ':' + r.a); memory.forgive(r.s, r.a); }
    drawMarks(); keepLive();
    lastMistake = { i: -1, t: 0, n: 0 }; movedTo = -1; session.strikes = 0; session.resume(e.index, true); status('Listening'); return;
  }
  // the āyah was read to him to its end, and he goes straight on with the next: that one is behind them
  else if (e.type === 'mistake' && !busy && !e.vowel && !e.later && heardOut && Date.now() - heardOut.t < 60000 && e.index >= ayahStart(heardOut.pos) && e.index <= heardOut.upto && heardOut.upto >= ayahEnd(heardOut.pos) && goesOn(e.heard, heardOut.upto + 1, ayahStart(heardOut.pos))) { const n = heardOut.upto + 1; heardOut = null; lastMistake = { i: -1, t: 0, n: 0 }; if (turning()) drill.goal = nextAyah(n); session.strikes = 0; return carryOn(n); }
  else if (e.type === 'mistake' && !busy && !e.vowel && !e.later && Date.now() - heardEnd.t < 60000 && e.index > heardEnd.i && e.index <= heardEnd.i + 2 && (!drill || turning()) && fromItsStart(e.heard, heardEnd.i)) { const n = ayahStart(heardEnd.i); heardEnd = { i: -1, t: 0 }; lastMistake = { i: -1, t: 0, n: 0 }; session.strikes = 0; return carryOn(n); }
  else if (e.type === 'mistake' && astray && !drill && !busy && !e.vowel && !e.later && Date.now() - astray.t < 30000 && e.index >= astray.to && e.index <= astray.to + 6 && wentOn(e.heard, astray) >= 0) { const i = wentOn(e.heard, astray); astray = null; lastMistake = { i: -1, t: 0, n: 0 }; session.strikes = 0; return carryOn(i); }
  else if (e.type === 'mistake' && letGo && !drill && !e.later) {   // he asked only to be listened to: it is noted, and nothing is said until he asks
    const i = e.index, r = ref(i); if (Math.abs(lastMistake.i - i) > 2 || Date.now() - lastMistake.t > 20000) { slipped.add(r.s + ':' + r.a); log.push({ t: Date.now() - startedAt, kind: 'mistake', i, heard: e.heard, ...(e.vowel ? { vowel: true } : {}) }); keepLive(); drawMarks(); if (letGo === 'ayah' && !kept1) kept1 = { e, i, end: ayahEnd(i), t: Date.now() }; }
    session.lastPlace = Math.min(q.W.length - 1, i + 1); session.resume(session.lastPlace, true);      // he goes on, from wherever that is
    lastMistake = { i, t: Date.now(), n: 0 }; session.strikes = 0; status('Listening', i); return;
  }
  else if (e.type === 'mistake') {
    busy = true; session.mute(); notePace(e.index); $('session').dataset.mood = 'correct'; status('Listen', e.index);
    // the same place again soon after: give more, as a teacher would, then the whole āyah
    const near = Math.abs(lastMistake.i - e.index) <= 2 && Date.now() - lastMistake.t < 90000, n = near ? lastMistake.n + 1 : 0, i = e.index, r = ref(i);
    lastMistake = { i, t: Date.now(), n }; slipped.add(r.s + ':' + r.a);
    const mix = e.drift >= 0 ? e.drift : mixedWith(i, e.heard); if (!e.later) log.push({ t: Date.now() - startedAt, kind: 'mistake', i, heard: e.heard, ...(mix >= 0 ? { mix } : {}), ...(e.vowel ? { vowel: true } : {}) }); keepLive(); drawMarks();
    // the first time: the tone, and the word to go back to. He finds the rest himself. A wrong vowel is said outright: the place would tell him nothing.
    const shared = setting.fix === 'place' && !n && !e.vowel && await tellsNothing(i, e.heard); if (!here()) return;
    // he knows it: letters swapped (تعملون for تعلمون), an ayah that is like another, or words that come many times. The tone, and he
    // puts it right himself; if he does not, he is given it (see wrapUp)
    if (setting.fix === 'place' && !n && !e.vowel && !e.later && (mix >= 0 || nearly(e.heard, q.W[i])) && !shared) {
      await tone(); await tailOff(); if (!here()) return; hint = { pos: -1, n: 0, asks: 0 }; nudge = { i, e, t: Date.now() }; session.resume(i, false, i); busy = false; delete $('session').dataset.mood; status('Try that again', i); phraseFor(i, 2); return;
    }
    if (shared) {                                     // "yā ayyuhā lladhīna āmanū" could lead anywhere: going back to it helps nobody, so he is given what comes after it
      phraseFor(i, 2); await tone(); const { upto, cut } = await readTo(() => playPhrase(i, 2).catch(() => i)); if (!cut) await tailOff(); if (!here()) return;
      hint = { pos: -1, n: 0, asks: 0 }; if (cut) return carryOn(i); session.resume(i, false, upto); busy = false; delete $('session').dataset.mood; status('Listening', i); prefetch(i); return;
    }
    if (setting.fix === 'place' && !n && !e.vowel) {
      phraseFor(i, 1, 1); await tone(); const { upto: at, cut } = await readTo(() => playPlace(i).catch(() => null)); if (!cut) await tailOff(); if (!here()) return;
      hint = { pos: -1, n: 0, asks: 0 }; if (cut) return carryOn(at === null ? i : at); session.resume(at === null ? i : at, false, i - 2); busy = false; delete $('session').dataset.mood; status(at === null || at === i ? 'Try that again' : 'From here', at === null ? i : at); prefetch(i); return;
    }
    const far = setting.fix === 'place' ? n - 1 : n, long = far > 0; if (far < 2) phraseFor(i, long ? 4 : 1, 1);
    await tone(); const { upto, cut } = await readTo(() => playPhrase(i, long ? 4 : 1, { whole: far >= 2, lead: 1 }).catch(() => i)); if (!cut) await tailOff(); if (!here()) return;
    hint = { pos: -1, n: 0, asks: 0 }; if (cut) return carryOn(i); session.resume(far >= 2 ? ayahStart(i) : i, false, upto); busy = false; delete $('session').dataset.mood; status('Listening', i); prefetch(i);
  }
  else if (e.type === 'utterance') {                 // a short stand-alone utterance: is it a command?
    if (utterances.length && Date.now() - lastAsk.t < 2500 && Math.abs(lastAsk.n - e.samples.length) < 1600 && same(lastAsk.x, e.samples)) { session.commandResult(e.token, null); return; }      // the same words twice
    lastAsk = { t: Date.now(), n: e.samples.length, x: e.samples.slice(0, 16000) };
    const said = { t: Date.now() - startedAt, s: +(e.samples.length / 16000).toFixed(2) }; utterances.push(said);
    const ended = e.end || session.lastSpeech; doneAt = Math.max(doneAt, ended);      // whatever comes of it, it has been heard: only what he says after it is new
    const tail = !e.long && session.saidFrom - session.talkFrom > 0.3;
    const soon = e.samples.length > 8000 && !busy ? setTimeout(() => { if (here() && !busy) $('session').dataset.think = '1'; }, 120) : 0;      // the bars show that it heard, while it works out what
    const piece = { to: ended, from: ended - e.samples.length / 16000 + 0.27 };
    attend(e).then((m) => rejoin(m, piece)).finally(() => { clearTimeout(soon); delete $('session').dataset.think; }).then(async (m) => {
      lastHeard = said.text = m.text; if (e.head) said.head = 1; said.h = Date.now() - startedAt - said.t; said.p = performance.now(); if (m.far) said.far = m.far; if (m.meant) said.meant = m.meant; if (!here()) return;
      if (m.reply && session.lastSpeech > ended + 0.6 && session.silentFor < 0.8) { await new Promise((z) => setTimeout(z, 700)); if (!here()) return; }      // a cough, or is he still talking?
      if (turning() && !m.recitation && (mineDone(m.text || '') || (m.command && m.command.name === 'stop' && !SURELY.test(m.text || '')) || /^\W*(?:(?:yo|okay|ok|now|so|go on|zayd|just|please)\W+)*read(?:\W+(?:now|then|bro|please|it))*\W*$/i.test(m.text || ''))) { m.closing = m.asks = false; m.talk = m.reply = null; m.meant = undefined; m.command = { name: 'yourturn', done: /\b(?:done|finish\w*)\b|\bi(?:'?ve)?\b.*\b(?:did|read|recited|said)\b/i.test(m.text || '') && mineDone(m.text || '') }; }
      if (turning() && !m.recitation && readMine(m.text || '')) { m.closing = m.asks = false; m.talk = m.reply = null; m.meant = undefined; m.command = { name: 'whole', mine: true }; }      // "read my eye for me"
      if (m.closing) { session.commandResult(e.token, 'talk'); said.command = 'close'; const at = session.pos; for (let k = 0; k < 60 && here(); k++) { if (utterances[utterances.length - 1] !== said || session.pos !== at) return; const on = session.lastSpeech > ended + 0.6; if (on ? session.silentFor > 1.6 : k >= 14) return stop(true); await new Promise((z) => setTimeout(z, 100)); } return; }      // unless he goes on talking
      const goneOn = session.lastSpeech > ended + 0.6 && (session.silentFor < 0.8 || utterances.slice(utterances.indexOf(said) + 1).some((u) => u.s > 0.7));
      if (nudge && !busy && !resting && !goneOn && !m.command && !m.talk && !m.recitation && /[a-z]{2}/i.test(m.text || '')) { const x = nudge; nudge = null; lastMistake = { i: -1, t: 0, n: 0 }; said.command = 'help'; session.commandResult(e.token, 'next', true); return handle({ ...x.e, later: true }); }      // only the tone so far, and he wonders what it was for
      // "it's easy", from the small ear alone, is too little to choose a sūrah by
      if (openNow() && !m.far && farEar() && canAsk() && /^\W*(?:it'?s |something )?(?:easy|long|short|quick)\W*$/i.test(m.text || '')) { session.commandResult(e.token, null, true); return; }
      // "no, I read that right, check that": he is told what was heard, once; if he still says so, he is believed
      if (/\bcheck (?:that|it|again)\b|\bare you sure\b|\blisten again\b/i.test(m.text || '') && !busy) { const x = [...log].reverse().find((y) => y.kind === 'mistake'); if (x && !x.told && Date.now() - startedAt - x.t < 60000) { m.command = { name: 'check', sure: true }; m.talk = m.reply = null; m.meant = undefined; m.asks = false; } }
      if (!whichOf(m.text || '') && (LETSLIP.test(m.text || '') || (/\byou (?:didn'?t|did not|never) correct (?:me|that|it)\b/i.test(m.text || '') && !nudge && Date.now() - lastMistake.t > 45000))) { m.asks = false; m.command = null; m.meant = undefined; m.reply = 'missedit'; said.note = true; }
      // "no, that's not the help I needed": the first words were not enough, so the whole āyah
      if (NOTHELP.test(m.text || '') && log.some((x) => x.kind === 'prompt' && Date.now() - startedAt - x.t < 45000)) { m.command = { name: 'whole' }; m.talk = m.reply = null; m.meant = undefined; m.asks = false; }
      // he is explaining how it should work: what comes next belongs to that, unless it is plainly a request
      if (explains(m.text || '')) { explainedAt = Date.now(); m.command = null; m.reply = m.talk = null; m.asks = false; m.meant = 'feedback'; }
      else if (Date.now() - explainedAt < 18000 && m.meant && m.meant !== 'none' && m.meant !== 'feedback' && !understand(m.text || '').command && !m.talk) { explainedAt = Date.now(); said.note = true; session.commandResult(e.token, 'talk'); return; }
      if (m.meant === 'feedback' && !goneOn && HELPUS.test(m.text)) { said.note = true; said.command = 'help'; session.commandResult(e.token, 'next', true); gotIt(); return helpHim(); }
      if (m.meant === 'feedback') { said.note = true; if (!goneOn && !/(?:\.\.\.|…|,|\b(?:the|a|an|to|that|and|because|so|if|when|is|but|or|of|for|with|i|you|it|its|my))\W*$/i.test(m.text)) return noted(e, m.text); }      // still talking: the rest comes with the next piece
      if (/\b(?:don'?t|do not) know what (?:to say|i can say|to ask)\b/i.test((m.text || '').replace(/’/g, "'")) && !open) { m.asks = false; m.command = null; m.reply = 'can'; }
      if (/^\W*(?:(?:hello|hey|yo|wait|so)\W+)*is (?:this|it|that)(?: thing| app)? (?:even |actually |still )?(?:on|working|listening)\W*$/i.test(m.text || '')) { m.asks = false; m.command = null; m.reply = 'hear'; }
      if (/\b(?:that|it) was my (?:mistake|fault|bad)\b|^\W*(?:(?:oh|ah|yeah|okay|ok|sorry)\W+)*(?:my (?:bad|mistake|fault)|i (?:just )?(?:made|did) (?:a|another|that|one) (?:mistake|slip)(?: there)?)\W*$/i.test(m.text || '')) { m.asks = false; m.command = null; m.reply = 'noworries'; }
      if (WHATCAN.test((m.text || '').replace(/[’']/g, ''))) { m.asks = false; m.command = null; m.reply = 'can'; }
      if (MEANING.test(m.text || '')) { m.asks = false; m.command = null; m.reply = 'meaning'; }
      if (m.bare && !goneOn && !resting) { m.command = null; m.talk = null; m.meant = undefined; m.asks = false; m.reply = 'yesname'; }      // only its name: it is all ears
      if (NOWORDS.test(m.text || '')) { m.command = null; m.asks = false; m.talk = null; m.act = ''; m.meant = undefined; m.reply = null; if (openNow()) { session.commandResult(e.token, null, true); return; } }
      if (!m.reply && !m.command && !m.talk && !(m.meant && m.meant !== 'none') && !m.recitation) { const k = friendly(m.text || ''); if (['wholego', 'myname', 'imhere'].includes(k)) m.reply = k; }
      if (m.reply === 'imhere' && !goneOn && !resting && turning() && !busy) { said.talk = 'imhere'; session.commandResult(e.token, 'talk'); const d = drill, to = afterHim(); if (session.pos >= 0) reached(session.pos - 1); await say('', ['sorryturn']); if (running && drill === d) { busy = false; return turnFrom(to); } return; }
      if (/^\W*(?:(?:um|uh|wait|so|and|yo|okay)\W+)*who(?:'?s|’s| is| was)\b.{0,8}\b(?:the |this |that |your )?(?:uh,? )?(?:reciter|sheikh|qari)\b|^\W*(?:(?:okay|ok|and|so|wait)\W+)*(?:who(?:'?s|’s| is)? (?:reciting|this reciting|that reciting|reading(?: (?:this|it|to me))?)|(?:which|what) (?:reciter|sheikh|qari) (?:is|was) (?:this|that|it)(?: reciting)?)\W*$/i.test(m.text || '')) { m.command = null; m.asks = false; m.talk = null; m.meant = undefined; m.reply = recClip(choice.reciter); }
      if (!m.recitation && whose(m.text || '')) { m.command = null; m.asks = false; m.talk = null; m.meant = undefined; m.reply = goneOn ? null : whoseIs(whose(m.text)); if (!m.reply) { session.commandResult(e.token, null, true); return; } }
      if (m.reply === 'moreleft' && !goneOn && !resting && !busy) { said.talk = 'moreleft'; session.commandResult(e.token, 'talk'); const mine = session; busy = true; session.mute(); await say('', ['moreleft']); if (!running || session !== mine) return; busy = false; return command({ name: 'next' }); }
      if (m.reply && !goneOn && !resting) { said.talk = m.reply; return chatBack(e, m.text, m.reply); }
      if (goneOn && e.long && m.command && !['goto', 'portion', 'juz', 'page', 'read', 'test'].includes(m.command.name)) { session.commandResult(e.token, null, true); return; }      // in the middle of explaining something
      if (m.command && m.command.name === 'score' && !seen.size && /\bhow(?:'?s| is) (?:it|things|everything|life)\b/i.test(m.text)) { m.command = null; m.talk = 'how'; }
      if (m.recall || RECALL.test(m.text || '')) { if (busy) return; said.talk = 'recall'; return memory.known() ? speakThen(e, 'You told me before, so I remembered. Has anything changed?', ['told'], { kind: 'ask', wait: 30000, yes: () => askKnown(null), no: () => suggest(null) }) : askKnown(e); }
      if (!busy && !resting && session.pos >= 0 && (m.command || m.talk || m.meant)) { const at = quoted(m.text || ''); if (at > 0) firm = at; if (firm > session.pos && firm - session.pos < 80 && q.surah[Math.min(firm, q.W.length - 1)] === q.surah[session.pos]) session.pos = session.base = Math.min(firm, q.W.length - 1); }
      if (drill && drill.mode === 'test' && drill.at >= 0 && !busy && !resting && drill.far - drill.at < 5 && (REASK.test(m.text || '') || (m.command && ['ayah', 'whole', 'start'].includes(m.command.name))) && !(m.command && ['test', 'goto', 'juz', 'portion', 'turns', 'stop', 'read'].includes(m.command.name))) { said.command = 'reask'; session.commandResult(e.token, 'test', true); gotIt(); drill.k--; drill.again = true; return ask(); }
      if (ownVoice(m.command)) { session.commandResult(e.token, null, true); return; }      // the page's own voice, out of a loud speaker
      { const k = (openNow() || {}).kind; if (await replied(m, e)) { said.talk = 'reply'; said.to = k || 'known'; return; } }
      { const w = !m.command && !openNow() && !(drill && drill.mode === 'test') && !busy && !resting && !goneOn && SOMETHING.exec(m.text || ''); if (w) { said.talk = 'suggest'; session.commandResult(e.token, 'talk'); const k = /short|quick/i.test(w[1]) ? 'short' : /long/i.test(w[1]) ? 'long' : /eas/i.test(w[1]) ? 'easy' : ''; return suggest(e, k ? { want: k } : {}); } }
      if (await askedPart(m.text, e)) { said.command = 'part'; return; }
      if (goneOn && m.far && (m.talk || m.meant) && !(m.command && ['goto', 'portion', 'juz', 'page', 'read', 'test'].includes(m.command.name))) { session.commandResult(e.token, null, true); return; }
      if (m.command && m.command.name === 'juz' && m.command.juz === 20) { await new Promise((z) => setTimeout(z, 1000)); if (!here()) return; if (session.lastSpeech > ended + 0.15) { session.commandResult(e.token, null); return; } }     // "just twenty... eight": he has not finished
      if (m.command && m.command.name === 'suggest') { m.command = null; m.asks = true; }
      if (/\b(?:have ?n'?t|have not|not) memori[sz]ed (?:anything|any|much|a lot|that much)\b|\b(?:don'?t|do not) know (?:any|many|much) (?:surah?s?|qur\w*|of it)\b|\bonly know (?:the |a few |some )*(?:short|small|little|tiny)\b/i.test((m.text || '').replace(/’/g, "'")) && !busy) { said.talk = 'suggest'; session.commandResult(e.token, 'talk'); return suggest(e, { want: 'short' }); }
      if (m.asks || (asksWhat(m.text) && (seen.size === 0 || Date.now() - chat.t < 20000 || /\b(?:revis|recit|surah?|juz|qur)/i.test(m.text)))) { said.talk = 'suggest'; session.commandResult(e.token, 'talk'); if (busy) return; { const a = (answerTo(m.text.split(/[.,?!]+/).filter((x) => !asksWhat(x)).join('. ')) || {}).act; return suggest(e, WISH[a] ? { want: a } : {}); } }
      // "Let's read Sūrah as-Sajdah ... āyah by āyah": the sūrah was named a moment before, while something else was being listened to
      if (m.command && m.command.name === 'turns' && !m.command.surah && !m.command.juz && !seen.size && movedTo < 0 && !drill && !busy && utterances.length > 1 && farEar() && canAsk()) {
        const back = await writtenDown(session._heard(ended - 13, ended + 0.1), recId); if (!here()) return;
        for (const x of back && back.text ? sentences(back.text).reverse() : []) { const u = understand(x).command; if (u && ['goto', 'turns'].includes(u.name) && u.surah) { m.command = { ...m.command, surah: u.surah }; break; } }
      }
      let c = m.command || own(m.text); if (drill && drill.mode === 'test' && ANOTHER.test(m.text) && (!c || ['more', 'ayah', 'next', 'nextayah'].includes(c.name)) || (drill && drill.mode === 'test' && !(c && c.name === 'test' && (c.of || c.count)) && (m.another || (NEXTONE.test(m.text) && !/\bwhat(?:'?s| is| comes)\b/i.test(m.text))))) c = { name: 'test', of: drill.of, go: true }; if (c && c.name === 'test' && c.go && drill && drill.count) { said.command = 'another'; session.commandResult(e.token, 'test', true); gotIt(); return ask(true); } if (tail && c && !c.surah && /^\W*[\w-]+\W*$/.test(m.text) && ['goto', 'juz'].includes(c.name)) c = null;      // a number on its own is the end of the sentence before it
      const lately = Date.now() - chat.t < 20000;
      // a goodbye ends everything, so the better ear has to have heard it too: "Zayd, it's your turn" was taken for one
      if (m.talk === 'salam' && !m.far && seen.size && !busy && farEar() && canAsk() && Date.now() - startedAt > 60000) { const w = await writtenDown(e.samples, recId); if (!here()) return; if (w && !/sal+a+m|alai?k/i.test(w.text || '')) { const u = w.text ? understand(w.text) : {}; said.text = m.text = w.text || ''; m.talk = u.talk || null; c = u.command || null; m.reply = null; if (!c && !m.talk) { session.commandResult(e.token, null, true); return; } } }
      if (m.talk === 'salam' && !resting && !busy && seen.size && !(session.pos >= 0 && q.W.slice(Math.max(0, session.pos - 4), session.pos + 6).includes('سلم')) && Date.now() - startedAt > 60000 && !lately) { said.command = 'farewell'; session.commandResult(e.token, 'talk'); return farewell(); }
      if (m.talk && !resting && (!c || lately) && (seen.size === 0 || lately || m.again) && !(m.talk === 'thanks' && !lately) && !(chat.kind === m.talk && Date.now() - chat.t < 5000)) { said.talk = m.talk; session.commandResult(e.token, 'talk'); return answer(m.talk, m.text); } if (c) said.command = c.name; if (resting && c && !['resume', 'stop', 'next', 'where', 'goto', 'portion', 'juz', 'page', 'read', 'check', 'return', 'test', 'free', 'turns', 'solid', 'whole', 'start', 'before', 'nextayah', 'left', 'recite', 'fact', 'way', 'back', 'surah', 'nextsurah', 'prevsurah', 'mistakes', 'last', 'ayah', 'text', 'choose'].includes(c.name)) c = null;
      // a sūrah's name, only half heard: it asks before it opens one
      if (!c && m.maybe && !m.far && !m.talk && !m.reply && !goneOn && !resting && !busy && !(drill && drill.mode === 'test')) { said.talk = 'surmean'; said.to = m.maybe; return askSurah(e, m.maybe); }
      // he is plainly speaking to it and it could not tell what he wants: it says so, instead of leaving him wondering
      if (!c && !m.talk && !goneOn && !resting && !busy && !m.recitation && (m.meant === undefined || m.meant === 'none') && (m.named || (addressed(m.text) && Date.now() - unsure > 25000))) { unsure = Date.now(); said.talk = 'again2'; return chatBack(e, m.text, 'again2'); }
      if (c && done1.name === c.name && Math.min(done1.to, piece.to) - Math.max(done1.from, piece.from) > 0.5 * Math.min(done1.to - done1.from, piece.to - piece.from)) { session.commandResult(e.token, null, true); return; }      // the same request, caught twice
      if (c) done1 = { name: c.name, from: piece.from, to: piece.to };
      session.commandResult(e.token, c && c.name, !!m.far && /[a-z]{2}/i.test(m.text)); if (c) { gotIt(); command(c, m.text); } else if (broken && m.text.trim().split(/\s+/).length > 1 && /[a-z]{2}/i.test(m.text)) readOn();
    }).catch((err) => { console.error(err); if (!here()) return; try { session.commandResult(e.token, null); if (busy) { ++turn; chatted(false); } } catch {} });      // whatever goes wrong with one sentence, it goes on listening
  }
}
// Over a noisy road one request can arrive in two pieces, neither of which makes sense alone: then they are heard again as one.
let half = null;
async function rejoin(m, piece) {
  if (m.command || m.talk || m.reply || m.meant || m.recitation || piece.to - piece.from > 3.6 || !running) { half = null; return m; }
  const a = half, mine = session; half = piece; if (!a || piece.from - a.to > 1.2 || piece.from < a.from || piece.to - a.from > 5 || busy) return m;
  const n = await hear(mine._heard(a.from - 0.15, piece.to + 0.15), { sure: -0.3 }); if (session !== mine || !sureOf(n)) return m; half = null; return { ...n, far: m.far };
}
let unsure = 0, done1 = { name: '', from: 0, to: 0 };
// "you made a noise but you didn't correct me. What's going on? Help!": he is given the correction itself, and more of it
const HELPUS = /\bhelp(?: me)?(?: out)?\W*$|\bdid(?:n'?t| not) (?:even |actually )?(?:correct|tell|say|give) (?:me|anything|the)\b|\bwhat(?:'?s| is| was) the (?:right word|correction|word)\W*$/i;
function helpHim() { const m = lastMistake; if (m.i >= 0 && Date.now() - m.t < 45000 && Math.abs(session.pos - m.i) < 12) { m.t = Date.now(); m.n = Math.max(1, m.n); return handle({ type: 'mistake', index: m.i, heard: '', again: true, later: true }); } return command({ name: 'next' }, 'help'); }
let notedAt = 0, explainedAt = -1e9;
async function noted(e, text) {                       // he is saying how the tool should behave: it is kept with the session for whoever works on it
  session.commandResult(e.token, 'talk'); if (busy) return; if (Date.now() - notedAt < 25000) { gotIt(); showCmd('Noted', 4000); return; } notedAt = Date.now(); const mine = session, my = ++turn; busy = true; session.mute(); showCmd('Noted', 4000);
  const k = log.map((x) => x.kind).lastIndexOf('mistake'), fresh = k >= 0 && Date.now() - startedAt - log[k].t < 40000 && (understand(text).command || {}).name === 'wrong' && !/\bi made a mistake\b/i.test(text), at = fresh ? log[k].i : session.pos;
  if (fresh) { const [x] = log.splice(k, 1), r = ref(x.i); x.kind = 'overruled'; overruled.push(x); slipped.delete(r.s + ':' + r.a); memory.forgive(r.s, r.a); keepLive(); drawMarks(); }
  const got = await readTo(() => fresh ? say('Sorry about that. Carry on.', ['sorry']) : say('Got that. I have noted it down.', ['noted'])); chat.t = Date.now(); if (!got.cut) await tailOff(); if (!running || session !== mine || turn !== my) return;
  if (at >= 0) session.pos = at; chatted(got.cut);
}
const SOMETHING = /^\W*(?:(?:um|uh|ok|okay|nah|no|bro|maybe|how about|can we (?:do|read|have)|could we do|give me|let'?s (?:do|read|try)|i want|i'?d like|shall we do)\W+)*(?:(?:something|one that'?s|a) (?:a bit |a little |much )?|(?=another|different|new|change))(shorter|longer|easier|quicker|else|different|short|long|easy|quick|another|new|change)(?: the)?(?: one| surah?)?(?: please| instead| then| bro)*\W*$/i;
const MEANING = /\b(?:(?:read|tell|give|say|show|do)\b.{0,14}\b(?:translation|meaning|tafs[ie]+r)|what (?:does|do|did) .{0,40}\bmean|what'?s the (?:meaning|translation|tafs[ie]+r)|(?:meaning|translation|tafs[ie]+r) of|translate (?:it|this|that|the)|explain (?:this|the|that) (?:ayah?|aya|verse|surah?|word))\b/i;
const WHATCAN = /^\W*(?:(?:ok|okay|so|and|hey|wait|yo|um|uh|right)\W+)*(?:what (?:else )?(?:can|do|could) you (?:actually |even |all )?do(?: for me| here| exactly)?|what (?:can|do|should) i (?:say|ask(?: you)?(?: for)?|tell you)(?: to you)?|what (?:can|could) i ask|how (?:do|does) (?:you|this|it|that|the app) (?:actually )?work|how do i use (?:you|this|it)|what are you(?: for)?|what is this(?: for)?|whats this)\W*$/i;
// taking turns: has he begun his āyah, whether he read some of it or asked for its words?
// while taking turns, "I'm done" half heard ("And on,") is his āyah finished: the session ends only when he plainly says so
const SURELY = /\b(?:stop\w*|end(?:ing|ed)?|finish\w*|enough|session|today|tonight|later|now|bye|goodbye|leave|call it|wrap|quit|exit|that'?s (?:it|all|me)|that'?ll do|khalas|sala+m\w*|revis\w+)\b/i;
let sorryAt = 0; const inHis = (d, his) => his >= 0 && ((trail >= his && trail < nextAyah(his)) || log.some((x) => x.kind === 'prompt' && x.i >= his && x.i < nextAyah(his)));
const turning = () => !!(drill && drill.mode === 'turns' && drill.queue && drill.k >= 0 && drill.queue[drill.k] !== undefined);
// the āyah the reciter has after what he has just recited, whichever of the two it was meant for. Nothing recited: the reciter's own again,
// unless he says that he has done his (done): then he is believed, even if a short āyah was not picked up.
function afterHim(done) {
  const d = drill, A = d.queue[d.k], his = nextAyah(A), last = trail > A && trail < A + 400 ? trail - 1 : -1;
  if (!d.read) return A; if (last >= his) return nextAyah(last); if (d.reread && last >= A && last < his) return his; return done || inHis(d, his) ? nextAyah(his) : A;
}
function turnFrom(i) {
  const d = drill; if (d.first && d.first === d.queue && d.k === 0 && i === d.queue[0]) i = nextAyah(i); if (i >= q.W.length) return ask(); if (i === d.queue[d.k]) d.k--; else if (i !== d.queue[d.k + 1]) { d.range = [i, Math.max(i + 1, (d.range || span)[1])]; d.queue = questions('turns'); d.k = -1; } return ask();
}
// "I'll go first": he takes the āyah the reciter was about to have, or has just read, and the reciter goes on after him
async function heFirst() {
  const d = drill, mine = session, now = d.queue && d.k >= 0 ? d.queue[d.k] : undefined; if (now !== undefined && (d.first === d.queue || inHis(d, nextAyah(now)))) return gotIt();
  const A = now ?? (d.range || span)[0], his = A > 0 ? ayahStart(A - 1) : -1; hush(); const my = ++turn, here = () => running && session === mine && drill === d && turn === my; busy = true; session.mute();
  d.range = [nextAyah(A), Math.max(nextAyah(A), (d.range || span)[1])]; d.queue = d.first = [his, ...questions('turns')]; d.k = 0; d.read = true; d.reread = false; d.goal = 0;      // as if the reciter had just read the one before
  await say('', ['alright']); await tailOff(); if (!here()) return;
  d.goal = nextAyah(A); visit++; seenAt = A; session.strikes = 0; session.resume(A, false, A); busy = false; hint = { pos: -1, n: 0, asks: 0 }; status('Your turn', A); prefetch(A);
}
// "is that the same āyah?", "was that your āyah?": answered from where the two of them are
function whoseIs(id) {
  const at = Math.max(spot(), 0), d = drill;
  if (id === 'full') {
    if (heardOut && Date.now() - heardOut.t < 30000 && session.pos <= heardOut.upto + 1 && heardOut.upto >= ayahEnd(heardOut.pos)) return 'yeswhole';
    if (session.pos < 0) return turning() && trail >= 0 ? 'yeswhole' : null; if (!seen.size && !turning()) return null; if (turning() && session.pos <= nextAyah(d.queue[d.k])) return 'yeswhole';
    return q.wi[session.pos] === 0 ? 'yeswhole' : 'moreleft';
  }
  if (d && d.mode === 'turns' && d.queue && d.k >= 0 && d.queue[d.k] !== undefined) {
    const his = nextAyah(d.queue[d.k]), end = nextAyah(his), p = Math.max(session.pos, trail + 1);
    if (p <= his && !inHis(d, his)) return id === 'yours' || id === 'mine' ? 'minewas' : 'stillturn';
    if (session.pos > end) return id === 'yours' || id === 'two' ? 'readtwo' : id === 'mine' || id === 'same' ? 'nextone2' : 'stillturn';
    return id === 'yours' || id === 'two' ? 'allyours' : id === 'turn' || id === 'mygo' ? 'stillturn' : 'sameayah';
  }
  if (id === 'mygo') return 'place';
  if (!seen.size || trail < 0 || id === 'turn' || id === 'yours') return null;
  return ayahStart(at) === ayahStart(trail) ? 'sameayah' : 'nextone2';
}
// a friend's answer, from the lines recorded beforehand
async function chatBack(e, text, id) {
  session.commandResult(e.token, 'talk'); if (busy) return; const mine = session, my = ++turn; busy = true; session.mute();
  const got = await readTo(() => speak('', [id])); chat.t = Date.now(); if (!got.cut) await tailOff(); if (!running || session !== mine || turn !== my) return; chatted(got.cut);
}
// A question it has asked, and what "yes" and "no" do. Reciting is an answer too: then the question is gone.
let finished = false;
async function wonder(id, yes, no) {
  if (!running || busy || !canSay([id])) return; const mine = session, my = ++turn, at = session.pos; busy = true; session.mute(); const got = await readTo(() => speak('', [id])); if (!got.cut) await tailOff(); if (!running || session !== mine || turn !== my) return;
  open = got.cut ? null : { kind: 'ask', t: Date.now(), text: lastSaid.text, clips: [id], yes, no, wait: 25000 }; if (at >= 0) session.resume(at, false, at + 1); else session.resume(0, true); busy = false; if (got.cut) catchUp();
}
const goOn = async () => { const mine = session, my = ++turn, at = session.pos; busy = true; session.mute(); await say('', ['ready2']); await tailOff(); if (!running || session !== mine || turn !== my) return; if (at >= 0) session.resume(at, false, at + 1); else session.resume(0, true); busy = false; };
// he has recited the last word of what he chose: said once, and only if he does not go straight on
let portionEnd = 0;
function atTheEnd(i) {
  if (portionEnd && !drill && i >= portionEnd) { portionEnd = 0; const mine = session; setTimeout(() => { if (running && session === mine && !busy && session.pos === i && session.silentFor > 1) wonder('done', goOn, goOn); }, 1600); return; }
  if (finished || drill || choice.scope === 'all' || i < rangeWords()[1]) return; finished = true; const mine = session, end = i;
  setTimeout(() => { if (running && session === mine && !busy && session.pos === end && session.silentFor > 1) wonder('done', () => { finished = false; if (choice.scope === 'juz' && choice.juz < 30) command({ name: 'juz', juz: choice.juz + 1 }); else command({ name: 'nextsurah' }); }, goOn); }, 1600);
}
// He said hello: say hello back, as a friend in the car would. Only before he begins, or in the middle of a chat.
const chat = { t: 0, kind: '' };
async function answer(kind, text) {
  if (busy) return; const mine = session, my = ++turn, again = Date.now() - chat.t < 60000; busy = true; chat.kind = kind; session.mute();
  const got = await readTo(() => speak({ salam: 'Wa alaykum as salam. How are you?', hello: 'Hey. How are you?', how: 'Alhamdulillah. What are we revising today?', back: 'Good, good, alhamdulillah. What are we revising?', fine: 'Alhamdulillah. Start whenever you are ready.', jazak: 'Wa iyyak.', thanks: 'Any time.' }[kind], reply(kind, text, again && kind === 'hello')));
  if (['hello', 'salam', 'how', 'back'].includes(kind) && !got.cut && !store.get('met', false) && canSay(['callme']) && (kind === 'how' || kind === 'back')) { store.set('met', true); const l = { ...lastSaid }; await say('', ['callme']); lastSaid = l; }
  chat.t = Date.now(); if (['how', 'back'].includes(kind) && /revising/.test(lastSaid.text)) open = { kind: 'where', t: Date.now(), text: lastSaid.text, clips: lastSaid.clips || ['ready2'], wait: 30000 };
  if (!got.cut) await tailOff(); if (!running || session !== mine || turn !== my) return;
  chatted(got.cut);
}
// "As-salāmu ʿalaykum" after he has recited: he is going. The closing words are said and it rests; "carry on" brings it back, and if he does not, the session ends by itself.
let blessed = false;
async function farewell() {
  const mine = session, my = ++turn; busy = true; session.mute(); drill = null; blessed = true; await say('', ['jannah']); await tailOff(); if (!running || session !== mine || turn !== my) return;
  stop(null);      // and on to the end of the session, as he would expect
}
// back to listening after small talk; he may have started talking over it
function chatted(cut) { const his = session.pos < 0 && drill && drill.mode === 'turns' && drill.queue && drill.k >= 0 && drill.queue[drill.k] !== undefined ? nextAyah(drill.queue[drill.k]) : -1; if (his >= 0 && his < q.W.length) { session.resume(his, false, his); if (!drill.goal) drill.goal = nextAyah(his); } else if (session.pos >= 0) session.resume(session.pos, false, session.pos + 1); else session.resume(0, true); busy = false; if (cut) catchUp(); }
// ---- A conversation, as a tree ----
// Whatever it asks or offers leaves a question open: { kind, t, text, clips }. What he says next is read as an answer to that
// question first (reply.js, then the better listener), and every kind of answer leads somewhere: known (what have you
// memorised?), offer (why don't we read …?), mood (something short or long?), where (which would you like?), ask (a yes or no).
let open = null;
const KNOWS = /\b(?:do|should|wo|ca)n'?t you (?:already )?(?:know|remember)\b|\byou (?:should|already|must) (?:already )?know\b/i;      // "don't you know?"
// "Why didn't you ask me what I've memorised? Is it saved?"
const RECALL = /\b(?:why|how|did(?:n'?t)?|do|have|haven'?t|is it|are you|aren'?t you)\b.{0,30}\b(?:ask(?:ed|ing)?(?: me)?|know|remember|saved?|store[ds]?)\b.{0,40}\b(?:memori[sz]\w*|hifz|how (?:many|much)|(?:how many )?juz)\b/i;
const OPEN_FOR = 60000, openNow = () => open && Date.now() - open.t < (open.wait || OPEN_FOR) ? open : null;
const wondering = () => !!openNow();
let info = null;
function surahInfo() { return info ||= index.surahs.map(({ n, v }) => { const a = q.surahStart[n - 1], b = q.surahStart[n] ?? q.W.length, at = (s, y) => { let j = 30; while (j > 1 && (index.juz[j - 1][0] > s || (index.juz[j - 1][0] === s && index.juz[j - 1][1] > y))) j--; return j; }; return { n, juz: at(n, 1), last: at(n, v), words: b - a, keys: Array.from({ length: v }, (_, i) => n + ':' + (i + 1)) }; }); }
const standOf = (n) => memory.standing(surahInfo()[n - 1].keys);
// the sūrahs he may well name next: the ones just suggested to him, and the one he is in
const likely = () => { if (['reciter', 'recmean'].includes((openNow() || {}).kind)) return 'reciters'; const at = session && session.pos >= 0 && seen.size ? q.surah[spot()] : movedTo >= 0 ? q.surah[movedTo] : 0; return [...new Set([...offered.slice(-3), at])].filter(Boolean).map((n) => surahName(n).normalize('NFD').replace(/[^A-Za-z' -]/g, '')).join(', '); };
const offered = [];                                   // the sūrahs suggested so far, newest last
// says something, and leaves its question open if it asked one
async function speakThen(e, text, clips, next) {
  if (e) session.commandResult(e.token, 'talk'); const mine = session, my = ++turn; busy = true; session.mute(); if (next) open = { ...next, t: Date.now() + 8000, text: next.text || text, clips: next.clips || clips };
  const got = await readTo(() => speak(text, clips)); chat.t = Date.now(); if (open && next) open.t = Date.now(); if (!got.cut) await tailOff(); if (!running || session !== mine || turn !== my) return; chatted(got.cut);
}
const LINES = { whynot: 'Mashallah. Why don’t we read', whynot2: 'Why don’t we read', howabout: 'How about this one,', letstry: 'Then let’s try', noprob: 'No problem. How about this one,', short: 'Something shorter. How about', long: 'Something longer. How about', easy: 'An easier one. How about', weakone: 'Let’s work on one you’ve slipped in. How about', didit: 'Nice, you’ve done that one. How about', leaveout: 'Okay, I’ll leave that one out. How about', fromthere: 'From there, how about', isaid: 'I said,' };
const TURNS = ['howabout', 'noprob', 'letstry'];
const askKnown = (e) => speakThen(e, 'What have you memorised so far?', ['known'], { kind: 'known' });
const askWhere = (e, id = 'where2') => speakThen(e, { where2: 'Okay, no problem. Tell me where you’d like to start.', runout: 'That’s all I can think of. Which surah would you like?' }[id], [id], { kind: 'where' });
// "Do you mean Sūrah Al-Aʿrāf?": yes opens it, no asks which
const askSurah = (e, n) => canSay(['recmean', 's' + n]) ? speakThen(e, `Do you mean ${surahName(n)}?`, ['recmean', 's' + n], { kind: 'ask', meant: n, wait: 30000, yes: () => command({ name: 'goto', surah: n }, ''), no: () => askWhere(null) }) : session.commandResult(e.token, null);
const askMood = (e) => speakThen(e, 'What are you in the mood for? Something short, something long, or is there a surah you have in mind?', ['mood'], { kind: 'mood' });
// how: the words it is offered with; opts: see choose()
async function suggestSurah(e, how, opts = {}) {
  const k = memory.known() || { juz: [30] }, last = offered[offered.length - 1], n = choose(k, surahInfo(), standOf, offered.slice(-12), { ...opts, than: opts.than ?? (open && open.surah ? surahInfo()[open.surah - 1].words : 0) });
  if (!n) { if (!opts.want && !opts.juz && offered.length) { offered.length = 0; if (last) offered.push(last); } return askWhere(e, last ? 'runout' : 'where2'); }
  if (how === 'weakone' && !standOf(n).slips) how = 'howabout'; const no = open && open.kind === 'offer' ? (open.no || 0) + 1 : 0; offered.push(n);
  return speakThen(e, `${LINES[how]} ${surahName(n)}?`, [how, 's' + n], { kind: 'offer', surah: n, no });
}
async function suggestJuz(e, how, list, n) { const x = list[n]; return speakThen(e, `${how === 'while' ? 'It has been a while since this one.' : 'How about this one.'} Juz ${x.juz}.`, [how, 'j' + x.juz], { kind: 'offer', juz: x.juz, part: x.part, list, n }); }
// "What do you think I should read?": a juz due in his plan comes first, then what he says he has memorised
async function suggest(e, opts = {}) {
  if (!Object.keys(opts).length) { const list = due().filter((x) => !x.done).map((x) => ({ juz: x.j, part: x.part, old: x.age > 6 && x.age < 999 })).sort((a, b) => b.old - a.old); if (list.length) return suggestJuz(e, list[0].old ? 'while' : 'try1', list, 0); }
  if (!memory.known()) return askKnown(e);
  return suggestSurah(e, { short: 'short', long: 'long', easy: 'easy', weak: 'weakone' }[opts.want] || (opts.juz ? 'fromthere' : 'whynot2'), opts);
}
// which reciter: he says a name, any way he likes; one that is only nearly right is asked about
const RECCLIP = { 12: 6 }, recClip = (id) => 'r' + (RECCLIP[id] || id), nextReciter = () => { const l = RECITERS.map(([id]) => id); return l[(l.indexOf(choice.reciter) + 1) % l.length]; };
const askReciter = (e, clips = ['whichrec']) => speakThen(e, 'Which reciter would you like?', clips, { kind: 'reciter', wait: 30000 });
async function pickedReciter(m, e, o) {
  if ((m.text.match(/minshaw|hus+ar|af+asy|basit|sudais|shuray?m|nufais|dosari|muaiq/gi) || []).length > 2) { session.commandResult(e.token, null, true); return true; }      // the names the better ear was given, written back
  const w = whoIs(m.text), act = m.act || (answerTo(m.text) || {}).act, take = (id) => { open = null; session.commandResult(e.token, 'reciter', true); command({ name: 'reciter', id }, ''); return true; }; if (busy) return false;
  if (w.id) return take(w.id); if (w.none) { await askReciter(e, ['nothim', 'gotthese']); return true; }
  if (w.maybe) { await speakThen(e, `Do you mean ${(RECITERS.find(([id]) => id === w.maybe) || [])[1]}?`, ['recmean', recClip(w.maybe)], { kind: 'recmean', id: w.maybe }); return true; }
  if (m.command && !['reciter', 'next', 'more', 'suggest'].includes(m.command.name)) { open = null; return false; }
  if (o.kind === 'recmean') { if (act === 'yes') return take(o.id); if (act === 'no' || act === 'other') { await askReciter(e); return true; } }
  if (act === 'any' || m.asks || (m.command && ['next', 'suggest'].includes(m.command.name))) return take(nextReciter());
  if (['no', 'done', 'back'].includes(act)) { open = null; session.commandResult(e.token, 'talk'); await goOn(); return true; }
  if (m.text.split(/\s+/).length > 14) return false; await askReciter(e, ['gotthese']); return true;
}
const WISH = { short: 'short', long: 'long', easy: 'easy', weak: 'weakone' };
// what he says next, read as the answer to the open question. False: it is no answer, so it is taken like anything else he says.
async function replied(m, e) {
  if (openNow() && m.text && !m.recitation && !m.closing) { const t = m.text.toLowerCase().replace(/[’']/g, '').replace(/[^a-z ]+/g, ' ').trim(), on = GOESON.test(t); if (on || BETWEEN.test(m.text)) { if (on) open = null; session.commandResult(e.token, null, true); return true; } }
  { const o = openNow(); if (o && (o.kind === 'reciter' || o.kind === 'recmean') && m.text && !m.recitation && !m.closing) return pickedReciter(m, e, o); }
  if (!m.text || m.recitation || m.closing || (m.command && ['solid', 'due', 'week', 'strength', 'reciter', 'slower', 'faster'].includes(m.command.name))) return false; const o = openNow(), c = m.command, t = m.text.toLowerCase();
  const k = parseKnown(m.text, !!o && (o.kind === 'known' || (/\b(?:last|first|know|memor\w*|done|only|whole|all)\b/.test(t) && !(c && ['goto', 'read', 'page', 'portion', 'test'].includes(c.name) && !/\bmemor/.test(t)))));
  if (k && !(o && o.kind !== 'known' && !/\b(?:juz|quran|qur.an|memor\w*|know|jews?|juice|just)\b/.test(t))) { if (busy) return false; memory.setKnown(k); offered.length = 0; open = null; await suggestSurah(e, 'whynot'); return true; }
  if (o && o.kind === 'testwhich' && !busy) {
    const j = juzIn('do ' + m.text) || (c && c.juz), n = (c && c.surah) || (/\b(?:this|same|whole)\b/.test(t) ? 0 : surahIn(t.replace(/^(?:(?:no|yeah|um|uh|from|in|on|the|i|said|its|it's|surah|sura|okay|ok)\W+)+/, ''), true)); if (n || j) { open = null; session.commandResult(e.token, 'test', true); gotIt(); command({ name: 'test', ...o.test, ...(n ? { of: 'surah', surah: n } : { of: 'juz', juz: j }) }, m.text); return true; }
    if (c && c.name === 'test' && c.unclear) { await speakThen(e, o.text, o.clips, o); return true; }
  }
  if (!o || busy || (o.kind === 'where' && ['back', 'fine', 'how', 'hello', 'salam', 'thanks', 'jazak'].includes(m.talk))) return false;
  const part = /\b(?:something|one|a surah|anything|surah)\b.{0,12}\b(?:from|in|out of)\b.{0,8}\bju\w{1,3} (?:\w+ ?){1,2}$/i.test(m.text.replace(/[.?!,]+/g, '')) && juzIn(m.text); if (part) { await suggestSurah(e, 'fromthere', { juz: part.juz || part }); return true; }
  if (c && c.name === 'turns' && o.surah) c.surah = o.surah;
  if (c && (c.surah || c.juz || ['turns', 'goto', 'portion', 'juz', 'page', 'read', 'stop', 'test', 'louder', 'quieter', 'strength', 'due', 'week', 'mistakes'].includes(c.name)) && !(c.name === 'stop' && /\bthat(?:'?ll| will) do\b/.test(t))) { open = null; return false; }
  let act = m.act || (answerTo(m.text) || {}).act || (m.asks ? 'unsure' : ''); if (o.kind === 'known' && KNOWS.test(t)) act = 'nt'; if (!act) return false;
  if (act === 'repeat') { await speakThen(e, o.surah ? `I said, ${surahName(o.surah)}.` : o.text, o.surah ? ['isaid', 's' + o.surah] : o.clips, o); return true; }
  if (act === 'wait') { await speakThen(e, 'Okay, tell me when you’ve decided.', ['decided'], { ...o, wait: 180000 }); return true; }
  if (o.kind === 'known') {
    if (act === 'nt') { await speakThen(e, 'Not yet. Tell me, and I’ll remember.', ['notyet'], { ...o, text: 'What have you memorised so far?', clips: ['known'] }); return true; }
    if (act === 'why') await speakThen(e, 'So I can suggest something you know. What have you memorised?', ['whyask'], o);
    else if (unknown(m.text) || ['no', 'unknown', 'unsure'].includes(act)) await askWhere(e);
    else if (WISH[act]) await suggestSurah(e, WISH[act], { want: act });
    else if (['any', 'other', 'done', 'back'].includes(act)) await suggestSurah(e, 'whynot2');
    else await speakThen(e, 'Sorry, tell me how many juz, or which surah you start from.', ['howmany'], { ...o, again: true, text: 'What have you memorised so far?', clips: ['known'] });
    return true;
  }
  if (o.kind === 'ask') {
    if (c && !['yes', 'no'].includes(act)) return false;
    if (['yes', 'any'].includes(act)) { open = null; session.commandResult(e.token, 'talk'); gotIt(); o.yes(); }
    else if (['no', 'done', 'unsure'].includes(act)) { open = null; session.commandResult(e.token, 'talk'); gotIt(); o.no(); }
    else if (act === 'length' || act === 'why') return false; else await suggest(e, WISH[act] ? { want: act } : {}); return true;
  }
  if (o.kind === 'where' || o.kind === 'mood') {
    if (WISH[act]) await suggestSurah(e, WISH[act], { want: act }); else if (act === 'no') await (o.kind === 'mood' ? askWhere(e) : speakThen(e, 'I’m ready when you are.', ['ready2']));
    else if (act === 'yes' && o.kind === 'mood') await speakThen(e, o.text, o.clips, o); else if (['yes', 'length', 'why'].includes(act)) return false; else await suggest(e); return true;
  }
  // a sūrah or a juz has been offered
  const start = (x) => { open = null; session.commandResult(e.token, 'talk'); gotIt(); return command(x.surah ? { name: 'goto', surah: x.surah } : { name: 'juz', juz: x.juz, part: x.part }); };
  if (act === 'yes' || act === 'any') { start(o); return true; }
  if (act === 'back') { const b = /\bfirst\b/.test(t) ? offered[0] : offered[offered.length - 2]; start(b ? { surah: b } : o); return true; }
  if (act === 'length') { const w = o.surah ? surahInfo()[o.surah - 1].words : 5000, id = w < 160 ? 'lenS' : w < 800 ? 'lenM' : 'lenL'; await speakThen(e, `It’s ${{ lenS: 'quite a short', lenM: 'a medium', lenL: 'a long' }[id]} one. Shall we do it?`, [id], o); return true; }
  if (act === 'why') { const d = o.surah ? standOf(o.surah).days : 9; if (d !== null && d < 7) await speakThen(e, 'I’m not sure, to be honest.', ['unsure'], o); else await speakThen(e, d === null ? 'You haven’t recited it with me yet. Shall we do it?' : 'It’s been a while since you recited it. Shall we do it?', [d === null ? 'neverdone' : 'whileago'], o); return true; }
  if (act === 'unsure') { await askMood(e); return true; }
  if (act === 'unknown' && o.surah && memory.known()) { const kn = memory.known(); memory.setKnown({ ...kn, not: [...new Set([...(kn.not || []), o.surah])] }); await suggestSurah(e, 'leaveout'); return true; }
  if (WISH[act]) { await suggestSurah(e, WISH[act], { want: act }); return true; }
  if (o.juz && ['no', 'other'].includes(act) && o.list && o.list[o.n + 1]) { await suggestJuz(e, 'try2', o.list, o.n + 1); return true; }
  if (!memory.known() && !o.surah) { await askKnown(e); return true; }
  if ((o.no || 0) === 3 && act !== 'done') { await askMood(e); if (open) open.no = 4; return true; }      // several turned down: ask what he is after
  await suggestSurah(e, act === 'done' ? 'didit' : TURNS[(o.no || 0) % TURNS.length]); return true;
}
// phrases added in the settings
const own = (text) => { const t = ' ' + text.toLowerCase().replace(/[^a-z ]/g, '').trim() + ' '; for (const [name, list] of Object.entries(store.get('phrases', {}))) for (const p of list) if (p && t.trim() === p) return { name }; return null; };
// He is reciting outside what was chosen beforehand: what he recites is what counts. The choice follows him: that sūrah,
// and on to the end of its juz.
function follow(i) {
  if (!span || (i >= span[0] && i < span[1])) return; const s = q.surah[i], a = q.ayah[i]; let j = 30; while (j > 1 && (index.juz[j - 1][0] > s || (index.juz[j - 1][0] === s && index.juz[j - 1][1] > a))) j--;
  const end = j < 30 ? firstWordOf(...index.juz[j]) : q.W.length; span = [q.surahStart[s - 1], Math.max(end, q.surahStart[s] ?? q.W.length)]; session.range = span; session.tri = session.pairs = null; titled(surahName(s));
}
let trail = -1;                                      // the last place he really recited, whatever the page has jumped to since
async function moveTo(i, { cue = false, aloud = '', clips = [], whole = false } = {}) {
  const my = ++turn;
  busy = true; hush(); session.mute(); drill = drill && drill.moving ? drill : null; const mine = session; if (!drill) { const r = rangeWords(); titled(i >= r[0] && i < r[1] ? scopeName() : surahName(q.surah[i])); }
  if (i < span[0] || i >= span[1]) { const s = q.surah[i]; span = [q.surahStart[s - 1], q.surahStart[s]]; session.range = span; session.tri = session.pairs = null; titled(surahName(s)); }
  settle(i, true); nudge = null; session.lastPlace = session.pos = session.base = movedTo = i; visit++; seenAt = i; status('Recite from here', i); prefetch(i); lookAhead(i);
  const said = aloud ? await readTo(() => speak(aloud, clips)) : null, got = said && said.cut ? { cut: true } : cue && !leftover ? await readTo(() => (whole ? playPhrase(i, 0, { whole }) : playPhrase(i, 2)).catch(() => {})) : null; if (!got || !got.cut) await tailOff();
  if (!running || session !== mine || turn !== my) return; if (got && got.cut) return carryOn(i); session.strikes = 0; session.resume(i, false, i + 1); busy = false; hint = { pos: -1, n: 0, asks: 0 };
}
// how he wants to be corrected, asked for by voice
function setWay(w) {
  if (w === 'quiet' || w === 'aloud') letGo = w === 'quiet'; else if (w === 'ayahend') { letGo = 'ayah'; kept1 = null; } else if (w === 'gentle' || w === 'strict') { setting.level = w; store.set('level', w); session.o = { ...DEFAULTS, ...(LEVELS[w] || {}) }; } else if (w === 'words' || w === 'place') { setting.fix = w; store.set('fix', w); } else if (w === 'notone' || w === 'tone') { setting.tone = w === 'tone' ? 'soft' : 'none'; store.set('tone', setting.tone); } else if (w.startsWith('give')) { setting.give = w.slice(4); store.set('give', setting.give); }
  if (w === 'aloud' && setting.level === 'gentle') { setting.level = 'normal'; store.set('level', 'normal'); session.o = { ...DEFAULTS }; }
}
let readCut = 0;
async function command(c, text = '') {
  if (c.name === 'pause' && Date.now() - readCut < 9000) { readCut = 0; c = { name: 'resume' }; }      // "stop" while he is being read to stops the reading; it goes on listening
  if (c.name === 'restart') c = drill && drill.mode === 'turns' ? { name: 'turns', start: true } : { name: 'goto', ayah: 1 };
  if (c.name === 'yourturn') { if (turning()) { if (!busy) { if (session.pos >= 0) reached(session.pos - 1); hush(); return turnFrom(afterHim(c.done)); } return; } if (!(drill && drill.mode === 'turns')) c = { name: 'turns' }; else return; }
  if (c.name === 'mefirst') { if (drill && drill.mode === 'turns') return heFirst(); return; }
  // taking turns: "what's next" and "what's the next āyah" mean the rest of his own while he is in it, and the reciter's after he has read the reciter's himself
  if (['next', 'nextayah', 'more'].includes(c.name) && turning() && !busy && session.pos >= 0) { const A = drill.queue[drill.k], his = nextAyah(A); if (drill.reread && trail <= his && trail >= his - 2 && session.pos <= his && session.pos >= his - 2) { hush(); return turnFrom(his); } if (c.name === 'nextayah' && session.pos > his && session.pos < nextAyah(his)) c = { name: 'next' }; }
  // the wrong sūrah was opened for taking turns: the right one, and still in turns
  if (c.name === 'goto' && c.surah && !c.ayah && turning() && drill.k <= 0 && !inHis(drill, nextAyah(drill.queue[0]))) c = { name: 'turns', surah: c.surah };
  if (c.also) {                                        // "Surah Mulk, and go slower": the pace and the volume are set on the way
    const a = c.also; if (a === 'slower' || a === 'faster') { setting.slow = a === 'slower'; store.set('slow', setting.slow); if (choice.reciter === 6 && setting.slow) choice.reciter = 12; else if (choice.reciter === 12 && !setting.slow) choice.reciter = 6; }
    else if (a === 'louder' || a === 'quieter') { setting.volume = Math.min(3, Math.max(0.3, setting.volume * (a === 'louder' ? 1.4 : 0.7))); store.set('volume', setting.volume); out().gain.value = setting.volume; }
    else if ((a === 'test' || a === 'turns') && (c.surah || c.juz)) c = { name: a, ...(c.surah ? { of: 'surah', surah: c.surah } : { of: 'juz', juz: c.juz }) };
    c = { ...c, also: undefined };
  }
  if (c.ways && session) { c.ways.forEach(setWay); update(); c = { ...c, ways: undefined }; }
  broken = null; if (session) doneAt = session.clock - Math.min(0.5, session.silentFor || 0);
  if (!running || !session) return; const name = c.name, mine = session; if (busy && name === 'next') return; const my = ['louder', 'quieter', 'resume', 'text'].includes(name) ? turn : ++turn, here = () => running && session === mine && turn === my;
  if (name === 'stop') { stop(true); return; }
  if (name === 'choose') { if (resting) { resting = false; session.rest(false); } return askWhere(null); }         // "change the surah": which one, then
  // the words on the screen, for when he wants to look, or not to
  if (name === 'text') { showing(c.on); if (busy || resting) return gotIt(); busy = true; session.mute(); const mine1 = ++turn; await say('', ['alright']); await tailOff(); if (session === mine && running && turn === mine1) { const i = session.pos; if (i >= 0) session.resume(i, false, i + 1); else session.resume(0, true); busy = false; } return; }
  if (name === 'juz' && c.rel !== undefined) { const at = session.pos >= 0 ? spot() : movedTo >= 0 ? movedTo : span[0]; c = { name, juz: Math.min(30, Math.max(1, juzOf(at) + c.rel)), part: 'whole' }; }
  if (name === 'page' && c.which && !c.surah) c = { ...c, surah: q.surah[session.pos >= 0 ? spot() : movedTo >= 0 ? movedTo : span[0]] };
  if (resting) { if (name === 'resume' || name === 'next') return wakeUp(); if (!['goto', 'portion', 'juz', 'page', 'read', 'check', 'return', 'where', 'test', 'free', 'turns', 'solid', 'whole', 'start', 'before', 'nextayah', 'left', 'recite', 'fact', 'way', 'back', 'surah', 'nextsurah', 'prevsurah', 'mistakes', 'last', 'ayah'].includes(name)) return; resting = false; session.rest(false); }
  if (name === 'goto' && c.slip) { const l = log[log.length - 1]; if (!l) return command({ name: 'check' }, text); return moveTo(ayahStart(l.i), { cue: true }); }
  if (drill && !['check', 'wrong', 'which', 'louder', 'quieter', 'pause', 'resume', 'text', 'way'].includes(name)) drill.cutAt = -1;
  if (name === 'goto') { const s = c.surah || (c.ayah > 227 && c.ayah < 287 ? 2 : 0) || (session.pos >= 0 ? q.surah[spot()] : q.surah[span[0]]), a = Math.min(c.ayah || 1, index.surahs[s - 1].v); if (c.ayah > a && c.ayah < 999) showCmd(`${surahName(s)} has ${a} āyāt`, 5000); return moveTo(firstWordOf(s, a), { aloud: (c.surah ? surahName(s) : '') + (c.ayah ? ` ayah ${a}` : ''), clips: [...(c.surah ? ['s' + s] : []), ...(c.ayah ? ['a' + a] : [])], cue: !!c.ayah, whole: !!c.read }); }
  // "how long is Surah al-Wāqiʿah", "which juz is it in", "what comes after al-Mulk": told, and the reading goes on from where it was
  if (name === 'fact') {
    const at = session.pos >= 0 ? spot() : movedTo, n = c.surah || (at >= 0 ? q.surah[at] : 0); if (!n) return askWhere(null); if (!c.surah && c.of === 'length' && seen.size) return command({ name: 'left' }, text);
    const x = surahInfo()[n - 1], v = index.surahs[n - 1].v;
    const m = c.of === 'after' ? n + 1 : c.of === 'before' ? n - 1 : n, none = m < 1 || m > 114, [words, clips] = none ? [m ? 'That’s the last one.' : 'That’s the first one.', [m ? 'thelast' : 'thefirst']]
      : c.of === 'length' ? [`${surahName(n)}. It goes up to ayah ${v}.`, ['s' + n, 'upto', 'a' + v]] : c.of === 'juz' || c.of === 'page' ? [`${surahName(n)}. It’s in juz ${x.juz}.`, ['s' + n, 'itsin', 'j' + x.juz]] : [`${c.of === 'after' ? 'After' : 'Before'} that, it’s ${surahName(m)}.`, [c.of === 'after' ? 'afterthat' : 'beforethat', 's' + m]];
    showCmd(none ? words : c.of === 'length' ? `${surahName(n)} · ${v} āyāt` : c.of === 'page' ? `${surahName(n)} · page ${pageOf(surahSpan(n)[0])}` : c.of === 'juz' ? `${surahName(n)} · juz ${x.juz}${x.last > x.juz ? ` to ${x.last}` : ''}` : surahName(m), 6000);
    if (at < 0 || (!seen.size && !drill)) return speakThen(null, words, clips, none ? null : { kind: 'offer', surah: m });      // nothing recited yet: "yes, that one" opens it
    const mine = session, my = ++turn; busy = true; session.mute(); await readTo(() => speak(words, clips)); if (running && session === mine && turn === my) carryOn(session.pos >= 0 ? session.pos : session.lastPlace); return;
  }
  portionEnd = 0;
  // "the second half of Sūrah aṭ-Ṭūr": without a name it is the sūrah he is in, or the one just opened
  if (name === 'portion') {
    const at = session.pos >= 0 ? spot() : trail >= 0 ? trail : movedTo, whole = c.surah ? surahSpan(c.surah) : c.juz ? juzSpan(c.juz) : c.juz === 0 ? juzSpan(at >= 0 ? juzOf(at) : choice.juz) : at >= 0 ? surahSpan(q.surah[at]) : span, [a, b] = portionSpan(c.portion, q, ...whole);
    hush(); const r = ref(a); if (drill && drill.mode !== 'solid') drill = null; const go = moveTo(a, { aloud: `${surahName(r.s)}, ayah ${r.a}`, clips: ['s' + r.s, 'a' + r.a], cue: true }); portionEnd = b < whole[1] || c.portion.ayah ? b : 0; return go;
  }
  if (name === 'juz') { hush(); busy = false; const x = { scope: 'juz', juz: c.juz, part: c.part || 'whole' }; Object.assign(choice, x); saveChoices(); span = rangeWords(); session.range = span; session.tri = session.pairs = null; titled(scopeName()); if (drill && drill.mode !== 'solid') { drill.queue = null; return ask(); } return moveTo(span[0], { aloud: `Juz ${c.juz}`, clips: ['j' + c.juz] }); }
  // "you've gone to the wrong sūrah", "take me back to where I was"
  if (name === 'return') { const i = trail >= 0 ? trail : tookOver >= 0 ? tookOver : session.pos; if (i < 0) return command({ name: 'ayah' }); hush(); busy = true; session.mute(); showCmd('Back to where you were', 4000); const again = Date.now() - sorryAt < 20000; sorryAt = Date.now(); if (again) await gotIt(); else await say('Sorry about that.', ['sorry2']); if (!here()) return;
    if (turning() && drill.read) { const d = drill, his = nextAyah(d.queue[d.k]), to = trail >= his && trail < nextAyah(his) ? trail : his; await tailOff(); if (!here()) return; if (!d.goal) d.goal = nextAyah(his); visit++; seenAt = to; session.strikes = 0; session.resume(to, false, to); busy = false; status('Your turn', to); return; }
    busy = false; return moveTo(q.wi[i] <= 1 ? ayahStart(i) : i, { cue: true }); }
  // from where he stopped last time
  if (name === 'last') { const l = store.get('last', null); if (!l || !(l.i > 0)) { busy = true; session.mute(); await say('There is nothing to carry on from yet.', ['nolast']); if (here()) { busy = false; session.resume(Math.max(0, session.pos), session.pos < 0, session.pos + 1); } return; } const at = pickUp(l.i), r = ref(at); return moveTo(at, { cue: true, aloud: `${surahName(r.s)}, ayah ${r.a}`, clips: ['s' + r.s, 'a' + r.a] }); }
  // another reciter, by name or the next one along; "slower" and "faster" are how he is read to
  if (name === 'way') {
    const w = c.way, on = { quiet: 'quieton', aloud: 'quietoff', gentle: 'gentleon', strict: 'stricton', words: 'wordson', place: 'placeon', notone: 'noton', tone: 'alright', recording: sharing() && recId ? 'recyes' : 'recno', hafs: 'hafs2', ayahend: 'waitend' }[w] || 'alright';
    setWay(w);
    update(); const i = session.pos >= 0 ? session.pos : trail; busy = true; hush(); session.mute(); const cut = await say('', [on]); if (!here()) return; if (!cut) await tailOff(); if (!here()) return; busy = false;
    if (c.then) return command(c.then); if (i >= 0) session.resume(i, false, i + 1); else session.resume(0, true); status('Listening', spot()); return;
  }
  if (name === 'reciter' || name === 'slower' || name === 'faster') {
    if (name === 'reciter' && !c.id) { const w = whoIs(text), of = !/\bnext (?:reciter|sheikh|one)\b/i.test(text); if (w.id) c.id = w.id; else if (w.none) return askReciter(null, ['nothim', 'gotthese']); else if (w.maybe && !/\bslow/i.test(text)) return speakThen(null, '', ['recmean', recClip(w.maybe)], { kind: 'recmean', id: w.maybe }); else if (of && canSay(['whichrec'])) return askReciter(null); }
    if (name === 'reciter') choice.reciter = c.id || nextReciter(); else { setting.slow = name === 'slower'; store.set('slow', setting.slow); if (choice.reciter === 6 && setting.slow) choice.reciter = 12; else if (choice.reciter === 12 && !setting.slow) choice.reciter = 6; }
    saveChoices(); showCmd(RECITERS.find(([id]) => id === choice.reciter)[1], 6000); const i = session.pos >= 0 ? session.pos : trail; busy = true; hush(); session.mute(); await say('', name === 'reciter' && canSay(['okrec', recClip(choice.reciter)]) ? ['okrec', recClip(choice.reciter)] : [name === 'reciter' ? 'rec1' : name === 'slower' ? 'slow1' : 'fast1']); if (!here()) return;
    if (i >= 0) await readTo(() => playPhrase(i, 2).catch(() => {})); await tailOff(); if (!here()) return; if (i >= 0) session.resume(i, false, i + 3); else session.resume(0, true); busy = false; status('Listening', spot()); return;
  }
  // how he stands: his strongest or weakest juz, what is due today, how the week went
  if (name === 'strength' || name === 'due' || name === 'week') {
    const i = session.pos >= 0 ? session.pos : trail; busy = true; hush(); session.mute(); let clips;
    if (name === 'week') { const n = memory.recent(7).ayat; clips = n ? ['wk', n <= 30 ? 'n20' : n <= 75 ? 'n50' : n <= 150 ? 'n100' : n <= 350 ? 'n200' : n < 1000 ? 'n500' : 'n1000'] : ['week0']; }
    else if (name === 'due') { const l = due().filter((x) => !x.done); if (!l.length && !memory.plan().juz.length) { const k = (memory.known() || {}).juz || []; if (!k.length) { busy = false; if (i >= 0) session.resume(i, false, i + 1); else session.resume(0, true); return suggest(null); } const old = k.map((j) => ({ j, days: memory.standing(ayahKeys(j, 'whole')).days ?? 999 })).sort((x, y) => y.days - x.days)[0]; if (old.days > 0) l.push(old); } clips = l.length ? ['dueis', 'j' + l[0].j] : ['duenone']; }
    else { const l = index.juz.map((_, k) => { const keys = []; for (let w = juzSpan(k + 1)[0]; w < juzSpan(k + 1)[1]; w = nextAyah(w)) keys.push(q.surah[w] + ':' + q.ayah[w]); return { j: k + 1, n: keys.length, ...memory.standing(keys) }; }).filter((x) => x.share > (c.which === 'weak' ? 0.02 : 0.3)), by = (x) => x.slips / Math.max(1, x.share * x.n);
      const w = c.which === 'weak' ? l.filter((x) => x.slips).sort((x, y) => by(y) - by(x))[0] : l.sort((x, y) => by(x) - by(y) || y.share - x.share)[0]; clips = w ? [c.which === 'weak' ? 'weakis' : 'strongis', 'j' + w.j] : [c.which === 'weak' ? 'noweak' : 'week0']; }
    const got = await readTo(() => speak('', clips)); if (!got.cut) await tailOff(); if (!here()) return; busy = false; if (i >= 0) session.resume(i, false, i + 1); else session.resume(0, true); if (got.cut) catchUp(); chat.t = Date.now(); status('Listening', spot()); return;
  }
  // the places he slipped, in this session or lately: named, or gone over one at a time
  if (name === 'mistakes') {
    const now = [...new Map(log.filter((x) => x.kind === 'mistake').map((x) => { const r = ref(x.i); return [r.s + ':' + r.a, r]; })).values()], all = now.length && !c.saved ? now : review || memory.weak().slice(0, 12), n = all.length, i = session.pos >= 0 ? session.pos : trail; busy = true; hush(); session.mute();
    const tell = /\b(?:what|where|which|tell|how)\b/i.test(text) && !/\b(?:go over|go through|practi[sc]e|test|work on|revise|review)\b/i.test(text); let s = 0; const clips = !n ? ['none2'] : [...(tell ? ['work'] : []), ...all.slice(0, 3).flatMap((r) => { const l = r.s === s ? ['a' + r.a] : ['s' + r.s, 'a' + r.a]; s = r.s; return l; }), ...(tell ? [] : ['overm'])];
    await readTo(() => speak('', clips)); await tailOff(); if (!here()) return; busy = false; 
    if (n && !tell) { drill = { mode: 'weak', k: -1, queue: all.map((r) => firstWordOf(r.s, r.a)), soft: true, back: i }; titled('Going over your slips'); return ask(); }
    if (i >= 0) session.resume(i, false, i + 1); else session.resume(0, true); status('Listening', spot()); return;
  }
  // "read me Surah al-Mulk", "I want to listen first": āyah after āyah until he recites with it, says something, or it ends. Then it is his turn, from the start
  if (name === 'recite') {
    const at = session.pos >= 0 ? spot() : movedTo, n = c.surah || (at >= 0 ? q.surah[at] : 0); if (!n) return askWhere(null); const [a, b] = surahSpan(n), mine = session, from1 = c.on && at >= 0 ? Math.min(pickUp(at === movedTo ? at : session.pos), ayahStart(b - 1)) : a;      // on: "finish it for me", from the āyah he is in
    busy = true; hush(); session.mute(); drill = null; if (a < span[0] || a >= span[1]) { span = [a, b]; session.range = span; session.tri = session.pairs = null; } titled(surahName(n)); settle(from1, true); nudge = null; session.lastPlace = session.pos = session.base = movedTo = from1; visit++;
    if (c.surah) { const said = await readTo(() => speak(surahName(n), ['s' + n])); if (!here()) return; if (said.cut) return carryOn(a); }
    for (let k = from1; k < b; k = ayahEnd(k) + 1) {
      status('Listen', k); seenAt = k; const nx = ayahEnd(k) + 1; if (nx < b) surahTimings(n).then((t) => { const y = t.get(q.ayah[nx]); if (y) buffer(y.url).catch(() => {}); }).catch(() => {});
      const got = await readTo(() => playPhrase(k, 0, { whole: true }).catch(() => -1)); if (!here() || session !== mine) return; if (got.cut) { readCut = Date.now(); return carryOn(k); } if (got.upto === -1) { showCmd('That could not be played without signal', 5000); return moveTo(k); } await new Promise((r) => setTimeout(r, 350)); if (!here()) return;
    }
    return moveTo(a, { cue: true });
  }
  if (name === 'page' && c.surah) { const [a, b] = surahSpan(c.surah), i = c.which === 'last' || c.k > 1 ? Math.max(a, pageStart(Math.min(pageOf(b - 1), c.k ? pageOf(a) + c.k - 1 : 604))) : a; return moveTo(i, { cue: true, aloud: surahName(c.surah), clips: ['s' + c.surah] }); }
  if (name === 'page') { const at = session.pos >= 0 ? spot() : tookOver >= 0 ? tookOver : span[0], here0 = pageOf(at), n = c.n || here0 + c.rel; if (n > 604) return command({ name: 'where' }); const i = pageStart(Math.max(1, n)); showCmd(`Page ${Math.max(1, n)}`, 4000); return moveTo(i, { cue: true }); }
  if (name === 'solid') { busy = true; hush(); session.mute(); await session.settle().catch(() => {}); if (!here()) return; const list = solidList(c); hush(); drill = { mode: 'solid', i: list[0], list, n: 0, clean: 0, need: c.need || 3, fresh: true }; for (const k of list) slipped.delete(q.surah[k] + ':' + q.ayah[k]); titled('Until it is solid'); busy = false; return ask(); }
  if (name === 'test' || name === 'turns') { hush(); busy = false; }
  if (name === 'test') return testFrom(c, my);
  if (name === 'free') { hush(); drill = null; busy = false; titled(scopeName()); await say('', ['alright']); if (here()) { const i = session.pos >= 0 ? session.pos : trail; if (i >= 0) session.resume(i, false, i + 1); else session.resume(0, true); status('Listening', spot()); } return; }
  if (name === 'turns') {
    const at1 = session.pos >= 0 ? spot() : trail >= 0 ? trail : movedTo, at0 = movedTo >= 0 && at1 > movedTo && at1 - movedTo < 80 && !(trail >= movedTo && trail <= at1 + 1) ? movedTo : at1, at = c.start && at0 >= 0 ? surahSpan(q.surah[at0])[0] : at0, s = c.surah || (at >= 0 ? q.surah[at] : 0), r = c.surah ? surahSpan(c.surah) : c.juz ? juzSpan(c.juz) : s ? [ayahStart(at), surahSpan(s)[1]] : null; if (r) { span = c.juz ? r : surahSpan(s); session.range = span; session.tri = session.pairs = null; }
    drill = { mode: 'turns', k: -1, queue: null, ...(r ? { range: r } : {}) }; titled('Take turns'); if (c.me) return heFirst(); busy = true; session.mute(); const said1 = await readTo(() => speak('Okay, I’ll go first.', ['gofirst'])); if (!here()) return; busy = false; if (said1.cut) { const d0 = drill; setTimeout(() => { if (here() && drill === d0 && d0.k < 0 && !busy) ask(); }, 7000); return carryOn(Math.max(0, at)); } return ask();
  }
  if (name === 'louder' || name === 'quieter') { setting.volume = Math.min(3, Math.max(0.3, setting.volume * (name === 'louder' ? 1.4 : 0.7))); store.set('volume', setting.volume); out().gain.value = setting.volume; if (busy) return gotIt(); busy = true; session.mute(); await say('', ['alright']); await tailOff(); if (session === mine && running) { const i = session.pos; if (i >= 0) session.resume(i, false, i + 1); else session.resume(0, true); busy = false; } return; }
  if (name === 'pause') { hush(); busy = false; resting = true; session.rest(true); $('session').dataset.mood = 'rest'; status('Paused', spot()); showCmd(); return; }
  if (name === 'resume') return;
  if (['next', 'more', 'start', 'whole', 'nextayah'].includes(name) && session.pos < 0 && tookOver < 0 && !seen.size) return choice.scope !== 'all' ? moveTo(span[0], { cue: true }) : suggest(null);     // nothing recited yet: start him off
  busy = true; hush(); session.mute();
  await session.settle().catch(() => {});             // count the words just finished, so help starts after them
  const been = session.pos >= 0 ? session.pos : tookOver >= 0 ? tookOver : seen.size ? session.lastPlace ?? -1 : -1, pos = Math.min(q.W.length - 1, been >= 0 ? been : session.range[0]), have = been >= 0, at = pos === movedTo || pos === foundAt ? pos : Math.max(0, pos - 1); let upto = -1, to = pos, short = false; const tell = async (t, clips) => { short = (await readTo(() => speak(t, clips))).cut; };      // he may talk over any answer
  if (name === 'score') { const m = log.filter((x) => x.kind === 'mistake').length; const at2 = [...new Map(log.filter((x) => x.kind === 'mistake').map((x) => { const r = ref(x.i); return [r.s + ':' + r.a, r]; })).values()].slice(-2); let s = 0; await tell(`${plural(seen.size, 'ayah', 'ayahs')}, ${m ? plural(m, 'slip', 'slips') : 'no slips'}.`, m ? [slipsClip(m), ...at2.flatMap((r) => { const l = r.s === s ? ['a' + r.a] : ['s' + r.s, 'a' + r.a]; s = r.s; return l; })] : [canSay(['none2']) ? 'none2' : 'm0']); }
  else if (!have && !(['read', 'check'].includes(name) && choice.scope !== 'all')) { await say('Start reciting and I will find your place.', ['place']); await tailOff(); if (here()) { session.paused = false; busy = false; } return; }
  else if (name === 'next' || name === 'more') {
    // first ask: about three words. Again: the same start and further. Again: on from there. Then the āyah.
    // The moment he recites over it, the reciter stops: he has it.
    // The āyah was read to him a moment ago and he still does not know: he means what comes after it, not the same words again.
    if (hint.pos !== pos) hint = { pos, n: 0, asks: 0, from: heardOut && heardOut.pos === pos && Date.now() - heardOut.t < 60000 && heardOut.upto >= pos && heardOut.upto + 1 < q.W.length ? heardOut.upto + 1 : pos };
    const p0 = hint.from ?? pos, lead0 = hint.asks > 1 || p0 !== pos || q.wi[pos] > 3 ? 0 : q.wi[pos];      // a word or two into the āyah: from its beginning, so he knows where he is
    if (name === 'more' && !hint.asks) hint.asks = 1;
    hint.asks++; const r = ref(pos); slipped.add(r.s + ':' + r.a);
    if (hint.asks <= 2 && !log.some((x) => x.kind === 'prompt' && x.i === pos)) { log.push({ t: Date.now() - startedAt, kind: 'prompt', i: pos }); keepLive(); drawMarks(); }
    status('Next', p0);
    const all = /whole|full|entire/.test(text) || hint.asks >= 4, i = all || hint.asks < 3 ? p0 : Math.min(p0 + hint.n, ayahEnd(p0));
    const got = await readTo(() => playPhrase(i - (hint.asks < 3 && !all ? lead0 : 0), all ? 0 : hint.asks === 2 ? { one: 2, few: 5, long: 8 }[setting.give] + lead0 : hint.asks === 1 ? GIVES[setting.give] + lead0 : 3, { whole: all }).catch(() => i)); upto = got.upto; if (upto >= ayahEnd(p0)) heardEnd = { i: ayahEnd(p0), t: Date.now() }; if (!all) hint.n = upto - p0 + 1; if (all) to = ayahStart(p0);
    if (got.cut) { if (here()) carryOn(p0); return; }
  }
  else if (name === 'ayah') { const k = q.wi[pos] <= 1 && pos > 0 && (!/this/.test(text) || /\b(?:repeat|again)\b/i.test(text)) ? Math.min(at, pos) : pos; if (c.from || /start/.test(text)) { await gotIt(); to = ayahStart(k); } else { const got = await readTo(() => playPhrase(k, 0, { whole: true }).catch(() => k)); if (got.cut) { hint = { pos: -1, n: 0, asks: 0 }; if (here()) carryOn(ayahStart(k)); return; } upto = got.upto; to = pos; } }
  else if (name === 'back' && c.n < 0) { let k = ayahEnd(at); for (let n = -1; n > c.n && k + 1 < q.W.length; n--) k = ayahEnd(k + 1); return moveTo(Math.min(k + 1, q.W.length - 1), { cue: true }); }
  else if (name === 'back') { let k = ayahStart(at); for (let n = 1; n < (c.n || 1) && k > 0 && q.surah[k - 1] === q.surah[at]; n++) k = ayahStart(k - 1); to = k > 0 && q.surah[k - 1] === q.surah[at] ? ayahStart(k - 1) : k; status('From here', to); const k2 = to, got = await readTo(() => playPhrase(k2, 1).catch(() => {})); if (got.cut) { if (here()) carryOn(k2); return; } }
  else if (name === 'surah') { to = q.surahStart[q.surah[at] - 1]; status('From the start', to); await gotIt(); }
  else if (name === 'nextsurah' || name === 'prevsurah') { const s = Math.min(114, Math.max(1, q.surah[at] + (name === 'nextsurah' ? 1 : -1))); return moveTo(q.surahStart[s - 1], { aloud: surahName(s), clips: ['s' + s] }); }
  else if (name === 'where') { const r = ref(q.wi[pos] === 0 ? pos : at); await tell(`${surahName(r.s)}, ayah ${r.a}`, ['s' + r.s, 'a' + r.a]); if (!short && here()) short = (await readTo(() => playPhrase(firstWordOf(r.s, r.a), 2).catch(() => {}))).cut; }
  // a friend beside him: the whole āyah he is in, how it starts, the one before, how the next begins, how far is left
  else if (name === 'whole') {
    const his = c.mine && turning() ? nextAyah(drill.queue[drill.k]) : -1, k = his > pos && his < q.W.length ? his : pos; status('Listen', k); const all = c.mine || c.all || /whole|full|entire|all of|complete(?! (?:the|this|that|my)\b)/.test(text.toLowerCase()), got = await readTo(() => (all ? playPhrase(ayahStart(k), 0, { whole: true }) : playStretch(k)).catch(() => k));
    if (got.cut) { if (!here()) return; const from = played.length && played[played.length - 1].how === 'stretch' ? ayahStart(k) + played[played.length - 1].from : ayahStart(k); hint = { pos: -1, n: 0, asks: 0 }; return carryOn(from); }
    to = pos; upto = pos; if (Number.isInteger(got.upto)) { heardOut = { pos: k, upto: got.upto, t: Date.now() }; if (got.upto >= ayahEnd(k)) heardEnd = { i: ayahEnd(k), t: Date.now() }; }
    // "read my āyah for me": he has left that one, so on to the next
    if (c.mine && setting.mine === 'on' && Number.isInteger(got.upto)) { const n = nextAyah(k); if (!short) await tailOff(); if (!here()) return; if (turning() && n < q.W.length) { busy = false; session.strikes = 0; return turnFrom(n); } if (n < q.W.length) to = upto = n; }
  }
  else if (name === 'start') { const k = ayahStart(pos); status('Listen', k); const got = await readTo(() => playPhrase(k, 2).catch(() => k)); if (got.cut) { if (here()) carryOn(k); return; } to = pos; upto = pos; }
  else if (name === 'before') { const cur = ayahStart(pos), k = cur > 0 ? ayahStart(cur - 1) : cur; status('Listen', k); const got = await readTo(() => playPhrase(k, 0, { whole: true }).catch(() => k)); if (got.cut) { if (here()) carryOn(k); return; } to = pos; upto = pos; }
  // āyah n of the sūrah he is in, read to him
  else if (name === 'read') { const s = q.surah[have ? at : pos], k = firstWordOf(s, Math.max(1, Math.min(c.ayah, index.surahs[s - 1].v))); status('Listen', k); const got = await readTo(() => playPhrase(k, 0, { whole: true }).catch(() => k)); if (got.cut) { if (here()) carryOn(k); return; } upto = got.upto; to = k; }
  // was that right? what did I get wrong?
  else if (name === 'check') { const m = [...log].reverse().find((x) => x.kind === 'mistake'), wrong = m && (/wrong|slip|mistake/i.test(text) || (Date.now() - startedAt - m.t < 60000 && pos <= m.i + 1 && q.surah[pos] === q.surah[m.i])); if (wrong) { m.told = true; await say('There was a slip in there. It was here.', [c.sure ? 'stillslip' : missedWord(m) ? 'missword' : m.heard && !m.vowel ? 'diffword' : 'slipped']); if (here()) await playPhrase(m.i, 1, { lead: 1 }).catch(() => {}); } else if (/\bwrong|slip|mistake/i.test(text)) await tell('', ['none2']); else await tell(seen.size ? 'Yes, that sounded right to me.' : 'I am ready when you are.', [seen.size ? 'right' : 'ready2']); to = pos; upto = pos; }
  else if (name === 'nextayah') { const k = q.wi[pos] <= 1 ? ayahStart(pos) : Math.min(q.W.length - 1, ayahEnd(pos) + 1); status('Next', k); const got = await readTo(() => playPhrase(k, 2).catch(() => k)); if (got.cut) { if (here()) carryOn(k); return; } upto = got.upto; to = k; }
  else if (name === 'left') { const r = ref(at), total = index.surahs[r.s - 1].v, n = Math.max(0, total - r.a); await tell(n ? `${plural(n, 'ayah', 'ayahs')} left in ${surahName(r.s)}` : `This is the last ayah of ${surahName(r.s)}`, [leftClip(n)]); }
  // "is it bihi or bihā?": the word in what he has just recited, from the reciter
  else if (name === 'which') {
    const end = Math.max(0, (trail > 0 ? trail : pos) - 1), from = ayahStart(end), l = (c.of || [''])[0].replace(/[aeiouwy]/g, '').slice(0, 2), LAT = { ب: 'b', ت: 't', ث: 't', ج: 'j', ح: 'h', خ: 'k', د: 'd', ذ: 'd', ر: 'r', ز: 'z', س: 's', ش: 's', ص: 's', ض: 'd', ط: 't', ظ: 'd', غ: 'g', ف: 'f', ق: 'q', ك: 'k', ل: 'l', م: 'm', ن: 'n', ه: 'h' };
    let k = end; for (let x = end; x >= Math.max(from, end - 14); x--) { const w = [...q.W[x]].map((y) => LAT[y] || '').join(''); if (w.startsWith(l) && w.length <= l.length + 2) { k = x; break; } }
    const a = Math.max(from, k - 2); status('Listen', k); await readTo(() => playPhrase(a, Math.min(ayahEnd(k), k + 1) - a).catch(() => {})); if (!here()) return; to = pos; upto = pos;
  }
  else if (name === 'wrong') {                       // it was wrong, not you: forget that slip and move past it
    const k = log.map((x) => x.kind).lastIndexOf('mistake'); if (k >= 0 && Date.now() - startedAt - log[k].t < 60000) { const [x] = log.splice(k, 1), r = ref(x.i); x.kind = 'overruled'; overruled.push(x); slipped.delete(r.s + ':' + r.a); memory.forgive(r.s, r.a); keepLive(); drawMarks(); if (pos <= x.i + 1) to = Math.min(q.W.length - 1, x.i + 1); } await tell('Sorry about that. Carry on.', ['sorry']);
  }
  if (!short) await tailOff(); if (!here()) return;
  settle(to, true); nudge = null; session.strikes = 0; session.resume(to, false, Math.max(upto, to)); busy = false; if (short) catchUp(); else hearLeft(); status('Listening', to === pos && q.wi[pos] > 0 ? at : to); if (to !== pos) { visit++; seenAt = movedTo = to; }
}
let heardOut = null;                                  // the last thing read to him, and how far it went
let away = false, overruled = [], turn = 0, movedTo = -1, foundAt = -1, touched = 0;                       // the screen dims itself when nobody has touched it for a while
function wakeUp() { resting = false; busy = false; session.rest(false); delete $('session').dataset.mood; if (session.pos >= 0) session.resume(session.pos, false, session.pos); status('Listening', spot()); showCmd(); }

/* ---- practice: test me, take turns, weak spots ---- */
const REASK = /\b(?:repeat|say|read|play|give me|tell me)\b.{0,24}\b(?:again|that|it|question|prompt|(?:want|need) me to)\b|\brepeat\b|\bwhat(?:'?s| was| is) (?:the )?(?:question|prompt|opening)\b|\bwhat (?:do|did) you (?:want|say|read|ask)\b|\bwhich (?:one|ayah)\b|\bwhere (?:do|should) i (?:start|read)\b|\b(?:didn'?t|did not|couldn'?t) (?:hear|catch|get) (?:that|it|you)\b/i;
const NOTHELP = /\bnot (?:the|that kind of|the kind of) help\b|\bnot what i (?:needed|wanted|asked(?: for)?|meant)\b|\bthat (?:didn'?t|doesn'?t|did not) help\b/i;
const NEXTONE = /\b(?:i(?:'?ve| have)?|i'?m) (?:just )?(?:finished|done|completed)\b|\b(?:test|ask) me (?:on )?(?:the )?next\b|\b(?:next|another|(?:a )?different|(?:an )?easier|(?:a )?harder|(?:a )?simpler) (?:ones?|place|spot|question|ayah|test|surah?|juz)\b|\b(?:that|this|it)(?:'?s| is| was) (?:too|way too|so|really) (?:hard|easy|difficult|simple)\b|\bi know (?:this|that) (?:one|ayah|bit)\b|^\W*(?:(?:ok|okay|yeah|right|alright|done|so|and|um) )*(?:next|skip(?: (?:it|this|that))?(?: one)?|move on|done|finished|pass)\W*$|\b(?:skip|move on (?:from|to))\b/i;
let lastTest = null;                                 // what he was last tested on: "I said three places" needs no surah again
const ANOTHER = /^\W*(?:(?:ok|okay|yeah|yes|right|alright|now|and|um|uh|bro|please|lets|let's|can you|can we|give me|do|try|go) )*(?:another|(?:a )?(?:different|new|fresh)|(?:the )?next (?:question|test|random)|one more|test me again)(?: (?:one|ayah|place|point|question|random|spot|surah|test|please|bro|then|now|again|from|the|somewhere|else))*\W*$/i;
let askedPartAt = 0, parting = null;                                  // "from the sūrah, or the whole juz?" has been asked
const juzOf = (i) => { let j = 30; while (j > 1 && firstWordOf(...index.juz[j - 1]) > i) j--; return j; };
const juzSpan = (j) => [firstWordOf(...index.juz[j - 1]), j < 30 ? firstWordOf(...index.juz[j]) : q.W.length];
const surahSpan = (s) => [q.surahStart[s - 1], q.surahStart[s] ?? q.W.length];
// "test me from a random point": from the sūrah he is in or from the juz, whichever he says; asked in a few words when he does not say
async function testFrom(c, my) {
  hush(); const mine = session, here = () => running && session === mine && turn === my, at = session.pos >= 0 ? spot() : trail >= 0 ? trail : movedTo, own1 = at >= 0 ? q.surah[at] : 0; let of = c.of, r = null;
  if (c.pick) return testPick(c, here);
  // a surah was named and could not be made out: which one, not "the surah or the juz"
  if (c.unclear) { busy = false; return speakThen(null, 'Which surah do you want to be tested on?', ['whichtest'], { kind: 'testwhich', test: { count: c.count, portion: c.portion } }); }
  if (c.surah) { r = surahSpan(c.surah); of = 'surah'; } else if (c.juz) { r = juzSpan(c.juz); of = 'juz'; }
  else if (of === 'surah' && own1) r = surahSpan(own1); else if (of === 'all') r = [0, q.W.length]; else if (of === 'juz') r = at >= 0 && !(at >= span[0] && at < span[1] && choice.scope === 'juz') ? juzSpan(juzOf(at)) : choice.scope === 'juz' ? rangeWords() : at >= 0 ? juzSpan(juzOf(at)) : span;
  else if (!of && !c.go && lastTest && Date.now() - lastTest.t < 300000) { r = lastTest.whole; of = lastTest.of; }      // the same as before, asked again
  else if (own1 && !c.go && Date.now() - askedPartAt < 60000) { r = surahSpan(own1); of = 'surah'; }      // asked a moment ago: not twice
  else if (own1 && !c.go) {
    askedPartAt = Date.now();
    busy = true; session.mute(); drill = null; status('Test me', at); const got = await readTo(() => speak('From the surah, or the whole juz?', ['which'])); if (!got.cut) await tailOff(); if (!here()) return;
    parting = { t: Date.now(), at, count: c.count, portion: c.portion }; busy = false; session.resume(at, false, at + 1); if (got.cut) catchUp(); showCmd('Say “the sūrah” or “the juz”', 8000);
    const p = parting; setTimeout(() => { if (parting === p && running && session === mine && !busy) { parting = null; command({ name: 'test', of: 'surah', go: true, count: p.count, portion: p.portion }); } }, 9000); return;      // no answer: the sūrah he is in
  }
  parting = null; r ||= span; const whole = r; if (c.portion) r = portionSpan(c.portion, q, ...r); else if (q.surah[r[0]] === q.surah[r[1] - 1] && q.ayah[r[1] - 1] < 3) { r = juzSpan(juzOf(r[0])); of = 'juz'; }
  if (r[0] < span[0] || r[1] > span[1]) { span = [Math.min(r[0], span[0]), Math.max(r[1], span[1])]; if (span[1] - span[0] > 40000) span = [0, q.W.length]; session.range = span; session.tri = session.pairs = null; }
  const again = drill && drill.mode === 'test' && c.go, d = drill = again ? drill : { mode: 'test', k: -1, queue: null, range: r, of, count: c.count || 0 }; lastTest = { whole, of, t: Date.now() }; titled('Test me: ' + (of === 'surah' ? surahName(q.surah[r[0]]) : of === 'all' ? 'whole Qur’an' : r[1] - r[0] < 6000 && of === 'juz' ? 'Juz ' + juzOf(r[0]) : scopeName()));
  busy = true; session.mute(); if (c.count && canSay(['in' + c.count]) && ['surah', 'juz'].includes(of)) await say(`${c.count} in ${of === 'surah' ? surahName(q.surah[r[0]]) : 'Juz ' + juzOf(r[0])}`, ['in' + c.count, of === 'surah' ? 's' + q.surah[r[0]] : 'j' + juzOf(r[0])]); else if (c.name) await say('', [again ? 'another' : of === 'surah' ? 'here_s' : of === 'juz' ? 'here_j' : 'alright']); if (!here() || drill !== d) return; busy = false; return ask();
}
// āyāt that share a run of words with another āyah and then go their own way: where one sūrah slips into another
let runs = null;
function alikeIn(lo, hi) {
  const W = q.W, key = (i) => W[i - 3] + ' ' + W[i - 2] + ' ' + W[i - 1];
  if (!runs) { runs = new Map(); for (let i = 3; i < W.length; i++) if (q.wi[i] >= 3) { const k = key(i); if (k.length < 11) continue; const l = runs.get(k); if (l) l.push(i); else runs.set(k, [i]); } }
  const out = []; for (let i = lo; i < hi; i = nextAyah(i)) {
    let best = 0; for (let w = i + 3; w <= ayahEnd(i); w++) { const l = runs.get(key(w)); if (!l || l.length < 2 || l.length > 12) continue; for (const o of l) { if ((q.surah[o] === q.surah[w] && q.ayah[o] === q.ayah[w]) || W[o] === W[w]) continue; let n = 3; while (w - n - 1 >= i && W[w - n - 1] === W[o - n - 1] && q.wi[o - n] > 0) n++; best = Math.max(best, n); } }
    if (best) out.push({ i, n: best });
  } return out;
}
const mix = (l) => { for (let k = l.length - 1; k > 0; k--) { const j = Math.floor(Math.random() * (k + 1)); [l[k], l[j]] = [l[j], l[k]]; } return l; };
// "test me on my weak spots", "test me on the āyāt that look alike"
async function testPick(c, here) {
  let spans = c.surah ? [surahSpan(c.surah)] : c.juz ? [juzSpan(c.juz)] : memory.known() ? knownSurahs(memory.known(), surahInfo()).map(surahSpan) : [span]; if (!spans.length) spans = [span];
  const inside = (i) => spans.some(([a, b]) => i >= a && i < b), many = Math.min(20, c.count || 5); let queue;
  if (c.pick === 'weak') queue = memory.weak().map((x) => firstWordOf(x.s, x.a)).filter((i) => (!c.surah && !c.juz) || inside(i)).slice(0, many * 2).map((i) => q.ayah[i] > 1 ? ayahStart(i - 1) : i);
  else queue = mix(spans.flatMap(([a, b]) => alikeIn(a, b))).sort((a, b) => (b.n > 4) - (a.n > 4)).map((x) => x.i);
  queue = mix([...new Set(queue)].slice(0, many)); busy = true; session.mute(); const back = session.pos >= 0 ? session.pos : trail;
  const got = await readTo(() => speak('', [!queue.length ? (c.pick === 'weak' ? 'noweak' : 'empty') : c.pick === 'weak' ? 'weakset' : 'alikeset'])); if (!got.cut || queue.length) await tailOff(); if (!here()) return; busy = false;
  if (!queue.length) { if (back >= 0) session.resume(back, false, back + 1); else session.resume(0, true); status('Listening', spot()); return; }
  const lo = Math.min(...queue), hi = Math.max(...queue) + 1; if (lo < span[0] || hi > span[1]) { span = [0, q.W.length]; session.range = span; session.tri = session.pairs = null; }
  drill = { mode: 'test', k: -1, queue, range: [lo, hi], of: 'all', count: queue.length }; titled(c.pick === 'weak' ? 'Test me: weak spots' : 'Test me: āyāt that look alike'); return ask();
}
// the answer to it
async function askedPart(text, e) {
  if (!parting || Date.now() - parting.t > 12000) return false; const t = text.toLowerCase(), of = /\b(?:juz|juzz|just|jus|jews|juice|part)\b/.test(t) ? 'juz' : /\b(?:sura\w*|chapter|this one|here)\b|^\W*(?:(?:from|just|only|in|um|uh|okay|yeah)\W+)*(?:the|this)?\W*(?:s[iu]r|sarah?|sora|s[iue]rr?ah?|surrey|sorrow)\W*(?:please)?\W*$/.test(t) ? 'surah' : /\b(?:quran|qur'an|koran|anywhere|everything|any)\b/.test(t) ? 'all' : ['yes', 'any', 'unsure'].includes((answerTo(text) || {}).act) || /^\W*(?:m+h*m*[- ]?h?m*|uh[- ]?huh|either|both)\W*$/i.test(text) ? 'surah' : null; if (!of || t.split(/\s+/).length > 12) return false; const p = parting;
  parting = null; session.commandResult(e.token, 'test', true); gotIt(); command({ name: 'test', of, go: true, count: p.count, portion: p.portion }, text); return true;
}
const nextAyah = (i) => Math.min(q.W.length, ayahEnd(i) + 1);
function questions(mode) {
  if (mode === 'weak') return memory.weak().slice(0, 30).map((x) => firstWordOf(x.s, x.a));
  const [lo, hi] = (drill && drill.range) || span, list = [];
  // turns: his is the one after each of these. A sūrah starts afresh with its first, and one left over at its end is read to him.
  if (mode === 'turns') { for (let i = lo; i < hi;) { list.push(i); const n = nextAyah(i), n2 = n < hi && q.surah[n] === q.surah[i] ? nextAyah(n) : n; i = n2; } return list; }
  for (let i = lo; i < hi; i = nextAyah(i)) if (nextAyah(i) < hi && q.surah[nextAyah(i)] === q.surah[i]) list.push(i);
  if (mode === 'test') { const bad = new Set(memory.weak().map((x) => firstWordOf(x.s, x.a))); for (let k = list.length - 1; k > 0; k--) { const j = Math.floor(Math.random() * (k + 1)); [list[k], list[j]] = [list[j], list[k]]; } list.sort((a, b) => (bad.has(nextAyah(b)) ? 1 : 0) - (bad.has(nextAyah(a)) ? 1 : 0) && Math.random() < 0.5 ? 1 : 0); }
  if (mode === 'test' && drill && drill.count && drill.count < list.length) { const n = drill.count, size = (hi - lo) / n, out = []; for (let k = 0; k < n; k++) { const x = list.find((i) => !out.includes(i) && i >= lo + k * size && i < lo + (k + 1) * size) ?? list.find((i) => !out.includes(i)); out.push(x); } for (let k = n - 1; k > 0; k--) { const j = Math.floor(Math.random() * (k + 1)); [out[k], out[j]] = [out[j], out[k]]; } return out; }      // spread over the whole of it
  return list;
}
// "repeat after me": the reciter reads the āyah, he recites it until it has been right three times in a row, or as many as he asked for.
// Several āyāt are learnt the way a teacher has them learnt: each one until it is solid, then all of them together.
function solidList(c) {                               // which āyāt he means
  const p = Math.max(0, session.pos >= 0 ? session.pos : span[0]), i = ayahStart(q.wi[p] === 0 && p > 0 && p !== movedTo && p !== foundAt ? p - 1 : p), s = q.surah[i], list = []; let k = i;
  if (c.portion) { const at = c.portion.surah || (c.portion.juz ? 0 : s), [a, b] = portionSpan(c.portion, q, ...(at ? surahSpan(at) : juzSpan(c.portion.juz))); for (k = a; k < b && list.length < 40; k = nextAyah(k)) list.push(k); return list; }
  if (c.next) { for (k = nextAyah(i); k < q.W.length && q.surah[k] === s && list.length < c.next; k = nextAyah(k)) list.push(k); return list.length ? list : [i]; }
  if (c.near > 1) {                                   // "these three": the ones just recited, or the ones from here on where he has only just come to the place
    if (movedTo === i && trail <= i + 2) for (; k < q.W.length && q.surah[k] === s && list.length < c.near; k = nextAyah(k)) list.push(k);
    else { list.push(i); while (list.length < c.near && list[0] > 0 && q.surah[list[0] - 1] === s) list.unshift(ayahStart(list[0] - 1)); } return list;
  }
  return [i];
}
const inDrill = (d) => { for (let k = d.i; k < d.end; k = nextAyah(k)) if (slipped.has(q.surah[k] + ':' + q.ayah[k])) return true; return false; };
async function solid(done) {
  const d = drill, mine = session, my = ++turn, here = () => running && session === mine && drill === d && turn === my; let hearIt = !done, lead = ''; busy = true; session.mute(); d.goal = 0; d.end = d.end || nextAyah(d.i);
  if (done) { if (inDrill(d)) { d.clean = 0; hearIt = !d.whole; } else d.clean++; for (let k = d.i; k < d.end; k = nextAyah(k)) slipped.delete(q.surah[k] + ':' + q.ayah[k]); }
  if (d.clean >= (d.whole ? 1 : d.need)) {
    d.clean = 0; d.n++;
    if (!d.whole && d.n < d.list.length) { d.i = d.list[d.n]; d.end = nextAyah(d.i); hearIt = true; lead = 'solidnext'; }
    else if (!d.whole && d.list.length > 1 && d.list.length < 13) { d.whole = true; d.i = d.list[0]; d.end = nextAyah(d.list[d.list.length - 1]); hearIt = false; lead = 'together'; }
    else { const to = Math.min(q.W.length - 1, d.end); drill = null; titled(scopeName()); await chime(); await say('', ['solidnow']); await tailOff(); if (running && session === mine && turn === my) { session.strikes = 0; session.resume(to, false, to); busy = false; status('Solid. Carry on', to); } return; }
  }
  if (d.fresh) { d.fresh = false; if (!lead) lead = 'getsolid'; }
  const i = d.i, count = () => d.list.length > 1 ? (d.whole ? 'All together' : `Āyah ${d.n + 1} of ${d.list.length}`) + (d.clean ? `, ${d.clean} of ${d.need}` : '') : `${d.clean} of ${d.need}, again`;
  status(hearIt ? 'Listen' : count(), i);
  if (lead) { await say('', [lead]); if (!here()) return; }
  if (hearIt) { const got = await readTo(() => playPhrase(i, 0, { whole: true }).catch(() => {})); if (!here()) return; if (got.cut) { d.goal = d.end; visit++; seenAt = i; session.strikes = 0; hint = { pos: -1, n: 0, asks: 0 }; return carryOn(i); } } else if (!lead) { if (d.need - d.clean === 1 && d.need > 2) await say('', ['oncemore']); else await gotIt(); }
  await tailOff(); if (!here()) return;
  d.goal = d.end; visit++; seenAt = i; session.strikes = 0; session.resume(i, false, i); busy = false; hint = { pos: -1, n: 0, asks: 0 }; status(d.clean || d.list.length > 1 ? count() : 'Your turn', i);
}
async function ask(done = false) {                    // the next question: play the lead-in, then listen for what follows it
  const d = drill, mine = session; if (!d || busy) return; if (d.mode === 'solid') return solid(done); const my = ++turn; busy = true; session.mute(); d.goal = 0; d.reread = false; d.cutAt = -1;
  if (!d.queue) { d.queue = questions(d.mode); d.k = -1; }
  if (done && d.mode === 'weak') { const r = ref(d.queue[d.k]), id = r.s + ':' + r.a; if (slipped.has(id)) { d.queue.splice(Math.min(d.queue.length, d.k + 3), 0, d.queue[d.k]); slipped.delete(id); } }
  if (done && d.mode === 'weak') await chime();
  // "from five different places": the last one done
  if (d.mode === 'test' && d.count && d.k >= Math.min(d.count, d.queue.length) - 1) { drill = null; titled(scopeName()); await say('That is all of them, mashallah.', ['allofthem']); await tailOff(); if (running && session === mine && turn === my) { chat.t = Date.now(); chatted(false); status('Listening', spot()); } return; }
  if (d.mode === 'test' && d.k >= d.queue.length - 1 && d.queue.length) { d.queue = questions('test'); d.k = -1; }
  d.k++; const i = d.queue[d.k]; if (!running || session !== mine) return;
  if (i === undefined && d.soft) { drill = null; titled(scopeName()); await say('', ['all']); if (running && session === mine && turn === my) { busy = false; if (d.back >= 0) await moveTo(d.back, { cue: true }); else session.resume(0, true); } return; }
  if (i === undefined) { await say(d.queue.length ? 'That is all of them.' : 'There is nothing here to practise yet.', [d.queue.length ? 'all' : 'empty']); if (running && session === mine) stop(); return; }
  let from, goal; status(d.mode === 'turns' ? 'My turn' : 'Listen', i);
  if (d.mode === 'weak') { from = i; goal = nextAyah(i); const e = i - 1, got = await readTo(() => q.wi[i] === 0 && q.ayah[i] > 1 ? playPhrase(Math.max(ayahStart(e), e - 3), 3).catch(() => {}) : say(surahName(q.surah[i]), ['s' + q.surah[i]])); if (got.cut && running && session === mine && drill === d && turn === my) { d.goal = goal; visit++; seenAt = from; hint = { pos: -1, n: 0, asks: 0 }; return carryOn(from); } }
  else if (d.mode === 'test') {                       // one āyah from the middle of nowhere. Then he goes on for as long as he likes: the next one comes when he asks for it.
    // the reciter gives only the opening words; he recites that ayah and the one after it
    from = i; goal = 0; d.at = d.far = i; d.off = 0; d.logged = log.length; d.mid = nextAyah(i); const opening = (x) => phraseFor(x, Math.min(3, Math.max(1, nextAyah(x) - x - 2))).catch(() => {}); opening(i); if (d.queue[d.k + 1] !== undefined) setTimeout(() => { if (drill === d) opening(d.queue[d.k + 1] ?? i); }, 4000); const last = d.k === Math.min(d.count, d.queue.length) - 1; let spoke = false; const praise = d.praise; d.praise = false; if (d.again) d.again = false; else if (d.wrong) { d.wrong = false; spoke = (await readTo(() => speak('Not that one. Listen again.', ['notthat']))).cut; } else if (d.count) spoke = (await readTo(() => speak('', [d.k === 0 ? 'firstone' : praise && canSay(['ahs1']) ? (last ? 'ahsL' : ['ahs1', 'ahs2', 'ahs3'][d.k % 3]) : last ? 'lastone' : d.k % 2 ? 'nextone' : 'andnext']))).cut;
    if (!running || session !== mine || drill !== d || turn !== my) return; if (d.count) { goal = nextAyah(d.mid); while (goal - i < 8 && goal < q.W.length && q.surah[goal] === q.surah[i]) goal = nextAyah(goal); }
    session.lastPlace = trail = i; const got = spoke ? { cut: true } : await readTo(() => playPhrase(i, Math.min(3, Math.max(1, d.mid - i - 2))).catch(() => {})); if (!running || session !== mine || drill !== d || turn !== my) return; showCmd(d.count ? `Place ${d.k + 1} of ${Math.min(d.count, d.queue.length)}` : 'Say “another one” for a new place', 8000);
    if (!got.cut) await tailOff(); if (!running || session !== mine || drill !== d || turn !== my) return; d.goal = goal; visit++; seenAt = i; hint = { pos: -1, n: 0, asks: 0 }; if (got.cut) return carryOn(i); session.strikes = 0; session.resume(i, false, Math.max(i + 1, got.upto ?? i)); busy = false; status('Your turn', i); return;
  }
  else {
    from = nextAyah(i); goal = nextAyah(from); d.read = false; const had = played.length;
    // no signal for the reciter: he is told, and takes this one as well, so that nothing ever stops
    if (!await canPlay(i, 5000) && running && session === mine && drill === d && turn === my) {
      const told = await readTo(() => speak('The signal is weak here, so you take this one too.', ['weaksig'])); if (!running || session !== mine || drill !== d || turn !== my) return; d.goal = from < q.W.length && q.surah[from] === q.surah[i] ? goal : from; d.read = true; visit++; seenAt = i; hint = { pos: -1, n: 0, asks: 0 };
      if (told.cut) return carryOn(i); await tailOff(); if (!running || session !== mine || drill !== d || turn !== my) return; session.strikes = 0; session.resume(i, false, i); busy = false; status('Your turn', i); prefetch(i); return;
    }
    if (!running || session !== mine || drill !== d || turn !== my) return; const got = await readTo(() => playPhrase(i, 0, { whole: true }).catch(() => {})); d.read = played.length > had; if (got.cut && running && session === mine && drill === d && turn === my && from < q.W.length) { d.goal = goal; d.cutAt = i; hint = { pos: -1, n: 0, asks: 0 }; return carryOn(from); }
    if (from >= q.W.length || from >= ((d.range || span)[1]) || q.surah[from] !== q.surah[i]) { await tailOff(); if (running && session === mine && drill === d && turn === my) { busy = false; return ask(); } return; }
  }
  await tailOff(); if (!running || session !== mine || drill !== d || turn !== my) return;
  d.goal = goal; visit++; seenAt = from; session.strikes = 0; session.resume(from, false, from); busy = false; hint = { pos: -1, n: 0, asks: 0 }; status('Your turn', from); prefetch(from);      // his, and the one the reciter has after it
}
function mediaKeys() {                                // steering-wheel and headphone buttons, where the phone passes them on
  if (!navigator.mediaSession) return; try { navigator.mediaSession.metadata = new MediaMetadata({ title: scopeName(), artist: 'Zayd · Murājaʿah' }); } catch (e) {}
  for (const [k, f] of [['nexttrack', () => command({ name: 'next' })], ['previoustrack', () => command({ name: 'ayah' }, 'repeat')], ['pause', () => command({ name: 'pause' })], ['play', () => command({ name: 'resume' })]]) try { navigator.mediaSession.setActionHandler(k, () => { if (running) f(); }); } catch (e) {}
}
function stop(aloud = false) {
  if (!running) return; hush();
  tell(true); running = false; clearInterval(ticker); clearInterval(quick); const id = recId, rec = record(); sendLog(id); const sound = ctx; closeMic(true); recId = ''; try { wake && wake.release(); } catch (e) {} wake = null; drill = null;
  { const done = new Set([...counted].map((x) => x.split('@')[0])); for (const x of log) { const r = ref(x.i), id = r.s + ':' + r.a; if (!done.has(id)) { done.add(id); memory.recited(r.s, r.a, true); } } } memory.flush();      // slips in an āyah left unfinished count too
  store.set('live', null); if (choice.mode === 'revise' && rec.end >= 0) store.set('last', { i: rec.end + 1 < q.W.length ? rec.end + 1 : 0, choice: rec.choice, at: rec.at });
  if (rec.ayat || rec.log.length) store.set('history', [rec, ...store.get('history', [])].slice(0, 40));
  showShare(); renderSummary(rec); show('sum'); $('sumh').focus({ preventScroll: true });
  // the sound stays open until the summary has been said; it used to be closed first, and the device's own voice took over
  const done = () => { if (ctx === sound && !running) ctx = null; if (ctx !== sound && sound) sound.close().catch(() => {}); };
  if (setting.recap && (rec.ayat || rec.log.length || utterances.length) && aloud !== null && !blessed) { over = null; ++turn; tailOff().then(() => say('', ['jannah'])).catch(() => {}).then(done); } else done();
}
/* ---------------- after the session ---------------- */
const texts = new Map();
async function ayahText(s, a) {
  if (!texts.has(s)) texts.set(s, fetch(`quran/${String(s).padStart(3, '0')}.json`).then((r) => r.json()).catch((e) => { texts.delete(s); throw e; }));
  return (await texts.get(s)).a[a - 1][0];
}
const hasLetter = (w) => /[\u0621-\u064A\u0671]/.test(w);
const when = (t) => new Date(t).toLocaleString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' });
// ---- the review ----
let shownRec = null, review = null;                  // the places on the page being shown, to go over by voice
async function renderSummary(rec) {
  shownRec = rec; const box = $('summary'); box.textContent = '';
  const mistakes = rec.log.filter((x) => x.kind === 'mistake').length, prompts = rec.log.filter((x) => x.kind === 'prompt').length, picked = rec.ayat || rec.log.length;
  $('sumwhen').textContent = when(rec.at); $('again').hidden = !rec.choice;
  const groups = new Map();
  for (const it of rec.log) { const r = ref(it.i); if (!groups.has(r.s)) groups.set(r.s, new Map()); const g = groups.get(r.s); if (!g.has(r.a)) g.set(r.a, []); g.get(r.a).push({ ...it, w: r.w }); }
  const count = [...groups.values()].reduce((n, g) => n + g.size, 0); $('goover').hidden = !count || !ready;
  $('goover').onclick = () => { quiet(); const list = [...groups].sort((x, y) => x[0] - y[0]).flatMap(([s, m]) => [...m.keys()].sort((x, y) => x - y).map((a) => ({ s, a }))); if (rec.choice) Object.assign(choice, rec.choice, { mode: 'revise' }); update(); start(-2).then(() => { if (running) { review = list; command({ name: 'mistakes' }, 'go over them'); } }); };
  $('sumlede').textContent = !picked ? 'No recitation was picked up this time.' : count ? `${plural(count, 'āyah', 'āyāt')} to go over${rec.scope ? ' from ' + (rec.scope === 'Whole Qur’an' ? 'the whole Qur’an' : rec.scope) : ''}.` : rec.scope || '';
  const stats = $('stats'); stats.textContent = ''; stats.hidden = !picked;
  for (const [k, v] of [['Time', clock(rec.secs ?? rec.mins * 60)], ['Āyāt recited', rec.ayat ?? '–'], ['Corrections', mistakes], ['Prompts', prompts]]) { const d = el('div'); d.append(el('dt', '', k), el('dd', '', String(v))); stats.append(d); }
  if (!count) { const c = el('div', 'rv-clear'); c.append(el('strong', '', picked ? 'Mā shāʾ Allāh, no slips' : 'Nothing was heard'), picked ? 'Nothing to go over from this session.' : 'Hold the phone or laptop a little closer, and start with a full āyah.'); box.append(c); return; }
  let n = 0;
  for (const [s, ayat] of [...groups].sort((x, y) => x[0] - y[0])) {
    const g = el('section', 'rv-group'), h = el('h2', '', surahName(s)), cards = el('div', 'rv-cards'); h.append(el('span', '', plural(ayat.size, 'āyah', 'āyāt'))); g.append(h, cards); box.append(g);
    for (const [a, list] of [...ayat].sort((x, y) => x[0] - y[0])) {
      const card = el('article', 'rv-ayah'), top = el('header'); card.style.setProperty('--i', Math.min(n++, 12));
      const m = list.filter((x) => x.kind === 'mistake').length, p = list.length - m;
      top.append(el('span', '', `${s}:${a}`), el('span', '', [m && (m > 1 ? `Corrected ${m} times` : 'Corrected'), p && (p > 1 ? `Prompted ${p} times` : 'Prompted')].filter(Boolean).join(' · ')));
      const t = el('p'); t.dir = 'rtl'; t.lang = 'ar'; const hear = el('button', 'rv-hear', 'Hear it'); hear.type = 'button'; hear.onclick = () => listen(hear, rec.choice ? rec.choice.reciter : choice.reciter, s, a);
      const foot = el('footer'); foot.append(hear); const mix = list.find((x) => x.mix >= 0); if (mix) foot.append(el('span', '', `Similar to ${place(mix.mix)}`));
      card.append(top, t, foot); cards.append(card);
      ayahText(s, a).then((text) => { let k = 0; for (const tok of text.split(' ')) { const hit = hasLetter(tok) ? list.find((x) => x.w === k) : null; if (hasLetter(tok)) k++; if (hit) t.append(el('mark', list.some((x) => x.w === hit.w && x.kind === 'mistake') ? 'mistake' : 'prompt', tok), ' '); else t.append(tok + ' '); } }).catch(() => {});
    }
  }
}
// one āyah in the reciter's own recording, outside a session
let player = null, playerBtn = null;
function quiet() { if (player) player.pause(); if (playerBtn) playerBtn.classList.remove('on'); playerBtn = null; }
let pressedAt = 0;
async function listen(btn, rec, s, a) {
  const same = playerBtn === btn, twice = same && performance.now() - pressedAt < 500; if (twice) return; pressedAt = performance.now(); quiet(); if (same) return;      // a double tap is one tap
  playerBtn = btn; btn.classList.add('on'); player = player || Object.assign(new Audio(), { crossOrigin: 'anonymous' }); player.onended = quiet; player.onerror = quiet;
  if (SURAHFILES[rec]) try { const was = choice.reciter; choice.reciter = rec; const m = surahTimings(s); choice.reciter = was; const u = URL.createObjectURL(await (await sound((await m).get(a).url)).blob()); if (playerBtn !== btn) return; player.src = u; return await player.play(); } catch (e) { if (playerBtn === btn) quiet(); return; }
  try { const r = await fetch(`https://api.quran.com/api/v4/recitations/${rec}/by_ayah/${s}:${a}`).then((x) => x.json()), u = r.audio_files[0].url; if (playerBtn !== btn) return; player.src = u.startsWith('//') ? 'https:' + u : u.startsWith('http') ? u : 'https://verses.quran.com/' + u; await player.play(); } catch (e) { if (playerBtn === btn) quiet(); }
}
function renderHistory() {
  const list = store.get('history', []), box = $('history'); box.textContent = ''; $('past').hidden = !list.length;
  const row = (h) => {
    const b = el('button', 'rv-past'), m = h.log.filter((x) => x.kind === 'mistake').length; b.type = 'button';
    b.append(el('strong', '', joined(h.scope || (h.log[0] ? place(h.log[0].i) : 'Revision'))), el('span', '', when(h.at)), el('span', '', `${Math.max(1, h.mins)} min · ${m ? plural(m, 'correction', 'corrections') : 'no slips'}`));
    b.onclick = () => { renderSummary(h); show('sum'); }; box.append(b);
  };
  list.slice(0, 5).forEach(row);
  if (list.length > 5) { const b = el('button', 'rv-text', `Show all ${list.length}`); b.type = 'button'; b.onclick = () => { b.remove(); list.slice(5).forEach(row); }; box.append(b); }
}

/* ---------------- your Qur'an, the daily plan and quick starts ---------------- */
const partKeys = new Map();
function ayahKeys(juz, part) {
  const id = juz + part; if (!partKeys.has(id)) { const [a, b] = rangeWords({ scope: 'juz', juz, part }), l = []; for (let i = a; i < b; i = Math.min(b, ayahEnd(i) + 1)) l.push(q.surah[i] + ':' + q.ayah[i]); partKeys.set(id, l); } return partKeys.get(id);
}
function due() {                                      // today's portions: never or longest ago first
  const p = memory.plan(), list = []; if (!p.juz.length) return [];
  for (const j of p.juz) for (const part of ['first', 'second']) { const s = memory.standing(ayahKeys(j, part)); list.push({ j, part, done: s.share >= 0.85 && s.days === 0, age: s.days === null ? 999 : s.days, slips: s.slips }); }
  const done = list.filter((x) => x.done), rest = list.filter((x) => !x.done).sort((a, b) => b.age - a.age || a.j - b.j || (a.part === 'first' ? -1 : 1));
  return [...done.slice(0, p.pace), ...rest.slice(0, Math.max(0, p.pace - done.length))].sort((a, b) => a.j - b.j || (a.part === 'first' ? -1 : 1));
}
function tile(title, sub, act, go) { const b = el('button', 'rv-tile'); b.type = 'button'; const t = el('div'); t.append(el('strong', '', title), el('span', '', sub)); b.append(t, el('em', '', act)); b.onclick = go; return b; }
const begin = (x, from = -1) => { Object.assign(choice, x); update(); if (ready || early()) start(from); else window.scrollTo({ top: 0, behavior: 'smooth' }); };
function renderHome() {
  const box = $('tiles'); box.textContent = '';
  const last = store.get('last', null), weak = memory.weak(), plan = due();
  if (last && last.i > 0 && Date.now() - last.at < 14 * 86400000) box.append(tile('Where you left off', [place(pickUp(last.i)), ...(scopeName(last.choice) === surahName(q.surah[pickUp(last.i)]) ? [] : [scopeName(last.choice)])].join(', '), 'Carry on', () => begin({ ...last.choice, mode: 'revise' }, pickUp(last.i))));
  if (weak.length) box.append(tile('Weak spots', `${plural(weak.length, 'āyah', 'āyāt')} to strengthen, starting with ${surahName(weak[0].s)} ${weak[0].a}`, 'Practise', () => { const keep = choice.mode; choice.mode = 'weak'; start(); choice.mode = 'weak'; start.back = keep; }));
  for (const x of plan) box.append(x.done ? Object.assign(tile(`Juz ${x.j}, ${x.part} half`, 'Done today, al-ḥamdu lillāh', 'Done', () => {}), { disabled: true }) : tile(`Juz ${x.j}, ${x.part} half`, x.age === 999 ? 'Due today' : `Due today, last revised ${plural(x.age, 'day', 'days')} ago`, 'Start', () => begin({ scope: 'juz', juz: x.j, part: x.part, mode: 'revise' })));
  const known = memory.known();
  if (!plan.length && known && (known.juz || []).length) { const old = known.juz.map((j) => ({ j, days: memory.standing(ayahKeys(j, 'whole')).days ?? 999 })).sort((x, y) => y.days - x.days)[0]; if (old.days > 0) box.append(tile(`Juz ${old.j}`, old.days === 999 ? 'Not revised here yet' : `Last revised ${plural(old.days, 'day', 'days')} ago, the longest of your juz`, 'Start', () => begin({ scope: 'juz', juz: old.j, part: 'whole', mode: 'revise' }))); }
  if (known || memory.recent(60).ayat > 30) box.append(tile('Āyāt that look alike', 'Five places where one āyah slips into another', 'Test me', () => { start.then = { name: 'test', pick: 'alike', go: true }; const keep = choice.mode; choice.mode = 'revise'; Promise.resolve(start()).finally(() => { choice.mode = keep; }); }));
  { const w = memory.recent(7), n = $('weekline'); n.hidden = !w.ayat; n.textContent = w.ayat ? `This week: ${plural(w.ayat, 'āyah', 'āyāt')} recited, ${w.slips ? w.slips + ' to strengthen' : 'none to strengthen'}.` : ''; }
  box.hidden = !box.children.length;
  const map = $('juzmap'); map.textContent = ''; for (let j = 1; j <= 30; j++) { const s = memory.standing(ayahKeys(j, 'whole')), b = el('button', s.share > 0.02 ? (s.state === 'new' ? 'some' : s.state) : '', String(j)); b.type = 'button'; b.style.setProperty('--f', s.share.toFixed(2)); b.setAttribute('aria-label', `Juz ${j}, ${s.share > 0.02 ? Math.round(s.share * 100) + '% revised' + (s.slips ? ', ' + plural(s.slips, 'slip', 'slips') : '') : 'not revised yet'}`); b.onclick = () => { choice.scope = 'juz'; choice.juz = j; choice.part = 'whole'; update(); $('scope').scrollIntoView({ behavior: 'smooth', block: 'center' }); }; map.append(b); }
  const pj = $('planjuz'); pj.textContent = ''; for (let j = 1; j <= 30; j++) { const b = el('button', '', String(j)), on = memory.plan().juz.includes(j); b.type = 'button'; b.setAttribute('aria-pressed', String(on)); b.setAttribute('aria-label', 'Juz ' + j); b.onclick = () => { const p = memory.plan(); p.juz = on ? p.juz.filter((x) => x !== j) : [...p.juz, j].sort((a, c) => a - c); memory.setPlan(p); renderHome(); $('planjuz').children[j - 1].focus(); }; pj.append(b); }
}
const WORDS = [['Zayd, …', 'its name: say it first and it knows you mean it, not the car'], ['What’s next · I’m stuck · You start', 'a few words to get you going, then more if you ask again'], ['What’s the whole āyah · How does it start', 'the āyah you are in, read to you'], ['What came before · What’s the next āyah', 'the āyah before, or how the next one begins'], ['Say that again · Go back one āyah', 'once more, or from the āyah before'], ['Was that right · I said it right', 'whether it heard a slip, or taking back a wrong correction'], ['Where am I · How many left · How am I doing', 'told aloud'], ['How long is al-Wāqiʿah · What comes after Yā Sīn', 'told aloud, and the reading goes on'], ['Read me al-Mulk · I want to listen first', 'āyah by āyah, until you recite or say stop'], ['Your turn · Read my āyah for me · Is that the whole āyah', 'when you take turns: hand over, leave yours to the reciter, or check'], ['Skip this āyah · Go forward two āyāt', 'on from there without reciting it'], ['Go to al-Wāqiʿah · From āyah twenty · Juz thirty · Next page', 'jump anywhere'], ['Next sūrah · Next juz · Restart the sūrah', 'move around'], ['Show the text · Hide the text', 'the āyah on the screen, or not'], ['Carry on from last time', 'where your last session stopped'], ['You’ve gone to the wrong sūrah', 'back to where you were'], ['Test me from a random point · Another one', 'from the sūrah, the juz or the whole Qur’an'], ['Go over my mistakes · What do I keep getting wrong', 'your slips, one at a time or just named'], ['Take turns · Repeat after me · Stop testing me', 'practise in other ways, or go back to reciting'], ['Help me memorise āyah five · Drill these three · Do this āyah five times', 'repeated with you until it is solid'], ['Let me finish the āyah first', 'a slip is told at the end of the āyah'], ['Just listen · Correct me again', 'notes your slips and says nothing until you ask'], ['Only correct the big ones · Be stricter · Give me the word straight away · No beep · Beep again', 'how you are corrected'], ['Change the reciter · Slower · Louder', 'how you are read to'], ['You pick something', 'suggests a juz that is due'], ['Finish the session', 'ends it, with a short summary']];
function renderWords() {
  const box = $('words'); box.textContent = ''; for (const [a, b] of WORDS) { const d = el('div'); d.append(el('dt', '', joined(a)), el('dd', '', b)); box.append(d); }
  const c = $('cmds'); c.textContent = ''; const mine = store.get('phrases', {}), row = el('label', 'rv-cmd'), inp = el('input'); inp.type = 'text'; inp.placeholder = 'yalla, prompt me'; inp.value = (mine.next || []).join(', ');
  inp.onchange = () => { store.set('phrases', { next: inp.value.toLowerCase().split(',').map((x) => x.replace(/[^a-z ]/g, '').trim()).filter(Boolean) }); }; row.append(el('span', '', 'Your own words for “next”'), inp); c.append(row);
}

/* ---------------- corrections with no signal ---------------- */
let saving = null; const saveKey = () => choice.reciter + ':' + rangeWords().join('-');
function showSaved() {
  if (saving) return; const done = store.get('saved', []).includes(saveKey());
  $('savebtn').textContent = done ? 'Remove saved' : 'Save for offline'; $('savenote').textContent = done ? `${scopeName()} is saved on this device, recited by ${RECITERS.find(([id]) => id === choice.reciter)[1]}, from ${SURAHFILES[choice.reciter] ? 'mp3quran.net' : 'the Quran Foundation'}. Corrections play with no signal.` : 'Save this selection and corrections play even with no signal.';
}
const SHELF = 'zayd-saved-v1';                  // recitation kept because the person asked for it
async function removeSaved() { await caches.delete(SHELF).catch(() => {}); store.set('saved', []); showSaved(); }
(async () => { try { if (await caches.has('ayah-revise-audio-v1')) { if (store.get('saved', []).length) { const a = await caches.open('ayah-revise-audio-v1'), b = await caches.open(SHELF); for (const q of await a.keys()) { const r = await a.match(q); if (r) await b.put(q, r); } } await caches.delete('ayah-revise-audio-v1'); } } catch (e) {} })();
async function saveOffline() {
  if (store.get('saved', []).includes(saveKey()) && !saving) return removeSaved();
  if (saving) { saving.stop = true; return; }
  saveChoices(); const key = saveKey(), [lo, hi] = rangeSurahs(), [w0, w1] = rangeWords(), rec = choice.reciter, job = saving = { stop: false };
  changedAt = performance.now(); $('savebtn').textContent = 'Stop saving'; $('savenote').textContent = 'Saving…'; saveRest();
  const urls = []; let failed = 0, done = 0;
  try {
    const shelf = await caches.open(SHELF);
    for (let s = lo; s <= hi && !job.stop; s++) { const m = await surahTimings(s); await cutsFor(rec, s); if (!SURAHFILES[rec]) urls.push(`https://api.quran.com/api/v4/recitations/${rec}/by_chapter/${s}?fields=segments&per_page=300`); for (const [a, x] of m) { const g = firstWordOf(s, a); if (g >= w0 && g < w1) urls.push(x.url); } }
    for (let g = w0; g < w1; g++) { const r = ref(g); urls.push(...wordAudioUrls(r.s, r.a, r.w, r.w)); }
    const one = async () => { while (urls.length && !job.stop) { const u = urls.shift(); try { if (!await shelf.match(shelfKey(u))) { const r = await sound(u); if (!r.ok) throw 0; await shelf.put(shelfKey(u), r); } } catch (e) { failed++; } if (++done % 8 === 0) $('savenote').textContent = `Saving… ${Math.floor(100 * done / (done + urls.length))}%`; } };
    await Promise.all(Array.from({ length: 8 }, one));
  } catch (e) { failed++; }
  saving = null; $('savebtn').textContent = 'Save for offline';
  if (!job.stop && failed <= done * 0.002) store.set('saved', [...store.get('saved', []), key]);
  showSaved();
  if (job.stop) $('savenote').textContent = 'Stopped. What was saved stays saved.'; else if (failed > done * 0.002) $('savenote').textContent = 'Some of it did not save. Try again on Wi-Fi; it carries on from here.';
}

/* ---------------- pickers ---------------- */
const openSheet = (d) => { d.classList.remove('closing'); d.showModal(); };
function closeSheet(d) { if (!d.open || d.classList.contains('closing')) return; quiet(); d.classList.add('closing'); setTimeout(() => { d.close(); d.classList.remove('closing'); }, 180); }
for (const d of [$('sheet'), $('hello'), $('asksheet')]) { d.addEventListener('click', (e) => { if (e.target === d) closeSheet(d); }); d.addEventListener('cancel', (e) => { e.preventDefault(); closeSheet(d); }); }
$('sheetx').onclick = () => closeSheet($('sheet'));
const bare = (t) => t.normalize('NFD').replace(/[\u0300-\u036fʿʾ'’\- ]/g, '').toLowerCase();
const whole = (t) => t.replace(/-/g, '\u2011');         // "al-Husary" is not broken at its hyphen
function option(label, selected, pick, lead, ar) {
  const row = el('div', 'rv-opt' + (selected ? ' sel' : '')), b = el('button'); b.type = 'button'; if (selected) b.setAttribute('aria-current', 'true');
  if (lead) b.append(el('span', '', String(lead))); b.append(el('span', '', whole(label))); if (ar) { const st = memory.standing(Array.from({ length: index.surahs[lead - 1].v }, (_, k) => lead + ':' + (k + 1))); if (st.share >= 0.5) { const d = el('i', 'rv-dot ' + st.state); d.title = { strong: 'Strong', shaky: 'Shaky', due: 'Due again' }[st.state]; b.append(d, el('span', 'rv-hide', d.title)); } const x = el('bdi', '', ar); x.lang = 'ar'; b.append(x); }
  b.onclick = () => { pick(); update(); closeSheet($('sheet')); }; row.append(b); return row;
}
function sheet(title, search, rows) {
  $('fromayah').hidden = true; $('sheeth').textContent = title; $('find').hidden = !search; $('find').value = ''; $('findnone').hidden = true; $('sheet').classList.toggle('searching', search); const list = $('sheetlist'); list.textContent = ''; list.append(...rows);
  openSheet($('sheet')); if (!matchMedia('(pointer: coarse)').matches && search) $('find').focus();
  const sel = list.querySelector('.sel'); if (sel) list.scrollTop = sel.offsetTop - list.offsetTop - 120;
}
$('find').oninput = () => { const t = bare($('find').value); let n = 0; $('sheetlist').querySelectorAll('.rv-opt').forEach((r) => { r.hidden = !!t && !r.dataset.key.includes(t); n += !r.hidden; }); $('findnone').hidden = n > 0; $('sheetlist').scrollTop = 0; };
function pickSurah(which) {
  sheet(which === 'from' ? 'From sūrah' : 'To sūrah', true, index.surahs.map((s) => {
    const r = option(s.en, choice[which] === s.n, () => { choice[which] = s.n; if (choice.from > choice.to) choice[which === 'from' ? 'to' : 'from'] = s.n; }, s.n, s.ar); r.dataset.key = s.n + bare(s.en) + s.ar; return r;
  }));
}
$('from').onclick = () => pickSurah('from'); $('to').onclick = () => pickSurah('to');
$('reciter').onclick = () => sheet('Corrected by', false, RECITERS.map(([id, name]) => {
  const r = option(name, choice.reciter === id, () => { choice.reciter = id; }), b = el('button', 'rv-hear', 'Listen'); b.type = 'button'; b.setAttribute('aria-label', 'Listen to ' + name); b.onclick = () => listen(b, id, 112, 1); r.append(b); return r;
}));
// radio groups: arrow keys move, the highlight slides
function radios(box, key, cast = (v) => v, on = choice, after = update) {
  const all = [...box.querySelectorAll('button')];
  all.forEach((b, k) => {
    b.onclick = () => { on[key] = cast(b.dataset.v); after(); };
    b.onkeydown = (e) => { const d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]; if (!d) return; e.preventDefault(); const n = all[(k + d + all.length) % all.length]; n.focus(); n.click(); };
  });
  // very large text: the choices stack rather than run into each other
  const fit = () => { if (!box.offsetWidth) return; box.classList.remove('tall'); box.classList.toggle('tall', all.some((b) => b.scrollWidth > b.clientWidth + 1)); };
  const paint = () => { fit(); const cur = all.find((b) => cast(b.dataset.v) === on[key]) || all[0]; for (const b of all) { b.setAttribute('aria-checked', String(b === cur)); b.tabIndex = b === cur ? 0 : -1; } const i = box.querySelector('i'); if (i && cur.offsetWidth) { i.style.setProperty('--x', cur.offsetLeft - 4 + 'px'); i.style.setProperty('--w', cur.offsetWidth + 'px'); } };
  if (window.ResizeObserver) { let w = 0, f = 0; new ResizeObserver(() => { const t = parseFloat(getComputedStyle(all[0]).fontSize); if (box.offsetWidth === w && t === f) return; w = box.offsetWidth; f = t; requestAnimationFrame(paint); }).observe(all[0].parentNode.closest('.rv-view') || box); }
  return paint;
}
// during a session: another sūrah, or another āyah of this one, without stopping
function switcher() {
  const here = spot() >= 0 ? spot() : span[0], s = q.surah[here];
  sheet('Go to', true, index.surahs.map((x) => { const r = option(x.en, x.n === s, () => {}, x.n, x.ar); r.dataset.key = x.n + bare(x.en) + x.ar; r.firstChild.onclick = () => { closeSheet($('sheet')); moveTo(q.surahStart[x.n - 1]); }; return r; }));
  const n = index.surahs[s - 1].v, a = q.ayah[here]; $('fromayah').hidden = false; $('ayahno').max = n; $('ayahno').value = a; $('ayahout').textContent = `${a} of ${n}`; $('ayahno').oninput = () => { $('ayahout').textContent = `${$('ayahno').value} of ${n}`; };
  $('gohere').onclick = () => { closeSheet($('sheet')); moveTo(firstWordOf(s, +$('ayahno').value)); }; $('sheeth').textContent = surahName(s);
}
for (let k = 1; k <= 30; k++) { const b = el('button'); b.type = 'button'; b.setAttribute('role', 'radio'); b.setAttribute('aria-label', 'Juz ' + k); b.dataset.v = k; b.append(el('span', 'j', 'Juz ' + k), el('i'), el('span', 's')); $('juzgrid').append(b); }
/* the juz wheel: it rolls up and down along its line and settles on one */
const wheel = (() => {
  const box = $('juzgrid'), rows = [...box.children]; let H = 44, raf = 0, rest = 0, aim = 0, drag = null, shown = 0;
  const paint = () => { raf = 0; const at = box.scrollTop / H; rows.forEach((b, k) => { const d = Math.min(3, Math.abs(k - at)); b.style.setProperty('--d', d.toFixed(3)); }); const n = Math.min(30, Math.max(1, Math.round(at) + 1)); if (n !== shown) { rows[shown - 1] && rows[shown - 1].classList.remove('on'); rows[n - 1].classList.add('on'); shown = n; } };
  const settle = () => { if (drag) return; const n = Math.min(30, Math.max(1, Math.round(box.scrollTop / H) + 1)); if (aim && n !== aim) return; aim = 0; if (n !== choice.juz) { choice.juz = n; update(); } };
  box.addEventListener('scroll', () => { if (!raf) raf = requestAnimationFrame(paint); clearTimeout(rest); rest = setTimeout(() => { aim = 0; settle(); }, 130); }, { passive: true });
  // a mouse can take hold of it and pull
  box.addEventListener('pointerdown', (e) => { if (e.pointerType !== 'mouse' || e.button) return; drag = { y: e.clientY, top: box.scrollTop, moved: false, v: 0, last: e.clientY }; });
  addEventListener('pointermove', (e) => { if (!drag) return; const d = drag.y - e.clientY; if (!drag.moved && Math.abs(d) < 5) return; drag.moved = true; box.classList.add('held'); drag.v = drag.last - e.clientY; drag.last = e.clientY; box.scrollTop = drag.top + d; });
  addEventListener('pointerup', () => { if (!drag) return; const m = drag; drag = null; if (!m.moved) return; const n = Math.min(30, Math.max(1, Math.round((box.scrollTop + m.v * 7) / H) + 1)); addEventListener('click', (e) => { e.stopPropagation(); e.preventDefault(); }, { capture: true, once: true }); setTimeout(() => { box.classList.remove('held'); to(n, true); }, 0); });
  const to = (n, smooth) => { if (!box.offsetHeight) return; H = rows[0].offsetHeight || H; const y = (n - 1) * H; if (Math.abs(box.scrollTop - y) < 1) { paint(); if (n !== choice.juz) { choice.juz = n; update(); } return; } aim = n; box.scrollTo({ top: y, behavior: smooth && !matchMedia('(prefers-reduced-motion: reduce)').matches ? 'smooth' : 'instant' }); };
  let placed = false;
  return { show() { if (!box.offsetHeight) { placed = false; return; } to(choice.juz, placed); placed = true; paint(); }, name() { rows.forEach((b, k) => { const [s, a] = index.juz[k]; b.lastChild.textContent = surahName(s) + (a > 1 ? ' ' + a : ''); b.setAttribute('aria-label', `Juz ${k + 1}, from ${surahName(s)} āyah ${a}`); }); } };
})();
const NOTES = { revise: '', test: 'It reads an āyah from your selection. You carry on for as long as you like. Say “another one” for a new place.', turns: 'It reads one āyah, you recite the next.' };
if (!(choice.mode in NOTES)) choice.mode = 'revise'; if (!['juz', 'surahs', 'all'].includes(choice.scope)) choice.scope = 'juz';
const keepSetting = () => { for (const k of ['level', 'tone', 'fix', 'give', 'mine', 'quiet']) store.set(k, setting[k]); groups.forEach((f) => f()); };
const pace = { get v() { return memory.plan().pace; }, set v(n) { memory.setPlan({ ...memory.plan(), pace: n }); } };
const groups = [radios($('scope'), 'scope'), radios($('juzgrid'), 'juz', Number), radios($('part'), 'part'), radios($('mode'), 'mode'), radios($('level'), 'level', undefined, setting, keepSetting), radios($('tone'), 'tone', undefined, setting, keepSetting), ...['fix', 'give', 'mine', 'quiet'].map((k) => radios($(k), k, undefined, setting, keepSetting)), radios($('pace'), 'v', Number, pace, () => { groups.forEach((f) => f()); renderHome(); })];
function update() {
  $('pane-juz').hidden = choice.scope !== 'juz'; $('pane-surahs').hidden = choice.scope !== 'surahs'; groups.forEach((f) => f()); wheel.show();
  $('reciter').querySelector('strong').textContent = joined(RECITERS.find(([id]) => id === choice.reciter)[1]); $('modenote').textContent = NOTES[choice.mode] || ''; $('modenote').hidden = !NOTES[choice.mode];
  if (!index) return;
  $('from').querySelector('strong').textContent = surahName(choice.from); $('to').querySelector('strong').textContent = surahName(choice.to);
  const [a, b] = rangeWords(); $('range').textContent = choice.scope === 'all' ? 'Start anywhere. It finds your place.' : `${place(a)} to ${place(b - 1)}`;
  if (choice.mode !== 'weak') saveChoices(); showSaved();
}

/* ---------------- wiring ---------------- */
$('askyes').onclick = $('askno').onclick = (e) => { store.set('share', e.currentTarget.id === 'askyes' ? 'yes' : 'no'); showShare(); $('asksheet').close(); start(); };
const asked = () => { if (!ASKS || owner || store.get('share', null) !== null) return false; openSheet($('asksheet')); return true; };
$('start').onclick = () => { if (!store.get('hello', false)) { store.set('hello', true); openSheet($('hello')); return; } if (!asked()) start(); };
$('hellook').onclick = () => { $('hello').close(); if (!asked()) start(); };
const home = () => { quiet(); micTip(); if (choice.mode === 'weak') choice.mode = start.back || 'revise'; showShare(); renderHistory(); renderHome(); show('home'); update(); };
$('stop').onclick = (e) => { e.stopPropagation(); stop(); };
$('session').addEventListener('pointerdown', () => { touched = Date.now(); $('session').classList.remove('dim'); });
let helpedAt = -1e9;                                   // the second tap of a double tap does not stop the words the first one asked for
$('session').addEventListener('click', (e) => {
  if (!running || e.target.closest('.rv-bar, #textbtn')) return; if (needTap) { needTap = false; reopenMic(); return; } if (resting) { wakeUp(); return; }
  if (busy) { if (performance.now() - helpedAt > 700) hush(); return; } if (session) { helpedAt = performance.now(); command({ name: 'next' }); }
});
// at a desk the space bar does what a tap does on a phone
document.addEventListener('keydown', (e) => { if (e.code !== 'Space' || e.repeat || !running || e.ctrlKey || e.metaKey || e.altKey || document.querySelector('dialog[open]') || (e.target.closest && e.target.closest('button, a, input, summary') && e.target.offsetParent)) return; e.preventDefault(); touched = Date.now(); $('session').classList.remove('dim'); $('session').click(); });
$('barbtn').onclick = () => { if (Date.now() - scrubbed > 400) switcher(); };
let scrubbed = 0;                                      // drag along the bar to another āyah of this sūrah
$('barbtn').addEventListener('pointerdown', (e) => {
  if (!session || spot() < 0) return; const b = $('barbtn'), box = b.querySelector('.rv-track').getBoundingClientRect(), s = q.surah[spot()], a = q.surahStart[s - 1], n = q.surahStart[s] - a, x0 = e.clientX; let to = -1;
  const move = (m) => { if (to < 0 && Math.abs(m.clientX - x0) < 14) return; const f = Math.min(0.9999, Math.max(0, (m.clientX - box.left) / box.width)); to = ayahStart(a + Math.floor(f * n)); $('bar').classList.add('drag'); $('bar').style.setProperty('--p', f.toFixed(4)); $('barleft').textContent = 'āyah ' + q.ayah[to]; };
  const end = (m) => { b.removeEventListener('pointermove', move); b.removeEventListener('pointerup', end); b.removeEventListener('pointercancel', end); $('bar').classList.remove('drag'); if (to >= 0) { scrubbed = Date.now(); if (m.type === 'pointerup') moveTo(to); else along(spot()); } };
  try { b.setPointerCapture(e.pointerId); } catch (x) {} b.addEventListener('pointermove', move); b.addEventListener('pointerup', end); b.addEventListener('pointercancel', end);
}); let steppedAt = -1e9; const step = (name) => { const now = performance.now(); if (now - steppedAt < 700) return; steppedAt = now; command({ name }); };      // a double tap is one sūrah, not two
$('prev').onclick = () => step('prevsurah'); $('nextbtn').onclick = () => step('nextsurah');
function showing(on) { setting.text = on; store.set('text', setting.text); $('textbtn').setAttribute('aria-pressed', String(setting.text)); if (session && session.pos >= 0) { const r = ref(spot()); showText(r.s, r.a); } else $('text').hidden = true; }
$('textbtn').onclick = () => showing(!setting.text);
$('savebtn').onclick = saveOffline; $('done').onclick = home;
$('again').onclick = () => { quiet(); const weak = choice.mode === 'weak'; if (shownRec && shownRec.choice && !weak) Object.assign(choice, shownRec.choice); renderHistory(); update(); if (ready) start().then(() => { if (!running) home(); }); else home(); };
$('recap').onclick = () => { setting.recap = !setting.recap; store.set('recap', setting.recap); $('recap').setAttribute('aria-checked', String(setting.recap)); }; $('recap').setAttribute('aria-checked', String(setting.recap));


document.querySelector('.rv-more').addEventListener('toggle', () => groups.forEach((f) => f()));
if ('serviceWorker' in navigator) {
  // a forced refresh leaves the page on one processor core: open it again, once, before anything has begun
  const last = +(sessionStorage.getItem('rv.again') || 0);
  if (window.parent === window && !self.crossOriginIsolated && /Macintosh|Windows NT|X11/.test(navigator.userAgent) && !(navigator.maxTouchPoints > 1) && store.get('threads', 0) !== 1 && Date.now() - last > 60000)
    navigator.serviceWorker.getRegistration('./').then((r) => { if (r && r.active && !running && !start.busy) { sessionStorage.setItem('rv.again', String(Date.now())); location.reload(); } }).catch(() => {});
  navigator.serviceWorker.register('sw.js', { scope: './' }).catch(() => {});
}
if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
addEventListener('pagehide', () => { if (!running) freeMic(); else keepLive(); });
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden' && !running) freeMic(); memory.flush(); if (running && document.visibilityState === 'visible') { keepAwake(); lastSamples = Math.max(lastSamples, Date.now() - 2000); } });
addEventListener('resize', () => groups.forEach((f) => f())); if (window.ResizeObserver) { const seen1 = new ResizeObserver(() => groups.forEach((f) => f())); document.querySelectorAll('.rv-seg button').forEach((b) => seen1.observe(b)); }      // a letter form that arrives late changes the widths too


const unfinished = store.get('live', null);            // a session the page was closed on
if (unfinished) { if (unfinished.ayat || unfinished.log.length) { store.set('history', [unfinished, ...store.get('history', [])].slice(0, 40)); if (unfinished.end > 0 && unfinished.choice && unfinished.choice.mode === 'revise') store.set('last', { i: unfinished.end + 1, choice: unfinished.choice, at: unfinished.at }); } store.set('live', null); }
const canRun = (window.AudioContext || window.webkitAudioContext) && navigator.mediaDevices && typeof WebAssembly === 'object' && window.Worker;
if (!canRun) {                                       // often not an old phone at all, but a page opened inside another app
  const inside = /Instagram|FBAN|FBAV|Snapchat|musical_ly|TikTok|Line\/|MicroMessenger|; wv\)/i.test(navigator.userAgent), where = iOS ? 'Safari' : 'Chrome';
  $('startlabel').textContent = inside ? `Open in ${where}` : 'This browser is too old'; $('note').textContent = inside ? `This app does not let pages use the microphone. Open its menu and choose to open the page in ${where}.` : 'Update your phone or open this page in a newer browser.';
}
new IntersectionObserver((l) => document.body.classList.toggle('rv-choosing', l[l.length - 1].isIntersecting)).observe(document.querySelector('.rv-card')); document.body.classList.add('rv-choosing');
{ const end = document.querySelector('footer'); if (end) new IntersectionObserver((l) => document.body.classList.toggle('rv-end', l[l.length - 1].isIntersecting), { rootMargin: '0px 0px -90px 0px' }).observe(end); }
update(); renderWords(); showShare(); micTip();
const firstLoad = () => loadData().then(() => { if (canRun && early()) { $('startlabel').textContent = 'Start'; $('start').disabled = false; } update(); renderHistory(); renderHome(); if (!canRun) return; ensureWorker(); ensureEnglish(); }).catch(() => { $('startlabel').textContent = 'Could not load'; $('note').textContent = 'Check your connection. It tries again by itself.'; setTimeout(firstLoad, 5000); });
firstLoad();
window.__rv = { inHand, stashed, played, said: spoken, get open() { return open; }, get ears() { return [dead, Date.now() - soundAt, Date.now() - lastSamples, busy, resting, reopening, needTap, document.visibilityState]; }, get ctx() { return ctx; }, get cores() { return cores; }, choice, setting, memory, command, get overruled() { return overruled; }, get drill() { return drill; }, get utterances() { return utterances; }, get hearMs() { return hearMs; }, get englishState() { return englishState; }, get session() { return session; }, get heard() { return lastHeard; }, get englishReady() { return englishReady; }, get log() { return log; }, get inferMs() { return inferMs; }, get players() { return players; }, get held() { return held; }, get mic() { return { ctx, stream }; }, get busy() { return busy; }, q: () => q, start, stop, moveTo };
