// Folio without a server: private data is stored encrypted beside the page and opened with the owner's code.
// Imports, ticks and backups are kept in this browser.
(() => {
  'use strict';
  const base = '/folio/', keyName = 'folio.key.v1', keepBackups = 12, maxBytes = 14 * 1024 * 1024;
  const netFetch = window.fetch.bind(window);
  const isObject = v => Boolean(v) && typeof v === 'object' && !Array.isArray(v);
  const clean = v => typeof v === 'string' || typeof v === 'number' ? String(v).trim() : '';
  const tidy = v => String(v || '').toUpperCase().replace(/[^A-Z2-7]/g, '');
  const reply = (data, status = 200) => new Response(JSON.stringify(data), {status, headers:{'Content-Type':'application/json; charset=utf-8'}});
  class Invalid extends Error {}

  /* Storage in this browser */
  let opening;
  function db() {
    return opening ||= new Promise((ok, no) => {
      const r = indexedDB.open('folio', 1);
      r.onupgradeneeded = () => r.result.createObjectStore('kv');
      r.onsuccess = () => ok(r.result); r.onerror = () => { opening = null; no(r.error); };
    });
  }
  async function tx(mode, work) {
    const d = await db();
    return new Promise((ok, no) => { const t = d.transaction('kv', mode), q = work(t.objectStore('kv')); t.oncomplete = () => ok(q?.result); t.onerror = t.onabort = () => no(t.error); });
  }
  const get = async k => { try { return await tx('readonly', s => s.get(k)); } catch { return undefined; } };
  const put = (k, v) => tx('readwrite', s => s.put(v, k));
  const del = k => tx('readwrite', s => s.delete(k));

  /* The code and the encrypted files */
  let code = '', carried = null, account = '';
  try { code = localStorage.getItem(keyName) || ''; } catch { /* Ask for it instead. */ }
  (() => {
    const p = new URLSearchParams(location.hash.slice(1));
    if (!p.has('k') && !p.has('p')) return;
    if (tidy(p.get('k'))) code = tidy(p.get('k'));
    try { if (p.get('p')) carried = JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(p.get('p').replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0)))); } catch { /* A damaged link still opens Folio. */ }
    history.replaceState(null, '', location.pathname + location.search);
  })();
  async function decrypt(name, secret) {
    const r = await netFetch(base + 'data/' + name + '.bin');
    if (!r.ok) throw new TypeError('offline');
    const raw = new Uint8Array(await r.arrayBuffer());
    const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('folio:' + secret));
    const key = await crypto.subtle.importKey('raw', digest, 'AES-GCM', false, ['decrypt']);
    let plain;
    try { plain = await crypto.subtle.decrypt({name:'AES-GCM', iv:raw.slice(0, 12), additionalData:new TextEncoder().encode(name)}, key, raw.slice(12)); } catch { throw new Invalid('code'); }
    const data = JSON.parse(await new Response(new Blob([plain]).stream().pipeThrough(new DecompressionStream('gzip'))).text());
    if (name === 'check') account = data.school || '';
    return data;
  }
  let unlocking = null;
  // Logged in by username without the private code: lessons and ticks only.
  const publicOnly = () => !code && Boolean(window.folioSync?.user);
  function unlock() {
    return unlocking ||= (async () => {
      if (code) try { await decrypt('check', code); remember(); return code; } catch (e) { if (!(e instanceof Invalid)) { unlocking = null; throw e; } }
      return ask(Boolean(code));
    })();
  }
  function remember() { try { localStorage.setItem(keyName, code); } catch { /* Works until the tab closes. */ } }
  function ask(wrong, chosen) {
    return new Promise(ok => {
      if (!wrong && !window.folioSync?.user && window.folioSync && location.pathname.startsWith(base + 'desk')) {
        const first = document.createElement('div'); first.className = 'vault';
        first.innerHTML = '<div class="vault-card"><img src="/folio/assets/mark.svg" width="44" height="44" alt=""><h1>Log in</h1><p>Type your username to pick up where you left off.</p><button class="login-plain" type="button">Use my private link instead</button><a href="/folio/">Back to the study desk</a></div>';
        const other = first.querySelector('button');
        other.before(folioSync.form(() => { location.replace(base + 'desk/?view=dal'); if (location.search === '?view=dal') location.reload(); }));
        other.addEventListener('click', () => { first.remove(); ask(true, true).then(ok); });
        document.documentElement.classList.add('locked'); document.body.append(first); first.querySelector('input').focus();
        return;
      }
      const box = document.createElement('div'); box.className = 'vault';
      box.innerHTML = '<form class="vault-card"><img src="/folio/assets/mark.svg" width="44" height="44" alt=""><h1>Open your desk</h1><p>Paste your private link or code. This device will remember it.</p><label for="vault-code">Private link or code</label><input id="vault-code" type="text" autocomplete="off" autocapitalize="off" spellcheck="false" required><p class="vault-note" role="alert"></p><button class="action primary" type="submit">Open</button><a href="/folio/">Back to the study desk</a></form>';
      const note = box.querySelector('.vault-note'), input = box.querySelector('input'), button = box.querySelector('button');
      if (wrong && !chosen) note.textContent = 'The saved code didn’t open Folio. Enter it again.';
      box.querySelector('form').addEventListener('submit', async event => {
        event.preventDefault(); button.disabled = true; note.textContent = '';
        const typed = input.value.trim(), linked = typed.includes('#') ? new URLSearchParams(typed.slice(typed.indexOf('#') + 1)).get('k') : typed;
        code = tidy(linked);
        try { await decrypt('check', code); remember(); document.documentElement.classList.remove('locked'); box.remove(); ok(code); }
        catch (e) { note.textContent = e instanceof Invalid ? 'That didn’t open Folio. Check the whole link or code was copied.' : 'Check your connection, then try again.'; }
        finally { button.disabled = false; }
      });
      document.documentElement.classList.add('locked'); document.body.append(box); input.focus();
    });
  }
  const files = {};
  const shipped = async name => { const secret = await unlock(); return structuredClone(await (files[name] ||= decrypt(name, secret).catch(e => { delete files[name]; throw e; }))); };
  const version = async () => (await shipped('check')).version;

  /* Archive import: the same checks and merging the original server used */
  const empty = () => ({schemaVersion:1, classes:[], posts:[], coverage:[], examTechniquePicks:[], privateFolderUrl:'', syncedAt:''});
  const keyOf = p => JSON.stringify([p.courseId, p.id]);
  function fields(value, names) { const r = {}; for (const n of names) { const t = clean(value?.[n]); if (t) r[n] = t; } return r; }
  function safeUrl(s) { if (!s) return ''; try { const u = new URL(s); return ['https:', 'http:'].includes(u.protocol) && !u.username && !u.password ? u.href : ''; } catch { return ''; } }
  function driveUrl(value, folderOnly = false) {
    const address = safeUrl(value); if (!address) return '';
    const u = new URL(address); if (u.protocol !== 'https:' || u.port) return '';
    if (u.hostname === 'drive.google.com') {
      if (/^\/drive\/(?:u\/\d+\/)?folders\/[\w-]+\/?$/.test(u.pathname)) return address;
      if (!folderOnly && (/^\/file\/(?:u\/\d+\/)?d\/[\w-]+(?:\/|$)/.test(u.pathname) || (u.pathname === '/open' && /^[\w-]+$/.test(u.searchParams.get('id') || '')))) return address;
    }
    return !folderOnly && u.hostname === 'docs.google.com' && /^\/(?:document|spreadsheets|presentation|forms|drawings)\/(?:u\/\d+\/)?d\/[\w-]+(?:\/|$)/.test(u.pathname) ? address : '';
  }
  function validRows(raw, name, required = false) {
    const v = raw[name]; if (!required && v == null) return [];
    if (!Array.isArray(v) || v.some(x => !isObject(x))) throw new Invalid();
    return v;
  }
  function project(input) {
    if (!input || input.schemaVersion !== 1) throw new Invalid();
    const result = empty();
    result.classes = validRows(input, 'classes', true).map(c => { const row = fields(c, ['id', 'name', 'subject', 'year', 'state']); if (!row.id || !row.name) throw new Invalid(); row.url = safeUrl(c.url); return row; });
    result.posts = validRows(input, 'posts', true).map(p => {
      const row = fields(p, ['id', 'courseId', 'title', 'instructions', 'topic', 'date', 'kind', 'author']); if (!row.id || !row.courseId) throw new Invalid();
      row.url = safeUrl(p.url);
      row.materials = validRows(p, 'materials').map(m => ({...fields(m, ['title', 'kind', 'status', 'detail', 'path', 'driveFileId', 'sourcePath', 'sourceFolderId']), url:safeUrl(m.url), copyUrl:driveUrl(m.copyUrl)}));
      return row;
    });
    result.coverage = validRows(input, 'coverage').map(c => { const row = fields(c, ['courseId', 'section', 'status', 'detail']); if (!row.courseId || !row.section) throw new Invalid(); for (const n of ['posts', 'unverifiedAuthors']) if (Number.isSafeInteger(c[n]) && c[n] >= 0) row[n] = c[n]; return row; });
    result.examTechniquePicks = validRows(input, 'examTechniquePicks').map(p => { const row = fields(p, ['id', 'courseId', 'reason']); if (!row.id || !row.courseId) throw new Invalid(); return row; });
    Object.assign(result, fields(input, ['status', 'createdAt', 'finishedAt', 'updatedAt']));
    result.privateFolderUrl = driveUrl(input.privateFolderUrl, true);
    return result;
  }
  function mergeRows(before, after, k, combine) { const items = new Map(before.map(i => [k(i), i])); for (const i of after) { const id = k(i), old = items.get(id); items.set(id, old ? combine(old, i) : i); } return [...items.values()]; }
  function mergeFields(before, after) { const r = {...before}; for (const [k, v] of Object.entries(after)) if (v !== '' && v != null) r[k] = v; return r; }
  function mergeIndex(previous, incoming) {
    const classes = mergeRows(previous.classes, incoming.classes, c => c.id, mergeFields), ids = new Set(classes.map(c => c.id));
    if (incoming.posts.some(p => !ids.has(p.courseId))) throw new Invalid();
    const posts = mergeRows(previous.posts, incoming.posts, keyOf, (a, b) => {
      const row = mergeFields(a, b);
      row.materials = mergeRows(a.materials, b.materials, m => JSON.stringify([m.url || m.driveFileId || m.path || m.title, m.sourcePath || '']), (x, y) => {
        const m = mergeFields(x, y); if ((x.copyUrl || x.path) && !(y.copyUrl || y.path)) { m.status = x.status; m.detail = x.detail; } return m;
      });
      return row;
    });
    return {...mergeFields(previous, incoming), classes, posts, coverage:mergeRows(previous.coverage, incoming.coverage, s => JSON.stringify([s.courseId, s.section]), mergeFields), examTechniquePicks:mergeRows(previous.examTechniquePicks, incoming.examTechniquePicks, keyOf, mergeFields)};
  }
  async function archive() {
    const saved = await get('archive');
    if (!saved) return shipped('archive');
    const v = await version();
    // A newer published copy is added to this browser's imports, never over them.
    if (saved.version !== v) { saved.data = mergeIndex(project(await shipped('archive')), saved.data); saved.version = v; await put('archive', saved); }
    return saved.data;
  }

  /* Backups of the archive */
  const names = async () => ((await get('backups')) || []).map(b => b.name);
  async function backup() {
    const name = 'index-' + new Date().toISOString().replace(/[:.]/g, '-') + '.json';
    const data = await archive(), all = (await get('backups')) || [];
    await put('backups', [{name, data}, ...all].slice(0, keepBackups));
    return name;
  }

  /* Ticks and timetable notes */
  function cleanProgress(value) {
    const r = {done:{}, own:{}};
    for (const [k, v] of Object.entries(isObject(value?.done) ? value.done : {})) if (k.length <= 80 && Array.isArray(v) && Number.isFinite(v[1])) r.done[k] = [v[0] ? 1 : 0, v[1]];
    for (const [k, v] of Object.entries(isObject(value?.own) ? value.own : {})) {
      if (k.length > 80 || !isObject(v) || !Number.isFinite(v.t)) continue;
      const row = {t:v.t}; if (/^([01]\d|2[0-3]):[0-5]\d$/.test(v.start || '')) row.start = v.start;
      for (const n of ['room', 'seat', 'note']) if (typeof v[n] === 'string' && v[n].trim()) row[n] = v[n].trim().slice(0, 160);
      r.own[k] = row;
    }
    return r;
  }
  function mergeProgress(a, b) {
    const x = cleanProgress(a), y = cleanProgress(b);
    for (const [k, v] of Object.entries(y.done)) if (!x.done[k] || v[1] >= x.done[k][1]) x.done[k] = v;
    for (const [k, v] of Object.entries(y.own)) if (!x.own[k] || v.t >= x.own[k].t) x.own[k] = v;
    return x;
  }
  async function progress(incoming) {
    let all = mergeProgress(publicOnly() ? {} : (await shipped('check')).progress, await get('progress'));
    if (carried) all = mergeProgress(all, carried);
    if (incoming) all = mergeProgress(all, incoming);
    await put('progress', all); carried = null;
    if (window.folioSync?.user) try {
      const cloud = await folioSync.exchange(all.done);
      all = mergeProgress(mergeProgress(all, await get('progress')), {done:cloud});
      await put('progress', all);
    } catch { /* Kept here and sent next time. */ }
    return all;
  }
  function paperTicks(incoming) {
    const name = 'paperbank.completions.v1'; let have = [];
    try { have = JSON.parse(localStorage.getItem(name) || '[]'); } catch { /* None yet. */ }
    if (!Array.isArray(have)) have = [];
    if (Array.isArray(incoming)) try { have = [...new Set([...have, ...incoming])].filter(v => typeof v === 'string' && v.length < 120).slice(0, 500); localStorage.setItem(name, JSON.stringify(have)); } catch { /* Papers keep their own ticks. */ }
    return have;
  }
  if (carried?.papers) paperTicks(carried.papers);

  // One link that opens Folio on another phone or computer with the same ticks.
  async function deviceLink() {
    await unlock();
    const data = new TextEncoder().encode(JSON.stringify({...(await progress()), papers:paperTicks()}));
    let s = ''; for (const b of data) s += String.fromCharCode(b);
    return location.origin + base + 'desk/#k=' + code + '&p=' + btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }

  // School links open in the school Google account, whichever order the accounts are signed in.
  function school(address) {
    try {
      const u = new URL(address);
      if (!account || !['classroom.google.com', 'drive.google.com', 'docs.google.com'].includes(u.hostname)) return address;
      u.pathname = u.pathname.replace(/\/u\/\d+(?=\/|$)/, ''); u.searchParams.set('authuser', account);
      return u.href;
    } catch { return address; }
  }

  const routes = {
    timetable:() => shipped('timetable'),
    async archive(body) {
      if (!body) return archive();
      const incoming = project(body), before = await archive();
      const data = {...mergeIndex(before, incoming), syncedAt:new Date().toISOString()};
      if (JSON.stringify(data).length > maxBytes) return reply({error:'The combined index exceeds the 14 MB archive limit.'}, 413);
      await backup(); await put('archive', {version:await version(), data});
      return {posts:data.posts.length, classes:data.classes.length, syncedAt:data.syncedAt};
    },
    async desk(body) {
      if (publicOnly() && !body) {
        const r = await folioSync.lessons(); if (!r.ok) throw new TypeError('offline');
        return {schema:1, publicOnly:true, exams:[], guides:[], videos:[], dal:await r.json()};
      }
      const v = await version();
      if (!body) { const saved = await get('desk'); return saved?.version === v ? saved.data : shipped('desk'); }
      if (!isObject(body) || body.schema !== 1 || !['exams', 'guides', 'videos'].every(n => Array.isArray(body[n]))) return reply({error:'This is not a Folio desk file.'}, 400);
      await put('desk', {version:v, data:{...body, savedAt:new Date().toISOString()}});
      return {saved:true, exams:body.exams.length, guides:body.guides.length, videos:body.videos.length};
    },
    async 'mock-plan'(body) {
      const v = await version();
      if (!body) { const saved = await get('mock-plan'); return saved?.version === v ? saved.data : shipped('mock-plan'); }
      if (!isObject(body) || body.schema !== 1 || !isObject(body.exams)) return reply({error:'This is not a Folio mock plan.'}, 400);
      await put('mock-plan', {version:v, data:body});
      return {saved:true};
    },
    progress,
    async backups(body) {
      if (!body) return {backups:await names()};
      if (body.action === 'create') return {saved:await backup(), backups:await names()};
      if (body.action === 'restore') {
        const chosen = ((await get('backups')) || []).find(b => b.name === body.name);
        if (!chosen) return reply({error:'That backup could not be found.'}, 404);
        await backup(); await put('archive', {version:await version(), data:chosen.data});
        return {restored:body.name, backups:await names()};
      }
      return reply({error:'Choose a backup action.'}, 400);
    }
  };
  window.fetch = async (input, init) => {
    const match = typeof input === 'string' && /^\/api\/([\w-]+)$/.exec(input);
    if (!match) return netFetch(input, init);
    const route = Object.hasOwn(routes, match[1]) && routes[match[1]];
    if (!route) return reply({error:'Page not found.'}, 404);
    try {
      if (!(publicOnly() && (match[1] === 'progress' || (match[1] === 'desk' && !init?.body)))) await unlock();
      const result = await route(init?.body ? JSON.parse(init.body) : undefined);
      return result instanceof Response ? result : reply(result);
    } catch (e) {
      if (e instanceof Invalid) return reply({error:'Check the archive format and its class and post IDs.'}, 400);
      if (e instanceof TypeError) throw e;
      return reply({error:'This browser could not save that. Check it isn’t in private mode, then try again.'}, 503);
    }
  };
  window.folioVault = {deviceLink, unlock, school, forget() { try { localStorage.removeItem(keyName); } catch { /* Nothing saved. */ } location.href = base; }, wipe:() => Promise.all(['archive', 'desk', 'mock-plan', 'backups'].map(del))};
})();
