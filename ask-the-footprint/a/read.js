(async () => {
const d = document, root = d.documentElement, $ = (s, e = d) => e.querySelector(s), $$ = (s, e = d) => [...e.querySelectorAll(s)];
const A = new URL('.', d.currentScript.src).href, V = new URL(d.currentScript.src).search, HOME = $('.mark').href, GATE = $('#load').dataset.gate;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), esc = s => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const mem = { get(k, z) { try { const v = localStorage.getItem('atf-' + k); return v === null ? z : JSON.parse(v); } catch { return z; } }, set(k, v) { try { localStorage.setItem('atf-' + k, JSON.stringify(v)); } catch { } } };
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;

/* ---- the key is handed over at the end of the ebook screens ---- */
let key = mem.get('k', null); const hk = /[#&]k=([^&]+)/.exec(location.hash); if (hk) { key = decodeURIComponent(hk[1]); history.replaceState(null, '', location.pathname); }
if (!key) { location.replace(GATE); return; }
const unlock = async name => {
  const r = await fetch(A + name); if (!r.ok) throw Error(r.status); const b = new Uint8Array(await r.arrayBuffer());
  const k = await crypto.subtle.importKey('raw', Uint8Array.from(atob(key), c => c.charCodeAt(0)), 'AES-GCM', false, ['decrypt']);
  return crypto.subtle.decrypt({ name: 'AES-GCM', iv: b.slice(0, 12) }, k, b.slice(12));
};
let BK;
try {
  const z = await unlock('book.bin' + V);
  BK = await new Response(new Blob([z]).stream().pipeThrough(new DecompressionStream('gzip'))).json();
  await Promise.all(['400 20px Fraunces', '600 20px Fraunces', 'italic 400 20px Fraunces'].map(f => d.fonts.load(f, 'aāḥʿ')).concat(d.fonts.load('30px "Amiri Quran"', 'الله'), d.fonts.load('20px Salawat', 'ﷺ')));
} catch (e) {
  if (e.name === 'OperationError') { try { localStorage.removeItem('atf-k'); } catch { } location.replace(GATE); return; }
  $('#load').innerHTML = '<p>The book didn’t open. Check your connection and try again.</p><button class="btn" onclick="location.reload()">Try again</button>'; return;
}
const CH = BK.ch, stage = $('#stage'), meas = $('#measure'), W8 = CH.map(c => c.w), TOT = W8.reduce((a, b) => a + b, 0);
CH.forEach(c => c.segs.forEach(s => { if (s.h) s.h = s.h.replaceAll('@/', A); }));

/* ---- shape of the page ---- */
const SIZES = [16, 17.5, 19, 21, 23.5, 26.5, 30]; let size = clamp(mem.get('size', 2), 0, 6), look = mem.get('look', 'paper'); root.dataset.look = look;
let G = {}, gen = 0;
function shape() {
  const W = innerWidth, H = innerHeight, spread = W >= 1000 && W / H > 1.12 && H > 520, phone = !spread && (W < 700 || H <= 520);
  const top = phone ? 0 : 58, ph = phone ? H : H - top - 70, pw = spread ? Math.floor(Math.min((W - 170) / 2, ph * .94, 720)) : phone ? W : Math.floor(Math.min(W - 110, ph * .8));
  const px = Math.round(clamp(pw * .104, 24, 76)), pt = Math.round(phone ? Math.max(H <= 520 ? 30 : 48, H * .075) : ph * .085), pb = phone ? 56 : 58, fs = +(SIZES[size] * (phone ? 1 : clamp(ph / 690, 1, 1.2))).toFixed(2), lh = Math.round(fs * 1.56), cw = pw - 2 * px, ch = Math.floor((ph - pt - pb) / lh) * lh;
  G = { W, H, spread, phone, pw, ph, px, cw, ch, cg: 40, n: spread ? 2 : 1 };
  for (const [k, v] of Object.entries({ uw: Math.min(pw, ph * 1.05), top, sw: pw * G.n, pw, ph, px, pt, pb, cw, ch, cg: 40, fs, lh })) root.style.setProperty('--' + k, v + 'px');
  d.body.classList.toggle('spread', spread); d.body.classList.toggle('single', !spread); d.body.classList.toggle('phone', phone); d.body.classList.toggle('big', fs > 22 && pw < 620);
  gen++; CH.forEach(c => c.pages = null);
}

/* ---- blocks: the smallest pieces a place in the book is remembered by ---- */
const blocks = r => [...r.children].flatMap(e => /^(UL|OL)$/.test(e.tagName) ? [...e.children] : [e]);
function flowEl(c, s) { const e = d.createElement('div'); e.className = 'flow ' + (CH[c].segs[s].c || ''); e.innerHTML = CH[c].segs[s].h; const g = CH[c].segs[s]; if (g.brkG === gen) g.brk.forEach(k => e.children[k].style.cssText += ';break-before:column;-webkit-column-break-before:always'); return e; }
/* Safari lets a heading sit alone at the foot of a page and cuts tables in two: move those to the next page by hand */
function keep(e, g) {
  const k = [...e.children], step = G.cw + G.cg, L = e.getBoundingClientRect().left, col = x => Math.floor((x + 1 - L) / step), at = x => { const r = x.getClientRects(); return r.length ? [col(r[0].left), col(r[r.length - 1].left), [...r].reduce((a, b) => a + b.height, 0)] : null; }; g.brk = []; g.brkG = gen;
  const push = i => { g.brk.push(i); k[i].style.cssText += ';break-before:column;-webkit-column-break-before:always'; };
  for (let i = 1; i < k.length; i++) {
    if (/^H[23]$/.test(k[i].tagName) && !/^H[23]$/.test(k[i - 1].tagName)) { let n = i + 1; while (k[n] && /^H[23]$/.test(k[n].tagName)) n++; const a = at(k[i]), b = k[n] && at(k[n]); if (a && b && b[0] > a[0]) push(i); }
    else if (k[i].tagName === 'TABLE' || k[i].tagName === 'FIGURE') { const a = at(k[i]); if (a && a[1] > a[0] && a[2] < G.ch * .98) push(/^H[23]$/.test(k[i - 1].tagName) && i > 1 ? i - 1 : i); }
  }
}
function pagesOf(c) {
  const C = CH[c]; if (C.pages) return C.pages; const P = [];
  if (c === 0 && G.spread) P.push({ c, t: 'none' });
  C.segs.forEach((g, s) => {
    if (g.t !== 'flow') { P.push({ c, s, t: g.t, b: 0 }); return; }
    const e = flowEl(c, s), box = d.createElement('div'); box.style.cssText = `position:absolute;left:0;top:0;width:${G.cw}px;height:${G.ch}px`; box.append(e); meas.append(box);
    keep(e, g); const step = G.cw + G.cg, L = e.getBoundingClientRect().left, n = Math.max(1, Math.round((e.scrollWidth + G.cg) / step)), B = blocks(e).map(b => { const r = b.getClientRects(), a = r[0], z = r[r.length - 1]; return a ? [Math.round((a.left - L - (a.left - L) % step) / step + .001), Math.floor((z.right - L - 2) / step)] : [0, 0]; });
    g.B = B; for (let i = 0; i < n; i++) { let b = B.findIndex(x => x[1] >= i); P.push({ c, s, t: 'flow', i, b: b < 0 ? B.length - 1 : b }); }
    box.remove();
  });
  P.forEach((p, i) => p.p = i); return C.pages = P;
}
/* a place: chapter, piece, block, and how far through that block */
const placeOf = q => { if (!q || q.t === 'none') return { c: 0, s: 0, b: 0, o: 0 }; const g = CH[q.c].segs[q.s]; if (q.t !== 'flow') return { c: q.c, s: q.s, b: 0, o: 0 }; const [a, z] = g.B[q.b]; return { c: q.c, s: q.s, b: q.b, o: q.i > a ? (q.i - a) / (z - a + 1) : 0 }; };
const pageAt = l => { const P = pagesOf(l.c), g = CH[l.c].segs[l.s]; if (!g) return 0; if (g.t !== 'flow') return P.findIndex(p => p.s === l.s); const x = g.B[Math.min(l.b, g.B.length - 1)], i = x[0] + Math.min(x[1] - x[0], Math.floor((l.o || 0) * (x[1] - x[0] + 1) + .001)); const k = P.findIndex(p => p.s === l.s && p.i === i); return k < 0 ? 0 : k; };

/* ---- drawing one page ---- */
const seen = new Set(), fitted = {};
const isNight = q => q && (q.t === 'fp' || q.t === 'cover');
function make(q) {
  const e = d.createElement('div'); if (!q || q.t === 'none') { e.className = 'page' + (q ? ' none' : ''); return e; }
  const g = CH[q.c].segs[q.s], id = q.c + '.' + q.s; e.className = 'page'; e._q = q;
  if (q.t === 'flow') {
    const w = d.createElement('div'); w.className = 'win'; const f = flowEl(q.c, q.s); f.style.transform = `translateX(${-q.i * (G.cw + G.cg)}px)`;
    blocks(f).forEach((b, k) => { b.dataset.b = k; const [a, z] = g.B[k]; if (a > q.i || z < q.i) b.style.visibility = 'hidden'; }); w.append(f); e.append(w);
    const n = d.createElement('p'); n.className = 'folio'; n.dataset.c = q.c; n.dataset.p = q.p; n.textContent = folio(q); e.append(n);
  } else if (q.t === 'cover') { e.classList.add('coverp'); e.innerHTML = `<img src="${A}desert-l.webp" srcset="${A}desert-s.webp 900w, ${A}desert-l.webp 2000w" sizes="${G.spread ? G.pw : Math.max(G.pw, G.ph * .71)}px" alt="" draggable="false"><div class="in"><p class="t">Ask the<br>Footprint</p><p class="by">T. Poulter</p></div>`; }
  else {
    e.classList.add(...(q.t === 'open' ? ['open'] : q.t === 'title' ? ['titlep'] : ['fp', ...(g.c ? g.c.split(' ') : [])]));
    e.innerHTML = (g.img ? `<div class="im"><img src="${A}${g.img}-l.webp" srcset="${A}${g.img}-s.webp 900w, ${A}${g.img}-l.webp 1500w" sizes="${G.pw}px" alt="" draggable="false"></div>` : '') + (q.t === 'fp' ? g.h : `<div class="in">${g.h}</div>`);
    [...($('.in', e)?.children || [])].forEach((x, i) => x.style.setProperty('--n', i));
    if (q.t === 'fp') { fit(e, id); if (!seen.has(id) && !calm) e.classList.add('pre'); }
  }
  const r = d.createElement('i'); r.className = 'ribbon' + (marked(q) ? ' on' : ''); e.append(r); return e;
}
function fit(e, id) { // long full pages shrink their words until everything fits
  const k = id + '@' + gen; if (fitted[k] === undefined) { const h = d.createElement('div'); h.style.cssText = `position:absolute;left:0;top:0;width:${G.pw}px;height:${G.ph}px`; h.append(e); meas.append(h); let v = 1; const inn = $('.in', e), cap = $('.cap', e);
    for (; v > .5; v -= .05) { e.style.setProperty('--k', v); const r = inn.getBoundingClientRect(), t = h.getBoundingClientRect(), kids = [...inn.children]; const a = kids[0].getBoundingClientRect().top - t.top, z = kids[kids.length - 1].getBoundingClientRect().bottom - t.top; if (a > G.ph * .07 && z < (cap ? cap.getBoundingClientRect().top - t.top - 10 : G.ph * .94) && inn.scrollWidth <= inn.clientWidth + 1) break; }
    fitted[k] = v; e.remove(); h.remove(); } e.style.setProperty('--k', fitted[k]); }
const folio = q => allDone && CH[q.c].at !== undefined ? String(CH[q.c].at + q.p) : '';

/* ---- turning ---- */
let anchor = null, cur = { c: 0, p: 0 }, view = [], busy = null, allDone = false, total = 0;
const base = p => G.spread ? p - p % 2 : p;
const step = (at, dir) => { const P = pagesOf(at.c), p = at.p + dir * G.n; if (p >= 0 && p < P.length) return { c: at.c, p }; const c = at.c + dir; if (!CH[c]) return null; return { c, p: dir > 0 ? 0 : base(pagesOf(c).length - 1) }; };
const descs = at => { const P = pagesOf(at.c); return G.spread ? [P[at.p], P[at.p + 1]] : [P[at.p]]; };
const slot = (pg, s) => { const x = d.createElement('div'); x.className = 'slot ' + s; x.append(pg); return x; };
const VARS = ['top', 'pw', 'uw', 'ph', 'px', 'pt', 'pb', 'cw', 'ch', 'cg', 'fs', 'lh'], frozen = () => VARS.map(v => [v, root.style.getPropertyValue('--' + v)]);
function draw(at, fade) {
  cur = at; view = descs(at).map(make); $$('.leaf,.slide,.under,.slot.ghost', stage).forEach(x => x.remove());
  $$('.slot', stage).forEach(x => { if (!fade || calm) return x.remove(); x.classList.add('ghost'); x.inert = true; if (Array.isArray(fade)) fade.forEach(([k, v]) => x.style.setProperty('--' + k, v)); x.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 420, easing: 'ease', fill: 'forwards' }).finished.then(() => x.remove(), () => x.remove()); });
  view.forEach((v, i) => stage.append(slot(v, i || !G.spread ? 'r' : 'l'))); landed();
}
function landed() {
  const q = descs(cur); d.body.classList.toggle('dark', q.some(isNight) || look === 'night'); stage.classList.toggle('shut', G.spread && q[0]?.t === 'none');
  view.forEach(v => { if (v.classList.contains('pre')) { seen.add(v._q.c + '.' + v._q.s); requestAnimationFrame(() => { v.classList.add('arr'); v.classList.remove('pre'); }); } });
  const f = q.find(x => x && x.t !== 'none') || q[0]; if (!anchor) anchor = placeOf(f); mem.set('at', anchor); status(); warm();
}
let warmT; const warm = () => { clearTimeout(warmT); warmT = setTimeout(() => [1, -1].forEach(k => { const n = step(cur, k); if (n) descs(n).forEach(q => { const g = q && CH[q.c].segs[q.s]; if (g?.img) { const i = new Image(); i.sizes = G.pw + 'px'; i.srcset = `${A}${g.img}-s.webp 900w, ${A}${g.img}-l.webp 1500w`; } }); }), 250); };
function begin(dir) {
  if (busy) { busy.end(); } const to = step(cur, dir); if (!to) return null;
  const old = view, next = descs(to).map(make), fx = [], els = []; let set;
  if (G.spread) {
    const leaf = d.createElement('div'), fr = d.createElement('div'), bk = d.createElement('div'), s1 = d.createElement('div'), s2 = d.createElement('div'), ur = d.createElement('div'), ul = d.createElement('div');
    leaf.className = 'leaf'; fr.className = 'fr'; bk.className = 'bk'; s1.className = s2.className = 'sh'; ur.className = 'under r'; ul.className = 'under l';
    $$('.slot', stage).forEach(x => x.remove());
    if (dir > 0) { stage.append(slot(old[0], 'l'), slot(next[1], 'r')); fr.append(old[1], s1); bk.append(next[0], s2); }
    else { stage.append(slot(next[0], 'l'), slot(old[1], 'r')); fr.append(next[1], s1); bk.append(old[0], s2); }
    leaf.append(fr, bk); stage.append(ur, ul, leaf); els.push(leaf, ur, ul);
    if (to.c === 0 && to.p === 0 || cur.c === 0 && cur.p === 0) stage.classList.toggle('shut', to.c === 0 && to.p === 0);
    set = t => { const a = dir > 0 ? t : 1 - t, th = a * 180, s = Math.sin(a * Math.PI); leaf.style.transform = `rotateY(${-th}deg) rotateX(${s * 1.2}deg)`; s1.style.opacity = a * .5; s2.style.opacity = (1 - a) * .5; ur.style.opacity = a < .5 ? s * .8 : s * .35; ul.style.opacity = a > .5 ? s * .8 : 0; };
  } else {
    const a = d.createElement('div'), b = d.createElement('div'), sh = d.createElement('div'); a.className = 'slide top'; b.className = 'slide'; sh.className = 'sh'; $$('.slot', stage).forEach(x => x.remove());
    (dir > 0 ? a : b).append(old[0]); (dir > 0 ? b : a).append(next[0]); b.append(sh); stage.append(b, a); els.push(a, b);
    set = t => { const k = dir > 0 ? t : 1 - t; a.style.transform = `translate3d(${-k * 103}%,0,0)`; b.style.transform = `translate3d(${(1 - k) * 14}%,0,0)`; sh.style.opacity = (1 - k) * .22; };
  }
  set(0); let raf; const o = { dir, to, t: 0, set: t => set(o.t = clamp(t, 0, 1)),
    end(ok = true) { cancelAnimationFrame(raf); busy = null; queued = 0; els.forEach(x => x.remove()); $$('.slot', stage).forEach(x => x.remove()); if (ok) { cur = to; view = next; anchor = null; } else view = old; view.forEach((v, i) => stage.append(slot(v, i || !G.spread ? 'r' : 'l'))); landed(); },
    rush(then) { o.then = then; cancelAnimationFrame(raf); const from = o.t, t0 = performance.now(), T = 40 + 150 * (1 - from); const f = n => { const k = clamp((n - t0) / T, 0, 1); o.set(from + (1 - from) * k * (2 - k)); if (k < 1) raf = requestAnimationFrame(f); else { const q = queued; o.end(true); queued = q; then(); } }; raf = requestAnimationFrame(f); },
    run(ok, v = 0) { const from = o.t, goal = ok ? 1 : 0, T = calm ? 1 : clamp((G.spread ? 760 : 420) * Math.abs(goal - from) * (v > .6 ? .75 : 1), 140, 760), t0 = performance.now(); const f = n => { const k = clamp((n - t0) / T, 0, 1), e = from ? 1 - (1 - k) ** 3 : k < .5 ? 4 * k ** 3 : 1 - (-2 * k + 2) ** 3 / 2; o.set(from + (goal - from) * (G.spread || from ? e : 1 - (1 - k) ** 3)); if (k < 1) raf = requestAnimationFrame(f); else o.end(ok); }; raf = requestAnimationFrame(f); } };
  return busy = o;
}
let queued = 0; const turn = dir => { if (busy && !calm) { if (!queued) { queued = dir; busy.rush(() => { const q = queued; queued = 0; turn(q); }); } return; } hush(); hint(0); if (d.body.classList.contains('phone')) d.body.classList.add('quiet'); const b = begin(dir); if (b) b.run(true); };
function goTo(l, quiet) { if (busy) busy.end(); anchor = l.c === 0 && l.s === 0 ? null : { c: l.c, s: l.s, b: l.b, o: l.o || 0 }; draw({ c: l.c, p: base(pageAt(l)) }, quiet ? (Array.isArray(quiet) ? quiet : 0) : 1); }

