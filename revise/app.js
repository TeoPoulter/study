// Hands-free revision companion: microphone, the session loop, corrections in a real reciter's voice,
// spoken commands and the after-session summary.
import { Session, buildQuran } from './core.js';

const $ = (id) => document.getElementById(id);
const store = { get: (k, d) => { try { const v = localStorage.getItem('rv.' + k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } }, set: (k, v) => { try { localStorage.setItem('rv.' + k, JSON.stringify(v)); } catch (e) {} } };
const RECITERS = [[6, 'Mahmoud Khalil al-Husary'], [12, 'al-Husary (teaching pace)'], [9, 'Muhammad Siddiq al-Minshawi'], [7, 'Mishari al-Afasy'], [2, 'Abdul Basit (murattal)'], [3, 'Abdur-Rahman as-Sudais'], [10, 'Saud ash-Shuraym'], [4, 'Abu Bakr ash-Shatri'], [5, 'Hani ar-Rifai'], [11, 'Muhammad at-Tablawi']];
// Spoken commands are English so they cannot be confused with recitation. The phrases are editable on the page.
const DEFAULT_COMMANDS = [
  { name: 'next', say: "what's next", does: 'one word, then the reciter if you ask again', phrases: ['next', 'help', "don't know", 'no idea'] },
  { name: 'more', say: 'more', does: 'a few more words', phrases: ['more', 'some more', 'more please'] },
  { name: 'repeat', say: 'repeat', does: 'the last āyah again', phrases: ['repeat', 'repeat that', 'again'] },
  { name: 'where', say: 'where am I', does: 'says the sūrah and āyah', phrases: ['where am i', 'where am i now'] },
  { name: 'stop', say: 'stop listening', does: 'ends the session', phrases: ['stop listening', 'end session', 'finish session'] },
];

let q = null, index = null, worker = null, ready = false, session = null, running = false;
let utterances = [], hearMs = [], lastHeard = '', lastMistake = { i: -1, t: 0 }, rec16 = null;
let ctx = null, stream = null, node = null, wake = null, log = [], startedAt = 0, hint = { pos: -1, n: 0, asks: 0 }, busy = false, inferMs = [];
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
const BUILD = '22 Dec b5';
let englishState = 'not started';
// one quiet line on the session screen saying whether voice commands work and what was last heard
function showCmd(note) {
  const el = $('cmdline'); if (!el) return;
  if (note !== undefined) { el.textContent = note; return; }
  el.textContent = (englishState === 'ready' ? 'Say "next" after a pause, or tap the screen'
    : englishState === 'loading' ? 'Voice commands loading\u2026 tap the screen for the next words'
    : 'Voice commands unavailable (' + englishState.slice(0, 60) + '). Tap the screen for the next words') + ' · ' + BUILD;
}
function ensureEnglish() {
  if (english) return;
  english = new Worker(new URL('./english-worker.js', import.meta.url), { type: 'module' });
  englishState = 'loading';
  english.onerror = (e) => { englishState = 'failed: ' + (e.message || 'worker error'); showCmd(); };
  english.onmessage = (e) => {
    const m = e.data;
    if (m.type === 'ready') { englishReady = true; englishState = 'ready'; if (session) session.wantCommands = true; showCmd(); }
    else if (m.type === 'error') { englishState = 'failed: ' + m.message; showCmd(); }
    else if (m.type === 'heard') { if (m.error) englishState = 'error: ' + m.error; const p = hearing.get(m.id); hearing.delete(m.id); if (p) p(m.text); }
  };
  english.postMessage({ type: 'load' });
}
const plain = (t) => t.toLowerCase().replace(/[^a-z ]/g, '').replace(/\s+/g, ' ').trim();
function hear(samples) {
  const t0 = performance.now();
  return new Promise((done) => { const id = ++heardSeq; hearing.set(id, (t) => { hearMs.push(Math.round(performance.now() - t0)); done(t); }); english.postMessage({ type: 'hear', id, samples }, [samples.buffer]); setTimeout(() => { if (hearing.delete(id)) { hearMs.push(-1); done(''); } }, 12000); });
}
// A command counts if any of its phrases appears as whole words anywhere in what was heard
// ("what's coming next", "next please", "I don't know"). Checked in this order so "stop listening" wins.
function commandFor(text) {
  const t = ' ' + plain(text) + ' '; if (!t.trim()) return null;
  const order = ['stop', 'where', 'repeat', 'next', 'more'], list = commands();
  for (const name of order) for (const c of list.filter((x) => x.name === name)) if (c.phrases.some((p) => plain(p) && t.includes(' ' + plain(p) + ' '))) return c.name;
  return null;
}

/* ---------------- data ---------------- */
async function loadData() {
  const [w, ix] = await Promise.all([fetch('../quran-reader/data/words.json').then((r) => r.json()), fetch('../quran-reader/data/index.json').then((r) => r.json())]);
  q = buildQuran(w); index = ix;
  const from = $('from'), to = $('to');
  ix.surahs.forEach((s) => { for (const sel of [from, to]) { const o = document.createElement('option'); o.value = s.n; o.textContent = `${s.n}. ${s.en}`; sel.appendChild(o); } });
  from.value = store.get('from', 58); to.value = store.get('to', 114);
  const juz = $('juz'); for (let k = 1; k <= 30; k++) { const o = document.createElement('option'); o.value = k; o.textContent = `Juz ${k}`; juz.appendChild(o); }
  juz.value = store.get('juz', 30); $('scope').value = store.get('scope', 'all'); $('voice').value = store.get('voice', 'natural');
  $('scope').onchange = showScope; showScope();
  fetch('wbwmap.json').then((r) => r.json()).then((m) => { wbwMap = m; }).catch(() => {});
  const rec = $('reciter'); RECITERS.forEach(([id, name]) => { const o = document.createElement('option'); o.value = id; o.textContent = name; rec.appendChild(o); }); rec.value = store.get('reciter', 6);
}
const surahName = (n) => index.surahs[n - 1].en;
function showScope() { const v = $('scope').value; $('surahrow').hidden = v !== 'surahs'; $('juzrow').hidden = v !== 'juz'; }
function firstWordOf(s, a) { let i = q.surahStart[s - 1]; while (i < q.W.length && q.ayah[i] < a) i++; return i; }
// the words to listen for, as [first, end)
function rangeWords() {
  const v = $('scope').value;
  if (v === 'all') return [0, q.W.length];
  if (v === 'juz') { const k = +$('juz').value, a = index.juz[k - 1], b = index.juz[k]; return [firstWordOf(a[0], a[1]), b ? firstWordOf(b[0], b[1]) : q.W.length]; }
  const x = +$('from').value, y = +$('to').value; return [q.surahStart[Math.min(x, y) - 1], q.surahStart[Math.max(x, y)]];
}
function rangeSurahs() { const [a, b] = rangeWords(); return [q.surah[a], q.surah[b - 1]]; }
function saveChoices() { for (const k of ['from', 'to', 'juz', 'reciter']) store.set(k, +$(k).value); store.set('scope', $('scope').value); store.set('voice', $('voice').value); }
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
    if (players.size > 60) players.delete(players.keys().next().value);
  }
  return b;
}
async function prefetch(i) {                      // have this ayah and the next ready before they are needed
  try { for (const j of [i, Math.min(q.W.length - 1, ayahEnd(i) + 1)]) { const r = ref(j), t = (await surahTimings(r.s)).get(r.a); if (t && ctx) buffer(t.url).catch(() => {}); } } catch (e) {}
}
// ---- corrections that sound natural ----
// The reciter's own recording is used when the words can be cut out at real pauses (a phrase, or the whole
// āyah): nothing is clipped. Otherwise the words are played one by one from Quran.com's word-by-word audio,
// each a clean recording of that word on its own. Loudness is matched so the two sound alike.
const cutTables = new Map(); let wbwMap = null;
function cutsFor(rec, s) {
  const key = rec + ':' + s;
  if (!cutTables.has(key)) cutTables.set(key, fetch(`cuts/${rec}/${String(s).padStart(3, '0')}.json`).then((r) => r.ok ? r.json() : null).catch(() => null));
  return cutTables.get(key);
}
function wordAudioUrls(s, a, w0, w1) {              // our words w0..w1 (from 0) -> Quran.com word files
  const m = wbwMap && wbwMap[s + ':' + a], pos = [];
  for (let w = w0; w <= w1; w++) { const p = m ? m[w] : [w + 1, w + 1]; for (let k = p[0]; k <= p[1]; k++) if (pos[pos.length - 1] !== k) pos.push(k); }
  const z = (n) => String(n).padStart(3, '0');
  return pos.map((k) => `https://audio.qurancdn.com/wbw/${z(s)}_${z(a)}_${z(k)}.mp3`);
}
function speechBounds(buf) {                          // where the speech starts and ends, and how loud it is
  const x = buf.getChannelData(0), sr = buf.sampleRate, W = Math.round(sr * 0.01), n = Math.floor(x.length / W), db = new Float32Array(n);
  let peak = -120;
  for (let i = 0; i < n; i++) { let e = 0; for (let k = 0; k < W; k++) { const v = x[i * W + k]; e += v * v; } db[i] = 10 * Math.log10(e / W + 1e-12); if (db[i] > peak) peak = db[i]; }
  let a = 0, b = n - 1; while (a < n && db[a] < peak - 35) a++; while (b > a && db[b] < peak - 35) b--;
  let e = 0, c = 0; for (let i = a; i <= b; i++) if (db[i] > peak - 20) { e += Math.pow(10, db[i] / 10); c++; }
  return { from: Math.max(0, a * 0.01 - 0.03), to: Math.min(buf.duration, (b + 1) * 0.01 + 0.06), rms: Math.sqrt(e / Math.max(1, c)) };
}
const TARGET_RMS = 0.08;
function playBuffer(buf, from, to, rms, fadeIn = 0.02) {
  const dur = Math.max(0.12, to - from), now = ctx.currentTime + 0.01, src = ctx.createBufferSource(), g = ctx.createGain();
  const level = Math.max(0.4, Math.min(4, TARGET_RMS / Math.max(rms, 1e-4)));
  src.buffer = buf; g.gain.setValueAtTime(0, now); g.gain.linearRampToValueAtTime(level, now + fadeIn);
  g.gain.setValueAtTime(level, now + Math.max(fadeIn, dur - 0.05)); g.gain.linearRampToValueAtTime(0, now + dur);
  src.connect(g).connect(ctx.destination); src.start(now, from, dur);
  return new Promise((done) => { let t = setTimeout(done, dur * 1000 + 250); src.onended = () => { clearTimeout(t); done(); }; });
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
const played = [];
// plays words i..j (same āyah, global word indices)
async function playWords(i, j, { whole = false, single = false } = {}) {
  if (!ctx) return;
  const r = ref(i), n = ayahEnd(i) - ayahStart(i) + 1, w0 = r.w, w1 = q.wi[j], rec = +$('reciter').value, mode = $('voice').value;
  if (mode !== 'words' && !single) {
    try {
      const t = (await surahTimings(r.s)).get(r.a), tabs = await cutsFor(rec, r.s), tab = tabs && tabs[r.a - 1];
      let span = whole && tab ? { from: tab.c[0] / 1000, to: tab.c[n] / 1000 } : reciterSpan(tab, w0, w1, n);
      if (!span && whole && t) span = { from: 0, to: Infinity };
      if (span && !whole && span.to - span.from > 6.5) span = null;   // a long, slow phrase would drag: say the words instead
      if (span && t) {
        const buf = await buffer(t.url), b = speechBounds(buf);
        const from = Math.max(0, span.from), to = Math.min(buf.duration, span.to);
        played.push({ i, j, how: 'reciter', from: +from.toFixed(2), to: +to.toFixed(2) });
        await playBuffer(buf, from, to, b.rms);
        return;
      }
    } catch (e) {}
  }
  // word by word: each word recorded on its own, with a short natural gap between them
  for (const url of wordAudioUrls(r.s, r.a, w0, w1)) {
    try {
      const buf = await buffer(url), b = speechBounds(buf);
      played.push({ i, j, how: 'word', url });
      await playBuffer(buf, b.from, b.to, b.rms, 0.015);
      await new Promise((x) => setTimeout(x, 70));
    } catch (e) {}
  }
}
function ayahStart(i) { let j = i; while (j > 0 && q.surah[j - 1] === q.surah[i] && q.ayah[j - 1] === q.ayah[i]) j--; return j; }
async function prefetchWords(i) {                   // the next few words, either way they may be played
  if (!ctx) return;
  try {
    const r = ref(i), end = Math.min(ayahEnd(i), i + 3);
    for (const u of wordAudioUrls(r.s, r.a, r.w, q.wi[end])) buffer(u).catch(() => {});
    cutsFor(+$('reciter').value, r.s);
  } catch (e) {}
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
  // iPhone Safari only lets audio start straight from the tap, so the audio context comes first
  const AC = window.AudioContext || window.webkitAudioContext;
  ctx = new AC(); const resumed = ctx.resume().catch(() => {});
  try { stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true, channelCount: 1 } }); }
  catch (e) { try { ctx.close(); } catch (x) {} ctx = null; throw e; }
  await resumed; if (ctx.state !== 'running') await ctx.resume().catch(() => {});
  const src = ctx.createMediaStreamSource(stream), mute = ctx.createGain(); mute.gain.value = 0;
  if (ctx.audioWorklet && window.AudioWorkletNode) {
    await ctx.audioWorklet.addModule(URL.createObjectURL(new Blob([WORKLET], { type: 'application/javascript' })));
    node = new AudioWorkletNode(ctx, 'cap');
    node.port.onmessage = (e) => onSamples(e.data);
  } else {                                           // older browsers: same 16 kHz chunks, from the main thread
    node = ctx.createScriptProcessor(4096, 1, 1);
    const r = ctx.sampleRate / 16000; let acc = 0, prev = 0, out = new Float32Array(1600), n = 0;
    node.onaudioprocess = (e) => {
      const x = e.inputBuffer.getChannelData(0);
      for (let i = 0; i < x.length; i++) { acc += 1; if (acc >= r) { acc -= r; const f = acc / r; out[n++] = x[i] * (1 - f) + prev * f; if (n === 1600) { onSamples(out); out = new Float32Array(1600); n = 0; } } prev = x[i]; }
    };
  }
  src.connect(node).connect(mute).connect(ctx.destination);
}
function onSamples(x) {
  if (!session || !running) return;
  session.push(x);
  if (rec16 && rec16.length < 16000 * 60 * 45 / 1600) { const y = new Int16Array(x.length); for (let k = 0; k < x.length; k++) y[k] = Math.max(-1, Math.min(1, x[k])) * 32767; rec16.push(y); }
}
function closeMic() { try { stream && stream.getTracks().forEach((t) => t.stop()); node && node.disconnect(); ctx && ctx.close(); } catch (e) {} stream = node = ctx = null; }

