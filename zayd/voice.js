// The page's own speaking voice: short lines recorded beforehand in one natural voice, so nothing is made up while he
// drives and it works with no signal. It says sūrah names, numbers and small talk. It never says a word of the Qur'an:
// that is always a reciter.
let index = null, bytes = null, loading = null; const ready = new Map();
export function loadVoice(url) {
  return loading ||= fetch(url).then((r) => { if (!r.ok) throw new Error('voice ' + r.status); return r.arrayBuffer(); }).then((b) => {
    const n = new DataView(b).getUint32(0, true); index = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n))); bytes = b.slice(4 + n);
  }).catch(() => { loading = null; });
}
export const canSay = (ids) => !!index && ids.length > 0 && ids.every((i) => index[i]);
export async function clip(ctx, id) {
  if (ready.has(id)) return ready.get(id);
  const [at, len] = index[id], b = await ctx.decodeAudioData(bytes.slice(at, at + len)); ready.set(id, b); if (ready.size > 40) ready.delete(ready.keys().next().value); return b;
}
export const leftClip = (n) => n <= 30 ? 'l' + Math.max(0, n) : 'l' + Math.min(280, Math.max(40, Math.round(n / 10) * 10));
export const slipsClip = (n) => 'm' + Math.min(21, n);
// What to answer to small talk. seen: how many times something has been answered lately.
const one = (list) => list[Math.floor(Math.random() * list.length)];
export function reply(kind, text, again) {
  if (kind === 'salam') return ['salam'];                 // the closing line, 'jannah', is another voice: a deep Arab one, his choice
  if (kind === 'hello') return [again ? 'ready' : one(['hello1', 'hello2'])];
  if (kind === 'how') return [/how|alright|all right|good|ok/i.test(text) ? one(['how1', 'how2']) : one(['notmuch', 'how2', ...(/\b(?:bro|bruv|man|akhi|bird|g)\b/i.test(text) ? ['allgood'] : [])])];
  if (kind === 'back') return ['goodgood'];
  if (kind === 'fine') return [/ham/i.test(text) ? 'fine1' : 'fine2'];
  if (kind === 'jazak') return ['wa'];
  return ['anytime'];
}
