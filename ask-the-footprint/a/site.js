(() => {
const d = document, root = d.documentElement, $ = (s, e = d) => e.querySelector(s), $$ = (s, e = d) => [...e.querySelectorAll(s)];
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
root.classList.add('js'); if (!calm) root.classList.remove('still');
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), ramp = (v, a, b) => clamp((v - a) / (b - a)), ease = t => t * t * (3 - 2 * t);

/* One motion for the whole site. It starts and stops gently, and a new press bends the path instead of restarting it. */
const go = (() => {
  let raf = 0, m = null, ended = 0; const jump = y => scrollTo({ top: y, behavior: 'instant' });
  const at = t => { const k = clamp(t / m.T), k2 = k * k, k3 = k2 * k, k4 = k3 * k, k5 = k4 * k, D = m.b - m.a, V = m.v * m.T; return [m.a + V * (k - 6 * k3 + 8 * k4 - 3 * k5) + D * (10 * k3 - 15 * k4 + 6 * k5), (V * (1 - 18 * k2 + 32 * k3 - 15 * k4) + D * (30 * k2 - 60 * k3 + 30 * k4)) / m.T]; };
  const step = n => { const t = n - m.t0; m.y = at(t)[0]; jump(m.y); if (t < m.T) raf = requestAnimationFrame(step); else { jump(m.b); m = null; ended = n; } };
  return { jump, to(y, T) { const n = performance.now(); y = clamp(y, 0, d.documentElement.scrollHeight - innerHeight); let a = scrollY, v = 0; if (m) [a, v] = at(n - m.t0); cancelAnimationFrame(raf); m = { a, b: y, v, T, t0: n, y: a }; raf = requestAnimationFrame(step); },
    stop() { if (m) { cancelAnimationFrame(raf); m = null; ended = performance.now(); } }, get on() { return !!m; }, get goal() { return m ? m.b : scrollY; }, get y() { return m ? m.y : scrollY; }, get part() { return m ? clamp((performance.now() - m.t0) / m.T) : 1; }, get since() { return performance.now() - ended; } };
})();

/* Header: gone while reading down, back on the way up */
const head = $('header'); let last = scrollY;
if (head) {
  const onS = () => { const y = scrollY; head.classList.toggle('solid', y > 90 && !d.body.classList.contains('flow')); if (Math.abs(y - last) > 6) { head.classList.toggle('away', y > last && y > 300); last = y; } };
  addEventListener('scroll', onS, { passive: true }); onS();
  head.addEventListener('focusin', () => head.classList.remove('away'));
  const mb = $('.menub'), menu = $('.menu');
  if (mb) {
    const set = o => { root.classList.toggle('menu-open', o); mb.setAttribute('aria-expanded', o); mb.textContent = o ? 'Close' : 'Menu'; menu.inert = !o; d.body.style.overflow = o ? 'hidden' : ''; };
    set(false); mb.onclick = () => set(!root.classList.contains('menu-open'));
    addEventListener('keydown', e => { if (e.key === 'Escape' && root.classList.contains('menu-open')) { set(false); mb.focus(); } });
    addEventListener('pageshow', () => set(false)); $$('a', menu).forEach(a => a.addEventListener('click', () => set(false)));
  }
}

/* Entrances */
const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { rootMargin: '0px 0px -9% 0px' });
$$('.rise').forEach(e => io.observe(e));

