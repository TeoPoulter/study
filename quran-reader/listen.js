// Listen: Ahmed al-Nufais (the prayer recordings on the WMC Hifdh page) plays from where you are and
// each word lights up as he recites it. The recordings stream from the WMC audio store; the time of every
// word was worked out ahead of time (data/nufais/NNN.json), so the highlight needs no listening on the
// device. Prayer recordings begin with the takbīr and al-Fātiḥah: playback starts at the sūrah itself and
// moves on to the next sūrah when its last āyah ends. One <audio> element is used throughout, so after the
// first tap the phone lets it carry on into the next sūrah and keep playing with the screen locked.

export const RECITER = 'Ahmed al-Nufais';
const SILENT = 'data:audio/mpeg;base64,SUQzBAAAAAAAI1RTU0UAAAAPAAADTGF2ZjYwLjE2LjEwMAAAAAAAAAAAAAAA//NwwAAAAAAAAAAAAEluZm8AAAAPAAAACAAAA/oAR0dHR0dHR0dHR0dHYmJiYmJiYmJiYmJifHx8fHx8fHx8fHx8fJaWlpaWlpaWlpaWlrGxsbGxsbGxsbGxsbHLy8vLy8vLy8vLy8vl5eXl5eXl5eXl5eXl////////////////AAAAAExhdmM2MC4zMQAAAAAAAAAAAAAAACQC1AAAAAAAAAP6yysejgAAAAAAAAAAAAAAAAD/80DEAAAAA0gAAAAATEFNRTMuMTAwVVVVVVVVVVVVVUxBTUUzLjEwMFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVf/zQsRbAAADSAAAAABVVVVVVVVVVVVVVVVVVVVVVVVVVUxBTUUzLjEwMFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVf/zQMSkAAADSAAAAABVVVVVVVVVVVVVVVVVVVVVVVVVTEFNRTMuMTAwVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVV//NCxKMAAANIAAAAAFVVVVVVVVVVVVVVVVVVVVVVVVVVTEFNRTMuMTAwVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVV//NAxKQAAANIAAAAAFVVVVVVVVVVVVVVVVVVVVVVVVVMQU1FMy4xMDBVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVX/80LEowAAA0gAAAAAVVVVVVVVVVVVVVVVVVVVVVVVVVVMQU1FMy4xMDBVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVX/80DEpAAAA0gAAAAAVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVf/zQsSjAAADSAAAAABVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVQ==';

