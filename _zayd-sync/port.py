#!/usr/bin/env python3
"""Builds /zayd/ (Murājaʿah's revision companion) from the hands-free revision tool in Āyah Captions.

    python3 _zayd-sync/port.py ../ayah-captions
    node _zayd-sync/model.mjs <model_int8.onnx> ../ayah-captions     # once, or when the model changes

Āyah Captions is only read. This copy has no server: nothing is recorded, uploaded or written down elsewhere."""
import pathlib, re, shutil, sys

HERE = pathlib.Path(__file__).resolve().parent
SRC = pathlib.Path(sys.argv[1]).resolve() / 'revise'
OUT = HERE.parent / 'zayd'
SKIP = {'page.html', 'model-s.json', 'model-s.bin', 'sessions.js', 'manifest.webmanifest', 'icon-512.png'}

keep = OUT / 'model-s'
for p in OUT.glob('*') if OUT.exists() else []:
    if p != keep: shutil.rmtree(p) if p.is_dir() else p.unlink()
for p in SRC.rglob('*'):
    r = p.relative_to(SRC)
    if p.is_file() and str(r) not in SKIP:
        (OUT / r).parent.mkdir(parents=True, exist_ok=True); shutil.copyfile(p, OUT / r)
for p in (HERE / 'own').iterdir(): shutil.copyfile(p, OUT / p.name)

def patch(name, old, new, n=1):
    f = OUT / name; t = f.read_text()
    got = len(re.findall(old, t)) if isinstance(old, re.Pattern) else t.count(old)
    if got != n: sys.exit(f'{name}: expected {n} of {getattr(old, "pattern", old)!r}, found {got}. The source has changed: check this patch.')
    f.write_text(old.sub(lambda m: new, t) if isinstance(old, re.Pattern) else t.replace(old, new))
def line(start): return re.compile('^' + re.escape(start) + '.*$', re.M)

# Nothing leaves the device.
patch('far.js', line('async function ask(what, body, ms, id, names'), "async function ask() { return null; }      // this copy has no server\nasync function unused(what, body, ms, id, names = '') {")
t = (OUT / 'far.js').read_text(); a = t.index('async function unused('); b = t.index('\n}\n', a) + 3
(OUT / 'far.js').write_text(t[:a] + t[b:])
patch('app.js', line("let owner = store.get('owner', false)"), "let owner = false, recorder = null, recId = '', recN = 0;")
patch('app.js', line('const sharing = () => owner ||'), 'const sharing = () => false;      // this copy records nothing')
t = (OUT / 'app.js').read_text()
a = t.index('const queue = () => new Promise'); b = t.index('/* ---------------- the session ---------------- */')
(OUT / 'app.js').write_text(t[:a] + "const drain = () => {}, send = () => {}, sendLog = () => {}, startRecording = () => {}, stopRecording = () => {}, showShare = () => {};\n\n" + t[b:])
patch('app.js', line("$('share').onclick = $('recswitch').onclick"), '')
patch('app.js', line("$('unshare').onclick"), '')
patch('app.js', line("fetch('/api/revise/me')"), '')
patch('app.js', " addEventListener('online', drain);", '')

# Its own address: paths are relative to wherever the folder sits.
patch('app.js', "fetch('/revise/quran/", "fetch('quran/", n=len(re.findall(r"fetch\('/revise/quran/", (OUT / 'app.js').read_text())))
for f in OUT.glob('*.js'):
    t = f.read_text()
    if '/revise/quran/' in t: f.write_text(t.replace('`/revise/quran/', '`quran/').replace("'/revise/quran/", "'quran/"))
patch('app.js', "artist: 'Āyah Captions'", "artist: 'Zayd · Murājaʿah'")

# Each pupil's settings, history and weak āyāt are their own on a shared device.
patch('app.js', line('const store = { get:'), (OUT / 'app.js').read_text().split('const store = { get:')[1].split('\n')[0].join(['const store = { get:', '']).replace("'rv.' + k", 'mine(k)'))
patch('app.js', "import * as memory from './memory.js';", "import * as memory from './memory.js';\nimport { mine } from './who.js';\nimport { report, onFlush } from './portal.js';")
patch('memory.js', "const KEY = 'rv.memory'; let data = null;", "import { mine } from './who.js';\nconst KEY = mine('memory'); let data = null;")

# Practice is told to the portal that opened this page (portal.js decides whether anyone is listening).
patch('app.js', line('const record = () =>'), (OUT / 'app.js').read_text().split('const record = () =>')[1].split('\n')[0].join(['const record = () =>', '']) + "\nconst tell = (final = false) => { if (q && startedAt) report({ at: startedAt, said, log, q }, final); };\nonFlush(() => { if (running) tell(true); });")
patch('app.js', "const keepLive = () => { store.set('live', record()); };", "const keepLive = () => { store.set('live', record()); };\nsetInterval(() => { if (running) tell(); }, 30000);\ndocument.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden' && running) tell(); });")
patch('app.js', 'running = false; clearInterval(ticker); clearInterval(quick); const id = recId,', 'tell(true); running = false; clearInterval(ticker); clearInterval(quick); const id = recId,')

# One form of the model, the smaller one, kept beside the page.
patch('worker.js', line('const PART = 8388608, FORMS ='), "const PART = 8388608, FORMS = { v3: { size: 116439240, path: 'model-s/', cache: 'zayd-model-v3' } };")
patch('worker.js', line("  let form = 'v3'; try {"), "  return readForm('v3', onBytes);")
patch('worker.js', line('  try { return await readForm(form, onBytes); }'), '')
patch('worker.js', "  caches.delete('ayah-revise-model-v1').catch(() => {});\n", '')

