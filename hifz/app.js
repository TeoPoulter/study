"use strict";
const $ = (id) => document.getElementById(id), KEY = "hifz.v3", API = "https://hifz-sync.teojop.workers.dev/sync";
const rid = () => [...crypto.getRandomValues(new Uint8Array(16))].map((b) => b.toString(16).padStart(2, "0")).join("");
const okCode = (c) => typeof c === "string" && /^[a-f0-9]{32}$/.test(c);
// D.base is the last state from the server; D.q holds changes it hasn't confirmed. What's shown is base plus q.
let D = { code: rid(), base: blank(), q: [], known: false, tap: "", push: false, key: "" };
function load(text) { const d = JSON.parse(text), b = clean(d && d.base); if (!b || !okCode(d.code)) return false; D = { code: d.code, base: b, q: Array.isArray(d.q) ? d.q.filter((o) => o && okId(o.id)) : [], known: !!d.known, tap: okCode(d.tap) ? d.tap : "", push: !!d.push, key: String(d.key || "") }; return true; }
function old(d) {   // data from the first version of the timer
  if (!d || !Array.isArray(d.sessions)) return null;
  const c = clean({ ...d, goal: d.v === 2 ? d.goal : d.goal === 30 ? 60 : d.goal, sessions: d.sessions.map((s, i) => ({ ...s, id: s && s.id || rid() })), run: d.run && { ...d.run, id: d.run.id || rid() } }); return c;
}
try { const t = localStorage.getItem(KEY); if (!t || !load(t)) { const c = old(JSON.parse(localStorage.getItem("hifz.v1"))); if (c) D.base = c; } } catch (e) {}
let S; const view = () => { S = clean(D.base); for (const o of D.q) apply(S, o); };
function keep() { try { localStorage.setItem(KEY, JSON.stringify(D)); } catch (e) { toast("Couldn't save on this device"); } }
function act(op, more) { D.q.push({ id: rid(), t: Date.now(), op, ...more }); view(); keep(); draw(); sync(); }

let busy = false, again = false;
async function sync(extra) {
  if (busy && !extra) { again = true; return null; }
  while (busy) await new Promise((r) => setTimeout(r, 100));
  busy = true; again = false; const sent = D.q.slice(0, 500), code = D.code; let out = null;
  try {
    const r = await fetch(API, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ code, ops: sent, base: D.known ? undefined : D.base, ...extra }), signal: AbortSignal.timeout(12000) });
    const j = r.ok ? await r.json() : null, b = j && clean(j.S);
    if (b && code === D.code) { const ids = new Set(sent.map((o) => o.id)); D.base = b; D.q = D.q.filter((o) => !ids.has(o.id)); D.known = true; D.tap = okCode(j.tap) ? j.tap : ""; D.push = !!j.push; D.key = j.key; out = j; view(); keep(); draw(); }
  } catch (e) {}
  busy = false; $("off").hidden = !!out || !D.q.length; if (again) sync(); return out;
}

