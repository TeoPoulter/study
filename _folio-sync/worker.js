// Folio progress sync. Holds study ticks only: no names, timetable or school data.
const USERS = new Set(['teo']);
const ORIGINS = new Set(['https://studyinmadinah.uk', 'https://www.studyinmadinah.uk']);
const MAX_KEYS = 4000;
// The public EconplusDal lesson list. Only the exact list with this SHA-256 can be stored.
const LESSONS = 'e8625df53a7a193dcdb5c89eff17985ed2afffd8a2258052c167e50f3ac1f964';
let ready;

function setup(db) {
  return ready ||= db.prepare('CREATE TABLE IF NOT EXISTS ticks (user TEXT NOT NULL, key TEXT NOT NULL, val INTEGER NOT NULL, t INTEGER NOT NULL, PRIMARY KEY (user, key)) WITHOUT ROWID').run().catch(e => { ready = null; throw e; });
}

export default {
  async fetch(request, env) {
    const origin = request.headers.get('Origin') || '';
    const headers = {'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', Vary: 'Origin'};
    if (ORIGINS.has(origin)) headers['Access-Control-Allow-Origin'] = origin;
    const reply = (data, status = 200) => new Response(JSON.stringify(data), {status, headers});
    if (request.method === 'OPTIONS') return new Response(null, {status: 204, headers: {...headers, 'Access-Control-Allow-Methods': 'POST', 'Access-Control-Allow-Headers': 'Content-Type', 'Access-Control-Max-Age': '86400'}});
    const path = new URL(request.url).pathname;
    if (path === '/lessons' && request.method === 'GET') {
      const row = await env.DB.prepare('SELECT body FROM files WHERE name = ?').bind('lessons').first().catch(() => null);
      return row ? new Response(row.body, {headers: {...headers, 'Cache-Control': 'public, max-age=3600'}}) : reply({error: 'Not found'}, 404);
    }
    if (path === '/lessons' && request.method === 'POST') {
      const text = await request.text();
      const hash = [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)))].map(b => b.toString(16).padStart(2, '0')).join('');
      if (hash !== LESSONS) return reply({error: 'Not allowed'}, 403);
      await env.DB.prepare('CREATE TABLE IF NOT EXISTS files (name TEXT PRIMARY KEY, body TEXT NOT NULL)').run();
      await env.DB.prepare('INSERT OR REPLACE INTO files (name, body) VALUES (?, ?)').bind('lessons', text).run();
      return reply({saved: true});
    }
    if (request.method !== 'POST' || path !== '/sync') return reply({error: 'Not found'}, 404);
    if (!ORIGINS.has(origin)) return reply({error: 'Not allowed'}, 403);
    let body;
    try {
      const text = await request.text();
      if (text.length > 400000) return reply({error: 'Too large'}, 413);
      body = JSON.parse(text);
    } catch { return reply({error: 'Bad request'}, 400); }
    const user = String(body?.user || '').trim().toLowerCase();
    if (!USERS.has(user)) return reply({error: 'Unknown username'}, 404);
    const limit = Date.now() + 60000, rows = [];
    for (const [key, v] of Object.entries(body.done && typeof body.done === 'object' ? body.done : {})) {
      if (!/^[\x20-\x7e]{1,80}$/.test(key) || !Array.isArray(v) || !Number.isFinite(v[1]) || v[1] <= 0) continue;
      rows.push([key, v[0] ? 1 : 0, Math.min(Math.floor(v[1]), limit)]);
    }
    if (rows.length > MAX_KEYS) return reply({error: 'Too large'}, 413);
    try {
      await setup(env.DB);
      const read = () => env.DB.prepare('SELECT key, val, t FROM ticks WHERE user = ?').bind(user).all();
      const before = new Map((await read()).results.map(r => [r.key, r]));
      const fresh = rows.filter(([k, , t]) => !before.has(k) || t > before.get(k).t);
      if (fresh.length) {
        if (before.size + fresh.filter(([k]) => !before.has(k)).length > MAX_KEYS) return reply({error: 'Too many ticks'}, 413);
        // The newest tick for each item wins, whichever device sent it.
        const save = env.DB.prepare('INSERT INTO ticks (user, key, val, t) VALUES (?1, ?2, ?3, ?4) ON CONFLICT (user, key) DO UPDATE SET val = excluded.val, t = excluded.t WHERE excluded.t > ticks.t');
        for (let i = 0; i < fresh.length; i += 100) await env.DB.batch(fresh.slice(i, i + 100).map(r => save.bind(user, ...r)));
      }
      const all = fresh.length ? (await read()).results : [...before.values()];
      return reply({user, done: Object.fromEntries(all.map(r => [r.key, [r.val, r.t]]))});
    } catch (e) { console.error(e); return reply({error: 'Could not save'}, 503); }
  }
};
