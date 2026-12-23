(() => {
const d = document, root = d.documentElement, $ = (s, e = d) => e.querySelector(s), $$ = (s, e = d) => [...e.querySelectorAll(s)];
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
root.classList.add('js'); if (!calm) root.classList.remove('still');
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), ramp = (v, a, b) => clamp((v - a) / (b - a)), ease = t => t * t * (3 - 2 * t);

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
  const tick = () => {
    const y = scrollY; const t = clamp((y - top) / len);
    if (cur < 0) cur = t; const df = t - cur; cur = Math.abs(df) < .00004 ? t : cur + df * .14;
    if (y < top + len + H * 1.2) draw(cur);
    lines.forEach(par); requestAnimationFrame(tick);
  };
  size(); addEventListener('resize', size); addEventListener('load', size); requestAnimationFrame(tick);
} else if (lines.length && !calm) { const t = () => { lines.forEach(par); requestAnimationFrame(t); }; t(); }
function par(i) { const r = i.parentElement.getBoundingClientRect(); if (r.bottom < -50 || r.top > innerHeight + 50) return; i.style.transform = `translate3d(0,${(clamp((r.top) / innerHeight, -1, 1)) * -7}%,0)`; }

/* On a touch screen one swipe moves one step, however long the swipe is */
const zones = []; let hop = 0;
if (!calm && matchMedia('(pointer:coarse)').matches && film) {
  root.classList.add('steps-on');
  const q = $('.asks'), box = e => { const h = e.firstElementChild.offsetHeight; return [e.offsetTop, e.offsetHeight - h, h]; };
  zones.push({ e: film, at: () => { const [a, l] = box(film); return [0, 1.45, 2.6, 3.45, 4.25, 5.22, 6.2].map(s => a + l * s / 6.2); } });
  if (q) zones.push({ e: q, at: () => { const [a, l] = box(q); return [0, .3, .5, .7, .9].map(f => a + l * f); } });
  const jump = y => scrollTo({ top: y, behavior: 'instant' }); let run = 0, t = null, prev = scrollY, down = false, want = null, rest = 0;
  // wherever a stray scroll stops, the page comes to rest on a whole step
  const settle = () => { clearTimeout(rest); rest = setTimeout(() => { if (run || down || hop) return down ? settle() : 0; const y = scrollY, z = inside(y); if (!z && want === null) return; const g = want ?? z.at()[nearest(z.at(), y)]; want = null; if (Math.abs(g - y) > 3) glide(g, 500); }, 130); };
  const halt = () => { root.style.overflow = 'hidden'; setTimeout(() => root.style.overflow = '', 60); const g = want; if (Math.abs(g - scrollY) > innerHeight) jump(g); else glide(g, 450); want = null; };
  addEventListener('touchstart', () => { down = true; }, { passive: true, capture: true }); ['touchend', 'touchcancel'].forEach(n => addEventListener(n, e => { down = e.touches.length > 0; if (!down && want !== null && !run) halt(); settle(); }, { passive: true }));
  const glide = (y, ms) => { cancelAnimationFrame(run); want = null; const a = scrollY, t0 = performance.now(); const f = n => { const k = clamp((n - t0) / ms); jump(a + (y - a) * (k < .5 ? 2 * k * k : 1 - (2 - 2 * k) ** 2 / 2)); run = k < 1 ? requestAnimationFrame(f) : 0; prev = scrollY; }; run = requestAnimationFrame(f); };
  const inside = y => zones.find(z => { const s = z.at(); return y >= s[0] - 2 && y <= s[s.length - 1] + 2; });
  const nearest = (s, y) => s.reduce((b, v, i) => Math.abs(v - y) < Math.abs(s[b] - y) ? i : b, 0);
  addEventListener('touchstart', e => {
    if (e.touches.length > 1 || root.classList.contains('menu-open')) { t = null; return; }
    const z = inside(scrollY); if (!z) { t = null; if (run) { cancelAnimationFrame(run); run = 0; } return; }
    const s = z.at(); t = { x: e.touches[0].clientX, y: e.touches[0].clientY, z, s, i: run && t ? t.goal ?? nearest(s, scrollY) : nearest(s, scrollY), from: scrollY, busy: !!run, dy: 0 };
  }, { passive: true });
  addEventListener('touchmove', e => {
    if (!t || e.touches.length > 1) return; const dy = t.y - e.touches[0].clientY, dx = t.x - e.touches[0].clientX; t.dy = dy;
    if (t.z.e === film && t.i === 0 && dy < 0 && scrollY < 4) return;          // pull to refresh still works
    if (Math.abs(dx) > Math.abs(dy) && Math.abs(dy) < 8) return;
    if (e.cancelable) e.preventDefault(); if (t.busy) return;
    const n = t.s[t.i + (dy > 0 ? 1 : -1)] ?? t.from + (dy > 0 ? innerHeight : -innerHeight); // the picture leans with the finger
    jump(t.from + (n - t.from) * Math.min(.3, Math.abs(dy) / innerHeight * .5)); prev = scrollY;
  }, { passive: false });
  const done = () => {
    if (!t) return; const { dy, i, s, z, busy } = t; if (busy) { t = { goal: i }; return; } if (z.e === film && i === 0 && dy < 0) { t = null; return; }
    if (Math.abs(dy) < 6) { t = null; return; } const k = i + (Math.abs(dy) < 28 ? 0 : dy > 0 ? 1 : -1), h = z.e.firstElementChild.offsetHeight;
    if (k >= s.length) glide(z.e.offsetTop + z.e.offsetHeight, 800); else if (k < 0) glide(s[0] - h, 800); else glide(s[k], z.e === film ? (i === 0 || k === 0 ? 1500 : 1250) : 550);
    t = { goal: clamp(k, 0, s.length - 1) };
  };
  addEventListener('touchend', done, { passive: true }); addEventListener('touchcancel', done, { passive: true });
  // a fast flick that starts outside is caught at the door
  addEventListener('scroll', () => {
    const y = scrollY; if (run || t && t.z) { prev = y; return; } if (want !== null && !down) { halt(); prev = scrollY; return; } settle();
    for (const z of zones) { const s = z.at(), h = z.e.firstElementChild.offsetHeight, out = z.e.offsetTop + z.e.offsetHeight, end = s[s.length - 1]; let to = null;
      if (z.e !== film && prev <= s[0] + 2 && y > s[0] + 2) to = s[0]; else if (prev >= out - h * .3 && y < out - h * .3 && y > s[0]) to = end;
      if (to !== null && !hop) { root.style.overflow = 'hidden'; want = to; if (!down) { if (to === end) glide(to, 500); else jump(to); } setTimeout(() => root.style.overflow = '', 60); prev = to; return; } }
    prev = y;
  }, { passive: true });
  // links that travel down the page on purpose are left alone
  addEventListener('click', e => { const a = e.target.closest('a[href*="#"]'); if (a) { hop = 1; setTimeout(() => hop = 0, 2500); } }, true);
}