/* ---- touch, mouse, keys ---- */
let dn = null; const target = e => e.target.closest?.('button,a,figure svg,figure img');
stage.addEventListener('pointerdown', e => { if (!e.isPrimary || e.button) return; dn = { x: e.clientX, y: e.clientY, t: e.timeStamp, type: e.pointerType, on: target(e), lx: e.clientX, lt: e.timeStamp, v: 0 }; });
addEventListener('pointermove', e => {
  if (!dn || !e.isPrimary || dn.type === 'mouse') return; const dx = e.clientX - dn.x, dy = e.clientY - dn.y;
  if (!dn.b) { if (dn.dead) return; if (Math.abs(dy) > 14 && Math.abs(dy) > Math.abs(dx)) { dn.dead = 1; return; } if (Math.abs(dx) < 9 || String(getSelection())) return; hush(); hint(0); dn.b = begin(dx < 0 ? 1 : -1); if (!dn.b) { dn.dead = 1; return; } if (G.phone) d.body.classList.add('quiet'); dn.x = e.clientX; }
  const dt = e.timeStamp - dn.lt; if (dt > 0) dn.v = .7 * (e.clientX - dn.lx) / dt + .3 * dn.v; dn.lx = e.clientX; dn.lt = e.timeStamp;
  if (busy === dn.b) dn.b.set((dn.b.dir > 0 ? -1 : 1) * (e.clientX - dn.x) / (G.pw * (G.spread ? 1.6 : 1)));
});
const up = e => {
  if (!dn || !e.isPrimary) return; const D = dn; dn = null; if (D.b) { if (busy === D.b) { const v = -D.b.dir * D.v; D.b.run(e.type !== 'pointercancel' && (v > .25 || D.b.t > .38 && v > -.2), Math.abs(D.v)); } return; }
  if (e.type === 'pointercancel' || D.dead || D.on || Math.hypot(e.clientX - D.x, e.clientY - D.y) > 8 || e.timeStamp - D.t > 600 || String(getSelection())) return;
  const r = stage.getBoundingClientRect(), k = (e.clientX - r.left) / r.width, q = descs(cur);
  if (q.some(x => x?.t === 'cover')) return turn(1); if (G.spread) return turn(k > .5 ? 1 : -1);
  if (k > .68) turn(1); else if (k < .26) turn(-1); else if (G.phone) d.body.classList.toggle('quiet');
};
addEventListener('pointerup', up); addEventListener('pointercancel', up); stage.addEventListener('dragstart', e => e.preventDefault());
$('#next').onclick = () => turn(1); $('#prev').onclick = () => turn(-1);
addEventListener('keydown', e => {
  if (e.key === 'Escape') return hush(1); if (e.metaKey || e.ctrlKey || e.altKey || /INPUT/.test(e.target.tagName) || open) return; const onB = e.target.closest?.('button,a');
  if (e.key === 'ArrowRight' || e.key === 'ArrowDown' || e.key === 'PageDown' || e.key === ' ' && !onB && !e.shiftKey) { e.preventDefault(); turn(1); } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp' || e.key === 'PageUp' || e.key === ' ' && !onB) { e.preventDefault(); turn(-1); }
});
let wh = 0; stage.addEventListener('wheel', e => { if (e.ctrlKey) return; e.preventDefault(); const n = performance.now(), v = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY; if (n - wh < 650 || Math.abs(v) < 12) { if (Math.abs(v) > 3 && n - wh < 900) wh = Math.max(wh, n - 500); return; } wh = n; turn(v > 0 ? 1 : -1); }, { passive: false });

