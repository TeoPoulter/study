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
  const size = () => { const s = $('.stage'); W = s.clientWidth; H = s.clientHeight; iw = Math.max(W, H / AR); ih = iw * AR; img.style.width = iw + 'px'; top = film.offsetTop; len = film.offsetHeight - H; };
  const show = (e, o) => { e.style.opacity = o; e.style.visibility = o > .002 ? 'visible' : 'hidden'; };
  const draw = p => {
    const s = p * 6.6;                                   // scenes, in screens
    const pan = ease(ramp(s, .05, 1.25)), zoom = ease(ramp(s, .85, 2.05));
    const y0 = clamp(.36 * ih - .74 * H, 0, ih - H), y1 = clamp(FY * ih - H * .52, 0, ih - H);
    const x0 = clamp(FX * iw - W * .55, 0, iw - W), z = 1 + zoom * 2.1, y = y0 + (y1 - y0) * pan;
    const ox = FX * iw - x0, oy = FY * ih - y;           // the footprint on screen
    const cx = ox + (W * (W > 760 ? .7 : .52) - ox) * zoom, cy = oy + (H * .66 - oy) * zoom;
    img.style.transform = `translate3d(${cx - FX * iw * z}px,${cy - FY * ih * z}px,0) scale(${z})`;
    const h = 1 - ramp(s, .1, .6); hero.style.opacity = h; hero.style.transform = `translateY(${-(1 - h) * 40}px)`; hero.style.visibility = h > .01 ? 'visible' : 'hidden';
    show(sc[0], 1 - ramp(s, 1.75, 2.1));
    const T = [[1.65, 2.1, 2.95, 3.2], [3.05, 3.3, 3.95, 4.2], [4.05, 4.3, 4.95, 5.2], [5.05, 5.35, 99, 100]];
    T.forEach((t, i) => { const e = sc[i + 1], o = ramp(s, t[0], t[1]) * (1 - ramp(s, t[2], t[3])); show(e, o);
      const im = $('img', e); if (im) im.style.transform = `scale(${1.13 - .1 * ramp(s, t[0], t[3])})`;
      $$('.words>*', e).forEach((w, k) => { const q = ease(ramp(s, t[0] + .2 + k * .3, t[0] + .5 + k * .3)); w.style.opacity = q; w.style.transform = `translateY(${(1 - q) * 22}px)`; }); });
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

/* The book turns a little towards the pointer */
const bk = $('.book .b'); if (bk && matchMedia('(hover:hover)').matches && !calm) addEventListener('pointermove', e => { bk.style.setProperty('--rx', ((e.clientX / innerWidth) - .5) * 22); bk.style.setProperty('--ry', (.5 - e.clientY / innerHeight) * 8); }, { passive: true });

/* Five parts */
const parts = $$('.parts li'); if (parts.length) {
  const on = l => parts.forEach(x => x.classList.toggle('on', x === l)); on(parts[0]);
  parts.forEach(l => { l.addEventListener('pointerenter', e => e.pointerType === 'mouse' && on(l)); $('a', l).addEventListener('focus', () => on(l)); });
}

/* Look inside */
const flip = $('.flip'); if (flip) {
  const leaves = $$('.leaf', flip), n = leaves.length, out = $('.ctrl output'), [bp, bn] = $$('.ctrl .btn'); let i = 0;
  const lay = () => {
    leaves.forEach((l, k) => { l.classList.toggle('turned', k < i); l.style.zIndex = k < i ? k + 1 : n - k + 1; $$('img', l).forEach(m => { if (Math.abs(k - i) < 3) m.loading = 'eager'; }); });
    flip.style.transform = i === 0 ? 'translateX(-25%)' : '';
    flip.classList.toggle('done', i === n); bp.disabled = i === 0; bn.disabled = i === n;
    out.textContent = i === 0 ? 'Front cover' : i === n ? 'End of Chapter 1' : `Pages ${8 + i * 2} and ${9 + i * 2}`;
  };
  const go = k => { const t = clamp(i + k, 0, n); if (t === i) return; const mv = leaves[k > 0 ? i : t]; i = t; lay(); mv.style.zIndex = n + 5; setTimeout(lay, 620); };
  bp.onclick = () => go(-1); bn.onclick = () => go(1);
  let sx = null; flip.addEventListener('pointerdown', e => sx = e.clientX);
  flip.addEventListener('pointerup', e => { if (sx === null || e.target.closest('a')) return; const dx = e.clientX - sx, r = flip.getBoundingClientRect(); sx = null; go(Math.abs(dx) > 40 ? (dx < 0 ? 1 : -1) : (i === 0 || e.clientX > r.left + r.width / 2 ? 1 : -1)); });
  flip.addEventListener('dragstart', e => e.preventDefault());
  addEventListener('keydown', e => { if (e.key === 'ArrowRight') go(1); if (e.key === 'ArrowLeft') go(-1); }); lay();
}

/* The ebook screens. Nothing here is stored or sent. */
const steps = $$('.step'); if (steps.length) {
  const sky = $('.sky img'), bar = $('.prog'), ids = steps.map(s => s.id), depth = { ask: 0, free: 1, trust: 2, remember: 3, yours: 4, price: 1.5, thanks: 4 };
  let done = {};
  const place = v => { const ih = sky.offsetHeight, H = innerHeight, y = clamp((.02 + .22 * v / 4) * ih, 0, Math.max(0, ih - H)); sky.style.transform = `translate3d(0,${-y}px,0)`; };
  const go = (id, first) => {
    if (!ids.includes(id) || (id === 'thanks' && !done.paid) || (id === 'yours' && !done.free)) id = 'ask';
    let past = true; steps.forEach(s => { const c = s.id === id; if (c) past = false; s.classList.toggle('on', c); s.classList.toggle('out', !c && past); s.inert = !c; });
    bar.style.transform = `scaleX(${depth[id] / 4})`; place(depth[id]); const s = $('#' + id); s.scrollTop = 0;
    if (!first) $('h1,h2', s).focus({ preventScroll: true });
  };
  const cur = () => location.hash.slice(1) || 'ask';
  addEventListener('hashchange', () => go(cur()));
  $$('[data-go]').forEach(b => b.addEventListener('click', () => { const t = b.dataset.go; if (t === 'yours') done.free = 1; location.hash = t; }));
  const pay = $('[data-pay]'); pay.addEventListener('click', () => { pay.disabled = true; pay.textContent = 'One moment'; setTimeout(() => { done.paid = 1; pay.disabled = false; pay.textContent = 'Pay £4.99'; location.hash = 'thanks'; }, 1100); });
  addEventListener('resize', () => place(depth[cur()] ?? 0)); sky.complete ? go(cur(), 1) : (go(cur(), 1), sky.addEventListener('load', () => place(depth[cur()] ?? 0)));
}
})();
