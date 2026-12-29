// EconplusDal bank: every transcript, searchable, linked to the moment in the video.
// This repository is public, so bank.bin is encrypted. The code is in the owner's link (after #k=) and stays on the device.
(() => {
  'use strict';
  const main = document.getElementById('main'), keyName = 'folio.dalbank.key.v1', base = '/folio/dal-bank/';
  let D, byId, spec, timer;
  function el(tag, props, ...kids) {
    const n = document.createElement(tag);
    for (const [k, v] of Object.entries(props || {})) { if (v == null || v === false) continue; if (k.startsWith('on')) n.addEventListener(k.slice(2), v); else n.setAttribute(k, v === true ? '' : v); }
    n.append(...kids.flat(3).filter(x => x != null && x !== false && x !== '')); return n;
  }
  const tidy = v => String(v || '').toUpperCase().replace(/[^A-Z2-7]/g, '');
  const mmss = s => (s >= 3600 ? Math.floor(s / 3600) + ':' + String(Math.floor(s / 60) % 60).padStart(2, '0') : Math.floor(s / 60)) + ':' + String(s % 60).padStart(2, '0');
  const plural = (n, w) => n.toLocaleString('en-GB') + ' ' + w + (n === 1 ? '' : 's');
  const kinds = {t:'', x:'Exam technique', o:'Other', old:'Older version', news:'Channel news'};
  const url = q => { const p = new URLSearchParams(q); return base + (p.size ? '?' + p : ''); };
  const params = () => new URLSearchParams(location.search);
  const watch = (v, s, q) => url({v:v.i, ...(s ? {s} : {}), ...(q ? {q} : {})});

  async function open(code) {
    const r = await fetch('bank.bin?v=bb5e0ef1'); if (!r.ok) throw new TypeError('offline');
    const raw = new Uint8Array(await r.arrayBuffer());
    const key = await crypto.subtle.importKey('raw', await crypto.subtle.digest('SHA-256', new TextEncoder().encode('dal-bank:' + code)), 'AES-GCM', false, ['decrypt']);
    let plain; try { plain = await crypto.subtle.decrypt({name:'AES-GCM', iv:raw.slice(0, 12)}, key, raw.slice(12)); } catch { throw new Error('code'); }
    return JSON.parse(await new Response(new Blob([plain]).stream().pipeThrough(new DecompressionStream('gzip'))).text());
  }
  function ask(note) {
    const input = el('input', {id:'code', autocomplete:'off', spellcheck:'false', required:true}), msg = el('p', {class:'vault-note', role:'alert'}, note);
    const go = el('button', {class:'primary', type:'submit'}, 'Open');
    main.replaceChildren(el('form', {class:'vault-card', onsubmit:async e => {
      e.preventDefault(); go.disabled = true; msg.textContent = '';
      const t = input.value.trim(), code = tidy(t.includes('#') ? new URLSearchParams(t.slice(t.indexOf('#') + 1)).get('k') : t);
      try { D = await open(code); keep(code); start(); } catch (x) { msg.textContent = x.message === 'code' ? 'That didn’t open the bank. Check you copied the whole link.' : 'Check your connection, then try again.'; go.disabled = false; }
    }}, el('h1', {}, 'EconplusDal bank'), el('p', {}, 'Paste your private bank link. This device will remember it.'), el('label', {for:'code'}, 'Private link or code'), input, msg, go));
  }
  const keep = c => { try { localStorage.setItem(keyName, c); } catch { /* This visit only. */ } };

  // Search. Every word has to be in the same passage; "quotes" keep words together.
  const fold = s => s.toLowerCase().replace(/[’‘]/g, "'");
  const terms = q => [...fold(q).matchAll(/"([^"]+)"|(\S+)/g)].map(m => (m[1] || m[2]).replace(/^"|"$/g, '').trim()).filter(t => t.length > 1 || /\d/.test(t)).slice(0, 8);
  function marked(text, words) {
    if (!words.length) return [text];
    const r = new RegExp('(' + [...words].sort((a, b) => b.length - a.length).map(w => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|') + ')', 'gi');
    return text.split(r).map((x, i) => i % 2 ? el('mark', {}, x) : x);
  }
  function cut(text, words) {
    const at = Math.max(0, Math.min(...words.map(w => { const i = fold(text).indexOf(w); return i < 0 ? 1e9 : i; })) - 90);
    const from = at ? text.indexOf(' ', at) + 1 : 0, s = text.slice(from, from + 270);
    return (from ? '… ' : '') + s + (from + 270 < text.length ? ' …' : '');
  }
  function search(q, theme, all) {
    const words = terms(q); if (!words.length) return {words, hits:[]};
    const hits = [];
    for (const v of D.videos) {
      if (!all && (v.k === 'old' || v.k === 'news')) continue;
      if (theme === 'x' ? v.k !== 'x' : theme && !v.c.some(c => c[0] === theme)) continue;
      const title = words.every(w => v.lt.includes(w)), found = [];
      for (let n = 0; n < v.p.length; n++) if (words.every(w => v.lp[n].includes(w))) found.push(n);
      if (title || found.length) hits.push({v, found, score:(title ? 1000 : 0) + found.length / Math.sqrt(v.p.length || 1)});
    }
    return {words, hits:hits.sort((a, b) => b.score - a.score)};
  }
  const tags = v => kinds[v.k] ? el('span', {class:'tag'}, kinds[v.k]) : v.c.length ? el('span', {class:'tag'}, v.c.join(' · ')) : null;
  function results(q, theme, all, shown = 30) {
    const {words, hits} = search(q, theme, all), box = el('div', {});
    if (!words.length) return box;
    const n = hits.reduce((a, h) => a + h.found.length, 0);
    box.append(el('p', {class:'sub', role:'status'}, hits.length ? plural(n, 'passage') + ' in ' + plural(hits.length, 'video') : 'Nothing found. Try fewer words, or a different spelling: captions sometimes mishear terms.'));
    box.append(el('ul', {class:'list'}, hits.slice(0, shown).map(({v, found}) => el('li', {class:'hit'}, el('a', {href:watch(v, 0, q), 'data-in':1}, marked(v.t, words)), tags(v),
      found.slice(0, 3).map(i => el('a', {class:'snip', href:watch(v, v.p[i][0], q), 'data-in':1}, el('span', {class:'time'}, mmss(v.p[i][0])), el('span', {}, marked(cut(v.p[i][1], words), words)))),
      found.length > 3 ? el('p', {class:'sub'}, '+ ' + (found.length - 3) + ' more in this video') : null))));
    if (hits.length > shown) box.append(el('p', {}, el('button', {type:'button', onclick:() => box.replaceWith(results(q, theme, all, shown + 60))}, 'Show more')));
    return box;
  }
  function home() {
    const p = params(), q = p.get('q') || '', theme = p.get('th') || '', all = p.get('all') === '1';
    const holder = el('div', {});
    const draw = () => { const p = params(); holder.replaceChildren(p.get('q') ? results(p.get('q'), p.get('th') || '', p.get('all') === '1') : browse(p.get('th') || '')); };
    const set = (k, v) => { const p = params(); v ? p.set(k, v) : p.delete(k); history.replaceState(null, '', url(p)); draw(); };
    const box = el('input', {id:'q', type:'search', placeholder:'e.g. kinked demand, or "time lag"', autocomplete:'off', oninput:e => { clearTimeout(timer); timer = setTimeout(() => set('q', e.target.value.trim()), 180); }}); box.value = q;
    const sel = el('select', {id:'th', onchange:e => set('th', e.target.value)}, [['', 'All themes'], ...Object.keys(D.themes).map(t => [t, 'Theme ' + t]), ['x', 'Exam technique']].map(([v, l]) => el('option', {value:v, selected:v === theme}, l)));
    const old = el('button', {type:'button', 'aria-pressed':String(all), onclick:() => { const on = old.getAttribute('aria-pressed') !== 'true'; old.setAttribute('aria-pressed', String(on)); set('all', on ? '1' : ''); }}, 'Include older versions and channel news');
    draw();
    return [el('h1', {}, 'EconplusDal bank'), el('p', {class:'lead'}, plural(D.videos.length, 'video') + ', ' + plural(D.videos.filter(v => v.p.length).length, 'transcript') + '. Search anything he has said and jump to it.'),
      el('div', {class:'find'}, el('label', {for:'q'}, 'Search every transcript', box), el('label', {for:'th'}, 'Show', sel)), el('div', {class:'chips'}, old, el('button', {type:'button', onclick:download}, 'Download all transcripts')), holder];
  }
  function browse(theme) {
    const out = [];
    for (const [t, name] of Object.entries(D.themes)) {
      if (theme && theme !== t) continue;
      out.push(el('h2', {}, name));
      for (const [s, sn] of Object.entries(D.sections).filter(([s]) => s[0] === t)) out.push(el('h3', {}, s + ' ' + sn), el('div', {class:'grid'}, D.spec.filter(x => x.c.startsWith(s + '.')).map(x => { const n = lessons(x.c).length; return el('a', {class:'card', href:url({t:x.c}), 'data-in':1}, el('span', {class:'code'}, x.c), el('b', {}, x.t), el('span', {class:'sub'}, n ? plural(n, 'video') : 'No video of his own')); })));
    }
    const list = k => D.videos.filter(v => v.k === k);
    if (!theme || theme === 'x') out.push(el('h2', {}, 'Exam technique'), rows(list('x')));
    if (!theme) out.push(el('h2', {}, 'Everything else'), ...[['o', 'Other lessons'], ['old', 'Older versions'], ['news', 'Channel news']].map(([k, l]) => el('details', {}, el('summary', {}, l + ' (' + list(k).length + ')'), rows(list(k)))));
    return el('div', {}, out);
  }
  const lessons = c => D.videos.filter(v => v.k === 't' && v.c.includes(c));
  const rows = l => el('ul', {class:'list'}, l.map(v => el('li', {class:'hit'}, el('a', {href:watch(v), 'data-in':1}, v.t), el('span', {class:'sub'}, ' ' + mmss(v.d)), v.p.length ? null : el('span', {class:'tag'}, 'No captions'))));
  function topic(c) {
    const s = spec.get(c); if (!s) return [el('h1', {}, 'Topic not found'), back()];
    const m = D.moments[c] || [], l = lessons(c);
    const part = (k, title) => { const x = m.filter(r => r.k === k && byId.has(r.i)); return x.length ? [el('h2', {}, title), el('ul', {class:'list'}, x.map(r => el('li', {class:'hit'}, el('a', {href:watch(byId.get(r.i), r.s), 'data-in':1}, r.l || byId.get(r.i).t), r.l ? el('span', {class:'sub'}, ' ' + byId.get(r.i).t) : null, el('a', {class:'snip', href:watch(byId.get(r.i), r.s), 'data-in':1}, el('span', {class:'time'}, mmss(r.s)), el('span', {}, '… ' + r.x + ' …')))))] : null; };
    return [back(), el('span', {class:'code'}, c), el('h1', {}, s.t), el('p', {class:'lead'}, m.length ? 'Key moments, matched automatically from his captions. Open one to watch it in context.' : 'Nothing matched for this topic yet.'),
      part('d', 'Definitions'), part('a', 'Chains of analysis'), part('e', 'Evaluation'), part('g', 'Diagrams'), l.length ? [el('h2', {}, 'All his videos on this'), rows(l)] : null, el('p', {}, el('a', {href:'/folio/desk/?view=dal&t=' + c}, 'Open this topic in Dal lessons'))].flat();
  }
  const back = () => el('p', {class:'crumb'}, el('a', {href:base, 'data-in':1}, 'EconplusDal bank'));
  function player(id) {
    const v = byId.get(id), p = params(); if (!v) return [el('h1', {}, 'Video not found'), back()];
    const at = Math.max(0, parseInt(p.get('s'), 10) || 0), words = terms(p.get('q') || '');
    const stage = el('div', {});
    const play = (s, auto) => stage.replaceChildren(el('iframe', {src:'https://www.youtube-nocookie.com/embed/' + v.i + '?rel=0&playsinline=1&start=' + s + (auto ? '&autoplay=1' : ''), title:v.t, allow:'autoplay; fullscreen; picture-in-picture; encrypted-media', allowfullscreen:true, referrerpolicy:'strict-origin-when-cross-origin'}));
    play(at);
    let cur = -1; v.p.forEach((x, i) => { if (x[0] <= at + 3) cur = i; });
    const paras = v.p.map(([s, t], i) => { const d = el('div', {class:'para' + (at && i === cur ? ' on' : ''), id:'p' + i}, el('button', {type:'button', 'aria-label':'Play from ' + mmss(s), onclick:() => { play(s, true); d.parentNode.querySelector('.on')?.classList.remove('on'); d.classList.add('on'); }}, mmss(s)), el('p', {}, marked(t, words))); return d; });
    const copy = el('button', {type:'button', onclick:async () => { try { await navigator.clipboard.writeText(text(v)); copy.textContent = 'Copied'; } catch { copy.textContent = 'Couldn’t copy'; } setTimeout(() => copy.textContent = 'Copy transcript', 1800); }}, 'Copy transcript');
    if (at && cur > 0) requestAnimationFrame(() => { const n = document.getElementById('p' + cur); if (n) { const top = matchMedia('(max-width:800px)').matches ? stage.parentNode.offsetHeight + 12 : 24; scrollTo(0, n.getBoundingClientRect().top + scrollY - top); } });
    const newer = v.new && byId.get(v.new);
    return [back(), el('h1', {style:'font-size:clamp(1.5rem,3.4vw,2.2rem);letter-spacing:-.02em;line-height:1.2'}, v.t), el('p', {class:'sub'}, mmss(v.d), ...v.c.filter(c => spec.has(c)).map(c => [' · ', el('a', {href:url({t:c}), 'data-in':1}, c + ' ' + spec.get(c).t)])),
      newer ? el('p', {}, 'He has since remade this one: ', el('a', {href:watch(newer), 'data-in':1}, 'watch the newer version')) : null,
      el('div', {class:'watch'}, el('div', {class:'stage'}, stage, el('div', {class:'actions'}, el('a', {class:'action', href:'https://www.youtube.com/watch?v=' + v.i + (at ? '&t=' + at + 's' : ''), target:'_blank', rel:'noopener'}, 'YouTube'), v.p.length ? copy : null)), el('div', {}, v.p.length ? paras : el('p', {}, 'YouTube has no captions for this video, so there’s no transcript yet.')))].filter(Boolean);
  }
  const text = v => v.t + '\nhttps://www.youtube.com/watch?v=' + v.i + '\n\n' + v.p.map(([s, t]) => '[' + mmss(s) + '] ' + t).join('\n\n');
  function download() {
    const a = el('a', {href:URL.createObjectURL(new Blob([D.videos.filter(v => v.p.length).map(text).join('\n\n' + '='.repeat(60) + '\n\n')], {type:'text/plain;charset=utf-8'})), download:'EconplusDal transcripts.txt'});
    document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 6e4);
  }
  function render() {
    const p = params(), view = p.get('v') ? player(p.get('v')) : p.get('t') ? topic(p.get('t')) : home();
    main.replaceChildren(...view.flat(2).filter(Boolean));
    document.title = (p.get('v') ? byId.get(p.get('v'))?.t || 'Video' : p.get('t') ? spec.get(p.get('t'))?.t || 'Topic' : 'EconplusDal bank') + ' · Folio';
  }
  function start() {
    spec = new Map(D.spec.map(s => [s.c, s])); byId = new Map(D.videos.map(v => [v.i, v]));
    for (const v of D.videos) { v.lt = fold(v.t); v.lp = v.p.map(x => fold(x[1])); }
    addEventListener('popstate', render);
    document.addEventListener('click', e => { const a = e.target.closest('a[data-in]'); if (!a || e.metaKey || e.ctrlKey || e.shiftKey || e.button) return; e.preventDefault(); clearTimeout(timer); history.pushState(null, '', a.href); scrollTo(0, 0); render(); main.focus({preventScroll:true}); });
    render();
  }
  (async () => {
    let code = ''; try { code = localStorage.getItem(keyName) || ''; } catch { /* Ask instead. */ }
    const k = tidy(new URLSearchParams(location.hash.slice(1)).get('k')); if (k) { code = k; history.replaceState(null, '', location.pathname + location.search); }
    if (!code) return ask('');
    try { D = await open(code); keep(code); start(); } catch (e) { ask(e.message === 'code' ? 'That code didn’t open the bank. Paste your link again.' : 'Check your connection, then try again.'); }
  })();
})();