/* ---- where you are ---- */
const scrub = $('#scrub'); let scrubbing = false;
const before = c => W8.slice(0, c).reduce((a, b) => a + b, 0);
function status() {
  const P = pagesOf(cur.c), C = CH[cur.c], f = (cur.p + G.n) / P.length, pct = (before(cur.c) + W8[cur.c] * Math.min(1, cur.p / Math.max(1, P.length - 1))) / TOT;
  if (!scrubbing) { scrub.value = Math.round(pct * 1000); scrub.style.setProperty('--v', pct * 100); }
  const m = Math.round(C.w * (1 - Math.min(1, f)) / 230); $('#where').textContent = C.n ? `${C.n}. ${C.title}` : C.title; $('#left').textContent = C.back || cur.c === 0 ? '' : m < 1 ? (G.phone ? 'Nearly done' : 'Nearly at the end of the chapter') : G.phone ? `${m} min left` : `About ${m} minute${m > 1 ? 's' : ''} left in the chapter`;
  scrub.setAttribute('aria-valuetext', `${Math.round(pct * 100)}%, ${C.title}`); $('.edge.l').style.setProperty('--e', 2 + pct * 9); $('.edge.r').style.setProperty('--e', 11 - pct * 9);
  $('#prev').disabled = !step(cur, -1); $('#next').disabled = !step(cur, 1); const on = descs(cur).some(q => q && marked(q)); $('#mark').setAttribute('aria-pressed', on); $('#mark span').textContent = on ? 'Bookmarked' : 'Bookmark';
}
const byPct = v => { let w = v / 1000 * TOT, c = 0; while (c < CH.length - 1 && w >= W8[c]) w -= W8[c++]; return { c, f: w / W8[c] }; };
scrub.addEventListener('input', () => { scrubbing = true; const x = byPct(+scrub.value); scrub.style.setProperty('--v', scrub.value / 10); $('#where').textContent = (CH[x.c].n ? CH[x.c].n + '. ' : '') + CH[x.c].title; $('#left').textContent = Math.round(scrub.value / 10) + '%'; });
scrub.addEventListener('change', () => { scrubbing = false; const x = byPct(+scrub.value), P = pagesOf(x.c); if (busy) busy.end(); anchor = null; draw({ c: x.c, p: base(Math.round(x.f * (P.length - 1))) }, 1); });
async function countAll() { // page numbers for the whole book, worked out quietly
  const g = gen; allDone = false; let at = 1; for (let c = 0; c < CH.length; c++) { if (g !== gen) return; pagesOf(c); CH[c].at = at - (c === 0 && G.spread ? 1 : 0); at += CH[c].pages.length - (c === 0 && G.spread ? 1 : 0); await new Promise(r => setTimeout(r, 12)); }
  if (g !== gen) return; total = at - 1; allDone = true; $$('.folio').forEach(n => n.textContent = CH[n.dataset.c].at + +n.dataset.p);
}

