"use strict";
const $ = (id) => document.getElementById(id), KEY = "hifz.v1";
const blank = () => ({ v: 2, goal: 60, min: 15, roll: 4, sessions: [], run: null });
// Accept only well-formed data, so a damaged save or backup can't break the page.
function clean(d) {
  const b = blank(), num = (v, lo, hi, def) => typeof v === "number" && isFinite(v) ? Math.min(hi, Math.max(lo, v)) : def;
  if (!d || typeof d !== "object" || !Array.isArray(d.sessions)) return null;
  b.goal = num(d.goal, 5, 240, 60); if (d.v !== 2 && b.goal === 30) b.goal = 60;   // the first version's default was 30 b.min = num(d.min, 5, b.goal, Math.min(15, b.goal)); b.roll = num(d.roll, 0, 6, 4);
  b.sessions = d.sessions.filter((s) => s && num(s.at, 1, 8e15, 0) && num(s.mins, 0, 1440, 0) > 0)
    .map((s) => ({ at: s.at, mins: num(s.mins, 1, 1440, 1), fresh: num(s.fresh, 0, 99, 0), rev: num(s.rev, 0, 604, 0) }));
  const r = d.run;
  if (r && num(r.at, 1, 8e15, 0)) b.run = { at: r.at, acc: num(r.acc, 0, 8e15, 0), from: num(r.from, 1, 8e15, 0) || null };
  return b;
}
let S = blank();
try { S = clean(JSON.parse(localStorage.getItem(KEY))) || S; } catch (e) {}
function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { toast("Couldn't save on this device"); } }

const elapsed = () => S.run ? S.run.acc + (S.run.from ? Math.max(0, Date.now() - S.run.from) : 0) : 0;
// A session belongs to the day it started; the day turns over at S.roll, not midnight.
const dayOf = (t) => { const d = new Date(t); if (d.getHours() < S.roll) d.setDate(d.getDate() - 1); d.setHours(12, 0, 0, 0); return d; };
const key = (d) => d.getFullYear() + "-" + (d.getMonth() + 1) + "-" + d.getDate();
const back = (d, n) => { const x = new Date(d); x.setDate(x.getDate() - n); return x; };
const hm = (m) => m < 60 ? m + "m" : Math.floor(m / 60) + "h" + (m % 60 ? " " + m % 60 + "m" : "");
function totals() { const t = {}; for (const s of S.sessions) { const k = key(dayOf(s.at)); t[k] = (t[k] || 0) + s.mins; } return t; }

let toastT;
function toast(msg, undo) {
  const t = $("toast"); t.textContent = msg; t.hidden = false;
  if (undo) { const b = document.createElement("button"); b.textContent = "Undo"; b.onclick = () => { undo(); t.hidden = true; }; t.append(b); }
  clearTimeout(toastT); toastT = setTimeout(() => t.hidden = true, 6000);
}

const C = 2 * Math.PI * 92; $("arc").style.strokeDasharray = C;
function tick() {
  const ms = elapsed(), sec = Math.floor(ms / 1000), h = Math.floor(sec / 3600), p = (n) => String(n).padStart(2, "0");
  const today = totals()[key(dayOf(Date.now()))] || 0;
  const live = S.run && key(dayOf(S.run.at)) === key(dayOf(Date.now())) ? ms / 60000 : 0;
  const all = today + live, part = Math.min(1, all / S.goal);
  $("time").textContent = S.run ? (h ? h + ":" : "") + p(Math.floor(sec / 60) % 60) + ":" + p(sec % 60) : hm(today);
  $("time").classList.toggle("long", S.run ? h > 0 : today >= 60);
  $("state").textContent = S.run ? (S.run.from ? "Focusing" : "Paused") : "Today";
  $("goalText").textContent = all >= S.goal ? "Goal done, alhamdulillah" : hm(Math.ceil(S.goal - all)) + " to go";
  $("arc").style.strokeDashoffset = C * (1 - part); $("arc").style.opacity = part ? 1 : 0;
}
function draw() {
  $("go").textContent = S.run ? "Finish" : "Start"; $("pause").hidden = !S.run; $("pause").textContent = S.run && S.run.from ? "Pause" : "Carry on";
  const t = totals(), now = dayOf(Date.now());
  let n = 0, i = (t[key(now)] || 0) >= S.min ? 0 : 1;   // today not done yet doesn't break the streak
  while ((t[key(back(now, i))] || 0) >= S.min) { n++; i++; }
  $("streak").textContent = n;
  const monday = back(now, (now.getDay() + 6) % 7), wk = S.sessions.filter((s) => dayOf(s.at) >= monday && dayOf(s.at) <= now);
  $("wMin").textContent = hm(wk.reduce((a, s) => a + s.mins, 0)); $("wNew").textContent = wk.reduce((a, s) => a + s.fresh, 0);
  const days = [6, 5, 4, 3, 2, 1, 0].map((x) => back(now, x)), top = Math.max(S.goal, ...days.map((d) => t[key(d)] || 0));
  $("week").replaceChildren(...days.map((d) => {
    const m = t[key(d)] || 0, e = document.createElement("div"), bar = document.createElement("div"), f = document.createElement("i");
    bar.className = "bar"; f.style.height = m / top * 100 + "%"; if (m >= S.goal) f.className = "ok"; bar.append(f);
    e.append(m ? hm(m) : "\u00a0", bar, d.toLocaleDateString("en-GB", { weekday: "short" })); if (key(d) === key(now)) e.className = "today"; return e;
  }));
  const list = [...S.sessions].sort((a, b) => b.at - a.at).slice(0, 30);
  $("log").replaceChildren(...list.map((s) => {
    const row = document.createElement("div"), a = document.createElement("span"), sm = document.createElement("small"), x = document.createElement("button");
    const bits = [s.fresh && s.fresh + " new", s.rev && s.rev + " revised"].filter(Boolean).join(", ");
    a.textContent = hm(s.mins) + (bits ? " · " + bits : "");
    sm.textContent = new Date(s.at).toLocaleString("en-GB", { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }); a.append(sm);
    x.className = "del"; x.textContent = "×"; x.setAttribute("aria-label", "Delete session");
    x.onclick = () => { S.sessions = S.sessions.filter((o) => o !== s); save(); draw(); toast("Deleted", () => { S.sessions.push(s); save(); draw(); }); };
    row.append(a, x); return row;
  }));
  if (!list.length) { const p = document.createElement("p"); p.className = "mut"; p.textContent = "Your first session will show here."; $("log").append(p); }
  tick();
}