export function createListener(api, el) {
  const audio = el || new Audio();
  audio.preload = 'auto';
  audio.setAttribute('playsinline', '');
  let s = 0, info = null, on = false, paused = false, raf = 0, floorA = 0;   // floorA: the āyah playback was started on
  let rep = 1, repLeft = 1, curA = 0, shownKey = '', rate = 1, gen = 0, onlyA = 0;
  let seekTo = null;   // where playback must be: a phone can ignore the first seek and start at 0 (al-Fātiḥah), so check and stay muted until it is there
  const cache = new Map();

  function load(sura) {
    if (!cache.has(sura)) {
      const p = fetch(api.base + 'data/nufais/' + String(sura).padStart(3, '0') + '.json')
        .then((res) => { if (res.status === 404) return null; if (!res.ok) throw new Error('http ' + res.status); return res.json(); })
        .then((d) => d && { url: d.url, v: d.v.map(([a, from, to, seg]) => ({ a, from, to, seg })), end: d.end || 0, skip: d.skip || [] });   // end: where the sūrah stops (before the takbīr); skip: prayer audio inside it
      p.catch(() => cache.delete(sura));
      cache.set(sura, p);
    }
    return cache.get(sura);
  }
  // the first sūrah from `sura` on that has a recording
  async function findFrom(sura) {
    for (let n = sura; n <= 114; n++) { const d = await load(n); if (d) return [n, d]; }
    return [0, null];
  }

  const once = (ev) => new Promise((res, rej) => {
    const ok = () => { off(); res(); }, bad = () => { off(); rej(new Error(ev)); };
    const off = () => { audio.removeEventListener(ev, ok); audio.removeEventListener('error', bad); };
    audio.addEventListener(ev, ok); audio.addEventListener('error', bad);
  });

  function verseAt(t) {
    const v = info.v; let lo = 0, hi = v.length - 1, f = 0;
    while (lo <= hi) { const m = (lo + hi) >> 1; if (v[m].from <= t) { f = m; lo = m + 1; } else hi = m - 1; }
    return v[f];
  }
  function wordAt(vt, t) {
    let w = vt.seg.length ? vt.seg[0][0] : 0;
    for (const sg of vt.seg) { if (sg[1] <= t) w = sg[0]; else break; }
    return w;
  }

  // follow the audio: called on every frame while visible, and on timeupdate when the screen is off
  function step() {
    if (!on || !info || switching) return;          // not while a sūrah is loading or seeking: it would flash āyah 1
    const t = audio.currentTime * 1000;
    if (seekTo != null) {
      if (t >= seekTo - 300 && t < seekTo + 4000) { seekTo = null; audio.muted = false; }
      else { audio.currentTime = seekTo / 1000; return; }
    }
    for (const [a, b] of info.skip) if (t >= a && t < b) { audio.currentTime = b / 1000; return; }   // prayer audio between āyāt
    if (onlyA && curA === onlyA) {                    // one āyah only: repeat it if asked, then stop just after its last word
      const cv = info.v.find((x) => x.a === onlyA);
      const end = cv ? (cv.seg.length ? cv.seg[cv.seg.length - 1][2] : cv.to) + 120 : 0;
      if (cv && t > end) {
        if (repLeft > 1) { repLeft--; floorA = onlyA; shownKey = ''; audio.currentTime = Math.max(0, (cv.from - 150) / 1000); return; }
        stop(); return;
      }
      if (verseAt(t).a !== onlyA && t >= cv.from) return;   // the next āyah's first moment: keep this one lit until the stop
    }
    const last = info.v[info.v.length - 1], endT = info.end || last.to + 250;
    if (t > endT && !(rep > 1 && repLeft > 1)) { nextSurah(); return; }   // the sūrah is over: none of the prayer after it
    if (t > endT) { repLeft--; audio.currentTime = last.from / 1000; return; }
    let vt = verseAt(t);
    if (floorA) { if (vt.a < floorA) vt = info.v.find((x) => x.a === floorA) || vt; else floorA = 0; }   // the lead-in before the chosen āyah
    if (vt.a !== curA) {                                   // a new āyah began: repeat the last one first?
      if (curA && vt.a === curA + 1 && repLeft > 1 && !onlyA) {
        const prev = info.v.find((x) => x.a === curA);
        if (prev) { repLeft--; audio.currentTime = prev.from / 1000; return; }
      }
      curA = vt.a; repLeft = rep; api.ayah && api.ayah(s, curA);
    }
    const w = wordAt(vt, t);
    const key = vt.a + ':' + w;
    if (key !== shownKey) { shownKey = key; api.word(s, vt.a, w); }
  }
  function loop() { cancelAnimationFrame(raf); const f = () => { step(); if (on && !paused) raf = requestAnimationFrame(f); }; raf = requestAnimationFrame(f); }
  audio.addEventListener('timeupdate', step);

  let moving = false;
  async function nextSurah() {
    if (moving || !on) return; moving = true;
    try {
      const [n] = await findFrom(s + 1);
      if (!n) { stop(); api.toast('Ṣadaqa Allāhu al-ʿAẓīm'); return; }
      await open(n, 1, gen);
    } catch (e) { fail(e); } finally { moving = false; }
  }
  audio.addEventListener('ended', () => {
    if (!on) return;
    if (onlyA) { stop(); return; }
    if (rep > 1 && repLeft > 1 && info) { const last = info.v[info.v.length - 1]; repLeft--; audio.currentTime = last.from / 1000; audio.play().catch(() => {}); return; }
    nextSurah();
  });
  audio.addEventListener('pause', () => { if (on && !audio.ended && !paused && !switching) { paused = true; api.state('paused'); } });
  audio.addEventListener('play', () => { if (on && paused) { paused = false; api.state('playing'); loop(); } });

  let switching = false;
  async function open(sura, a, g) {
    switching = true;
    try {
      const d = await load(sura);
      if (g !== gen || !on) return;
      if (!d) throw new Error('no recording');
      s = sura; info = d; curA = 0; shownKey = '';
      const vt = d.v.find((x) => x.a === a) || d.v[0];
      floorA = vt.a;
      const target = Math.max(0, vt.from - 150);              // straight to the āyah: nothing of the prayer before it
      if (audio.src !== d.url) {
        audio.muted = true;                                    // silent until we are really at the āyah
        audio.src = d.url; await once('loadedmetadata'); if (g !== gen || !on) return;
      }
      seekTo = target;
      audio.currentTime = target / 1000;
      audio.playbackRate = rate;
      await audio.play();
      paused = false; api.state('playing'); meta(); loop();
      if (sura < 114) load(sura + 1).catch(() => {});     // the next sūrah's timings, ready in time
    } finally { switching = false; }
  }

  function fail(e) {
    stop();
    api.toast(navigator.onLine === false ? 'Listening needs a connection' : 'Could not play the recording. Try again.', 3200);
    api.debug && api.debug('listen', String(e));
  }

  function meta() {
    if (!('mediaSession' in navigator)) return;
    try {
      navigator.mediaSession.metadata = new MediaMetadata({ title: api.surahName(s), artist: RECITER, album: "مراجعة",
        artwork: [{ src: api.base + 'icon-512.png', sizes: '512x512', type: 'image/png' }] });
      navigator.mediaSession.setActionHandler('play', () => resume());
      navigator.mediaSession.setActionHandler('pause', () => pause());
      navigator.mediaSession.setActionHandler('nexttrack', () => skip(1));
      navigator.mediaSession.setActionHandler('previoustrack', () => skip(-1));
    } catch (e) {}
  }

  // start from s:a. Call from the tap itself: the phone only allows sound that a tap starts.
  function start(sura, a, opts) {
    gen++; on = true; paused = false; onlyA = opts && opts.only ? a : 0;
    if (audio.paused && !audio.src) { audio.src = SILENT; audio.play().catch(() => {}); }   // unlock the element in the tap
    api.state('loading');
    const g = gen;
    return load(sura).then(async (d) => {
      if (d) return open(sura, a, g);
      if (onlyA) { stop(); api.toast('No al-Nufais recording of ' + api.surahName(sura), 2600); return; }
      const [n] = await findFrom(sura + 1);
      if (!n) throw new Error('none');
      api.toast('No recording of ' + api.surahName(sura) + ' · starting ' + api.surahName(n), 2600);
      return open(n, 1, g);
    }).catch((e) => { if (on) fail(e); });
  }
  function pause() { if (!on) return; paused = true; audio.pause(); cancelAnimationFrame(raf); api.state('paused'); }
  function resume() { if (!on) return; paused = false; audio.play().then(() => { api.state('playing'); loop(); }).catch((e) => fail(e)); }
  function stop() {
    gen++; on = false; paused = false; cancelAnimationFrame(raf);
    try { audio.pause(); } catch (e) {}
    seekTo = null; audio.muted = false;
    curA = 0; shownKey = ''; api.state('off');
  }
  function skip(d) {
    if (!on || !info) return;
    onlyA = 0;
    const i = info.v.findIndex((x) => x.a === curA);
    const nx = info.v[i + d];
    if (nx) { repLeft = rep; curA = 0; audio.currentTime = nx.from / 1000; }
    else if (d > 0) nextSurah();
  }

  return {
    RECITER, start, pause, resume, stop, skip,
    get only() { return onlyA; },
    prepare(sura) { load(sura).catch(() => {}); },
    get on() { return on; }, get paused() { return paused; },
    setRepeat(n) { rep = Math.max(1, n | 0); repLeft = rep; },
    setRate(r) { rate = r; audio.playbackRate = r; },
    _audio: audio
  };
}
