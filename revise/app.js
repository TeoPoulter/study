// Hands-free revision companion: microphone, the session loop, corrections in a real reciter's voice,
// spoken commands and the after-session summary.
import { Session, buildQuran } from './core.js';

const $ = (id) => document.getElementById(id);
const store = { get: (k, d) => { try { const v = localStorage.getItem('rv.' + k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } }, set: (k, v) => { try { localStorage.setItem('rv.' + k, JSON.stringify(v)); } catch (e) {} } };
const RECITERS = [[6, 'Mahmoud Khalil al-Husary'], [12, 'al-Husary (teaching pace)'], [9, 'Muhammad Siddiq al-Minshawi'], [7, 'Mishari al-Afasy'], [2, 'Abdul Basit (murattal)'], [3, 'Abdur-Rahman as-Sudais'], [10, 'Saud ash-Shuraym'], [4, 'Abu Bakr ash-Shatri'], [5, 'Hani ar-Rifai'], [11, 'Muhammad at-Tablawi']];
// Spoken commands are English so they cannot be confused with recitation. The phrases are editable on the page.
const DEFAULT_COMMANDS = [
  { name: 'next', say: "what's next", does: 'the next few words', phrases: ["what's next", 'what is next', 'what next', 'help', 'help me', 'next'] },
  { name: 'more', say: 'more', does: 'a few more words', phrases: ['more', 'some more', 'more please'] },
  { name: 'repeat', say: 'repeat', does: 'the last āyah again', phrases: ['repeat', 'repeat that', 'again'] },
  { name: 'where', say: 'where am I', does: 'says the sūrah and āyah', phrases: ['where am i', 'where am i now'] },
  { name: 'stop', say: 'stop listening', does: 'ends the session', phrases: ['stop listening', 'end session', 'finish session'] },
];

let q = null, index = null, worker = null, ready = false, session = null, running = false;
let lastHeard = '';
let ctx = null, stream = null, node = null, wake = null, log = [], startedAt = 0, hint = { pos: -1, n: 0 }, busy = false, inferMs = [];
const pending = new Map(); let seq = 0;

/* ---------------- model ---------------- */
function ensureWorker() {
  if (worker) return;
  worker = new Worker(new URL('./worker.js', import.meta.url), { type: 'module' });
  worker.onmessage = (e) => {
    const m = e.data;
    if (m.type === 'progress') { const pct = Math.round(100 * m.got / m.total); $('load').textContent = m.starting ? 'Starting the recitation model…' : `Downloading the recitation model: ${pct}% of 174 MB (first time only)`; $('bar').style.width = (m.starting ? 100 : pct) + '%'; }
    else if (m.type === 'ready') { ready = true; $('load').textContent = 'Ready.'; $('bar').style.width = '100%'; $('start').disabled = false; }
    else if (m.type === 'error') { $('load').textContent = 'The model could not load: ' + m.message + '. Check the connection and reload.'; }
    else if (m.type === 'result') { const p = pending.get(m.id); pending.delete(m.id); if (p) m.error ? p.reject(new Error(m.error)) : p.resolve(m); }
  };
  worker.postMessage({ type: 'load' });
}
function infer(samples) {
  return new Promise((resolve, reject) => { const id = ++seq; pending.set(id, { resolve: (m) => { inferMs.push(m.ms); resolve({ R: m.R, T: m.T }); }, reject }); worker.postMessage({ type: 'infer', id, samples }, [samples.buffer]); });
}

/* ---------------- English command recogniser (separate small model) ---------------- */
let english = null, englishReady = false, heardSeq = 0; const hearing = new Map();
function ensureEnglish() {
  if (english) return;
  english = new Worker(new URL('./english-worker.js', import.meta.url), { type: 'module' });
  english.onmessage = (e) => { const m = e.data; if (m.type === 'ready') { englishReady = true; if (session) session.wantCommands = true; } else if (m.type === 'heard') { const p = hearing.get(m.id); hearing.delete(m.id); if (p) p(m.text); } };
  english.postMessage({ type: 'load' });
}
const plain = (t) => t.toLowerCase().replace(/[^a-z ]/g, '').replace(/\s+/g, ' ').trim();
function hear(samples) {
  return new Promise((done) => { const id = ++heardSeq; hearing.set(id, done); english.postMessage({ type: 'hear', id, samples }, [samples.buffer]); setTimeout(() => { if (hearing.delete(id)) done(''); }, 6000); });
}
function commandFor(text) {
  const t = plain(text); if (!t) return null;
  for (const c of commands()) if (c.phrases.some((p) => plain(p) === t)) return c.name;
  return null;
}

/* ---------------- data ---------------- */
async function loadData() {
  const [w, ix] = await Promise.all([fetch('../quran-reader/data/words.json').then((r) => r.json()), fetch('../quran-reader/data/index.json').then((r) => r.json())]);
  q = buildQuran(w); index = ix;
  const from = $('from'), to = $('to');
  ix.surahs.forEach((s) => { for (const sel of [from, to]) { const o = document.createElement('option'); o.value = s.n; o.textContent = `${s.n}. ${s.en}`; sel.appendChild(o); } });
  from.value = store.get('from', 58); to.value = store.get('to', 114);
  const rec = $('reciter'); RECITERS.forEach(([id, name]) => { const o = document.createElement('option'); o.value = id; o.textContent = name; rec.appendChild(o); }); rec.value = store.get('reciter', 6);
}
const surahName = (n) => index.surahs[n - 1].en;
const ref = (i) => ({ s: q.surah[i], a: q.ayah[i], w: q.wi[i] });
const ayahEnd = (i) => { let j = i; while (j + 1 < q.W.length && q.surah[j + 1] === q.surah[i] && q.ayah[j + 1] === q.ayah[i]) j++; return j; };

/* ---------------- real recitation audio, cut by word timings (Quran.com) ---------------- */
const timings = new Map(), players = new Map();
async function surahTimings(s) {
  const rec = +$('reciter').value, key = rec + ':' + s;
  if (!timings.has(key)) timings.set(key, fetch(`https://api.quran.com/api/v4/recitations/${rec}/by_chapter/${s}?fields=segments&per_page=300`).then((r) => r.json()).then((d) => {
    const m = new Map();
    for (const f of d.audio_files) { const url = f.url.startsWith('//') ? 'https:' + f.url : f.url.startsWith('http') ? f.url : 'https://verses.quran.com/' + f.url; m.set(+f.verse_key.split(':')[1], { url, seg: f.segments || [] }); }
    return m;
  }).catch((e) => { timings.delete(key); throw e; }));
  return timings.get(key);
}
function buffer(url) {                             // the ayah's recording, decoded and ready to cut from
  let b = players.get(url);
  if (!b) {
    b = fetch(url).then((r) => { if (!r.ok) throw new Error('audio ' + r.status); return r.arrayBuffer(); }).then((a) => ctx.decodeAudioData(a));
    b.catch(() => players.delete(url)); players.set(url, b);
    if (players.size > 12) players.delete(players.keys().next().value);
  }
  return b;
}
async function prefetch(i) {                      // have this ayah and the next ready before they are needed
  try { for (const j of [i, Math.min(q.W.length - 1, ayahEnd(i) + 1)]) { const r = ref(j), t = (await surahTimings(r.s)).get(r.a); if (t && ctx) buffer(t.url).catch(() => {}); } } catch (e) {}
}
// plays words i..j (same ayah) from the reciter's own recording
const played = [];
async function playWords(i, j) {
  const r = ref(i), t = (await surahTimings(r.s)).get(r.a);
  if (!t || !ctx) return;
  const buf = await buffer(t.url), w0 = r.w + 1, w1 = q.wi[j] + 1;          // Quran.com counts words from 1
  const segFor = (w) => t.seg.find((x) => x.length >= 4 && x[0] < w && w <= x[1]);
  const s0 = segFor(w0), s1 = segFor(w1);
  const from = s0 ? Math.max(0, s0[2] / 1000 - 0.04) : 0;
  const to = s1 && j < ayahEnd(i) ? Math.min(buf.duration, s1[3] / 1000 + 0.06) : buf.duration;
  const dur = Math.max(0.2, to - from), now = ctx.currentTime, src = ctx.createBufferSource(), g = ctx.createGain();
  src.buffer = buf; g.gain.setValueAtTime(0, now); g.gain.linearRampToValueAtTime(1, now + 0.02);
  g.gain.setValueAtTime(1, now + dur - 0.04); g.gain.linearRampToValueAtTime(0, now + dur);
  src.connect(g).connect(ctx.destination); src.start(now, from, dur);
  played.push({ i, j, from: +from.toFixed(2), dur: +dur.toFixed(2) });
  await new Promise((done) => { src.onended = done; setTimeout(done, dur * 1000 + 300); });
}
function tone() {                                   // a short, gentle tone
  const t = ctx.currentTime, o = ctx.createOscillator(), g = ctx.createGain();
  o.type = 'sine'; o.frequency.setValueAtTime(587, t); o.frequency.setValueAtTime(440, t + 0.09);
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.22, t + 0.015); g.gain.exponentialRampToValueAtTime(0.001, t + 0.2);
  o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + 0.22);
  return new Promise((r) => setTimeout(r, 190));
}
function say(text) {                                // English only, never Qur'an text
  return new Promise((done) => { try { const u = new SpeechSynthesisUtterance(text); u.lang = 'en-GB'; u.onend = done; u.onerror = done; speechSynthesis.speak(u); setTimeout(done, 6000); } catch (e) { done(); } });
}

