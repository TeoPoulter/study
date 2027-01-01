// Server for the unlisted Hifz timer (/hifz/): keeps the timer in step between the app and the iPhone button, and sends the
// reminders. Cloudflare Worker `hifz-sync`, D1 database `hifz` bound as DB, cron */15 * * * *.
// Built from head.js + ../hifz/core.js + body.js by build.sh. Deploy worker.js by pasting it into the dashboard editor.
// Hifz timer rules, used by the page (app.js) and, pasted whole, by the server (_hifz-sync/worker.js). Keep both the same.
// State changes only through apply(state, op); every op has an id and a time, so it can be sent again safely.
const MIN = 60000, GAP = 5 * MIN, LONG = 180;
const num = (v, lo, hi, def) => typeof v === "number" && isFinite(v) ? Math.min(hi, Math.max(lo, v)) : def;
const okId = (v) => typeof v === "string" && /^[a-z0-9]{6,40}$/.test(v);
const blank = () => ({ v: 3, goal: 60, min: 15, roll: 4, nudge: true, sessions: [], run: null });
function cleanSession(s) {
  if (!s || !okId(s.id) || !num(s.at, 1, 8e15, 0) || !num(s.mins, 0, 1440, 0)) return null;
  return { id: s.id, at: s.at, mins: Math.max(1, Math.round(num(s.mins, 1, 1440, 1))), fresh: num(s.fresh, 0, 99, 0), rev: num(s.rev, 0, 604, 0), end: num(s.end, 0, 8e15, 0) };
}
function clean(d) {
  const b = blank(); if (!d || typeof d !== "object" || !Array.isArray(d.sessions)) return null;
  b.goal = num(d.goal, 5, 240, 60); b.min = num(d.min, 5, b.goal, Math.min(15, b.goal)); b.roll = num(d.roll, 0, 6, 4); b.nudge = d.nudge !== false;
  const seen = new Set();
  for (const x of d.sessions.slice(-5000)) { const s = cleanSession(x); if (s && !seen.has(s.id)) { seen.add(s.id); b.sessions.push(s); } }
  const r = d.run;
  if (r && okId(r.id) && num(r.at, 1, 8e15, 0)) b.run = { id: r.id, at: r.at, acc: num(r.acc, 0, 8e15, 0), from: num(r.from, 1, 8e15, 0) || null, fresh: num(r.fresh, 0, 99, 0), rev: num(r.rev, 0, 604, 0) };
  return b;
}
const ran = (S, now) => S.run ? S.run.acc + (S.run.from ? Math.max(0, now - S.run.from) : 0) : 0;
function apply(S, o) {
  const t = o.t, drop = (id) => { S.sessions = S.sessions.filter((s) => s.id !== id); };
  if (o.op === "start" && !S.run) {
    // Coming straight back (within five minutes) carries on the same session.
    const last = S.sessions.reduce((a, s) => s.end && (!a || s.end > a.end) ? s : a, null);
    if (last && t >= last.end && t - last.end < GAP) { drop(last.id); S.run = { id: last.id, at: last.at, acc: last.mins * MIN, from: t, fresh: last.fresh, rev: last.rev }; }
    else if (okId(o.sid)) S.run = { id: o.sid, at: t, acc: 0, from: t, fresh: 0, rev: 0 };
  } else if (o.op === "pause" && S.run && S.run.from) { S.run.acc = ran(S, t); S.run.from = null; }
  else if (o.op === "resume" && S.run && !S.run.from) S.run.from = t;
  else if (o.op === "stop" && S.run) {   // one-tap stop: under a minute is not kept, very long runs are capped
    const m = ran(S, t) / MIN, r = S.run; S.run = null;
    if (m >= 1) S.sessions.push({ id: r.id, at: r.at, mins: Math.min(LONG, Math.round(m)), fresh: r.fresh, rev: r.rev, end: t });
  } else if (o.op === "drop") S.run = null;
  else if (o.op === "put") { const s = cleanSession(o.s); if (s) { drop(s.id); S.sessions.push(s); if (S.run && S.run.id === s.id) S.run = null; } }
  else if (o.op === "del") drop(o.sid);
  else if (o.op === "set") { const c = clean({ ...S, ...(o.set && typeof o.set === "object" ? { goal: o.set.goal ?? S.goal, min: o.set.min ?? S.min, roll: o.set.roll ?? S.roll, nudge: o.set.nudge ?? S.nudge } : {}) }); S.goal = c.goal; S.min = c.min; S.roll = c.roll; S.nudge = c.nudge; }
  return S;
}
// A day is named by its London date; it turns over at S.roll, not midnight.
const LON = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/London", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", hourCycle: "h23" });
function london(t) { const p = {}; for (const x of LON.formatToParts(t)) p[x.type] = x.value; return { day: Date.UTC(+p.year, p.month - 1, +p.day) / 864e5, hour: +p.hour }; }
const dayNo = (S, t) => { const l = london(t); return l.hour < S.roll ? l.day - 1 : l.day; };
function doneToday(S, now) {
  const d = dayNo(S, now); let m = 0;
  for (const s of S.sessions) if (now - s.at < 3 * 864e5 && dayNo(S, s.at) === d) m += s.mins;
  return S.run && dayNo(S, S.run.at) === d ? m + ran(S, now) / MIN : m;
}
const hm = (m) => m < 60 ? m + "m" : Math.floor(m / 60) + "h" + (m % 60 ? " " + m % 60 + "m" : "");
const ORIGIN = "https://studyinmadinah.uk", MAX_USERS = 40;
const PUSH_HOSTS = [/^web\.push\.apple\.com$/, /^fcm\.googleapis\.com$/, /^updates\.push\.services\.mozilla\.com$/, /(^|\.)notify\.windows\.com$/];
const enc = new TextEncoder();
const b64u = (b) => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const unb64 = (s) => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));
const sha = async (s) => [...new Uint8Array(await crypto.subtle.digest("SHA-256", enc.encode(s)))].map((b) => b.toString(16).padStart(2, "0")).join("");
const rid = () => crypto.randomUUID().replace(/-/g, "");
const join = (...a) => { const o = new Uint8Array(a.reduce((n, x) => n + x.length, 0)); let i = 0; for (const x of a) { o.set(x, i); i += x.length; } return o; };