/* The film: down the dune, into the footprint, and through the door */
const film = $('.film'), lines = $$('.line img');
if (film && !calm) {
  const img = $('.desert img'), sc = $$('.scene', film), hero = $('.hero .words'), AR = 2834 / 2007, FX = .55, FY = .757;
  let W, H, iw, ih, top, len, cur = -1;
  const size = () => { const s = $('.stage'); W = s.clientWidth; H = s.clientHeight; iw = Math.max(W, H * (W > 760 ? 1 : 1.42) / AR); ih = iw * AR; img.style.width = iw + 'px'; top = film.offsetTop; len = film.offsetHeight - H; };
  const show = (e, o) => { e.style.opacity = o; e.style.visibility = o > .002 ? 'visible' : 'hidden'; };
  const draw = p => {
    const s = p * 6.2;                                   // scenes, in screens
    const pan = ease(ramp(s, .05, 1.25)), zoom = ease(ramp(s, .85, 2.05));
    const y0 = W > 760 ? clamp(.36 * ih - .74 * H, 0, ih - H) : 0, y1 = clamp(FY * ih - H * .52, 0, ih - H);
    const xe = clamp(FX * iw - W * .55, 0, iw - W), xs = W > 760 ? xe : clamp(.22 * iw - W * .3, 0, iw - W), x0 = xs + (xe - xs) * pan, z = 1 + zoom * .24, y = y0 + (y1 - y0) * pan;
    const ox = FX * iw - x0, oy = FY * ih - y;           // the footprint on screen
    const cx = ox + (W * (W > 760 ? .7 : .52) - ox) * zoom, cy = oy + (H * .66 - oy) * zoom;
    img.style.transform = `translate3d(${clamp(cx - FX * iw * z, W - iw * z, 0)}px,${clamp(cy - FY * ih * z, H - ih * z, 0)}px,0) scale(${z})`;
    const h = 1 - ramp(s, .1, .6); hero.style.opacity = h; hero.style.transform = `translateY(${-(1 - h) * 40}px)`; hero.style.visibility = h > .01 ? 'visible' : 'hidden';
    show(sc[0], 1 - ramp(s, 1.75, 2.1));
    const T = [[1.65, 2.05, 2.7, 2.95], [2.75, 3, 3.5, 3.75], [3.55, 3.8, 4.3, 4.55], [4.35, 4.6, 5.25, 5.5], [5.25, 5.75, 99, 100]];
    T.forEach((t, i) => { const e = sc[i + 1], o = ramp(s, t[0], t[1]) * (1 - ramp(s, t[2], t[3])); show(e, o);
      const im = $('img', e); if (im) im.style.transform = `scale(${1.08 - .07 * ramp(s, t[0], Math.min(t[3], 6.2))})`;
      $$('.words>*', e).forEach((w, k) => { const q = ease(ramp(s, t[0] + .15 + k * .22, t[0] + .4 + k * .22)); w.style.opacity = q; w.style.transform = `translateY(${(1 - q) * 22}px)`; }); });
  };
  let was = 0, drawn = -1;
  const tick = now => {
    const dt = Math.min(50, now - was); was = now; const t = clamp((go.y - top) / len);
    if (cur < 0 || go.on) cur = t; else { const df = t - cur; cur = Math.abs(df) < .00004 ? t : cur + df * (1 - Math.exp(-dt / 105)); }
    if (cur !== drawn && go.y < top + len + H * 1.2) { draw(cur); drawn = cur; }
    lines.forEach(par); requestAnimationFrame(tick);
  };
  addEventListener('resize', () => drawn = -1); addEventListener('load', () => { drawn = -1; $$('.film img,.asks img').reduce((p, i) => p.then(() => { i.loading = 'eager'; return i.decode().catch(() => { }); }), Promise.resolve()); });
  size(); addEventListener('resize', size); addEventListener('load', size); requestAnimationFrame(tick);
} else if (lines.length && !calm) { const t = () => { lines.forEach(par); requestAnimationFrame(t); }; t(); }
function par(i) { const r = i.parentElement.getBoundingClientRect(); if (r.bottom < -50 || r.top > innerHeight + 50) return; i.style.transform = `translate3d(0,${(clamp((r.top) / innerHeight, -1, 1)) * -7}%,0)`; }