/* ---------------- microphone ---------------- */
const WORKLET = `class Cap extends AudioWorkletProcessor{constructor(){super();this.r=sampleRate/16000;this.acc=0;this.buf=new Float32Array(1600);this.n=0;this.prev=0;}
process(inp){const x=inp[0]&&inp[0][0];if(!x)return true;for(let i=0;i<x.length;i++){this.acc+=1;if(this.acc>=this.r){this.acc-=this.r;const f=this.acc/this.r;this.buf[this.n++]=x[i]*(1-f)+this.prev*f;if(this.n===1600){this.port.postMessage(this.buf.slice());this.n=0;}}this.prev=x[i];}return true;}}
registerProcessor('cap',Cap);`;
async function openMic() {
  stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true, channelCount: 1 } });
  const AC = window.AudioContext || window.webkitAudioContext;
  ctx = new AC(); await ctx.resume();
  await ctx.audioWorklet.addModule(URL.createObjectURL(new Blob([WORKLET], { type: 'application/javascript' })));
  const src = ctx.createMediaStreamSource(stream); node = new AudioWorkletNode(ctx, 'cap');
  node.port.onmessage = (e) => { if (session && running) session.push(e.data); };
  const mute = ctx.createGain(); mute.gain.value = 0; src.connect(node).connect(mute).connect(ctx.destination);
}
function closeMic() { try { stream && stream.getTracks().forEach((t) => t.stop()); node && node.disconnect(); ctx && ctx.close(); } catch (e) {} stream = node = ctx = null; }