# Offline keeping, under its own names so it never disturbs another page on the same site.
patch('sw.js', line("const APP = 'ayah-revise-app-v3'"), "const APP = 'zayd-app-v1', LIB = 'zayd-lib-v1', AUDIO = 'zayd-audio-v1', SAVED = 'zayd-saved-v1', WEEK = 7 * 86400000, MODEL = 'zayd-model-v3', SMALL = 'zayd-model-v3';\nconst ROOT = new URL('./', self.location.href).pathname;")
patch('sw.js', "'manifest.webmanifest', '/style.css', '/theme.css', '/theme.js'];", "'manifest.webmanifest', 'theme.css', 'who.js', 'portal.js', 'lang.js'];")
patch('sw.js', line('const isLib = '), r"const isLib = { test: (p) => p.startsWith(ROOT) && /^(?:(?:vendor|models|quran|cuts|fonts|voice)\/|(?:fb\.bin|vocab\.json|wbwmap\.json)$)/.test(p.slice(ROOT.length)) };")
patch('sw.js', "/^ayah-revise-lib-v/", "/^zayd-lib-v/")
patch('sw.js', "/^ayah-revise-/.test(k) && ![APP, LIB, AUDIO, SAVED, MODEL, SMALL, 'ayah-revise-audio-v1']", "/^zayd-/.test(k) && ![APP, LIB, AUDIO, SAVED, MODEL, SMALL]")
patch('sw.js', r"/^\/revise\/model(?:-s)?\//.test(u.pathname) || u.pathname.startsWith('/revise/sessions') || u.pathname.startsWith('/api/')", "!u.pathname.startsWith(ROOT) || u.pathname.startsWith(ROOT + 'model-s/')")

# The page: the tool's own markup inside a plain header, without anything about recording.
page = (SRC / 'page.html').read_text()
def cut(a, b, new=''):
    global page
    i = page.index(a); j = page.index(b, i); page = page[:i] + new + page[j:]
def swap(a, b):
    global page
    if page.count(a) != 1: sys.exit(f'page.html: {a!r} not found once. The source has changed.')
    page = page.replace(a, b)
swap('<h1>Revise from memory, <em>hands-free.</em></h1>', '<h1>Revise with Zayd, <em>hands-free.</em></h1>')
cut('<p class="rv-note rv-rec" id="recline">', '<p class="rv-note" id="mictip"')
cut('    <h3>Recording</h3>', '    <h3>Credits</h3>')
swap(' If something should work differently, say so out loud: with recording on, we hear it and fix it.', ' Your voice is heard on this device only: nothing is recorded or sent.')
(OUT / 'index.html').write_text((HERE / 'shell.html').read_text().replace('<!--zayd-->', page.strip()))
print('built', OUT)

# Inside a portal the page cannot be isolated, so it must not ask to be, nor reload itself to try.
patch('sw.js', '})().then(isolate));', "})().then(req.destination === 'iframe' ? (r) => r : isolate));")
patch('app.js', '  if (!self.crossOriginIsolated && ', '  if (window.parent === window && !self.crossOriginIsolated && ')

# Saved-for-offline recitation is read by the service worker, so both must use one name.
patch('app.js', "'ayah-revise-saved-v1'", "'zayd-saved-v1'")

# Words recited: every word his place passes over, once for each time he goes over it.
patch('app.js', 'let counted = new Set(), visit = 0;', "let counted = new Set(), visit = 0, said = new Set();\nfunction passed(i) { let k = seenAt >= 0 && i > seenAt && i - seenAt <= 60 ? seenAt + 1 : seenAt < 0 && i - ayahStart(i) <= 60 ? ayahStart(i) : i; for (; k <= i; k++) said.add(k + '@' + visit); }")
patch('app.js', '  if (i < seenAt) visit++; seenAt = i;', '  if (i < seenAt) visit++; passed(i); seenAt = i;')
patch('app.js', 'log = []; seen = new Set();', 'log = []; said = new Set(); seen = new Set();')
patch('app.js', 'const tell = (final = false) => { ', 'const tell = (final = false) => { if (final && running && session && session.pos - 1 > seenAt && session.pos - 1 - seenAt <= 60) passed(session.pos - 1); ')

# Phones keep the large files until their cache's name changes, so each is named after what it holds, and only that.
import hashlib
def digest(files):
    h = hashlib.sha256()
    for f in sorted(files): h.update(str(f.relative_to(SRC)).encode() + b'\0' + f.read_bytes())
    return h.hexdigest()[:8]
lib = digest([f for d in ('vendor', 'models', 'quran', 'cuts', 'fonts', 'voice') for f in (SRC / d).rglob('*') if f.is_file()] + [SRC / f for f in ('fb.bin', 'vocab.json', 'wbwmap.json')])
model = digest([SRC / 'model-s.json'])
patch('sw.js', "LIB = 'zayd-lib-v1'", f"LIB = 'zayd-lib-{lib}'")
patch('sw.js', "MODEL = 'zayd-model-v3', SMALL = 'zayd-model-v3'", f"MODEL = 'zayd-model-{model}', SMALL = 'zayd-model-{model}'")
patch('worker.js', "cache: 'zayd-model-v3'", f"cache: 'zayd-model-{model}'")