/* Being guided: down arrow, space, the button, a scroll or a swipe all move one step, however hard they are pressed */
if (!calm && !d.body.classList.contains('flow')) {
  const q = $('.asks'), main = $('main'), box = e => { const h = e.firstElementChild.offsetHeight; return [e.offsetTop, e.offsetHeight - h, h]; };
  const zones = []; if (film) zones.push({ e: film, at: () => { const [a, l] = box(film); return [0, 1.45, 2.6, 3.45, 4.25, 5.22, 6.2].map(s => a + l * s / 6.2); } });
  if (q) zones.push({ e: q, at: () => { const [a, l] = box(q); return [0, .3, .5, .7, .9].map(f => a + l * f); } });
  const stops = () => { const o = [], H = innerHeight, max = d.documentElement.scrollHeight - H; for (const s of main.children) { const z = zones.find(z => z.e === s); if (z) { o.push(...z.at()); continue; } const t = s.offsetTop, h = s.offsetHeight; o.push(t); if (h > H + 90) { const n = Math.ceil((h - H) / (H * .82)); for (let i = 1; i <= n; i++) o.push(t + (h - H) * i / n); } } o.push(max); return o.map(y => Math.min(y, max)).sort((a, b) => a - b).filter((y, i, a) => !i || y - a[i - 1] > 60 || y === max); };
  const inside = y => zones.find(z => { const s = z.at(); return y >= s[0] - 2 && y <= s[s.length - 1] + 2; });
  const nearest = (s, y) => s.reduce((b, v, i) => Math.abs(v - y) < Math.abs(s[b] - y) ? i : b, 0);
  const next = dir => { const b = go.goal, s = stops(), y = dir > 0 ? s.find(v => v > b + 8) : s.findLast ? s.findLast(v => v < b - 8) : [...s].reverse().find(v => v < b - 8); if (y === undefined) return false; const a = inside(b), z = inside(y), D = Math.abs(y - scrollY);
    go.to(y, a && a === z ? (a.e === film ? (b < 9 || y < 9 ? 1550 : 1300) : 620) : clamp(480 + D * .5, 700, 1050)); return true; };

  let how = '', when = 0; const by = h => { how = h; when = performance.now(); };
  addEventListener('keydown', e => {
    if (e.metaKey || e.ctrlKey || e.altKey || root.classList.contains('menu-open') || e.target.closest('input,textarea,select')) return;
    const sp = e.key === ' ', dir = e.key === 'ArrowDown' || e.key === 'PageDown' || sp && !e.shiftKey ? 1 : e.key === 'ArrowUp' || e.key === 'PageUp' || sp ? -1 : 0; if (!dir || sp && e.target.closest('button,a,summary')) return;
    e.preventDefault(); by('key'); if (go.on && go.part < (e.repeat ? .8 : .3)) return; next(dir);
  });
  const down = $('.down'); if (down) { down.addEventListener('click', () => { by('key'); if (!go.on || go.part > .3) next(1); }); const see = () => down.classList.toggle('on', !!inside(go.goal) || !!inside(scrollY)); addEventListener('scroll', see, { passive: true }); see(); }

  addEventListener('wheel', () => by('wheel'), { passive: true });
  /* mouse wheel and trackpad, over the two guided parts only */
  let wt = 0, wa = 0, acc = 0, la = 0, pa = 0, spent = false;
  zones.forEach(z => z.e.addEventListener('wheel', e => {
    if (e.ctrlKey || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return; if (!go.on && !inside(scrollY)) { by('wheel'); return; }
    const dir = Math.sign(e.deltaY), now = performance.now(), a = Math.abs(e.deltaY) * (e.deltaMode ? 30 : 1); if (z.e === film && dir < 0 && go.goal < 4) return; e.preventDefault(); by('wheel');
    const gap = now - wt > 170, rise = a > wa * 1.5 && a > 14, notch = a >= 90 && a >= wa * .97; if (gap) { acc = 0; spent = false; } acc += e.deltaY; pa = la; wt = now; wa = gap ? a : Math.max(a, wa * .82); if (a < 3) return;
    if (go.on) { acc = 0; if (go.part > .72 && (rise || notch && a === pa)) next(dir); la = a; return; }
    la = a; if (gap && a > 8 || rise || notch && a === pa && go.since > 60 || Math.abs(acc) > (spent ? 900 : 36)) { acc = 0; spent = true; next(dir); }
  }, { passive: false }));

  /* touch */
  let t = null, finger = false, want = null, rest = 0, prev = scrollY; root.classList.toggle('steps-on', matchMedia('(pointer:coarse)').matches);
  const halt = () => { if (how === 'touch') { root.style.overflow = 'hidden'; setTimeout(() => root.style.overflow = '', 60); } const g = want; want = null; if (Math.abs(g - scrollY) > innerHeight) go.jump(g); else go.to(g, 480); };
  const settle = () => { clearTimeout(rest); rest = setTimeout(() => { if (finger) return settle(); if (go.on || performance.now() - when > 4000 || how === 'bar') return; const y = scrollY, z = inside(y); if (!z && want === null) return; const g = want ?? z.at()[nearest(z.at(), y)]; want = null; if (Math.abs(g - y) > 3) go.to(g, 560); }, 140); };
  addEventListener('mousedown', () => { how = 'bar'; });
  addEventListener('touchstart', e => {
    finger = true; by('touch'); t = null; if (e.touches.length > 1 || root.classList.contains('menu-open')) return;
    const z = inside(go.goal) || inside(scrollY) || zones.find(z => z.e.contains(e.target)); if (!z) { go.stop(); return; }
    t = { x: e.touches[0].clientX, y: e.touches[0].clientY, z, from: scrollY, busy: go.on, dy: 0 };
  }, { passive: true });
  addEventListener('touchmove', e => {
    if (!t || e.touches.length > 1) return; const dy = t.y - e.touches[0].clientY, dx = t.x - e.touches[0].clientX; t.dy = dy;
    if (t.z.e === film && dy < 0 && go.goal < 4) return;                          // pull to refresh still works
    if (Math.abs(dx) > Math.abs(dy) && Math.abs(dy) < 8) return; if (e.cancelable) e.preventDefault(); if (t.busy) return;
    const s = stops(), b = t.from, n = dy > 0 ? s.find(v => v > b + 8) : [...s].reverse().find(v => v < b - 8); if (n !== undefined) go.jump(b + (n - b) * .3 * (1 - Math.exp(-Math.abs(dy) / innerHeight * 1.9))); prev = scrollY; // the picture leans with the finger
  }, { passive: false });
  const lift = e => {
    finger = e.touches.length > 0; by('touch'); if (!finger && want !== null && !go.on) halt(); settle(); if (!t) return; const { dy, z, from, busy } = t; t = null; if (Math.abs(dy) < 6 || z.e === film && dy < 0 && from < 4) return;
    if (busy) { if (go.on && go.part > .5 && Math.abs(dy) > 28) next(dy > 0 ? 1 : -1); return; }
    if (Math.abs(dy) < 28) { go.to(from, 380); return; } const s = stops(), y = dy > 0 ? s.find(v => v > from + 8) : [...s].reverse().find(v => v < from - 8); if (y !== undefined) go.to(y, inside(y) === z ? (z.e === film ? (from < 9 || y < 9 ? 1400 : 1150) : 560) : 760);
  };
  addEventListener('touchend', lift, { passive: true }); addEventListener('touchcancel', lift, { passive: true });
  /* a fast scroll that starts outside is caught at the door */
  addEventListener('scroll', () => {
    const y = scrollY; if (go.on || t || leaping || how === 'bar' || performance.now() - when > 4000) { prev = y; return; } if (want !== null && !finger) { halt(); prev = scrollY; return; } settle();
    for (const z of zones) { const s = z.at(), h = z.e.firstElementChild.offsetHeight, out = z.e.offsetTop + z.e.offsetHeight, end = s[s.length - 1]; let to = null;
      if (z.e !== film && prev <= s[0] + 2 && y > s[0] + 2) to = s[0]; else if (prev >= out - h * .3 && y < out - h * .3 && y > s[0]) to = end;
      if (to !== null) { want = to; if (!finger) halt(); prev = to; return; } }
    prev = y;
  }, { passive: true });
}

/* A link to another part of the page dips through the night instead of racing past everything between */
let leaping = false; const veil = $('.veil');
addEventListener('click', e => {
  const a = e.target.closest('a[href*="#"]'); if (!a || a.pathname !== location.pathname || !a.hash || e.metaKey || e.ctrlKey || a.classList.contains('skip')) return; const g = d.getElementById(a.hash.slice(1)); if (!g || !veil) return;
  e.preventDefault(); if (leaping) return; leaping = true; go.stop(); history.pushState(null, '', a.hash); const land = () => { go.jump(g.offsetTop); };
  if (calm) { land(); leaping = false; return; }
  veil.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 300, easing: 'ease-in', fill: 'forwards' }).finished.then(() => { land(); requestAnimationFrame(() => requestAnimationFrame(() => { veil.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 650, easing: 'ease-out', fill: 'forwards' }); setTimeout(() => leaping = false, 300); })); });
});

