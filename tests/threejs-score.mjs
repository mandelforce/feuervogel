/* Feuervogel 3D's score for level 1 (demos/threejs/stage-music.js): the conductor on a page of its own (which part plays when, that it breaks off at once for the Shadow Wing and waits for the bar otherwise,
   the pause, the ending), what every part sounds like in figures (not silent, not clipped), and in the real level that B.cue follows the flight. STARFALL_URL: another server. */
import { chromium } from 'playwright'; import { createServer } from 'node:http'; import { readFile } from 'node:fs/promises'; import { extname, join, normalize } from 'node:path';
const root = new URL('..', import.meta.url).pathname, types = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.css': 'text/css', '.png': 'image/png', '.webp': 'image/webp' };
let base = process.env.STARFALL_URL, server = null;
if (!base) { server = createServer(async (q, r) => { let p = decodeURIComponent(new URL(q.url, 'http://x').pathname); if (p.endsWith('/')) p += 'index.html'; const f = normalize(join(root, p)); try { if (!f.startsWith(root)) throw 0; const b = await readFile(f); r.writeHead(200, { 'content-type': types[extname(f)] || 'application/octet-stream' }); r.end(b); } catch { r.writeHead(404); r.end(); } }); await new Promise(r => server.listen(0, '127.0.0.1', r)); base = 'http://127.0.0.1:' + server.address().port + '/'; }
if (!base.endsWith('/')) base += '/';
let pass = 0, fail = 0; const errors = [], check = (name, ok, got) => { if (ok) pass++; else { fail++; console.log('FAIL ' + name + ' ' + JSON.stringify(got).slice(0, 900)); } };
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
const TUNES = `{ const src = await (await fetch('/index.html')).text(); const cut = (a, b) => { const i = src.indexOf(a); return src.slice(i, src.indexOf(b, i) + b.length); }; window.S = new Function(cut('function buildSong(', '\\n}') + '\\n' + cut('const SONGS = {', '\\n};') + '\\nreturn SONGS')(); }`;

