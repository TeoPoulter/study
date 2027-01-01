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