let toastT;
function toast(msg, undo) {
  const t = $("toast"); t.textContent = msg; t.hidden = false;
  if (undo) { const b = document.createElement("button"); b.textContent = "Undo"; b.onclick = () => { undo(); t.hidden = true; }; t.append(b); }
  clearTimeout(toastT); toastT = setTimeout(() => t.hidden = true, 6000);
}
const C = 2 * Math.PI * 92; $("arc").style.strokeDasharray = C;
function tick() {
  const now = Date.now(), sec = Math.floor(ran(S, now) / 1000), h = Math.floor(sec / 3600), p = (n) => String(n).padStart(2, "0");
  const all = doneToday(S, now), part = Math.min(1, all / S.goal);
  $("time").textContent = S.run ? (h ? h + ":" : "") + p(Math.floor(sec / 60) % 60) + ":" + p(sec % 60) : hm(Math.floor(all));
  $("time").classList.toggle("long", S.run ? h > 0 : all >= 60);
  $("state").textContent = S.run ? (S.run.from ? "Focusing" : "Paused") : "Today";
  $("goalText").textContent = all >= S.goal ? "Goal done, alhamdulillah" : hm(Math.ceil(S.goal - all)) + " to go";
  $("arc").style.strokeDashoffset = C * (1 - part); $("arc").style.opacity = part ? 1 : 0;
}
function draw() {
  $("go").textContent = S.run ? "Finish" : "Start"; $("pause").hidden = !S.run; $("pause").textContent = S.run && S.run.from ? "Pause" : "Carry on";
  const t = {}, now = dayNo(S, Date.now()); for (const s of S.sessions) { const k = dayNo(S, s.at); t[k] = (t[k] || 0) + s.mins; }
  let n = 0, d = (t[now] || 0) >= S.min ? now : now - 1;   // today not done yet doesn't break the streak
  while ((t[d] || 0) >= S.min) { n++; d--; }
  $("streak").textContent = n;
  const monday = now - (now + 3) % 7, wk = S.sessions.filter((s) => { const k = dayNo(S, s.at); return k >= monday && k <= now; });
  $("wMin").textContent = hm(wk.reduce((a, s) => a + s.mins, 0)); $("wNew").textContent = wk.reduce((a, s) => a + s.fresh, 0);
  const days = [6, 5, 4, 3, 2, 1, 0].map((x) => now - x), top = Math.max(S.goal, ...days.map((k) => t[k] || 0));
  $("week").replaceChildren(...days.map((k) => {
    const m = t[k] || 0, e = document.createElement("div"), bar = document.createElement("div"), f = document.createElement("i");
    bar.className = "bar"; f.style.height = m / top * 100 + "%"; if (m >= S.goal) f.className = "ok"; bar.append(f);
    e.append(m ? hm(m) : "\u00a0", bar, new Date(k * 864e5).toLocaleDateString("en-GB", { weekday: "short", timeZone: "UTC" })); if (k === now) e.className = "today"; return e;
  }));
  const list = [...S.sessions].sort((a, b) => b.at - a.at).slice(0, 30);
  $("log").replaceChildren(...list.map((s) => {
    const row = document.createElement("div"), a = document.createElement("button"), sm = document.createElement("small"), x = document.createElement("button");
    const bits = [s.fresh && s.fresh + " new", s.rev && s.rev + " revised"].filter(Boolean).join(", ");
    a.className = "ses"; a.textContent = hm(s.mins) + (bits ? " · " + bits : "");
    sm.textContent = new Date(s.at).toLocaleString("en-GB", { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) + (bits ? "" : " · tap to add pages"); a.append(sm);
    a.onclick = () => sheet({ ...s, kind: "edit" });
    x.className = "del"; x.textContent = "×"; x.setAttribute("aria-label", "Delete session");
    x.onclick = () => { act("del", { sid: s.id }); toast("Deleted", () => act("put", { s })); };
    row.append(a, x); return row;
  }));
  if (!list.length) { const p = document.createElement("p"); p.className = "mut"; p.textContent = "Your first session will show here."; $("log").append(p); }
  $("remind").textContent = D.push && S.nudge ? "On" : "Turn on"; $("remindCard").hidden = D.push && S.nudge;
  tick(); show();
}

let F = null;   // what the session sheet is editing
const lim = { mins: [1, 1440], fresh: [0, 99], rev: [0, 604], goal: [5, 240], min: [5, 240], roll: [0, 6] };
for (const box of document.querySelectorAll("[data-k]")) {
  const k = box.dataset.k, st = +box.dataset.s, label = box.previousElementSibling.textContent;
  const mk = (sign) => { const b = document.createElement("button"); b.type = "button"; b.textContent = sign > 0 ? "+" : "−"; b.setAttribute("aria-label", (sign > 0 ? "More: " : "Less: ") + label);
    b.onclick = () => { const cfg = k in S, v = Math.min(lim[k][1], Math.max(lim[k][0], (cfg ? S : F)[k] + sign * st)); if (cfg) act("set", { set: { [k]: v } }); else { F[k] = v; show(); } }; return b; };
  box.append(mk(-1), document.createElement("output"), mk(1));
}
function show() { for (const b of document.querySelectorAll("[data-k]")) { const o = b.dataset.k in S ? S : F; if (o) b.querySelector("output").textContent = o[b.dataset.k]; } }
function sheet(f) {
  F = f; const fin = f.kind === "fin"; $("finT").textContent = fin ? "MashaAllah, well done" : f.kind === "edit" ? "Edit session" : "Add a session"; $("longNote").hidden = !fin || f.mins < LONG;
  $("back").textContent = fin ? "Keep going" : "Cancel"; $("discard").hidden = !fin; show(); $("fin").showModal();
}
$("go").onclick = () => {
  if (!S.run) return act("start", { sid: rid() });
  const wasOn = !!S.run.from; if (wasOn) act("pause");
  if (S.run) sheet({ id: S.run.id, at: S.run.at, mins: Math.min(1440, Math.max(1, Math.round(S.run.acc / MIN))), fresh: S.run.fresh, rev: S.run.rev, wasOn, kind: "fin" });
};
$("pause").onclick = () => act(S.run && S.run.from ? "pause" : "resume");
$("add").onclick = () => sheet({ id: rid(), at: Date.now(), mins: 15, fresh: 0, rev: 0, kind: "add" });
const body = (f) => ({ id: f.id, at: f.at, mins: f.mins, fresh: f.fresh, rev: f.rev, end: 0 });
$("save").onclick = () => { act("put", { s: body(F) }); $("fin").close(); toast("Saved"); };
function resume() { if (F.kind === "fin" && F.wasOn) act("resume"); }
$("back").onclick = () => { resume(); $("fin").close(); };
$("fin").addEventListener("cancel", resume);
$("discard").onclick = () => { const s = body(F); act("drop"); $("fin").close(); toast("Discarded", () => act("put", { s })); };
$("set").onclick = () => { show(); $("opt").showModal(); };
$("done").onclick = () => $("opt").close();
for (const b of document.querySelectorAll(".how")) b.onclick = () => { $("opt").close(); $("btn").showModal(); if (!D.tap) sync(); };
$("btnDone").onclick = () => $("btn").close();
$("copy").onclick = async () => {
  if (!D.tap) await sync({}); if (!D.tap) return toast("No connection. Try again in a moment");
  const url = API.replace("/sync", "/tap/") + D.tap;
  try { await navigator.clipboard.writeText(url); $("copy").textContent = "Link copied"; } catch (e) { $("link").value = url; $("link").hidden = false; $("link").select(); }
};

const ios = /iPhone|iPad/.test(navigator.userAgent), app = navigator.standalone || matchMedia("(display-mode: standalone)").matches;
$("install").hidden = !ios || app;
const b64 = (b) => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
async function remind() {
  if (D.push && S.nudge) { act("set", { set: { nudge: false } }); return toast("Reminders off"); }
  if (ios && !app) return toast("Open Hifz from your Home Screen first");
  if (!("Notification" in window) || !("serviceWorker" in navigator) || !("PushManager" in window)) return toast("This browser can't send reminders");
  if (await Notification.requestPermission() !== "granted") return toast("Allow notifications for Hifz in iPhone Settings");
  try {
    if (!D.key) await sync({});
    const reg = await navigator.serviceWorker.ready, key = Uint8Array.from(atob(D.key.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));
    let sub = await reg.pushManager.getSubscription();
    if (sub && b64(sub.options.applicationServerKey) !== D.key) { await sub.unsubscribe(); sub = null; }
    sub = sub || await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key });
    act("set", { set: { nudge: true } });
    const r = await sync({ sub: { endpoint: sub.endpoint, p256dh: b64(sub.getKey("p256dh")), auth: b64(sub.getKey("auth")) }, test: true });
    toast(r && r.test >= 200 && r.test < 300 ? "Reminders are on" : "Couldn't turn them on. Try again");
  } catch (e) { toast("Couldn't turn them on. Try again"); }
}
$("remind").onclick = remind; $("remindBig").onclick = remind;