/* ---- bookmarks ---- */
let marks = mem.get('marks', []); const near = (m, q) => q && q.t !== 'none' && m.c === q.c && pagesOf(q.c)[pageAt(m)] === pagesOf(q.c)[q.p]; const marked = q => marks.some(m => near(m, q));
$('#mark').onclick = () => {
  const q = descs(cur).filter(x => x && x.t !== 'none'), had = marks.some(m => q.some(x => near(m, x)));
  if (had) marks = marks.filter(m => !q.some(x => near(m, x))); else { const x = q[q.length - 1].t === 'flow' ? q[q.length - 1] : q[0], g = CH[x.c].segs[x.s]; let t = CH[x.c].title; if (g.h) { const e = d.createElement('div'); e.innerHTML = g.h; t = (x.t === 'flow' ? blocks(e)[x.b] : e).textContent.trim(); } marks.push({ ...placeOf(x), l: t.slice(0, 90) }); }
  mem.set('marks', marks); view.forEach(v => $('.ribbon', v)?.classList.toggle('on', marked(v._q))); status();
};

/* ---- panels ---- */
let open = null, back = null; const veil = $('#veil');
function show(p) { if (open && open !== p) hush(); back = back || d.activeElement; open = p; p.inert = false; p.style.transform = ''; veil.style.opacity = ''; veil.classList.toggle('clear', p.id === 'looks'); void p.offsetWidth; p.classList.add('on'); veil.classList.add('on'); (p.id === 'find' ? $('#q') : $('.shut-b', p)).focus({ preventScroll: true }); }
function hush(f) { if (!open) return; open.classList.remove('on'); open.style.transform = ''; veil.style.opacity = ''; open.inert = true; veil.classList.remove('on'); open = null; if (f && back?.isConnected) back.focus({ preventScroll: true }); back = null; }
veil.onclick = () => hush(1); $$('.shut-b').forEach(b => b.onclick = () => hush(1)); $$('[data-open]').forEach(b => b.onclick = () => { if (b.dataset.open === 'toc') contents(); show($('#' + b.dataset.open)); });
function contents() {
  const o = []; let part = 0, li = (c, i) => `<li class="${c.n ? '' : 'no'}" ${i === cur.c ? 'aria-current="true"' : ''}><button data-c="${i}">${c.n ? `<span>${c.n}</span>` : ''}<span>${c.title}</span><small>${c.back || !i ? '' : Math.max(1, Math.round(c.w / 230)) + ' min'}</small></button></li>`;
  if (marks.length) o.push('<h3>Your bookmarks</h3><ul class="bm">' + marks.map((m, i) => `<li class="no"><button data-m="${i}">${esc(m.l)}${m.l.length > 88 ? '…' : ''}</button></li>`).join('') + '</ul>');
  o.push('<ul>'); CH.forEach((c, i) => { if (c.part && c.part !== part) { part = c.part; o.push(`</ul><h3>Part ${['', 'One', 'Two', 'Three', 'Four', 'Five'][part]}: ${BK.parts[part]}</h3><ul>`); } if (c.k === 'notes') o.push('</ul><h3>At the back</h3><ul>'); o.push(li(c, i)); }); o.push('</ul>'); $('#toclist').innerHTML = o.join('');
  const c = $('#toclist [aria-current]'), bd = $('#toc .body'); if (c) bd.scrollTop = c.offsetTop - bd.clientHeight / 2;
}
$('#toclist').onclick = e => { const b = e.target.closest('button'); if (!b) return; hush(); if (b.dataset.m) goTo(marks[b.dataset.m]); else goTo({ c: +b.dataset.c, s: 0, b: 0, o: 0 }); if (G.phone) d.body.classList.add('quiet'); };