/* The book turns a little towards the pointer */
const bk = $('.book .b'); if (bk && matchMedia('(hover:hover)').matches && !calm) addEventListener('pointermove', e => { bk.style.setProperty('--rx', ((e.clientX / innerWidth) - .5) * 22); bk.style.setProperty('--ry', (.5 - e.clientY / innerHeight) * 8); }, { passive: true });

/* What it answers: one question lit at a time. The words glide to their new size and place. */
const EASE = 'cubic-bezier(.22,1,.36,1)', asks = $('.asks'); if (asks) {
  const li = $$('li.ask', asks), pic = $$('.pic', asks), qn = li.map(l => $('.qn', l)); let on = -1;
  const lit = k => {
    if (k === on) return; const first = on < 0 || calm, old = first ? null : qn.map(x => x.getBoundingClientRect()), sc = first ? null : qn.map((x, i) => old[i].width / x.offsetWidth || 1), fs = first ? null : qn.map(x => parseFloat(getComputedStyle(x).fontSize)), op = first ? null : qn.map(x => getComputedStyle(x).opacity), gone = first ? null : $('.more', li[on]), gr = gone?.getBoundingClientRect(); on = k;
    li.forEach((l, i) => { l.classList.toggle('on', i === k); qn[i].setAttribute('aria-expanded', i === k); }); pic.forEach((p, i) => p.classList.toggle('on', i === k)); if (first) return;
    const g = gone.cloneNode(true); g.className = 'more ghost'; g.setAttribute('aria-hidden', 'true'); const p = asks.firstElementChild.getBoundingClientRect(); g.style.cssText = `left:${gr.left - p.left}px;top:${gr.top - p.top}px;width:${gr.width}px`; asks.firstElementChild.append(g); g.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 200, fill: 'forwards' }).finished.then(() => g.remove());
    qn.forEach((x, i) => { x.getAnimations().forEach(a => a.cancel()); const n = x.getBoundingClientRect(), r = fs[i] * sc[i] / parseFloat(getComputedStyle(x).fontSize); x.animate([{ transform: `translate(${old[i].left - n.left}px,${old[i].top - n.top}px) scale(${r})`, opacity: op[i] }, { transform: 'none', opacity: getComputedStyle(x).opacity }], { duration: 720, easing: EASE }); });
    $$('.more p,.more li', li[k]).forEach((x, i) => x.animate([{ opacity: 0, transform: 'translateY(14px)' }, { opacity: 1, transform: 'none' }], { duration: 620, delay: 110 + i * 45, easing: EASE, fill: 'backwards' }));
  };
  const room = () => asks.offsetHeight - asks.firstElementChild.offsetHeight, at = () => { if (calm) return; const p = (scrollY - asks.offsetTop) / room(); lit(Math.round(clamp(p * li.length - .5, 0, li.length - 1))); };
  qn.forEach((x, i) => x.addEventListener('click', () => calm ? lit(i) : go.to(asks.offsetTop + room() * (i ? (i + .5) / li.length : 0), 620)));
  lit(0); at(); addEventListener('scroll', at, { passive: true });
}