/* ---------------- the session ---------------- */
const commands = () => store.get('commands', DEFAULT_COMMANDS).filter((c) => c.on !== false);
function status(main, sub = '') { $('state').textContent = main; $('where').textContent = sub; }
function whereText(i) { const r = ref(Math.max(0, Math.min(i, q.W.length - 1))); return `${surahName(r.s)} · ${r.a}`; }

async function start() {
  if (running || !ready) return;
  const a = +$('from').value, b = +$('to').value, lo = Math.min(a, b), hi = Math.max(a, b);
  store.set('from', a); store.set('to', b); store.set('reciter', +$('reciter').value);
  try { await openMic(); } catch (e) { alert('The microphone is needed to listen to your recitation.'); return; }
  try { wake = await navigator.wakeLock.request('screen'); } catch (e) {}
  session = new Session(q, infer, [q.surahStart[lo - 1], q.surahStart[hi]], englishReady);
  log = []; startedAt = Date.now(); hint = { pos: -1, n: 0 }; inferMs = []; running = true;
  document.body.dataset.view = 'session'; status('Listening', 'Start reciting from anywhere in your range');
  loop();
}
async function loop() {
  while (running) {
    let evs = [];
    try { evs = busy ? [] : await session.cycle(); } catch (e) { console.error(e); }
    for (const e of evs) await handle(e);
    await new Promise((r) => setTimeout(r, evs.length ? 0 : 40));
  }
}
async function handle(e) {
  if (!running) return;
  if (e.type === 'located') { status('Listening', whereText(e.index)); prefetch(e.index); }
  else if (e.type === 'progress') { status('Listening', whereText(e.index - 1)); if (q.wi[e.index] === 0 || q.wi[e.index - 1] === 0) prefetch(e.index); }
  else if (e.type === 'back') { status('Listening', whereText(e.index)); }
  else if (e.type === 'mistake') {
    busy = true; session.mute();
    const i = e.index, j = Math.min(ayahEnd(i), i + 2);
    log.push({ t: Date.now() - startedAt, kind: 'mistake', i, heard: e.heard });
    await tone(); await playWords(i, j).catch(() => {});
    await new Promise((r) => setTimeout(r, 180));
    hint = { pos: -1, n: 0 }; session.resume(i, false, j); busy = false; prefetch(i);
  }
  else if (e.type === 'utterance') {                 // a short stand-alone utterance: is it a command?
    const s = session; hear(e.samples).then((text) => { const name = commandFor(text); lastHeard = text; if (s !== session || !running) return; s.commandResult(e.token, name); if (name) command(name); });
  }
}
async function command(name) {
  busy = true; session.mute();
  const pos = Math.max(session.pos, session.range[0]), have = session.pos >= 0; let upto = -1;
  if (name === 'stop') { busy = false; stop(); return; }
  if (!have) { await say('Start reciting and I will find your place.'); session.paused = false; busy = false; return; }
  if (name === 'next' || name === 'more') {
    if (hint.pos !== pos) hint = { pos, n: 0 };
    const i = pos + hint.n, j = Math.min(ayahEnd(i), i + 2);
    if (!hint.n) log.push({ t: Date.now() - startedAt, kind: 'prompt', i: pos });
    await playWords(i, j).catch(() => {}); hint.n += j - i + 1; upto = j;
  } else if (name === 'repeat') {
    const last = pos - 1; let a0 = last; while (a0 > 0 && q.ayah[a0 - 1] === q.ayah[last] && q.surah[a0 - 1] === q.surah[last]) a0--;
    await playWords(a0, ayahEnd(last)).catch(() => {});
  } else if (name === 'where') { const r = ref(Math.max(0, pos - 1)); await say(`Surah ${surahName(r.s)}, ayah ${r.a}`); }
  await new Promise((r) => setTimeout(r, 180));
  session.resume(pos, false, upto); busy = false;
}
function stop() {
  if (!running) return;
  running = false; closeMic(); try { wake && wake.release(); } catch (e) {} wake = null;
  const hist = store.get('history', []); hist.unshift({ at: startedAt, mins: Math.round((Date.now() - startedAt) / 60000), log }); store.set('history', hist.slice(0, 20));
  document.body.dataset.view = 'summary'; renderSummary(log, startedAt);
}