/* pull a panel away with a finger */
$$('.panel,#sheet').forEach(p => {
  let g = null; const side = () => p.id === 'toc' || p.id === 'find', bd = $('.body', p);
  p.addEventListener('touchstart', e => { g = e.touches.length === 1 && (side() || G.phone) && !e.target.closest('input') ? { x: e.touches[0].clientX, y: e.touches[0].clientY, t: e.timeStamp, top: bd.scrollTop <= 0 || !bd.contains(e.target) } : null; }, { passive: true });
  p.addEventListener('touchmove', e => { if (!g) return; const dx = e.touches[0].clientX - g.x, dy = e.touches[0].clientY - g.y, a = side() ? dx : dy, b = side() ? dy : dx; if (!g.on) { if (Math.abs(b) > Math.abs(a) || a < 0 || !side() && !g.top) { if (Math.abs(a) + Math.abs(b) > 8) g = null; return; } if (a < 8) return; g.on = 1; g.o = a; p.classList.add('held'); } if (e.cancelable) e.preventDefault(); g.d = Math.max(0, a - g.o); p.style.transform = side() ? `translate3d(${g.d}px,0,0)` : `translate3d(0,${g.d}px,0)`; if (p.id !== 'looks') veil.style.opacity = 1 - g.d / (side() ? p.offsetWidth : p.offsetHeight); }, { passive: false });
  const end = e => { if (!g?.on) { g = null; return; } const v = g.d / Math.max(1, e.timeStamp - g.t), far = g.d > (side() ? p.offsetWidth : p.offsetHeight) * .3; g = null; p.classList.remove('held'); void p.offsetWidth; if (far || v > .45) hush(1); else { p.style.transform = ''; veil.style.opacity = ''; } };
  p.addEventListener('touchend', end); p.addEventListener('touchcancel', end);
});
$$('.share').forEach(b => b.onclick = async () => { const url = new URL(b.dataset.url, location.href).href, t = b.textContent; try { if (navigator.share && matchMedia('(pointer:coarse)').matches) return void await navigator.share({ title: 'Ask the Footprint', text: 'Objective evidences for the truth of Islam. Free to read for non-Muslims.', url }); await navigator.clipboard.writeText(url); b.textContent = 'Link copied'; } catch (e) { if (e.name === 'AbortError') return; b.textContent = url; } setTimeout(() => b.textContent = t, 4000); });