let F = null;   // what the finish sheet is editing
const lim = { mins: [1, 1440], fresh: [0, 99], rev: [0, 604], goal: [5, 240], min: [5, 240], roll: [0, 6] };
for (const box of document.querySelectorAll("[data-k]")) {
  const k = box.dataset.k, st = +box.dataset.s, label = box.previousElementSibling.textContent;
  const mk = (sign) => { const b = document.createElement("button"); b.type = "button"; b.textContent = sign > 0 ? "+" : "−"; b.setAttribute("aria-label", (sign > 0 ? "More: " : "Less: ") + label);
    b.onclick = () => { const o = k in S ? S : F; o[k] = Math.min(lim[k][1], Math.max(lim[k][0], o[k] + sign * st)); if (o === S) { S.min = Math.min(S.min, S.goal); save(); draw(); } show(); }; return b; };
  box.append(mk(-1), document.createElement("output"), mk(1));
}
function show() { for (const b of document.querySelectorAll("[data-k]")) { const o = b.dataset.k in S ? S : F; if (o) b.querySelector("output").textContent = o[b.dataset.k]; } }
function sheet(f) {
  F = f; $("finT").textContent = f.hand ? "Add a session" : "MashaAllah, well done"; $("longNote").hidden = f.hand || f.mins < 180;
  $("back").textContent = f.hand ? "Cancel" : "Keep going"; $("discard").hidden = f.hand; show(); $("fin").showModal();
}
$("go").onclick = () => {
  if (!S.run) { S.run = { at: Date.now(), acc: 0, from: Date.now() }; save(); draw(); return; }
  const wasOn = !!S.run.from; S.run.acc = elapsed(); S.run.from = null; save(); draw();
  sheet({ at: S.run.at, mins: Math.min(1440, Math.max(1, Math.round(S.run.acc / 60000))), fresh: 0, rev: 0, wasOn, hand: false });
};
$("pause").onclick = () => { if (S.run.from) { S.run.acc = elapsed(); S.run.from = null; } else S.run.from = Date.now(); save(); draw(); };
$("add").onclick = () => sheet({ at: Date.now(), mins: 15, fresh: 0, rev: 0, hand: true });
$("save").onclick = () => { S.sessions.push({ at: F.at, mins: F.mins, fresh: F.fresh, rev: F.rev }); if (!F.hand) S.run = null; save(); $("fin").close(); draw(); toast("Saved"); };
function resume() { if (!F.hand && F.wasOn && S.run) S.run.from = Date.now(); save(); draw(); }
$("back").onclick = () => { resume(); $("fin").close(); };
$("fin").addEventListener("cancel", resume);
$("discard").onclick = () => { const r = S.run; S.run = null; save(); $("fin").close(); draw(); toast("Discarded", () => { if (!S.run) { S.run = r; save(); draw(); } }); };
$("set").onclick = () => { show(); $("opt").showModal(); };
$("done").onclick = () => $("opt").close();
$("exp").onclick = async () => {
  const f = new File([JSON.stringify(S)], "hifz-backup.json", { type: "application/json" });
  if (navigator.canShare && navigator.canShare({ files: [f] })) { try { await navigator.share({ files: [f] }); } catch (e) {} return; }
  const a = document.createElement("a"); a.href = URL.createObjectURL(f); a.download = f.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
};
$("imp").onclick = () => $("file").click();
$("file").onchange = async (e) => {
  let d = null; try { d = clean(JSON.parse(await e.target.files[0].text())); } catch (x) {}
  e.target.value = ""; $("opt").close(); if (!d) return toast("That isn't a hifz backup");
  const old = S; S = d; save(); draw(); toast("Restored", () => { S = old; save(); draw(); });
};
const ios = /iPhone|iPad/.test(navigator.userAgent), app = navigator.standalone || matchMedia("(display-mode: standalone)").matches;
$("install").hidden = !ios || app;
setInterval(() => { if (!document.hidden) tick(); }, 500);
document.addEventListener("visibilitychange", () => { if (!document.hidden) draw(); });
if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
if ("serviceWorker" in navigator) navigator.serviceWorker.register("/hifz/sw.js", { scope: "/hifz/" }).catch(() => {});
draw();