/* ---------------- after the session ---------------- */
const texts = new Map();
async function ayahText(s, a) {
  if (!texts.has(s)) texts.set(s, fetch(`../quran-reader/data/${String(s).padStart(3, '0')}.json`).then((r) => r.json()));
  return (await texts.get(s)).a[a - 1][0];
}
const hasLetter = (w) => /[\u0621-\u064A\u0671]/.test(w);
async function renderSummary(items, at) {
  const box = $('summary'); box.textContent = '';
  const mistakes = items.filter((x) => x.kind === 'mistake'), prompts = items.filter((x) => x.kind === 'prompt');
  $('sumhead').textContent = `${new Date(at).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' })} · ${mistakes.length} correction${mistakes.length === 1 ? '' : 's'} · ${prompts.length} prompt${prompts.length === 1 ? '' : 's'}`;
  if (!items.length) { const p = document.createElement('p'); p.className = 'none'; p.textContent = 'Nothing to strengthen from this session, ma sha Allah.'; box.appendChild(p); return; }
  const groups = new Map();
  for (const it of items) { const r = ref(it.i), k = r.s + ':' + r.a; (groups.get(k) || groups.set(k, { r, list: [] }).get(k)).list.push({ ...it, w: r.w }); }
  for (const { r, list } of [...groups.values()].sort((x, y) => x.r.s - y.r.s || x.r.a - y.r.a)) {
    const card = document.createElement('div'); card.className = 'card';
    const h = document.createElement('div'); h.className = 'cardh'; h.textContent = `${surahName(r.s)} ${r.s}:${r.a} · ${list.map((x) => x.kind === 'mistake' ? 'corrected' : 'prompted').join(', ')}`; card.appendChild(h);
    const p = document.createElement('p'); p.className = 'ayah'; p.dir = 'rtl'; p.lang = 'ar'; let k = 0;
    for (const tok of (await ayahText(r.s, r.a)).split(' ')) {
      const sp = document.createElement('span'); sp.textContent = tok + ' ';
      if (hasLetter(tok)) { const hit = list.find((x) => x.w === k); if (hit) sp.className = hit.kind; k++; }
      p.appendChild(sp);
    }
    card.appendChild(p); box.appendChild(card);
  }
}
function renderHistory() {
  const box = $('history'); box.textContent = '';
  store.get('history', []).forEach((h) => {
    const b = document.createElement('button'); b.className = 'row';
    b.textContent = `${new Date(h.at).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' })} · ${h.mins} min · ${h.log.filter((x) => x.kind === 'mistake').length} corrections`;
    b.onclick = () => { document.body.dataset.view = 'summary'; renderSummary(h.log, h.at); }; box.appendChild(b);
  });
}