let ready;
const setup = (db) => ready ||= db.batch([
  db.prepare("CREATE TABLE IF NOT EXISTS people (id TEXT PRIMARY KEY, tap TEXT NOT NULL UNIQUE, doc TEXT NOT NULL, rev INTEGER NOT NULL)"),
  db.prepare("CREATE TABLE IF NOT EXISTS keys (id INTEGER PRIMARY KEY, pub TEXT NOT NULL, jwk TEXT NOT NULL)"),
]).catch((e) => { ready = null; throw e; });

// Read, change, write back; try again if something else wrote in between. doc = { S, ops: recent op ids, sub, sent, long }
async function change(db, col, val, fn) {
  for (let i = 0; i < 5; i++) {
    const row = await db.prepare(`SELECT id, doc, rev FROM people WHERE ${col} = ?`).bind(val).first();
    if (!row) return null;
    const d = JSON.parse(row.doc), out = await fn(d);
    const w = await db.prepare("UPDATE people SET doc = ?, rev = rev + 1 WHERE id = ? AND rev = ?").bind(JSON.stringify(d), row.id, row.rev).run();
    if (w.meta.changes === 1) return { d, out };
  }
  throw new Error("busy");
}
async function vapid(db) {
  let k = await db.prepare("SELECT pub, jwk FROM keys WHERE id = 1").first();
  if (!k) {
    const p = await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"]);
    await db.prepare("INSERT OR IGNORE INTO keys (id, pub, jwk) VALUES (1, ?, ?)").bind(b64u(await crypto.subtle.exportKey("raw", p.publicKey)), JSON.stringify(await crypto.subtle.exportKey("jwk", p.privateKey))).run();
    k = await db.prepare("SELECT pub, jwk FROM keys WHERE id = 1").first();
  }
  return k;
}
// Web Push: RFC 8291 encryption and a VAPID signature. Returns the push service's status.
async function push(db, sub, msg, send = fetch) {
  const k = await vapid(db), ua = unb64(sub.p256dh), salt = crypto.getRandomValues(new Uint8Array(16));
  const me = await crypto.subtle.generateKey({ name: "ECDH", namedCurve: "P-256" }, true, ["deriveBits"]);
  const mine = new Uint8Array(await crypto.subtle.exportKey("raw", me.publicKey));
  const theirs = await crypto.subtle.importKey("raw", ua, { name: "ECDH", namedCurve: "P-256" }, false, []);
  const shared = await crypto.subtle.deriveBits({ name: "ECDH", public: theirs }, me.privateKey, 256);
  const hk = async (ikm, s, info, n) => new Uint8Array(await crypto.subtle.deriveBits({ name: "HKDF", hash: "SHA-256", salt: s, info }, await crypto.subtle.importKey("raw", ikm, "HKDF", false, ["deriveBits"]), n * 8));
  const ikm = await hk(shared, unb64(sub.auth), join(enc.encode("WebPush: info\0"), ua, mine), 32);
  const key = await crypto.subtle.importKey("raw", await hk(ikm, salt, enc.encode("Content-Encoding: aes128gcm\0"), 16), "AES-GCM", false, ["encrypt"]);
  const body = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv: await hk(ikm, salt, enc.encode("Content-Encoding: nonce\0"), 12) }, key, join(enc.encode(JSON.stringify(msg)), new Uint8Array([2]))));
  const h = b64u(enc.encode('{"typ":"JWT","alg":"ES256"}')), c = b64u(enc.encode(JSON.stringify({ aud: new URL(sub.endpoint).origin, exp: Math.floor(Date.now() / 1000) + 43200, sub: ORIGIN + "/hifz/" })));
  const jwk = await crypto.subtle.importKey("jwk", JSON.parse(k.jwk), { name: "ECDSA", namedCurve: "P-256" }, false, ["sign"]);
  const sig = b64u(await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, jwk, enc.encode(`${h}.${c}`)));
  const r = await send(sub.endpoint, { method: "POST", body: join(salt, new Uint8Array([0, 0, 16, 0, 65]), mine, body),
    headers: { Authorization: `vapid t=${h}.${c}.${sig}, k=${k.pub}`, "Content-Encoding": "aes128gcm", "Content-Type": "application/octet-stream", TTL: "3600", Urgency: "high", Topic: "hifz" } });
  return r.status;
}
function goodSub(s) {
  try { const u = new URL(s.endpoint); return u.protocol === "https:" && s.endpoint.length < 1000 && PUSH_HOSTS.some((r) => r.test(u.hostname)) && unb64(s.p256dh).length === 65 && unb64(s.auth).length === 16; } catch { return false; }
}
// What, if anything, to send at this check. Even hours, 6am to 10pm London time, until the goal is done.
function due(d, now) {
  const S = d.S, l = london(now), slot = l.day + ":" + l.hour;
  if (S.run) {
    if (S.run.from && ran(S, now) > 90 * MIN && d.long !== S.run.id) return { set: { long: S.run.id }, msg: { title: "Is your timer still running?", body: `It's been going for ${hm(Math.floor(ran(S, now) / MIN))}. Stop it if you've finished.` } };
    if (S.run.from) return null;
  }
  const left = Math.ceil(S.goal - doneToday(S, now));
  if (!S.nudge || l.hour < 6 || l.hour > 22 || l.hour % 2 || d.sent === slot || left <= 0) return null;
  const none = left >= S.goal;
  return { set: { sent: slot }, msg: { title: none ? "Time for your hifz" : `${hm(left)} of hifz left today`, body: none ? `${hm(left)} to do today. Even 15 minutes now counts.` : "You've made a start. Carry on when you can." } };
}
async function tick(db, now, send) {
  await setup(db);
  for (const row of (await db.prepare("SELECT id, doc FROM people").all()).results) {
    try {
      const d = JSON.parse(row.doc); if (!d.sub || !due(d, now)) continue;
      const r = await change(db, "id", row.id, (x) => { const g = x.sub ? due(x, now) : null; if (g) Object.assign(x, g.set); return g; });   // mark first, so it is never sent twice
      if (!r || !r.out) continue;
      const code = await push(db, r.d.sub, r.out.msg, send);
      if (code === 404 || code === 410) await change(db, "id", row.id, (x) => { if (x.sub && x.sub.endpoint === r.d.sub.endpoint) x.sub = null; });
      else if (code >= 300) console.log("push failed", code);
    } catch (e) { console.log("tick", e.message); }
  }
}
async function handle(request, db, send) {
  const origin = request.headers.get("Origin") || "", path = new URL(request.url).pathname, now = Date.now();
  const headers = { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", Vary: "Origin", "X-Robots-Tag": "noindex" };
  if (origin === ORIGIN) headers["Access-Control-Allow-Origin"] = origin;
  const reply = (x, status = 200) => new Response(JSON.stringify(x), { status, headers });
  const say = (s, status = 200) => new Response(s, { status, headers: { ...headers, "Content-Type": "text/plain; charset=utf-8" } });
  if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: { ...headers, "Access-Control-Allow-Methods": "POST", "Access-Control-Allow-Headers": "Content-Type", "Access-Control-Max-Age": "86400" } });
  await setup(db);
  // The iPhone button: one address that starts or stops the timer. It can do nothing else and shows no history.
  const m = /^\/(tap|start|stop)\/([a-f0-9]{32})$/.exec(path);
  if (m && (request.method === "GET" || request.method === "POST")) {
    const r = await change(db, "tap", await sha(m[2]), (d) => {
      const S = d.S, on = !!(S.run && S.run.from);
      if (m[1] === "start" ? on : m[1] === "stop" ? !S.run : false) return on ? "Already running" : "Not running";
      const go = m[1] === "start" || (m[1] === "tap" && !on);
      if (go) { apply(S, { op: S.run ? "resume" : "start", t: now, sid: rid() }); const left = Math.ceil(S.goal - doneToday(S, now)); return left > 0 ? `Started. ${hm(left)} to go today` : "Started. Goal already done today"; }
      const ms = ran(S, now); apply(S, { op: "stop", t: now });
      if (ms < MIN) return "Stopped. Under a minute, so not saved";
      const left = Math.ceil(S.goal - doneToday(S, now));
      return `Stopped. ${hm(Math.min(LONG, Math.round(ms / MIN)))} saved. ` + (left > 0 ? `${hm(left)} to go` : "Goal done, alhamdulillah");
    });
    return r ? say(r.out) : say("This button isn't linked. Copy the link from the Hifz app again.", 404);
  }
  if (request.method !== "POST" || path !== "/sync") return reply({ error: "Not found" }, 404);
  if (origin !== ORIGIN) return reply({ error: "Not allowed" }, 403);
  let b; try { const t = await request.text(); if (t.length > 1500000) return reply({ error: "Too large" }, 413); b = JSON.parse(t); } catch { return reply({ error: "Bad request" }, 400); }
  if (!b || typeof b.code !== "string" || !/^[a-f0-9]{32}$/.test(b.code)) return reply({ error: "Bad request" }, 400);
  const id = await sha(b.code), tap = (await sha("tap:" + b.code)).slice(0, 32);
  if (!await db.prepare("SELECT 1 FROM people WHERE id = ?").bind(id).first()) {
    if ((await db.prepare("SELECT COUNT(*) n FROM people").first()).n >= MAX_USERS) return reply({ error: "Full" }, 403);
    await db.prepare("INSERT OR IGNORE INTO people (id, tap, doc, rev) VALUES (?, ?, ?, 0)").bind(id, await sha(tap), JSON.stringify({ S: clean(b.base) || blank(), ops: [], sub: null })).run();
  }
  const fresh = b.sub && goodSub(b.sub) ? { endpoint: b.sub.endpoint, p256dh: b.sub.p256dh, auth: b.sub.auth } : null;
  if (b.sub && !fresh) return reply({ error: "Bad subscription" }, 400);
  const ops = Array.isArray(b.ops) ? b.ops.slice(0, 500) : [];
  const r = await change(db, "id", id, (d) => {
    for (const o of ops) {
      if (!o || !okId(o.id) || !num(o.t, 1, 8e15, 0) || d.ops.includes(o.id)) continue;
      apply(d.S, { ...o, t: Math.min(o.t, now + 5000) }); d.ops.push(o.id);
    }
    d.ops = d.ops.slice(-600); d.S = clean(d.S);
    if (fresh) d.sub = fresh; else if (b.sub === false) d.sub = null;
  });
  let test; if (b.test && r.d.sub) test = await push(db, r.d.sub, { title: "Reminders are on", body: "You'll get one every 2 hours from 6am until your goal is done." }, send);
  return reply({ S: r.d.S, tap, key: (await vapid(db)).pub, push: !!r.d.sub, test });
}
export default {
  async fetch(request, env) {
    try { return await handle(request, env.DB); } catch (e) { console.log(e.message); return new Response('{"error":"Try again"}', { status: 503, headers: { "Content-Type": "application/json", "Access-Control-Allow-Origin": ORIGIN } }); }
  },
  async scheduled(event, env) { await tick(env.DB, event.scheduledTime); },
};
export { handle, tick, due, push };