/* Where are you starting from? */
const who = $('.who'); if (who) {
  const b = $$('.whob', who), p = $$('.whop', who), hold = $('.whos', who);
  b.forEach((x, i) => x.addEventListener('click', () => { if (x.getAttribute('aria-pressed') === 'true') return; const h = hold.offsetHeight; b.forEach((y, k) => y.setAttribute('aria-pressed', k === i)); p.forEach((y, k) => y.hidden = k !== i); if (calm) return; const n = hold.offsetHeight; if (h !== n) hold.animate([{ height: h + 'px' }, { height: n + 'px' }], { duration: 520, easing: EASE });
    [...p[i].children].forEach((c, k) => c.animate([{ opacity: 0, transform: 'translateY(16px)' }, { opacity: 1, transform: 'none' }], { duration: 640, delay: k * 70, easing: EASE, fill: 'backwards' })); }));
}

/* Questions open and close, they don't snap */
$$('details').forEach(x => { const s = $('summary', x); let an = null; s.addEventListener('click', e => { if (calm) return; e.preventDefault(); const h = x.offsetHeight, open = !(x.open && !x.classList.contains('shutting')); an?.cancel(); x.classList.toggle('shutting', !open); if (open) x.open = true; const cs = getComputedStyle(x), pad = parseFloat(cs.paddingTop) + parseFloat(cs.paddingBottom), to = open ? x.offsetHeight : s.offsetHeight + pad; x.style.overflow = 'hidden'; an = x.animate([{ height: h + 'px' }, { height: to + 'px' }], { duration: open ? 460 : 340, easing: EASE }); an.onfinish = () => { if (!open) x.open = false; x.classList.remove('shutting'); x.style.overflow = ''; }; if (open) $('p', x).animate([{ opacity: 0, transform: 'translateY(8px)' }, { opacity: 1, transform: 'none' }], { duration: 520, delay: 60, easing: EASE, fill: 'backwards' }); }); });