$("exp").onclick = async () => {
  const f = new File([JSON.stringify(D)], "hifz-backup.json", { type: "application/json" });
  if (navigator.canShare && navigator.canShare({ files: [f] })) { try { await navigator.share({ files: [f] }); } catch (e) {} return; }
  const a = document.createElement("a"); a.href = URL.createObjectURL(f); a.download = f.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
};
$("imp").onclick = () => $("file").click();
$("file").onchange = async (e) => {
  const was = D; let ok = false;
  try { const t = await e.target.files[0].text(); ok = load(t); if (!ok) { const c = old(JSON.parse(t)); if (c) { for (const s of c.sessions) D.q.push({ id: rid(), t: Date.now(), op: "put", s }); ok = true; } } } catch (x) { D = was; }
  e.target.value = ""; $("opt").close(); if (!ok) return toast("That isn't a hifz backup");
  view(); keep(); draw(); sync(); toast("Restored");
};
setInterval(() => { if (!document.hidden) tick(); }, 500);
setInterval(() => { if (!document.hidden) sync(); }, 15000);
document.addEventListener("visibilitychange", () => { if (!document.hidden) { draw(); sync(); } });
if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
if ("serviceWorker" in navigator) navigator.serviceWorker.register("/hifz/sw.js", { scope: "/hifz/" }).catch(() => {});
view(); keep(); draw(); sync();
