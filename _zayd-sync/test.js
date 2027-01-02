// A portal page holding Zayd, with Al-Fātiḥah played into the microphone: it must start, follow and report practice.
//   node _zayd-sync/test.js      (needs Playwright, ffmpeg and the network for the recitation)
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path'), os = require('os'), { execFileSync } = require('child_process');
(async () => {
  const root = path.resolve(__dirname, '..'), tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'zayd-'));
  const list = [1, 2, 3, 4, 5, 6, 7].map((n) => { const f = `${tmp}/${n}.mp3`; execFileSync('curl', ['-sSfL', '-o', f, `https://everyayah.com/data/Husary_64kbps/00100${n}.mp3`]); return `file '${f}'`; });
  fs.writeFileSync(tmp + '/l.txt', list.join('\n'));
  execFileSync('ffmpeg', ['-loglevel', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', tmp + '/l.txt', '-af', 'adelay=20000:all=1,apad=pad_dur=20', '-ar', '48000', '-ac', '1', tmp + '/a.wav']);
  const br = await chromium.launch({ args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', `--use-file-for-fake-audio-capture=${tmp}/a.wav%noloop`, '--autoplay-policy=no-user-gesture-required'] });
  const c = await br.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block', permissions: ['microphone'] }), errs = [];
  const types = { '.js': 'text/javascript', '.mjs': 'text/javascript', '.html': 'text/html', '.css': 'text/css', '.json': 'application/json', '.wasm': 'application/wasm', '.woff2': 'font/woff2' };
  await c.route('https://portal.madrasadesk.co.uk/**', (r) => r.fulfill({ contentType: 'text/html', body: '<!doctype html><script>window.got=[];addEventListener("message",e=>{if(e.data&&e.data.type==="zayd:practice")got.push(...e.data.entries)})</script><iframe style="border:0;width:390px;height:844px" src="https://studyinmadinah.uk/zayd/#u=test" allow="microphone; autoplay"></iframe>' }));
  await c.route('https://studyinmadinah.uk/**', (r) => { let p = decodeURIComponent(new URL(r.request().url()).pathname); if (p.endsWith('/')) p += 'index.html'; const f = root + p; if (!fs.existsSync(f)) { errs.push('missing ' + p); return r.fulfill({ status: 404, body: '' }); } r.fulfill({ body: fs.readFileSync(f), headers: { 'content-type': types[path.extname(f)] || 'application/octet-stream', 'access-control-allow-origin': '*' } }); });
  // nothing may be sent anywhere: only plain fetches, and only to this site, the stand-in portal and the reciters
  const allowed = /^(studyinmadinah\.uk|portal\.madrasadesk\.co\.uk|verses\.quran\.com|api\.quran\.com|audio\.qurancdn\.com|download\.quranicaudio\.com|mirrors\.quranicaudio\.com|cdn\.mp3quran\.net)$/;
  c.on('request', (r) => { const u = new URL(r.url()); if (!/^(blob|data):$/.test(u.protocol) && (r.method() !== 'GET' || !allowed.test(u.hostname))) errs.push('sent ' + r.method() + ' ' + u.hostname + u.pathname); });
  const p = await c.newPage(); p.on('pageerror', (e) => errs.push(e.message));
  await p.goto('https://portal.madrasadesk.co.uk/t'); await p.waitForTimeout(4000);
  const frame = () => p.frames().find((x) => x.url().startsWith('https://studyinmadinah.uk'));
  await frame().evaluate(() => { for (const [k, v] of Object.entries({ scope: 'surahs', from: 1, to: 1 })) localStorage.setItem('rv.test.' + k, JSON.stringify(v)); location.reload(); }); await p.waitForTimeout(3000);
  const y = frame();
  await y.waitForFunction(() => document.getElementById('startlabel').textContent === 'Start' && !document.getElementById('start').disabled, null, { timeout: 150000 });
  await p.waitForTimeout(5000); await y.click('#start'); await p.waitForTimeout(2000); const hello = await y.$('#hello[open] #hellook'); if (hello) await hello.click();
  await p.waitForTimeout(60000); await y.click('#stop'); await p.waitForTimeout(2000);
  const got = await p.evaluate(() => window.got), words = got.reduce((n, e) => n + e.words, 0), ayah = Math.max(0, ...got.map((e) => e.a2));
  await br.close(); fs.rmSync(tmp, { recursive: true, force: true });
  const ok = words >= 15 && ayah >= 5 && !errs.length;
  console.log(ok ? 'PASS' : 'FAIL', { words, lastAyah: ayah, errs: errs.slice(0, 8) }); process.exit(ok ? 0 : 1);
})();
