// What you have revised and where you slip, kept on this device. Used for weak spots, progress and the daily plan.
import { mine } from './who.js';
const KEY = mine('memory'); let data = null;
const day = (t = Date.now()) => Math.floor((t - new Date().getTimezoneOffset() * 60000) / 86400000);
function load() { if (!data) { try { data = JSON.parse(localStorage.getItem(KEY)); } catch (e) {} const obj = (x) => !!x && typeof x === 'object' && !Array.isArray(x); if (!obj(data)) data = {}; if (!obj(data.a)) data.a = {}; for (const k of Object.keys(data.a)) if (!Array.isArray(data.a[k]) || data.a[k].some((x) => !Number.isFinite(x))) delete data.a[k]; if (!obj(data.plan) || !Array.isArray(data.plan.juz)) data.plan = { juz: [], pace: 2 }; if (data.known && !(obj(data.known) && [data.known.juz, data.known.surah].some(Array.isArray))) delete data.known; } return data; }
let timer = 0; const save = () => { clearTimeout(timer); timer = setTimeout(flush, 400); };
export function flush() { clearTimeout(timer); try { localStorage.setItem(KEY, JSON.stringify(load())); } catch (e) {} }
// a: key "s:a" -> [slips recently (fades), clean recitals in a row, last day recited]
export function recited(s, a, slipped) {
  const m = load().a, k = s + ':' + a, x = m[k] || [0, 0, 0];
  if (slipped) { x[0] = Math.min(9, x[0] + 1); x[1] = 0; } else { x[1]++; if (x[1] >= 3) x[0] = 0; else if (x[0] > 0 && x[1] >= 2) x[0]--; }
  x[2] = day(); m[k] = x; save();
}
export const weak = () => Object.entries(load().a).filter(([, x]) => x[0] > 0).map(([k, x]) => { const [s, a] = k.split(':').map(Number); return { s, a, slips: x[0], clean: x[1], day: x[2] }; }).sort((p, q) => q.slips - p.slips || p.day - q.day);
export function forgive(s, a) { const m = load().a, x = m[s + ':' + a]; if (x) { x[0] = Math.max(0, x[0] - 1); save(); } }
// how a list of āyāt stands: share recited, slips, days since the oldest of them was last recited
export function standing(list) {
  const m = load().a, now = day(); let seen = 0, slips = 0, oldest = 0; for (const k of list) { const x = m[k]; if (!x) continue; seen++; slips += x[0]; oldest = Math.max(oldest, now - x[2]); }
  const share = list.length ? seen / list.length : 0; return { share, slips, days: seen ? oldest : null, state: share < 0.5 ? 'new' : slips > list.length * 0.04 + 1 ? 'shaky' : oldest > 21 ? 'due' : 'strong' };
}
// how many āyāt were recited in the last n days, and how many of them had slips
export function recent(n) { const now = day(); let c = 0, slips = 0; for (const x of Object.values(load().a)) if (now - x[2] < n) { c++; if (x[0] > 0) slips++; } return { ayat: c, slips }; }
export const plan = () => load().plan; export function setPlan(p) { load().plan = p; save(); }
const slipIn = (k) => k && !k.juz && k.surah && k.surah.length === 1 && k.surah[0] === 94;      // "pick a sūrah for me" was once kept as all he knows
export const known = () => { const k = load().known; return !k || slipIn(k) ? null : k; }; export function setKnown(k) { load().known = k; save(); }      // what he says he has memorised
export const today = day;
export function clear() { data = { a: {}, plan: load().plan }; flush(); }