/* ---- appearance ---- */
const relay = () => { const l = anchor || placeOf(descs(cur).find(x => x && x.t !== 'none')); if (busy) busy.end(); const same = innerWidth === G.W && innerHeight === G.H, f = frozen(); shape(); goTo(l, same ? f : 1); countAll(); };
let melt; const looks = () => { $$('[data-l]').forEach(b => b.setAttribute('aria-pressed', b.dataset.l === look)); $('[data-z="-1"]').disabled = size === 0; $('[data-z="1"]').disabled = size === SIZES.length - 1; $('meta[name=theme-color]').content = { paper: '#fffdf9', sand: '#f4ecdf', night: '#111d30' }[look]; };
$$('[data-l]').forEach(b => b.onclick = () => { look = b.dataset.l; mem.set('look', look); root.classList.add('melt'); root.dataset.look = look; clearTimeout(melt); melt = setTimeout(() => root.classList.remove('melt'), 700); looks(); d.body.classList.toggle('dark', descs(cur).some(isNight) || look === 'night'); }); $$('[data-z]').forEach(b => b.onclick = () => { size = clamp(size + +b.dataset.z, 0, SIZES.length - 1); mem.set('size', size); relay(); looks(); }); looks();
let rz; addEventListener('resize', () => { if (d.activeElement === $('#q') && G.phone) return; clearTimeout(rz); rz = setTimeout(() => { if (innerWidth !== G.W || Math.abs(innerHeight - G.H) > 1) relay(); }, 160); });