/* ---------------- the session ---------------- */
const commands = () => {
  const list = store.get('commands', DEFAULT_COMMANDS);
  const next = list.find((c) => c.name === 'next');
  if (next) for (const p of DEFAULT_COMMANDS[0].phrases) if (!next.phrases.includes(p)) next.phrases.push(p);
  return list.filter((c) => c.on !== false);
};
function status(main, sub = '') { $('state').textContent = main; $('where').textContent = sub; }
function whereText(i) { const r = ref(Math.max(0, Math.min(i, q.W.length - 1))); return `${surahName(r.s)} · ${r.a}`; }

async function start() {
  if (running || !ready) return;
  saveChoices();
  try { await openMic(); } catch (e) { console.error('mic', e, e && e.stack); alert('The microphone could not start (' + (e && e.message || e) + '). Allow the microphone for this site and try again.'); return; }
  try { wake = await navigator.wakeLock.request('screen'); } catch (e) {}
  session = new Session(q, infer, rangeWords(), englishReady);
  lastMistake = { i: -1, t: 0 }; rec16 = $('keep').checked ? [] : null;
  log = []; startedAt = Date.now(); hint = { pos: -1, n: 0, asks: 0 }; inferMs = []; running = true;
  document.body.dataset.view = 'session'; status('Listening', 'Start reciting from anywhere in your range'); showCmd();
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
  else if (e.type === 'progress') { status('Listening', whereText(e.index - 1)); if (q.wi[e.index] === 0 || q.wi[e.index - 1] === 0) prefetch(e.index); prefetchWords(e.index); }
  else if (e.type === 'back') { status('Listening', whereText(e.index)); }
  else if (e.type === 'mistake') {
    busy = true; session.mute();
    // the same place again soon after: give a little more, as a teacher would
    const again = lastMistake.i === e.index && Date.now() - lastMistake.t < 90000;
    const i = e.index, j = Math.min(ayahEnd(i), i + (again ? 4 : 2));
    lastMistake = { i, t: Date.now() };
    log.push({ t: Date.now() - startedAt, kind: 'mistake', i, heard: e.heard });
    await tone(); await playWords(i, j).catch(() => {});
    await new Promise((r) => setTimeout(r, 180));
    hint = { pos: -1, n: 0, asks: 0 }; session.resume(i, false, j); busy = false; prefetch(i);
  }
  else if (e.type === 'utterance') {                 // a short stand-alone utterance: is it a command?
    utterances.push(+(e.samples.length / 16000).toFixed(2)); const s = session;
    if (englishState === 'ready') showCmd('Checking for a command\u2026');
    hear(e.samples).then((text) => {
      const name = commandFor(text); lastHeard = text; if (s !== session || !running) return;
      s.commandResult(e.token, name); if (name) command(name);
      const t = plain(text); showCmd(name ? `Heard "${t}"` : t ? `Heard "${t}" (not a command)` : undefined);
    });
  }
}
async function command(name) {
  busy = true; session.mute();
  await session.settle().catch(() => {});             // count the words just finished, so help starts after them
  const pos = Math.max(session.pos, session.range[0]), have = session.pos >= 0; let upto = -1;
  if (name === 'stop') { busy = false; stop(); return; }
  if (!have) { await say('Start reciting and I will find your place.'); session.paused = false; busy = false; return; }
  if (name === 'next' || name === 'more') {
    // first ask: just the next word. Ask again: the reciter reading the next few words. Again: carry on.
    if (hint.pos !== pos) hint = { pos, n: 0, asks: 0 };
    hint.asks++;
    if (hint.asks === 1) {
      log.push({ t: Date.now() - startedAt, kind: 'prompt', i: pos });
      await playWords(pos, pos, { single: true }).catch(() => {}); hint.n = 1; upto = pos;
    } else {
      const i = hint.asks === 2 ? pos : Math.min(pos + hint.n, q.W.length - 1), j = Math.min(ayahEnd(i), i + 3);
      await playWords(i, j).catch(() => {}); hint.n = j - pos + 1; upto = j;
    }
  } else if (name === 'repeat') {
    const last = pos - 1; let a0 = last; while (a0 > 0 && q.ayah[a0 - 1] === q.ayah[last] && q.surah[a0 - 1] === q.surah[last]) a0--;
    await playWords(a0, ayahEnd(last), { whole: true }).catch(() => {});
  } else if (name === 'where') { const r = ref(Math.max(0, pos - 1)); await say(`Surah ${surahName(r.s)}, ayah ${r.a}`); }
  await new Promise((r) => setTimeout(r, 180));
  session.resume(pos, false, upto); busy = false;
}
function stop() {
  if (!running) return;
  running = false; closeMic(); try { wake && wake.release(); } catch (e) {} wake = null;
  const hist = store.get('history', []); hist.unshift({ at: startedAt, mins: Math.round((Date.now() - startedAt) / 60000), log }); store.set('history', hist.slice(0, 20));
  document.body.dataset.view = 'summary'; renderSummary(log, startedAt);
  const dl = $('download'); dl.hidden = !rec16 || !rec16.length;
  if (rec16 && rec16.length) {
    const n = rec16.reduce((m, c) => m + c.length, 0), head = new DataView(new ArrayBuffer(44));
    const w = (o, str) => { for (let k = 0; k < 4; k++) head.setUint8(o + k, str.charCodeAt(k)); };
    w(0, 'RIFF'); head.setUint32(4, 36 + n * 2, true); w(8, 'WAVE'); w(12, 'fmt '); head.setUint32(16, 16, true); head.setUint16(20, 1, true); head.setUint16(22, 1, true);
    head.setUint32(24, 16000, true); head.setUint32(28, 32000, true); head.setUint16(32, 2, true); head.setUint16(34, 16, true); w(36, 'data'); head.setUint32(40, n * 2, true);
    const stamp = new Date(startedAt).toISOString().slice(0, 16).replace(/[:T]/g, '-');
    dl.href = URL.createObjectURL(new Blob([head, ...rec16], { type: 'audio/wav' })); dl.download = `revision-${stamp}.wav`;
    const lg = $('downloadlog'); lg.hidden = false;
    lg.href = URL.createObjectURL(new Blob([JSON.stringify({ startedAt, range: rangeWords(), reciter: +$('reciter').value, log, played, englishState, utterances, hearMs, lastHeard, inferMs: inferMs.slice(-200), ua: navigator.userAgent })], { type: 'application/json' })); lg.download = `revision-${stamp}.json`;
  }
  rec16 = null;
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
  saveChoices(); const [lo, hi] = rangeSurahs(), [w0, w1] = rangeWords(), rec = +$('reciter').value;
  saving = { stop: false }; const job = saving;
  $('savebtn').textContent = 'Stop'; $('savenote').textContent = 'Saving…';
  const total = index.surahs.slice(lo - 1, hi).reduce((n, x) => n + x.v, 0) + (w1 - w0) / 4; let done = 0, failed = 0;
  try {
    for (let s = lo; s <= hi && !job.stop; s++) {
      const m = await surahTimings(s); cutsFor(rec, s);
      const urls = [...m.entries()].filter(([a]) => { const g = firstWordOf(s, a); return g >= w0 && g < w1; }).map(([, x]) => x.url);
      for (let k = 0; k < urls.length && !job.stop; k += 4) {
        await Promise.all(urls.slice(k, k + 4).map((u) => fetch(u).then((r) => r.arrayBuffer()).catch(() => { failed++; })));
        done += Math.min(4, urls.length - k);
        $('savenote').textContent = `Saving… ${Math.round(100 * done / total)}%`;
      }
    }
    if ($('voice').value !== 'reciter') {               // word-by-word recordings for the same range
      for (let g = w0; g < w1 && !job.stop; g += 24) {
        const urls = []; for (let k = g; k < Math.min(w1, g + 24); k++) { const r = ref(k); urls.push(...wordAudioUrls(r.s, r.a, r.w, r.w)); }
        await Promise.all(urls.map((u) => fetch(u).then((r) => r.arrayBuffer()).catch(() => { failed++; })));
        done += urls.length / 4; $('savenote').textContent = `Saving… ${Math.min(99, Math.round(100 * done / total))}%`;
      }
    }
    $('savenote').textContent = job.stop ? 'Stopped. What was saved stays saved.' : failed ? `Saved, except ${failed} āyāt that failed. Try again on Wi-Fi.` : 'Saved on this device. Corrections for this range will play with no signal.';
  } catch (e) { $('savenote').textContent = 'Stopped: no connection. Try again on Wi-Fi.'; }
  saving = null; $('savebtn').textContent = 'Save for offline';
}

