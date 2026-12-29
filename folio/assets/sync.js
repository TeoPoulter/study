// Folio username login. Ticks are kept in this browser and copied to Folio's sync service, so they follow the username to any browser.
// Only ticks are sent. The private pages still need the private code.
(() => {
  'use strict';
  const server = 'https://folio-sync.teojop.workers.dev', userKey = 'folio.user.v1', deskKey = 'folio.desk.progress.v1', paperKey = 'paperbank.completions.v1', paperLog = 'folio.papers.sync.v1';
  const send = window.fetch.bind(window);
  const read = (k, other) => { try { return JSON.parse(localStorage.getItem(k)) ?? other; } catch { return other; } };
  const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* This visit only. */ } };
  let user = read(userKey, ''), synced = null;
  if (typeof user !== 'string') user = '';

  // Past papers are saved as a plain list, so note when each one changed.
  function papers() {
    const log = read(paperLog, {}), list = read(paperKey, []), now = new Set(Array.isArray(list) ? list : []);
    for (const id of now) if (!log[id]?.[0]) log[id] = [1, Date.now()];
    for (const id of Object.keys(log)) if (log[id][0] && !now.has(id)) log[id] = [0, Date.now()];
    write(paperLog, log);
    return log;
  }
  function keepPapers(done) {
    const log = papers(); let changed = false;
    for (const [k, v] of Object.entries(done)) if (k.startsWith('paper:')) { const id = k.slice(6); if (!log[id] || v[1] > log[id][1]) { if (Boolean(log[id]?.[0]) !== Boolean(v[0])) changed = true; log[id] = v; } }
    write(paperLog, log);
    if (!changed) return;
    write(paperKey, Object.keys(log).filter(id => log[id][0]));
    window.dispatchEvent(new StorageEvent('storage', {key:paperKey}));
  }
  async function exchange(done = {}, name = user) {
    const all = {...done};
    for (const [id, v] of Object.entries(papers())) all['paper:' + id] = v;
    const stop = new AbortController(), limit = setTimeout(() => stop.abort(), 8000);
    try {
      const r = await send(server + '/sync', {method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({user:name, done:all}), signal:stop.signal, cache:'no-store', credentials:'omit'});
      if (r.status === 404) throw Object.assign(new Error('unknown'), {unknown:true});
      if (!r.ok) throw new Error('sync');
      const data = await r.json();
      keepPapers(data.done); synced = true;
      return Object.fromEntries(Object.entries(data.done).filter(([k]) => !k.startsWith('paper:')));
    } catch (e) { synced = false; throw e; } finally { clearTimeout(limit); }
  }
  async function login(name) {
    const typed = String(name).trim().toLowerCase();
    await exchange(read(deskKey, {})?.progress?.done || {}, typed);
    user = typed; write(userKey, user);
  }
  function logout() { try { localStorage.removeItem(userKey); } catch { /* Nothing saved. */ } location.reload(); }

  function form(done) {
    const f = document.createElement('form'); f.className = 'login-form';
    f.innerHTML = '<label for="folio-user">Username</label><input id="folio-user" name="username" type="text" autocomplete="username" autocapitalize="characters" spellcheck="false" maxlength="40" required><p class="login-note" role="alert"></p><button type="submit" class="login-go">Log in</button>';
    const note = f.querySelector('.login-note'), button = f.querySelector('button');
    f.addEventListener('submit', async event => {
      event.preventDefault(); button.disabled = true; button.textContent = 'Logging in…'; note.textContent = '';
      try { await login(f.elements.username.value); done(); }
      catch (e) { note.textContent = e.unknown ? 'That username isn’t set up.' : 'Couldn’t log in. Check your connection, then try again.'; button.disabled = false; button.textContent = 'Log in'; }
    });
    return f;
  }
  function open() {
    const box = document.createElement('dialog'); box.className = 'login-box'; box.setAttribute('aria-labelledby', 'login-title');
    const title = document.createElement('h2'); title.id = 'login-title'; title.textContent = user ? user.toUpperCase() : 'Log in';
    const text = document.createElement('p'); text.textContent = user ? 'You’re logged in. Your ticks save to every device you log in on.' : 'Type your username to pick up where you left off.';
    const close = document.createElement('button'); close.type = 'button'; close.className = 'login-plain'; close.textContent = user ? 'Close' : 'Cancel'; close.onclick = () => box.close();
    box.append(title, text);
    if (user) { const out = document.createElement('button'); out.type = 'button'; out.className = 'login-plain'; out.textContent = 'Log out'; out.onclick = logout; box.append(out, close); }
    else box.append(form(() => location.reload()), close);
    box.addEventListener('close', () => box.remove());
    box.addEventListener('click', e => { if (e.target === box) box.close(); });
    document.body.append(box); box.showModal();
  }
  const bar = document.querySelector('.topbar,.sitebar,.mast .bar');
  if (bar) {
    const button = document.createElement('button'); button.type = 'button'; button.className = 'login-button'; button.textContent = user ? user.toUpperCase() : 'Log in';
    if (user) button.setAttribute('aria-label', 'Logged in as ' + user.toUpperCase());
    button.addEventListener('click', open);
    const last = bar.lastElementChild, end = document.createElement('div'); end.className = 'login-end'; last.replaceWith(end); end.append(last, button);
  }
  window.folioSync = {get user() { return user; }, get synced() { return synced; }, exchange, form, lessons:() => send(server + '/lessons')};

  // Pages without the desk keep past papers in step by themselves.
  if (user && !document.querySelector('script[src*="desk.js"]')) {
    const step = () => exchange().catch(() => {});
    step();
    window.addEventListener('focus', step); window.addEventListener('online', step);
    document.addEventListener('click', e => { if (e.target.closest('.done-btn')) setTimeout(step, 50); });
  }
})();