/* ---- notes, verses and hadith open where you are ---- */
const sheet = $('#sheet');
const zoom = $('#zoom'); stage.addEventListener('click', e => { const f = e.target.closest('figure svg,figure img'); if (f) { const z = $('.body', zoom); z.replaceChildren(f.cloneNode(true)); show(zoom); z.scrollLeft = 0; return; } const b = e.target.closest('.nt,.rf'); if (b) { e.preventDefault(); lookup(b); } }); sheet.addEventListener('click', e => { const b = e.target.closest('.rf'); if (b) { e.preventDefault(); lookup(b); } });
function lookup(b) {
  let t, h; if (b.dataset.k) { t = 'Note ' + b.textContent; h = `<p>${BK.notes[b.dataset.k]}</p>`; }
  else if (b.dataset.q) { const v = BK.verses[b.dataset.q]; t = 'Qur’an ' + b.dataset.q.replace('-', '–'); h = `<p class="ar" lang="ar">${v[0]}</p><p class="en">“${esc(v[1])}”</p>`; }
  else { t = b.dataset.n; h = `<p>A hadith: something the Prophet <span class="sal">ﷺ</span> said or did, found in this collection under this number.</p><a class="btn" href="https://sunnah.com/${b.dataset.h}" target="_blank" rel="noopener">Read it at sunnah.com</a>`; }
  $('h2', sheet).textContent = t; $('.body', sheet).innerHTML = h; $('.body', sheet).scrollTop = 0; if (open !== sheet) show(sheet);
}

