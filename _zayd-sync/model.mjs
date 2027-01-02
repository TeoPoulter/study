// Writes zayd/model-s/0..13: the smaller form of the recitation model, made from the published int8 model by the same
// recipe Āyah Captions' server uses (revise/model-s.json and .bin). Every part is checked against its hash.
//   node _zayd-sync/model.mjs <model_int8.onnx> <ayah-captions folder>
import fs from 'node:fs'; import path from 'node:path'; import crypto from 'node:crypto';
const [src, ac] = process.argv.slice(2), here = path.dirname(new URL(import.meta.url).pathname), out = path.join(here, '../zayd/model-s');
const Q = JSON.parse(fs.readFileSync(path.join(ac, 'revise/model-s.json'))), lit = fs.readFileSync(path.join(ac, 'revise/model-s.bin')), M = fs.readFileSync(src);
const all = Buffer.alloc(Q.size); let at = 0;
for (const [kind, from, len, per, scale] of Q.segs) {
  if (kind === 'l') lit.copy(all, at, from, from + len);
  else if (kind === 'c') M.copy(all, at, from, from + len);
  else { const S = new Float32Array(new Uint8Array(lit.subarray(scale, scale + Math.ceil(len / per) * 4)).buffer);
    for (let i = 0; i < len; i++) { const v = Math.fround(M.readFloatLE(from + i * 4) / S[Math.floor(i / per)]); let w = Math.round(v); if (Math.abs(v % 1) === 0.5) w = 2 * Math.round(v / 2); all.writeInt8(w > 127 ? 127 : w < -127 ? -127 : w, at + i); } }
  at += len;
}
fs.mkdirSync(out, { recursive: true });
Q.parts.forEach((hash, n) => { const b = all.subarray(n * Q.part, Math.min(Q.size, (n + 1) * Q.part)); if (crypto.createHash('sha256').update(b).digest('hex') !== hash) throw new Error('part ' + n + ' does not match'); fs.writeFileSync(path.join(out, String(n)), b); });
console.log('wrote', Q.parts.length, 'parts');