async function conductor() {
  const page = await browser.newPage(); page.on('pageerror', e => errors.push(e.message)); await page.route('**/score-blank.html', r => r.fulfill({ contentType: 'text/html', body: '<html></html>' })); await page.goto(base + 'score-blank.html');
  await page.evaluate(`(async () => { ${TUNES} const m = await import('/demos/threejs/stage-music.js'); const ctx = new AudioContext(); await ctx.resume(); window.M = m.createStageMusic(ctx, S.stage, S.boss); M.start(ctx.destination, 0.4); window.to = async (part, ms) => { const t = performance.now(); while (M.part !== part && performance.now() - t < ms) await new Promise(r => setTimeout(r, 10)); return Math.round(performance.now() - t); }; })()`);
  const r = await page.evaluate(async () => {
    const o = {}, nap = ms => new Promise(r => setTimeout(r, ms)); M.cue('sea', 1); o.first = M.part; await nap(500); M.cue('sea', 1); o.still = M.part; M.cue('guns', 1); o.guns = await to('guns', 2500); o.p1 = M.part; await nap(300); M.cue('won', 1); o.won = await to('won', 2500); o.p2 = M.part; await nap(1000);
    const at = M.step; M.cue('shadow', 1); o.shadow = await to('shadow', 2500); o.p3 = M.part; o.broke = at; await nap(500); M.hold(true); await nap(400); o.held = M.fader.gain.value; const s = M.step; await nap(400); o.stood = M.step === s && s % 16 === 0; M.hold(false); await nap(500); o.on = M.step > s && M.fader.gain.value > 0.3;
    M.cue('boss', 1); await to('boss', 2500); o.p4 = M.part; M.cue('sea', 2); o.again = M.part; M.cue('end', 2); await to('end', 2500); o.p5 = M.part; return o;
  });
  check('it opens with the theme, and stays with it while nothing happens', r.first === 'theme' && r.still === 'theme', r);
  check('the guns, then the theme again when the beach is won: each from the next bar', r.p1 === 'guns' && r.p2 === 'won' && r.guns < 1900 && r.won > 700 && r.won < 1900, r);
  check('the Shadow Wing breaks it off within a beat, in the middle of a bar', r.p3 === 'shadow' && r.shadow < 600, r); check('the boss has its own part', r.p4 === 'boss', r);
  check('paused it falls silent and stands still; it goes on from the start of the bar', r.held < 0.02 && r.stood && r.on, r); check('a level begun anew opens with the theme again', r.again === 'theme' && r.p5 === 'end', r);
  await page.waitForFunction(() => M.done, null, { timeout: 20000 }).catch(() => {}); check('the ending ends', await page.evaluate(() => M.done && M.part === 'end'), null); await page.close();
}
async function sound() {
  const page = await browser.newPage(); page.on('pageerror', e => errors.push(e.message)); await page.route('**/score-blank.html', r => r.fulfill({ contentType: 'text/html', body: '<html></html>' })); await page.goto(base + 'score-blank.html');
  const r = await page.evaluate(`(async () => { ${TUNES} const m = await import('/demos/threejs/stage-music.js'), list = Object.keys(m.PARTS).map(k => [k, 0, 2]), n = 44100 * 36, ctx = new OfflineAudioContext(2, n, 44100), R = await m.createStageMusic(ctx, S.stage, S.boss).render(ctx.destination, list), d = R.audio.getChannelData(0), out = {};
    R.marks.forEach(([k, t], i) => { const a = Math.floor(t * 44100), b = Math.floor((R.marks[i + 1] ? R.marks[i + 1][1] : t + 3.6) * 44100); let s = 0, p = 0; for (let j = a; j < b; j++) { s += d[j] * d[j]; p = Math.max(p, Math.abs(d[j])); } out[k] = [10 * Math.log10(s / (b - a)), p]; }); return out; })()`);
  check('every part sounds, and none is too loud', Object.keys(r).length === 10 && Object.values(r).every(([db, p]) => db > -30 && db < -9 && p < 1.05), r); await page.close();
}
async function level() {
  const page = await browser.newPage({ viewport: { width: 240, height: 426 } }); page.on('pageerror', e => errors.push(e.message)); const url = q => base + 'demos/threejs/?land=valley&god=1&quality=low&clouds=0&shadows=0&bloom=0&' + q;
  const open = async q => { await page.goto(url(q)); await page.waitForFunction(() => window.__fv3 && window.__fv3.info && window.__fv3.info.state === 'play' && document.getElementById('loading').style.display === 'none', null, { timeout: 180000 }); };
  await open('level=1&at=2300');
  const r = await page.evaluate(() => { const f = __fv3, B = f.B, sf = document.querySelector('iframe').contentWindow.__sf, seen = [], cue = () => { const c = B.cue(); return c && c.part; }; f.opt.paused = true; const t0 = performance.now(); for (let i = 0; i < 4200 && performance.now() - t0 < 150000; i++) { f.step(1); const c = cue(); if (c !== seen[seen.length - 1]) seen.push(c); } return { seen, song: !!sf('Music.song') }; });
  check('in the level: the flight, the guns, the beach won, the Shadow Wing', r.seen.join() === 'sea,guns,won,shadow' && !r.song, r);
  const b = await page.evaluate(() => { const f = __fv3, B = f.B, sf = document.querySelector('iframe').contentWindow.__sf, cue = () => { const c = B.cue(); return c && c.part; }, o = {}; sf("world.enemies.length = 0; spawnBoss()"); f.step(3); o.boss = cue(); sf("world.enemies.find(e => e.type === 'boss').parts.forEach(p => { p.hp = p.maxhp * 0.2; })"); o.last = cue(); sf("world.enemies.find(e => e.type === 'boss').dying = 1"); o.fall = cue(); sf('stageClear(true)'); o.end = cue(); sf("playSong('stage')"); o.anew = cue(); sf('gameOver()'); o.over = cue(); return o; });
  check('the boss, its last third, its fall, the ending; nothing after GAME OVER', b.boss === 'boss' && b.last === 'last' && b.fall === 'fall' && b.end === 'end' && b.over === null, b);
  const start = async () => { if (await page.evaluate(() => !document.getElementById('title').hidden)) await page.click('#startBtn'); else await page.mouse.click(120, 300); };
  await open('level=1'); await start(); await page.waitForFunction(() => __fv3.score && __fv3.score.step > 4, null, { timeout: 30000 }).catch(() => {}); const l = await page.evaluate(() => ({ part: __fv3.score && __fv3.score.part, on: __fv3.score && __fv3.score.on, vol: __fv3.score && __fv3.score.fader.gain.value, song: !!document.querySelector('iframe').contentWindow.__sf('Music.song') }));
  check('it plays in the level, in place of the game\'s song', l.part === 'theme' && l.on && l.vol > 0.05 && !l.song, l);
  await page.evaluate(() => { __fv3.B.setAudio('musicOn', false); }); await page.waitForFunction(() => __fv3.score.fader.gain.value < 0.01, null, { timeout: 9000 }).catch(() => {}); const m = await page.evaluate(() => { const v = __fv3.score.fader.gain.value; __fv3.B.setAudio('musicOn', true); return v; }); check('the Music switch silences it', m < 0.01, m);
  await open('level=2'); await start(); await page.waitForFunction(() => document.querySelector('iframe').contentWindow.__sf('!!Music.song'), null, { timeout: 20000 }).catch(() => {}); const n = await page.evaluate(() => ({ cue: __fv3.B.cue(), song: !!document.querySelector('iframe').contentWindow.__sf('Music.song'), score: !!__fv3.score })); check('level 2 keeps its own song', n.cue === null && n.song && !n.score, n); await page.close();
}
await Promise.all([conductor().then(sound), level()].map(p => p.catch(e => { fail++; console.log('FAIL ' + e.message); })));
check('no errors on the page', !errors.length, errors); await browser.close(); if (server) server.close(); console.log(`${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