/* ---- search ---- */
const fold = s => { let o = '', m = []; for (let i = 0; i < s.length; i++) { const c = s[i].normalize('NFD').replace(/[\u0300-\u036f\u02be\u02bf\u00ad]/g, '').replace(/[’‘]/g, "'").replace(/[“”]/g, '"').replace(/\s/g, ' ').toLowerCase(); for (const x of c) { o += x; m.push(i); } } return [o, m]; };
let IDX = null; const index = () => IDX ||= CH.flatMap((c, ci) => c.segs.flatMap((g, s) => { if (!g.h) return []; const e = d.createElement('div'); e.innerHTML = g.h; $$('.nt,svg,.ar', e).forEach(x => x.remove()); return (g.t === 'flow' ? blocks(e) : [e]).map((b, k) => { const t = b.textContent.replace(/\s+/g, ' ').trim(), f = fold(t); return { c: ci, s, b: k, t, f: f[0], m: f[1] }; }); }));
let qt; $('#q').addEventListener('input', () => { clearTimeout(qt); qt = setTimeout(search, 140); }); $('#findf').addEventListener('submit', e => { e.preventDefault(); search(); $('#q').blur(); });
function search() {
  const w = fold($('#q').value.trim())[0], R = $('#res'); if (w.length < 2) { R.innerHTML = ''; return; } const hit = []; let n = 0;
  for (const x of index()) { const i = x.f.indexOf(w); if (i < 0) continue; n++; if (hit.length < 80) hit.push([x, i]); }
  R.innerHTML = `<p role="status">${n ? `Found in ${n} place${n > 1 ? 's' : ''}${n > 80 ? '. Here are the first 80' : ''}.` : 'Nothing found. Try another word.'}</p>` + hit.map(([x, i], k) => { const a = x.m[i], z = x.m[i + w.length - 1] + 1, s = Math.max(0, a - 55), C = CH[x.c]; return `<button data-r="${k}"><small>${C.n ? C.n + '. ' : ''}${C.title}</small>${s ? '…' : ''}${esc(x.t.slice(s, a))}<mark>${esc(x.t.slice(a, z))}</mark>${esc(x.t.slice(z, z + 80))}${z + 80 < x.t.length ? '…' : ''}</button>`; }).join('');
  R.onclick = e => { const b = e.target.closest('[data-r]'); if (!b) return; const [x, i] = hit[b.dataset.r]; hush(); goTo({ c: x.c, s: x.s, b: x.b, o: i / x.f.length }); if (G.phone) d.body.classList.add('quiet'); glow(w, x); };
}
function glow(w, x) { if (!CSS.highlights) return; const rs = []; view.forEach(v => { if (v._q?.c !== x.c || v._q.s !== x.s) return; const r = $(`[data-b="${x.b}"]`, v) || $('.in', v); if (!r) return; const tw = d.createTreeWalker(r, 4); let n; while (n = tw.nextNode()) { const [f, m] = fold(n.data); let i = -1; while ((i = f.indexOf(w, i + 1)) >= 0) { const g = new Range(); g.setStart(n, m[i]); g.setEnd(n, m[i + w.length - 1] + 1); rs.push(g); } } }); CSS.highlights.set('find', new Highlight(...rs)); setTimeout(() => CSS.highlights.delete('find'), 9000); }

/* ---- the PDF ---- */
$$('.getpdf').forEach(b => b.onclick = async () => { const t = b.textContent; b.disabled = true; b.textContent = 'Getting it ready'; try { const u = URL.createObjectURL(new Blob([await unlock('pdf.bin' + V)], { type: 'application/pdf' })), a = d.createElement('a'); a.href = u; a.download = 'Ask the Footprint.pdf'; d.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 60000); b.textContent = 'Downloaded'; } catch { b.textContent = 'That didn’t work. Try again'; } b.disabled = false; setTimeout(() => b.textContent = t, 5000); });

/* ---- first page ---- */
const hintE = $('#hint'); let ht; function hint(s) { clearTimeout(ht); hintE.classList.remove('on'); if (s) ht = setTimeout(() => { hintE.textContent = s; hintE.classList.add('on'); ht = setTimeout(() => hintE.classList.remove('on'), 5200); }, 1100); }
const awake = async () => { try { if (d.visibilityState === 'visible') await navigator.wakeLock?.request('screen'); } catch { } }; d.addEventListener('visibilitychange', awake); stage.addEventListener('pointerup', awake, { once: true });
shape(); const at = mem.get('at', null), good = at && CH[at.c]?.segs[at.s]; if (G.phone) d.body.classList.add('quiet'); goTo(good ? at : { c: 0, s: 0, b: 0, o: 0 }, 1); countAll(); $('#load').classList.add('off'); if (!calm) stage.animate([{ opacity: 0, transform: `translateY(26px) scale(.965)${stage.classList.contains('shut') ? ' translateX(-25%)' : ''}` }, { opacity: 1, transform: stage.classList.contains('shut') ? 'translateX(-25%)' : 'none' }], { duration: 1000, delay: 120, easing: 'cubic-bezier(.22,1,.36,1)', fill: 'backwards' }); $$('.panel,#sheet,#zoom').forEach(p => p.inert = true);
hint(good && (at.c || at.s) ? 'Back where you left off' : G.phone ? 'Tap or swipe to open the book' : 'Click the cover to open the book');
window.__r = { BK, G: () => G, cur: () => cur, pagesOf, draw, goTo, total: () => total, descs, step, busy: () => busy };
})();
