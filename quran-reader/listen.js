// Listen: a reciter plays from where you are and each word lights up as it is recited.
// Audio and word timings come from Quran.com (the same recordings its site uses); they stream, so this
// needs a connection. One <audio> element is used throughout, so after the first tap the phone lets it
// carry on into the next sūrah and keep playing with the screen locked.

const API = 'https://api.qurancdn.com/api/qdc/audio/reciters/';
export const RECITERS = [
  [7, 'Mishary al-ʿAfasy'], [2, 'ʿAbd al-Bāsiṭ ʿAbd aṣ-Ṣamad'], [6, 'Maḥmūd Khalīl al-Ḥuṣarī'],
  [9, 'Muḥammad Ṣiddīq al-Minshāwī'], [3, 'ʿAbd ar-Raḥmān as-Sudays'], [10, 'Saʿūd ash-Shuraym'],
  [4, 'Abū Bakr ash-Shāṭirī'], [5, 'Hānī ar-Rifāʿī'], [97, 'Yāsir ad-Dawsarī']
];
// Quran.com splits a few words differently from this reader (لوما, ما لي, بعد ما …): its word n → our word
const QMAP = { '2:181': [0, 1, 2, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13], '8:6': [0, 1, 2, 3, 5, 6, 7, 8, 9, 10, 11],
  '13:37': [0, 1, 2, 3, 4, 5, 6, 7, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19], '15:7': [0, 0, 1, 2, 3, 4, 5, 6],
  '27:20': [0, 1, 2, 3, 3, 4, 5, 6, 7, 8, 9, 10], '36:22': [0, 0, 1, 2, 3, 4, 5, 6], '37:130': [0, 1, 2] };
const SILENT = 'data:audio/mpeg;base64,SUQzBAAAAAAAI1RTU0UAAAAPAAADTGF2ZjYwLjE2LjEwMAAAAAAAAAAAAAAA//NwwAAAAAAAAAAAAEluZm8AAAAPAAAACAAAA/oAR0dHR0dHR0dHR0dHYmJiYmJiYmJiYmJifHx8fHx8fHx8fHx8fJaWlpaWlpaWlpaWlrGxsbGxsbGxsbGxsbHLy8vLy8vLy8vLy8vl5eXl5eXl5eXl5eXl////////////////AAAAAExhdmM2MC4zMQAAAAAAAAAAAAAAACQC1AAAAAAAAAP6yysejgAAAAAAAAAAAAAAAAD/80DEAAAAA0gAAAAATEFNRTMuMTAwVVVVVVVVVVVVVUxBTUUzLjEwMFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVf/zQsRbAAADSAAAAABVVVVVVVVVVVVVVVVVVVVVVVVVVUxBTUUzLjEwMFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVf/zQMSkAAADSAAAAABVVVVVVVVVVVVVVVVVVVVVVVVVTEFNRTMuMTAwVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVV//NCxKMAAANIAAAAAFVVVVVVVVVVVVVVVVVVVVVVVVVVTEFNRTMuMTAwVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVV//NAxKQAAANIAAAAAFVVVVVVVVVVVVVVVVVVVVVVVVVMQU1FMy4xMDBVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVX/80LEowAAA0gAAAAAVVVVVVVVVVVVVVVVVVVVVVVVVVVMQU1FMy4xMDBVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVX/80DEpAAAA0gAAAAAVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVf/zQsSjAAADSAAAAABVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVQ==';

