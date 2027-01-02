// When a Madrasa Desk portal has this page open inside its own, it is told what was practised, so the teacher sees it
// with the rest of Murājaʿah: sūrah, āyāt, words, mistakes and time. No sound and no words of his leave the device.
const PORTALS = ['https://portal.madrasadesk.co.uk'];
const inside = window.parent !== window;
if (inside) document.documentElement.classList.add('zd-inside');
let at = 0, done = new Set(), noted = new WeakSet(), upto = 0, flushNow = null;
// The portal asks for what is left before he leaves its page.
window.addEventListener('message', (e) => { if (inside && e.source === window.parent && PORTALS.includes(e.origin) && e.data && e.data.type === 'zayd:flush' && flushNow) flushNow(); });
export const onFlush = (fn) => { flushNow = fn; };
// said: "word@visit" for every word his place has passed, so going over it again counts again. A slip is held back for
// a while (unless this is the end), in case it is withdrawn with "I said that right".
export function report({ at: startedAt, said, log, end, q }, final = false) {
  if (!inside) return;
  if (startedAt !== at) { at = startedAt; done = new Set(); noted = new WeakSet(); upto = startedAt; }
  const now = Date.now(), by = new Map();
  const row = (s, a) => { let r = by.get(s); if (!r) by.set(s, r = { s, a1: a, a2: a, words: 0, mistakes: 0, secs: 0 }); r.a1 = Math.min(r.a1, a); r.a2 = Math.max(r.a2, a); return r; };
  for (const id of said) if (!done.has(id)) { done.add(id); const i = parseInt(id, 10); row(q.surah[i], q.ayah[i]).words++; }
  for (const x of log) if (x.kind === 'mistake' && !noted.has(x) && (final || now - startedAt - x.t > 45000)) { noted.add(x); row(q.surah[x.i], q.ayah[x.i]).mistakes++; }
  // time counts even when nothing is new, as when one page is gone over again; a long gap means the phone was locked
  let secs = Math.round((now - upto) / 1000); if (secs > 180) secs = 30;
  if (!by.size) { if (end < 0 || secs < (final ? 5 : 20)) return; row(q.surah[end], q.ayah[end]); }
  const entries = [...by.values()]; entries[0].secs = Math.max(0, secs); upto = now;
  for (const origin of PORTALS) window.parent.postMessage({ type: 'zayd:practice', entries }, origin);
}