/* Pass it on */
$$('.share').forEach(b => b.addEventListener('click', async () => { const url = new URL(b.dataset.url, location.href).href, t = b.textContent; try { if (navigator.share && matchMedia('(pointer:coarse)').matches) return void await navigator.share({ title: 'Ask the Footprint', text: 'Objective evidences for the truth of Islam. Free to read for non-Muslims.', url }); await navigator.clipboard.writeText(url); b.textContent = 'Link copied'; } catch (e) { if (e.name === 'AbortError') return; b.textContent = url; } setTimeout(() => b.textContent = t, 4000); }));

/* The ebook screens. Nothing here is stored or sent. */
const steps = $$('.step'); if (steps.length) {
  const sky = $('.sky img'), bar = $('.prog'), ids = steps.map(s => s.id), depth = { ask: 0, free: 1, trust: 2, remember: 3, yours: 4, price: 1.5, thanks: 4 };
  let done = {};
  /* Whoever reaches the end is handed the key to the reader, and keeps it on this device. */
  const K = $('.steps').dataset.k.split('').reverse().join(''), give = () => { try { localStorage.setItem('atf-k', JSON.stringify(K)); } catch { $$('.toread').forEach(a => a.hash = 'k=' + encodeURIComponent(K)); } };
  try { if (localStorage.getItem('atf-k')) $('.again').hidden = false; } catch { }
  const place = v => { const ih = sky.offsetHeight, H = innerHeight, y = clamp((.02 + .22 * v / 4) * ih, 0, Math.max(0, ih - H)); sky.style.transform = `translate3d(0,${-y}px,0)`; };
  let warmed = 0; const warm = () => { if (!warmed++) $('.steps').dataset.pre.split(' ').forEach(u => fetch(u, { priority: 'low' }).catch(() => { })); };
  const show = (id, first) => {
    if (!ids.includes(id) || (id === 'thanks' && !done.paid) || (id === 'yours' && !done.free)) id = 'ask';
    let past = true; steps.forEach(s => { const c = s.id === id; if (c) past = false; s.classList.toggle('on', c); s.classList.toggle('out', !c && past); s.inert = !c; });
    bar.style.transform = `scaleX(${depth[id] / 4})`; place(depth[id]); if (depth[id] >= 1) warm(); const s = $('#' + id); s.scrollTop = 0;
    if (!first) $('h1,h2', s).focus({ preventScroll: true });
  };
  const cur = () => location.hash.slice(1) || 'ask';
  addEventListener('hashchange', () => show(cur()));
  $$('[data-go]').forEach(b => b.addEventListener('click', () => { const t = b.dataset.go; if (t === 'yours') { done.free = 1; give(); } location.hash = t; }));
  const pay = $('[data-pay]'); pay.addEventListener('click', () => { pay.disabled = true; pay.textContent = 'One moment'; setTimeout(() => { done.paid = 1; give(); pay.disabled = false; pay.textContent = 'Pay £4.99'; location.hash = 'thanks'; }, 1100); });
  addEventListener('resize', () => place(depth[cur()] ?? 0)); sky.complete ? show(cur(), 1) : (show(cur(), 1), sky.addEventListener('load', () => place(depth[cur()] ?? 0)));
}
})();