/* ---------------- commands: configurable ---------------- */
function renderCommands() {
  const list = store.get('commands', DEFAULT_COMMANDS), box = $('cmds'); box.textContent = '';
  list.forEach((c) => {
    const row = document.createElement('div'); row.className = 'cmd';
    const cb = document.createElement('input'); cb.type = 'checkbox'; cb.checked = c.on !== false; cb.onchange = () => { c.on = cb.checked; store.set('commands', list); };
    const what = document.createElement('span'); what.textContent = c.does;
    const inp = document.createElement('input'); inp.type = 'text'; inp.value = c.phrases.join(', '); inp.setAttribute('aria-label', 'Phrases for: ' + c.does);
    inp.onchange = () => { c.phrases = inp.value.split(',').map((x) => x.trim()).filter(Boolean); store.set('commands', list); };
    row.append(cb, what, inp); box.appendChild(row);
  });
}

/* ---------------- corrections with no signal ---------------- */
let saving = null;
async function saveOffline() {
  if (saving) { saving.stop = true; return; }
  const a = +$('from').value, b = +$('to').value, lo = Math.min(a, b), hi = Math.max(a, b);
  store.set('reciter', +$('reciter').value);
  saving = { stop: false }; const job = saving;
  $('savebtn').textContent = 'Stop'; $('savenote').textContent = 'Saving…';
  const total = index.surahs.slice(lo - 1, hi).reduce((n, x) => n + x.v, 0); let done = 0, failed = 0;
  try {
    for (let s = lo; s <= hi && !job.stop; s++) {
      const m = await surahTimings(s), urls = [...m.values()].map((x) => x.url);
      for (let k = 0; k < urls.length && !job.stop; k += 4) {
        await Promise.all(urls.slice(k, k + 4).map((u) => fetch(u).then((r) => r.arrayBuffer()).catch(() => { failed++; })));
        done += Math.min(4, urls.length - k);
        $('savenote').textContent = `Saving… ${Math.round(100 * done / total)}%`;
      }
    }
    $('savenote').textContent = job.stop ? 'Stopped. What was saved stays saved.' : failed ? `Saved, except ${failed} āyāt that failed. Try again on Wi-Fi.` : 'Saved on this device. Corrections for this range will play with no signal.';
  } catch (e) { $('savenote').textContent = 'Stopped: no connection. Try again on Wi-Fi.'; }
  saving = null; $('savebtn').textContent = 'Save for offline';
}

/* ---------------- wiring ---------------- */
$('start').onclick = start; $('stop').onclick = stop; $('savebtn').onclick = saveOffline;
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js', { scope: './' }).catch(() => {});
if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
$('again').onclick = () => { document.body.dataset.view = 'home'; renderHistory(); };
$('opencmds').onclick = () => { const d = $('cmdbox'); d.hidden = !d.hidden; if (!d.hidden) renderCommands(); };
$('resetcmds').onclick = () => { store.set('commands', DEFAULT_COMMANDS); renderCommands(); };
document.addEventListener('visibilitychange', async () => { if (running && document.visibilityState === 'visible') { try { wake = await navigator.wakeLock.request('screen'); } catch (e) {} } });
loadData().then(() => { renderHistory(); ensureWorker(); ensureEnglish(); }).catch(() => { $('load').textContent = 'Could not load the Qur\'an data. Check the connection and reload.'; });
window.__rv = { played, get session() { return session; }, get heard() { return lastHeard; }, get englishReady() { return englishReady; }, get log() { return log; }, get inferMs() { return inferMs; }, start, stop };