/* The book turns a little towards the pointer */
const bk = $('.book .b'); if (bk && matchMedia('(hover:hover)').matches && !calm) addEventListener('pointermove', e => { bk.style.setProperty('--rx', ((e.clientX / innerWidth) - .5) * 22); bk.style.setProperty('--ry', (.5 - e.clientY / innerHeight) * 8); }, { passive: true });

/* What it answers: the page lights one question after another as you scroll */
const asks = $('.asks'); if (asks) {
  const li = $$('li.ask', asks), pic = $$('.pic', asks); let on = -1;
  const lit = k => { if (k === on) return; on = k; li.forEach((l, i) => { l.classList.toggle('on', i === k); $('.qn', l).setAttribute('aria-expanded', i === k); }); pic.forEach((p, i) => p.classList.toggle('on', i === k)); };
  const room = () => asks.offsetHeight - innerHeight, at = () => { if (calm) return; const p = (scrollY - asks.offsetTop) / room(); lit(Math.round(clamp(p * li.length - .5, 0, li.length - 1))); };
  li.forEach((l, i) => $('.qn', l).addEventListener('click', () => calm ? lit(i) : scrollTo({ top: asks.offsetTop + room() * (i + .5) / li.length, behavior: 'smooth' })));
  lit(0); at(); addEventListener('scroll', at, { passive: true });
}

/* The ebook screens. Nothing here is stored or sent. */
const steps = $$('.step'); if (steps.length) {
  const sky = $('.sky img'), bar = $('.prog'), ids = steps.map(s => s.id), depth = { ask: 0, free: 1, trust: 2, remember: 3, yours: 4, price: 1.5, thanks: 4 };
  let done = {};
  /* Whoever reaches the end is handed the key to the reader, and keeps it on this device. */
  const K = $('.steps').dataset.k.split('').reverse().join(''), give = () => { try { localStorage.setItem('atf-k', JSON.stringify(K)); } catch { $$('.toread').forEach(a => a.hash = 'k=' + encodeURIComponent(K)); } };
  try { if (localStorage.getItem('atf-k')) $('.again').hidden = false; } catch { }
  const place = v => { const ih = sky.offsetHeight, H = innerHeight, y = clamp((.02 + .22 * v / 4) * ih, 0, Math.max(0, ih - H)); sky.style.transform = `translate3d(0,${-y}px,0)`; };
  const go = (id, first) => {
    if (!ids.includes(id) || (id === 'thanks' && !done.paid) || (id === 'yours' && !done.free)) id = 'ask';
    let past = true; steps.forEach(s => { const c = s.id === id; if (c) past = false; s.classList.toggle('on', c); s.classList.toggle('out', !c && past); s.inert = !c; });
    bar.style.transform = `scaleX(${depth[id] / 4})`; place(depth[id]); const s = $('#' + id); s.scrollTop = 0;
    if (!first) $('h1,h2', s).focus({ preventScroll: true });
  };
  const cur = () => location.hash.slice(1) || 'ask';
  addEventListener('hashchange', () => go(cur()));
  $$('[data-go]').forEach(b => b.addEventListener('click', () => { const t = b.dataset.go; if (t === 'yours') { done.free = 1; give(); } location.hash = t; }));
  const pay = $('[data-pay]'); pay.addEventListener('click', () => { pay.disabled = true; pay.textContent = 'One moment'; setTimeout(() => { done.paid = 1; give(); pay.disabled = false; pay.textContent = 'Pay £4.99'; location.hash = 'thanks'; }, 1100); });
  addEventListener('resize', () => place(depth[cur()] ?? 0)); sky.complete ? go(cur(), 1) : (go(cur(), 1), sky.addEventListener('load', () => place(depth[cur()] ?? 0)));
}
})();
