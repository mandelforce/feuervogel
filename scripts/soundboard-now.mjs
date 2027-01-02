// Records what the 3D soundboard (demos/threejs/soundboard/) compares its suggestions with: the game's sounds as they are today (now/*.mp3, one file per event)
// and half a minute of level 1's score (music.mp3). Made by the game's own code, rendered offline in a headless browser. Needs playwright and ffmpeg.
//   node scripts/soundboard-now.mjs        run it again after the game's sounds or the score change
import { createRequire } from 'node:module'; import { createServer } from 'node:http'; import { readFileSync, writeFileSync, mkdirSync, rmSync } from 'node:fs'; import { execFileSync } from 'node:child_process'; import { join, extname } from 'node:path'; import { tmpdir } from 'node:os';
const { chromium } = createRequire(import.meta.url)('playwright'), root = new URL('..', import.meta.url).pathname, out = join(root, 'demos/threejs/soundboard');
const type = { '.html': 'text/html', '.js': 'text/javascript' };
const server = createServer((q, a) => {
  const p = new URL(q.url, 'http://x').pathname; if (p.includes('..')) return a.writeHead(404).end();
  try {
    let b = readFileSync(join(root, p));
    /* a way into the game script's closure, at its end */
    if (p === '/index.html') { let s = b.toString(); const at = s.lastIndexOf('})();', s.indexOf('</script>', s.indexOf('id="gameSrc"'))); b = s.slice(0, at) + '\n;window.__ev = s => eval(s);\n' + s.slice(at); }
    a.writeHead(200, { 'content-type': type[extname(p)] || 'application/octet-stream' }).end(b);
  } catch { a.writeHead(404).end(); }
});
await new Promise(r => server.listen(0, r));
const S = n => `delete sfxLast['${n}']; sfx('${n}')`;
/* event: [seconds, the game's own call] */
const NOW = {
  scatter: [0.2, `chipPlay('shot')`], lance: [0.2, `chipPlay('lance')`], seeker: [0.3, `chipPlay('missile')`], arc: [1.1, null], charge: [1.5, S('charge')], beam: [1, S('beam')],
  hit: [0.12, S('hit')], hitm: [0.12, S('hitm')], boom: [0.6, S('boom')], gboom: [1, S('gboom')], bigboom: [1.8, S('bigboom')], nova: [4, S('nova')], splash: [0.7, S('splash')],
  gun: [0.15, S('gun')], cannon: [0.3, S('cannon')], rocket: [0.5, S('rocket')], warn: [2.9, `warnSfx(0)`], horn: [1.8, S('horn')], spool: [2.1, S('spool')],
  die: [1, S('die')], rebirth: [1.2, S('rebirth') + ';' + S('rebirthHawk')], medalLost: [0.4, S('medalLost')], power: [1.4, `chipWeaponFable(3, 0, 0)`], novaget: [1.6, `chipNovaFable(3)`], extend: [0.6, S('extend')], cancel: [0.5, S('cancel')], tick: [0.12, S('tick')],
};
for (let k = 0; k < 11; k++) NOW['medal' + k] = [0.4, `medalSfx(${k})`];
const browser = await chromium.launch(), page = await browser.newPage(); page.on('pageerror', e => console.log('page:', e.message));
await page.goto(`http://localhost:${server.address().port}/index.html`); await page.waitForFunction(() => window.__ev, null, { timeout: 60000 });
const res = await page.evaluate(async NOW => {
  const ev = window.__ev, SR = 44100, wait = window.setTimeout, made = {};
  const pack = b => { const n = b.length, q = new Int16Array(n * 2), L = b.getChannelData(0), R = b.getChannelData(1); for (let i = 0; i < n; i++) { q[i * 2] = Math.max(-1, Math.min(1, L[i])) * 32767; q[i * 2 + 1] = Math.max(-1, Math.min(1, R[i])) * 32767; } const u = new Uint8Array(q.buffer); let s = ''; for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode(...u.subarray(i, i + 32768)); return btoa(s); };
  ev('muted = false; app.state = "play"; app.cont = 0; window.__set = c => { actx = c; }; SPOS = null; window.__songs = SONGS;');
  for (const [id, [secs, code]] of Object.entries(NOW)) {
    const off = new OfflineAudioContext(2, Math.ceil(secs * SR), SR); let at = 0; const later = [];
    /* the game asks the clock what time it is, so its timers can be played back on the offline one */
    const clock = new Proxy(off, { get(o, k) { if (k === 'currentTime') return at; const v = o[k]; return typeof v === 'function' ? v.bind(o) : v; }, set(o, k, v) { o[k] = v; return true; } });
    window.setTimeout = (f, ms = 0) => { later.push([at + ms / 1000, f]); return 0; };
    try {
      window.__set(clock); ev('setupBuses(); musicBus.gain.value = 0; chipSrc = null; gf += 1000; settings.sfx = 85; settings.sfxOn = true; app.state = "play"; app.cont = 0;');
      if (code) ev(code); else { ev(`zapLast = -99; zapSfx('main')`); for (let i = 0; i < 60; i++) { at = i / 60; ev(`arcRope(3, true, ${20 + 20 * Math.sin(i / 8)})`); if (i === 25 || i === 45) ev(`zapSfx('jump')`); } }
      while (later.length) { later.sort((a, b) => a[0] - b[0]); const [t, f] = later.shift(); if (t < secs) { at = t; f(); } }
    } finally { window.setTimeout = wait; window.__set(null); }
    made[id] = pack(await off.startRendering());
  }
  const { createStageMusic } = await import('/demos/threejs/stage-music.js'), ctx = new OfflineAudioContext(2, SR * 27, SR), m = createStageMusic(ctx, window.__songs.stage, window.__songs.boss), r = await m.render(ctx.destination, [['push', 0, 8], ['boss', 0, 8]]);
  made.music = pack(r.audio); return { made, marks: r.marks };
}, NOW);
await browser.close(); server.close(); mkdirSync(join(out, 'now'), { recursive: true });
for (const [id, b64] of Object.entries(res.made)) {
  const raw = join(tmpdir(), `sb-${process.pid}.raw`), to = id === 'music' ? join(out, 'music.mp3') : join(out, 'now', id + '.mp3'); writeFileSync(raw, Buffer.from(b64, 'base64'));
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-f', 's16le', '-ar', '44100', '-ac', '2', '-i', raw, '-b:a', id === 'music' ? '112k' : '96k', '-map_metadata', '-1', to]); rmSync(raw);
}
console.log('marks', JSON.stringify(res.marks));
