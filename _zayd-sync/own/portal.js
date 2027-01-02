// When a Madrasa Desk portal has this page open inside its own, it is told what was practised, so the teacher sees it
// with the rest of Murājaʿah: sūrah, āyāt, words, mistakes and time. No sound and no words of his leave the device.
const PORTALS = ['https://portal.madrasadesk.co.uk'];
const inside = window.parent !== window;
if (inside) document.documentElement.classList.add('zd-inside');
let at = 0, done = new Set(), noted = new WeakSet(), upto = 0;
export function report({ at: startedAt, seen, log, q }) {
  if (!inside) return;
  if (startedAt !== at) { at = startedAt; done = new Set(); noted = new WeakSet(); upto = startedAt; }
  const by = new Map();
  const row = (s, a) => { let r = by.get(s); if (!r) by.set(s, r = { s, a1: a, a2: a, words: 0, mistakes: 0, secs: 0 }); r.a1 = Math.min(r.a1, a); r.a2 = Math.max(r.a2, a); return r; };
  for (const key of seen) {
    if (done.has(key)) continue; done.add(key);
    const s = Math.floor(key / 1000), a = key % 1000, r = row(s, a);
    for (let i = q.surahStart[s - 1]; i < q.W.length && q.surah[i] === s && q.ayah[i] <= a; i++) if (q.ayah[i] === a) r.words++;
  }
  for (const x of log) if (x.kind === 'mistake' && !noted.has(x)) { noted.add(x); row(q.surah[x.i], q.ayah[x.i]).mistakes++; }
  if (!by.size) return;
  const entries = [...by.values()], now = Date.now();
  entries[0].secs = Math.max(0, Math.min(900, Math.round((now - upto) / 1000))); upto = now;
  for (const origin of PORTALS) window.parent.postMessage({ type: 'zayd:practice', entries }, origin);
}