export function createListener(api, el) {
  const audio = el || new Audio();
  audio.preload = 'auto';
  audio.setAttribute('playsinline', '');
  let rid = 7, s = 0, info = null, on = false, paused = false, raf = 0;
  let rep = 1, repLeft = 1, curA = 0, shownKey = '', rate = 1, gen = 0;
  const cache = new Map();

  function load(sura, r = rid) {
    const key = r + ':' + sura;
    if (!cache.has(key)) {
      const p = fetch(API + r + '/audio_files?chapter=' + sura + '&segments=true')
        .then((res) => { if (!res.ok) throw new Error('http ' + res.status); return res.json(); })
        .then((d) => {
          const f = d.audio_files && d.audio_files[0]; if (!f) throw new Error('no audio');
          const v = (f.verse_timings || []).map((t) => ({
            a: +t.verse_key.split(':')[1], from: +t.timestamp_from, to: +t.timestamp_to,
            seg: (t.segments || []).filter((x) => x.length >= 3).map((x) => [+x[0], +x[1], +x[2]])
          })).sort((x, y) => x.a - y.a);
          return { url: f.audio_url, v };
        });
      p.catch(() => cache.delete(key));
      cache.set(key, p);
    }
    return cache.get(key);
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
    let w = 0;
    for (const sg of vt.seg) { if (sg[1] <= t) w = sg[0]; else break; }
    return Math.max(1, w);
  }
  function mapWord(a, n) { const m = QMAP[s + ':' + a]; return m ? m[Math.min(n, m.length) - 1] : n - 1; }

  // follow the audio: called on every frame while visible, and on timeupdate when the screen is off
  function step() {
    if (!on || !info || switching) return;          // not while a sūrah is loading or seeking: it would flash āyah 1
    const t = audio.currentTime * 1000;
    const vt = verseAt(t);
    if (vt.a !== curA) {                                   // a new āyah began: repeat the last one first?
      if (curA && vt.a === curA + 1 && repLeft > 1) {
        const prev = info.v.find((x) => x.a === curA);
        if (prev) { repLeft--; audio.currentTime = prev.from / 1000; return; }
      }
      curA = vt.a; repLeft = rep; api.ayah && api.ayah(s, curA);
    }
    const w = mapWord(vt.a, wordAt(vt, t));
    const key = vt.a + ':' + w;
    if (key !== shownKey) { shownKey = key; api.word(s, vt.a, w); }
  }
  function loop() { cancelAnimationFrame(raf); const f = () => { step(); if (on && !paused) raf = requestAnimationFrame(f); }; raf = requestAnimationFrame(f); }
  audio.addEventListener('timeupdate', step);

  audio.addEventListener('ended', async () => {
    if (!on) return;
    if (rep > 1 && repLeft > 1 && info) {                  // the last āyah of the sūrah, repeated
      const last = info.v[info.v.length - 1]; repLeft--; audio.currentTime = last.from / 1000; audio.play().catch(() => {}); return;
    }
    if (s >= 114) { stop(); api.toast('Ṣadaqa Allāhu al-ʿAẓīm'); return; }
    try { await open(s + 1, 1, gen); } catch (e) { fail(e); }
  });
  audio.addEventListener('pause', () => { if (on && !audio.ended && !paused && !switching) { paused = true; api.state('paused'); } });
  audio.addEventListener('play', () => { if (on && paused) { paused = false; api.state('playing'); loop(); } });

  let switching = false;
  async function open(sura, a, g) {
    switching = true;
    try {
      const d = await load(sura);
      if (g !== gen || !on) return;
      s = sura; info = d; curA = 0; shownKey = '';
      const vt = d.v.find((x) => x.a === a) || d.v[0];
      if (audio.src !== d.url) { audio.src = d.url; await once('loadedmetadata'); if (g !== gen || !on) return; }
      audio.currentTime = Math.max(0, (a > 1 ? vt.from : 0) / 1000);
      audio.playbackRate = rate;
      await audio.play();
      paused = false; api.state('playing'); meta(); loop();
      load(sura + 1 <= 114 ? sura + 1 : sura).catch(() => {});     // the next sūrah's timings, ready in time
    } finally { switching = false; }
  }

  function fail(e) {
    stop();
    api.toast(navigator.onLine === false ? 'Listening needs a connection' : 'Could not play that reciter. Try again or choose another.', 3200);
    api.debug && api.debug('listen', String(e));
  }

  function meta() {
    if (!('mediaSession' in navigator)) return;
    try {
      const r = RECITERS.find((x) => x[0] === rid);
      navigator.mediaSession.metadata = new MediaMetadata({ title: api.surahName(s), artist: r ? r[1] : '', album: "Qur'an Reader",
        artwork: [{ src: api.base + 'icon-512.png', sizes: '512x512', type: 'image/png' }] });
      navigator.mediaSession.setActionHandler('play', () => resume());
      navigator.mediaSession.setActionHandler('pause', () => pause());
      navigator.mediaSession.setActionHandler('nexttrack', () => skip(1));
      navigator.mediaSession.setActionHandler('previoustrack', () => skip(-1));
    } catch (e) {}
  }

  // start from s:a. Call from the tap itself: the phone only allows sound that a tap starts.
  function start(sura, a) {
    gen++; on = true; paused = false;
    if (audio.paused && !audio.src) { audio.src = SILENT; audio.play().catch(() => {}); }   // unlock the element in the tap
    api.state('loading');
    return open(sura, a, gen).catch((e) => { if (on) fail(e); });
  }
  function pause() { if (!on) return; paused = true; audio.pause(); cancelAnimationFrame(raf); api.state('paused'); }
  function resume() { if (!on) return; paused = false; audio.play().then(() => { api.state('playing'); loop(); }).catch((e) => fail(e)); }
  function stop() {
    gen++; on = false; paused = false; cancelAnimationFrame(raf);
    try { audio.pause(); } catch (e) {}
    curA = 0; shownKey = ''; api.state('off');
  }
  function skip(d) {
    if (!on || !info) return;
    const i = info.v.findIndex((x) => x.a === curA);
    const nx = info.v[i + d];
    if (nx) { repLeft = rep; curA = 0; audio.currentTime = nx.from / 1000; }
    else if (d > 0 && s < 114) open(s + 1, 1, gen).catch(fail);
  }

  return {
    RECITERS, start, pause, resume, stop, skip,
    prepare(sura) { load(sura).catch(() => {}); },
    get on() { return on; }, get paused() { return paused; },
    setReciter(id) { if (id === rid) return; rid = id; if (on) { const a = curA || 1; start(s, a); } },
    setRepeat(n) { rep = Math.max(1, n | 0); repLeft = rep; },
    setRate(r) { rate = r; audio.playbackRate = r; },
    get reciter() { return rid; },
    _audio: audio
  };
}
