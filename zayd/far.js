// The large speech model behind /api/revise/hear, and /api/revise/meant for sentences that are no plain request. For the
// signed-in owner, and for anyone who said yes to sharing, during a session being shared. If either is slow or away, the page carries on with its own small ear.
let off = 0, slow = 0;
export const canAsk = () => navigator.onLine !== false && Date.now() > off;
// 8-bit µ-law: half the size of plain sound and just as clear to the model, which matters on a phone in a moving car
export function small(x) {
  const b = new Uint8Array(44 + x.length), v = new DataView(b.buffer), w = (o, t) => { for (let i = 0; i < t.length; i++) b[o + i] = t.charCodeAt(i); };
  w(0, 'RIFF'); v.setUint32(4, 36 + x.length, true); w(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 7, true); v.setUint16(22, 1, true); v.setUint32(24, 16000, true); v.setUint32(28, 16000, true); v.setUint16(32, 1, true); v.setUint16(34, 8, true); w(36, 'data'); v.setUint32(40, x.length, true);
  for (let i = 0; i < x.length; i++) { let s = Math.round(Math.max(-1, Math.min(1, x[i])) * 32635); const sign = s < 0 ? 128 : 0; s = Math.abs(s) + 132; const e = Math.max(0, 24 - Math.clz32(s)); b[44 + i] = ~(sign | (e << 4) | ((s >> (e + 3)) & 15)); } return b.buffer;
}
function wav(x) {
  const b = new ArrayBuffer(44 + x.length * 2), v = new DataView(b), w = (o, t) => { for (let i = 0; i < t.length; i++) v.setUint8(o + i, t.charCodeAt(i)); };
  w(0, 'RIFF'); v.setUint32(4, 36 + x.length * 2, true); w(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true); v.setUint32(24, 16000, true); v.setUint32(28, 32000, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); w(36, 'data'); v.setUint32(40, x.length * 2, true);
  for (let i = 0; i < x.length; i++) v.setInt16(44 + i * 2, Math.max(-1, Math.min(1, x[i])) * 32767, true); return b;
}
async function ask() { return null; }      // this copy has no server
// {text}, with nothing in it when the sound was no speech: the model then makes something up, and is unsure of it
// names: the sūrahs he is most likely to say next, so that a name is not written down as a commoner one
// The names it is given to help it can be all it writes down when there was only noise, or somebody else talking: "Surah Al-Jumuah,
// Surah Al-Jumuah". Nobody says that. It is asked once more without them, and if it is names again there was nothing to hear.
const onlyNames = (t) => { const l = t.split(/[,.;]+/).map((x) => x.trim()).filter(Boolean); return l.some((x, i) => /^sura[ht]? /i.test(x) && l.filter((y) => y.toLowerCase() === x.toLowerCase()).length > 2) || l.length > 1 && l.every((x) => /^(?:and )?sura[ht]? [a-z'’ʿʾ -]{2,22}$/i.test(x)) && (new Set(l.map((x) => x.toLowerCase())).size < l.length || l.length > 2); };
const MOST = 14 * 16000;      // of a long talk only the end is asked about: what he wants comes last
export async function writtenDown(samples, id, names = '', again = false) {
  if (samples.length > MOST) samples = samples.slice(-MOST);
  const sec = samples.length / 16000, r = await ask('hear', small(samples), 4800 + sec * 250, id, names); if (!r) return null;
  if (onlyNames(r.text)) return again || !names ? { text: '', unsure: true } : writtenDown(samples, id, '', true);
  const w = r.text.toLowerCase().replace(/[^a-z0-9 ]/g, '').split(' ').filter(Boolean), odd = (r.lp !== null && r.lp < -1) || (w.length > 8 && new Set(w).size < w.length * 0.4) || w.length > 8 + sec * 6 || /^(?:thank you|thanks for watching|you|bye)[. ]*$/i.test(r.text); if (/notes on the qur/i.test(r.text) || (sec > 6 && /^(?:(?:and|hey zayd)\W+)?sura[ht]? [a-z'’ʿʾ -]{2,22}\W*$/i.test(r.text))) return { text: '', unsure: true };      // a long stretch of sound and nothing but a name from the list it was given
  return { text: odd ? '' : r.text, unsure: r.lp !== null && r.lp < -0.72 };      // real speech scores above -0.7, road noise written down as words below -0.75
}
export const meaning = (text, before, id, open = '', now = '') => ask('meant', JSON.stringify({ text, before, ...(open ? { open } : {}), now }), 3500, id);