/* ---------------- wiring ---------------- */
$('start').onclick = start; $('stop').onclick = stop;
$('session').addEventListener('click', (e) => { if (e.target.closest('#stop') || !running || busy || !session) return; command('next'); }); $('savebtn').onclick = saveOffline;
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js', { scope: './' }).catch(() => {});
if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
$('again').onclick = () => { document.body.dataset.view = 'home'; renderHistory(); };
$('opencmds').onclick = () => { const d = $('cmdbox'); d.hidden = !d.hidden; if (!d.hidden) renderCommands(); };
$('resetcmds').onclick = () => { store.set('commands', DEFAULT_COMMANDS); renderCommands(); };
document.addEventListener('visibilitychange', async () => { if (running && document.visibilityState === 'visible') { try { wake = await navigator.wakeLock.request('screen'); } catch (e) {} } });
loadData().then(() => { renderHistory(); ensureWorker(); ensureEnglish(); const b = document.createElement('div'); b.className = 'build'; b.textContent = 'Version ' + BUILD; $('home').appendChild(b); }).catch(() => { $('load').textContent = 'Could not load the Qur\'an data. Check the connection and reload.'; });
window.__rv = { played, utterances, hearMs, get englishState() { return englishState; }, get session() { return session; }, get heard() { return lastHeard; }, get englishReady() { return englishReady; }, get log() { return log; }, get inferMs() { return inferMs; }, start, stop };
