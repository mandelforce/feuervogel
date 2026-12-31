/* The Three.js demo's in-game UI (demos/threejs/hud.js, menu.js): the HUD, the messages, the boss bar, the results, the continue countdown, game over,
   the pause menu and the phone's Nova button, driven by the real game in the hidden frame. The world in 3D is tests/threejs-demo.mjs.
   Serve the folder (python3 -m http.server), then: node tests/threejs-ui.mjs [--verbose] [--shots=<folder>] (the folder: a picture of each screen)
   Prints only failures and a count of the checks that passed, unless --verbose. */
import { chromium } from 'playwright';

const BASE = (process.env.STARFALL_URL || 'http://localhost:8000/').replace(/\/?$/, '/');
const VERBOSE = process.argv.includes('--verbose'), SHOTS = (process.argv.find(a => a.startsWith('--shots=')) || '').slice(8);
let pass = 0, fail = 0;
const check = (name, ok, info) => { const i = info !== undefined ? '  ' + JSON.stringify(info) : ''; if (ok) { pass++; if (VERBOSE) console.log('ok   ' + name + i); } else { fail++; console.log('FAIL ' + name + i); } };
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const errors = [];

async function open(name, ctx) {
  const page = await (await browser.newContext(ctx)).newPage();
  page.on('pageerror', e => errors.push(name + ': ' + e.message));
  page.on('console', m => { if (m.type() === 'error' && !/leaderboard|workers\.dev|Failed to load resource|net::ERR/i.test(m.text())) errors.push(name + ': ' + m.text()); });
  await page.goto(BASE + 'demos/threejs/?level=1&god=1&sound=0&bloom=0&shadows=0' + (name === 'lag' ? '&quality=low' : ''));
  const loaded = () => page.waitForFunction(() => window.__fv3 && window.__fv3.info && window.__fv3.info.state === 'play' && document.getElementById('loading').style.display === 'none', null, { timeout: 180000 });
  await loaded();
  /* the page's own loop is held (opt.paused); go(n) steps the game and draws once; ink(...) counts what the HUD has painted in a part of the screen (fractions) */
  const setup = () => page.evaluate(() => {
    const f = window.__fv3; f.opt.paused = true; window.sf = s => document.querySelector('iframe').contentWindow.__sf(s);
    window.go = n => { f.step(n); f.drawUI(); };
    window.ink = (x0, y0, x1, y1) => { const c = f.hud.cv, w = c.width, h = c.height, d = c.getContext('2d').getImageData(x0 * w | 0, y0 * h | 0, Math.max(1, (x1 - x0) * w | 0), Math.max(1, (y1 - y0) * h | 0)).data; let n = 0; for (let i = 3; i < d.length; i += 4) if (d[i] > 200) n++; return n / (d.length / 4); };
  });
  await setup();
  const shot = async n => { if (SHOTS) { await page.evaluate(() => window.__fv3.draw()); await page.locator('#stage').screenshot({ path: SHOTS + '/' + name + '-' + n + '.png' }); } };
  return { page, loaded, setup, shot, ev: (fn, a) => page.evaluate(fn, a) };
}

async function pc() {
  const { page, loaded, setup, shot, ev } = await open('pc', { viewport: { width: 560, height: 900 } });
  const a = await ev(() => { go(60); const c = __fv3.hud.cv, s = document.getElementById('stage').getBoundingClientRect(); return { u: __fv3.B.ui(), full: c.width === Math.round(s.width * devicePixelRatio), score: ink(0, 0, 0.5, 0.06), weapon: ink(0, 0.87, 0.25, 1), msg: ink(0.2, 0.36, 0.8, 0.5) }; });
  check("the HUD is drawn at the screen's full resolution: score and medals at the top, weapon, Novas and lives at the bottom", a.full && a.score > 0.05 && a.weapon > 0.05, a);
  check('STAGE 1 shows as the level starts, the number alone', a.msg > 0.02 && a.u.begin > 0 && a.u.stage === '1', a);
  check('the HUD has the game\'s numbers', a.u.score === 0 && a.u.lives === 2 && a.u.bombs === 3 && a.u.wpn.name === 'SCATTER', a.u);
  await shot('start');
  const a2 = await ev(() => { let n = 0; while (__fv3.B.ui().begin && n++ < 200) go(1); go(1); return { n, msg: ink(0.2, 0.36, 0.8, 0.5) }; });
  check('and goes again', a2.n > 60 && a2.n < 200 && a2.msg === 0, a2);

  const m = await ev(() => { sf("app.msg = null; run.score = 48250; run.medalT = 170; run.medalMul = 4; run.stats.medals = 23; player.wpn = 'A'; player.lvl = 4; player.sup = 4; player.supT = 500; app.chainBan = { n: 7, rec: true, t: 150 }"); go(1);
    sf("label(player.x + 20, player.y - 60, '1200')"); go(25); const u = __fv3.B.ui(); return { mul: u.medalMul, sup: u.wpn.sup, labels: u.labels.length, chain: u.chain, ring: ink(0.36, 0, 0.45, 0.06), banner: ink(0.15, 0.1, 0.85, 0.17) }; });
  check('a medal chain has its ring and multiplier, and its banner when it ends', m.mul === 4 && m.ring > 0.1 && m.chain.n === 7 && m.banner > 0.02, m);
  check('points won are shown where they were won', m.labels >= 1, m);
  await shot('chain');

  const b = await ev(() => { sf('app.msg = null; world.later.length = 0; world.enemies.length = 0; spawnBoss()'); let n = 0; while (!__fv3.B.ui().boss && n < 900) { __fv3.step(5); n += 5; } for (let i = 0; i < 50; i++) { __fv3.step(1); __fv3.drawUI(); }
    const full = ink(0.03, 0.045, 0.97, 0.09), under = ink(0.03, 0.095, 0.5, 0.12), px = () => { const c = __fv3.hud.cv, S = c.width / 224; return [...c.getContext('2d').getImageData(Math.round(200 * S), Math.round(28 * S), 1, 1).data]; }, at0 = px();
    sf("(() => { const e = world.enemies.find(e => e.type === 'boss'); for (const q of e.parts) q.hp *= 0.5; })()"); for (let i = 0; i < 90; i++) { sf('player.cd = 99; world.shots.length = 0'); /* (fire held: the pale part of the bar stays as long as the boss is hit) */ __fv3.step(1); __fv3.drawUI(); } return { boss: __fv3.B.ui().boss, full, under, at0, at1: px() }; });
  await shot('boss');
  check('the boss has its bar, and no name under it', b.boss && b.full > 0.2 && b.under === 0, b);
  check('it drains with the damage', b.at0[0] > 150 && b.at1[0] < 100, b);

  const w = await ev(() => { const band = () => ink(0.02, 0.38, 0.98, 0.55); sf("app.chainBan = null; showMsg('SOMETHING HUGE', 'IS ABOVE THE CLOUDS', 150)"); go(1); go(20); const words = band(); sf("app.msg = null; bossWarn()"); go(1); go(12); let on = 0, most = 0; for (let i = 0; i < 16; i++) { go(1); const k = band(); most = Math.max(most, k); on += k > 0.02; } while (__fv3.info.gf % 16 !== 4) go(1); return { words, on, most, left: __fv3.B.ui().warn }; });
  await shot('warning');
  const w2 = await ev(() => { let n = 0; while (__fv3.B.ui().warn && n++ < 300) go(1); go(1); return { n, band: ink(0.02, 0.38, 0.98, 0.55) }; });
  await ev(() => sf('world.later.length = 0'));
  check('WARNING comes before a boss, and goes again', w.on === 16 && w.most > 0.02 && w.left > 150 && w2.n > 150 && w2.band === 0, { w, w2 });
  check('no other message of the game over the action', w.words === 0, w);

  /* the pause menu, by keyboard */
  await page.keyboard.press('Escape');
  const p1 = await ev(() => ({ open: document.getElementById('menu').classList.contains('open'), focus: document.activeElement.textContent, rows: [...document.querySelectorAll('#menu .menu button')].map(e => e.dataset.id), font: document.fonts.check("16px 'StarFall Text'") }));
  await shot('menu');
  check('Esc opens the menu on Resume', p1.open && p1.focus === 'Resume' && ['resume', 'freeze', 'music', 'sound', 'level', 'picture', 'how', 'restart'].every(k => p1.rows.includes(k)), p1);
  check("the menu is in the game's own font", p1.font, p1);
  for (let i = 0; i < 5; i++) await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter'); await page.keyboard.press('ArrowDown'); await page.keyboard.press('Enter');
  const p2 = await ev(() => ({ title: document.getElementById('menuTitle').textContent, focus: document.activeElement.dataset.id, bloom: __fv3.opt.bloom }));
  await shot('picture');
  check('the arrows and Enter work it: Picture, Bloom', p2.title === 'Picture' && p2.focus === 'bloom' && p2.bloom === true, p2);
  const abc = await ev(() => { const see = () => { const b = document.querySelector('#menu [data-id=letters]'); return [__fv3.opt.letters, b.textContent, localStorage.getItem('fv3.letters')]; }, out = [see()]; for (let i = 0; i < 2; i++) { document.querySelector('#menu [data-id=letters]').click(); out.push(see()); } document.querySelector('#menu [data-id=bloom]').focus(); return out; });
  check('Pickup letters: off at first, switched in Picture, and remembered', !abc[0][0] && abc[0][2] === null && abc[1][0] && /ON/.test(abc[1][1]) && abc[1][2] === '1' && !abc[2][0] && abc[2][2] === '0', abc);
  await page.keyboard.press('Escape');
  const p3 = await ev(() => ({ title: document.getElementById('menuTitle').textContent, focus: document.activeElement.dataset.id }));
  check('Esc goes back to where it was', p3.title === 'Menu' && p3.focus === 'picture', p3);
  await page.keyboard.press('Escape');
  const p4 = await ev(() => { const f = __fv3, out = { open: !!f.menu.page, paused: f.opt.paused }; f.opt.paused = true; const s0 = f.info.scroll, r0 = f.B.ui().resumeT; go(30); out.ready = r0; out.stood = f.info.scroll === s0; out.ink = ink(0.3, 0.34, 0.7, 0.5); f.step(180); out.on = f.B.ui().resumeT === 0 && f.info.scroll > s0; return out; });
  check('leaving it counts GET READY while the game stands still, then flies on', !p4.open && !p4.paused && p4.ready > 100 && p4.stood && p4.ink > 0.02 && p4.on, p4);

  /* out of lives: the countdown waits for the player, Enter continues */
  await ev(() => { sf('world.enemies.length = 0; app.cont = 500; player.dead = 1; run.gameOverPending = true; run.lives = 0'); go(20); }); await shot('continue');
  const c0 = await ev(() => { __fv3.step(100); return { cont: __fv3.B.ui().cont, left: __fv3.B.ui().contsLeft }; });
  await page.keyboard.press('Enter');
  const c1 = await ev(() => { __fv3.step(1); const u = __fv3.B.ui(); return { cont: u.cont, lives: u.lives, left: u.contsLeft }; });
  check('CONTINUE? counts down and waits; Enter continues', c0.cont > 0 && c0.cont < 420 && c1.cont === 0 && c1.lives === 2 && c1.left === c0.left - 1, { c0, c1 });

  /* the results: they stay until the player goes on, then the next level is flown */
  const cl = await ev(() => { __fv3.step(130); sf('app.msg = null; world.enemies.length = 0; clearBanner()'); const words = () => ink(0.15, 0.36, 0.85, 0.46); go(20); const on = words(), t = __fv3.B.ui().clear; go(200); return { on, t, late: words() }; }); await shot('clear');
  const cl2 = await ev(() => { let n = 0; while (!__fv3.B.ui().results && n++ < 200) go(1); go(30); return { n, clear: __fv3.B.ui().clear, title: ink(0.15, 0.12, 0.85, 0.24) }; });
  check('STAGE 1 CLEAR shows once the boss is beaten, until it is the title of the score screen', cl.on > 0.02 && cl.t > 0 && cl.late > 0.02 && cl2.n < 100 && cl2.clear === 0 && cl2.title > 0.02, { cl, cl2 });
  await ev(() => { for (let i = 0; i < 26; i++) go(20); }); await shot('results');
  const r = await ev(() => { const u = __fv3.B.ui(); return { done: !!(u.results && u.results.done), ink: ink(0.05, 0.1, 0.95, 0.9), score: u.score }; });
  check('the results count up and stay', r.done && r.ink > 0.05, r);
  await page.keyboard.press('Enter'); const n = await ev(() => { __fv3.step(3); const lv = [__fv3.B.ui().fade]; __fv3.step(40); const u = __fv3.B.ui(); return { fade: lv[0], level: __fv3.info.level, score: __fv3.info.score, begin: u.begin, stage: u.stage }; });
  check('Enter fades to the next level, the score kept', n.fade > 0 && n.level === 2 && n.score >= r.score && n.begin > 0 && n.stage === '2', n);
  await ev(() => { sf('app.congrats = { t: 0 }'); for (let i = 0; i < 10; i++) go(20); }); await shot('congrats'); await ev(() => { sf('app.congrats = null'); go(1); });

  /* game over, then the same level again */
  await ev(() => { sf('player.dead = 1e9; gameOver()'); for (let i = 0; i < 8; i++) go(10); }); await shot('over');
  const o = await ev(() => ({ state: __fv3.info.state, ink: ink(0.15, 0.36, 0.85, 0.48) }));
  check('GAME OVER shows', o.state === 'over' && o.ink > 0.05, o);
  await page.keyboard.press('Enter');
  await ev(() => { let i = 0; while (__fv3.info.state === 'over' && i++ < 1500) { if (i % 60 === 0) __fv3.B.confirm(); __fv3.step(1); } }); await loaded(); await setup();
  const o2 = await ev(() => ({ level: __fv3.info.level, score: __fv3.info.score, lives: __fv3.info.lives }));
  check('then the same level starts again', o2.level === 2 && o2.score === 0 && o2.lives === 2, o2);
  check('no bridge warnings', (await ev(() => __fv3.B.warn.length)) === 0, await ev(() => __fv3.B.warn));
}

async function phone() {
  const { page, shot, ev } = await open('phone', { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  const a = await ev(() => { go(60); return { nova: getComputedStyle(document.getElementById('novaBtn')).display, pips: document.querySelectorAll('#novaPips img').length, bombs: __fv3.info.bombs, corner: ink(0, 0.9, 0.2, 0.96), stage: document.getElementById('stage').getBoundingClientRect().width }; });
  await shot('start');
  check('a phone has the Nova button, the Novas standing round it', a.nova !== 'none' && a.pips === 3 && a.bombs === 3 && a.stage === 390, a);
  await ev(() => { let n = 0; while (__fv3.info.p.alt < 1 && n < 900) { __fv3.step(10); n += 10; } __fv3.step(120); });
  await page.touchscreen.tap(390 - 46, 844 - 46);
  const b = await ev(() => { go(2); return { bombs: __fv3.info.bombs, pips: document.querySelectorAll('#novaPips img').length }; });
  check('a tap on it sets one off', b.bombs === 2 && b.pips === 2, b);
  await ev(() => { sf('run.bombs = 0'); go(1); });
  check('it greys out when none is left', await ev(() => document.getElementById('novaBtn').classList.contains('empty')));
  await page.touchscreen.tap(390 - 26, 26); await shot('menu');
  const m = await ev(() => { const p = document.querySelector('#menu .panel').getBoundingClientRect(); return { open: !!__fv3.menu.page, in: p.top >= 0 && p.bottom <= innerHeight && p.left >= 0 && p.right <= innerWidth }; });
  check('the menu button opens the menu, which fits the screen', m.open && m.in, m);
  await page.tap('[data-id=freeze]'); await page.waitForTimeout(600);
  const f0 = await ev(() => ({ frozen: __fv3.frozen, paused: __fv3.opt.paused, btn: getComputedStyle(document.getElementById('menuBtn')).display }));
  await page.touchscreen.tap(190, 500);
  const f1 = await ev(() => { const o = { frozen: __fv3.frozen, paused: __fv3.opt.paused, ready: __fv3.B.ui().resumeT }; __fv3.opt.paused = true; return o; });
  check('Freeze for screenshot clears the buttons until the next tap', f0.frozen && f0.paused && f0.btn === 'none' && !f1.frozen && !f1.paused && f1.ready > 0, { f0, f1 });
  await ev(() => { __fv3.step(200); sf("spawnBoss(); app.cont = 0"); let n = 0; while (!__fv3.B.ui().boss && n < 900) { __fv3.step(5); n += 5; } for (let i = 0; i < 40; i++) { __fv3.step(1); __fv3.drawUI(); } }); await shot('boss');
  await ev(() => { sf('world.enemies.length = 0; openResults()'); for (let i = 0; i < 20; i++) go(20); }); await shot('results');
  check('the Nova button makes way for the results', await ev(() => getComputedStyle(document.getElementById('novaBtn')).display) === 'none');
}

async function lag() {
  const { page, ev, shot } = await open('lag', { viewport: { width: 390, height: 760 } });
  await ev(() => { __fv3.opt.paused = false; }); await page.keyboard.press('r'); const on = await ev(() => ({ on: __fv3.rec.on, fps: !document.getElementById('fps').hidden }));
  await page.waitForFunction(() => __fv3.rec.frames.length > 45, null, { timeout: 60000 }); await page.keyboard.press('r'); await shot('lag');
  const r = await ev(() => { const t = document.getElementById('lagText'), p = document.querySelector('#menu .panel').getBoundingClientRect(); return { on: __fv3.rec.on, page: __fv3.menu.page, paused: __fv3.opt.paused, text: t && t.value.slice(0, 700), in: p.top >= 0 && p.bottom <= innerHeight, copy: !!document.querySelector('[data-id=copy]') }; });
  check('R starts the lag recorder and stops it, its report in the menu', on.on && on.fps && !r.on && r.page === 'lag' && r.paused && /LAG REPORT/.test(r.text) && /quality LOW/.test(r.text) && r.in && r.copy, { on, r });
}

/* the sound comes on with the first tap, with the level's song, and again when the device has stopped it; and the ship, shot down, bursts and is put together again */
async function sound() {
  const { page, shot, ev } = await open('sound', { viewport: { width: 390, height: 760 }, hasTouch: true, isMobile: true });
  const snd = () => ev(() => sf("({ ctx: actx ? actx.state : '', song: !!Music.song })")).then(async o => ({ ...o, score: await ev(() => !!__fv3.score && __fv3.score.on && __fv3.score.part) }));
  await ev(() => { __fv3.opt.sound = true; }); const s0 = await snd(); await page.touchscreen.tap(190, 400); await page.waitForFunction(() => sf("!!actx && actx.state === 'running'") && __fv3.score && __fv3.score.on, null, { timeout: 10000 }).catch(() => {}); const s1 = await snd();
  check("the first tap starts the sound, with level 1's score in place of the game's song", s0.ctx === '' && s1.ctx === 'running' && s1.score === 'theme' && !s1.song, { s0, s1 });
  /* (an iPhone does not let a finger going down start it, only one that lifts) */
  await ev(() => { sf('window.woke = []; actx.suspend(); { const r = actx.resume.bind(actx); actx.resume = () => { window.woke.push(1); return window.lifted ? r() : Promise.reject(new Error("no tap")); }; }'); const w = document.querySelector('iframe').contentWindow; addEventListener('pointerup', () => { w.lifted = true; }, { capture: true, once: true }); document.querySelector('#stage canvas').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerId: 9 })); });
  await page.waitForTimeout(200); const s2 = await snd(); await page.touchscreen.tap(190, 400); await page.waitForFunction(() => sf("actx.state === 'running'"), null, { timeout: 5000 }).catch(() => {}); const s3 = await snd();
  check('stopped by the device, or refused as the finger goes down, it starts again when the finger lifts', s2.ctx === 'suspended' && s3.ctx === 'running' && s3.score === 'theme', { s2, s3 });

  const r = await ev(() => { __fv3.opt.god = false; let n = 0; while (__fv3.info.p.alt < 1 && n++ < 90) __fv3.step(10); __fv3.step(120); sf("world.enemies.length = 0; world.ebul.length = 0; player.x = 160; player.y = 250; player.inv = 0; die('test')"); window.rbs = []; return __fv3.reborn.pieces; });
  const go = async (n, name) => { const o = await ev(n => { for (let i = 0; i < n; i++) { __fv3.step(1); __fv3.draw(); } const q = __fv3.reborn.root; return { rb: __fv3.info.rb, dead: __fv3.info.p.dead, parts: q.visible, whole: q.parent.children[0].visible, x: q.parent.parent.position.x }; }, n); await shot('rebirth-' + name); return o; };
  const b = [await go(12, 'burst'), await go(40, 'out'), await go(35, 'back'), await go(22, 'near'), await go(20, 'whole')];
  check('shot down, the ship bursts into pieces where it was hit', r > 60 && b[0].parts && !b[0].whole && b[0].rb.x === 160 && b[0].rb.out > 0.3, { r, ...b[0] });
  check('they glide to the middle and run together again', b[1].rb.out === 1 && b[2].rb.x === 224 && b[2].rb.out < 1 && b[3].rb.out < b[2].rb.out && b[3].parts && Math.abs(b[3].x) < 1, b.slice(1, 4));
  check('and are the ship again', !b[4].dead && !b[4].rb && !b[4].parts && b[4].whole, b[4]);
  const g = await ev(() => { sf("player.inv = 0; run.lives = 0; run.conts = 0; die('test')"); __fv3.step(60); __fv3.draw(); const a = __fv3.info.rb; __fv3.step(48); __fv3.draw(); return { a, z: __fv3.info.rb, parts: __fv3.reborn.root.visible }; });
  check('with no lives left the pieces dwindle away', g.a && g.a.size < 1 && g.a.out === 1 && !g.z && !g.parts, g);
  const c = await ev(() => { __fv3.step(20); const cont = __fv3.B.ui().cont; __fv3.B.confirm(); __fv3.step(5); __fv3.draw(); return { cont, rb: __fv3.info.rb, parts: __fv3.reborn.root.visible }; });
  check('and come back when the player continues', c.cont > 0 && c.rb && c.rb.x === 224 && c.rb.size === 1 && c.parts, c);
}

/* with the sound on the first level waits for a real tap: on an iPhone a finger that steers may not start a sound */
async function start() {
  const page = await browser.newPage({ viewport: { width: 390, height: 760 }, hasTouch: true, isMobile: true }); page.on('pageerror', e => errors.push('start: ' + e.message));
  await page.goto(BASE + 'feuervogel3D/?level=2&god=1&quality=low&bloom=0&shadows=0');
  await page.waitForFunction(() => window.__fv3 && window.__fv3.info && window.__fv3.info.state === 'play' && document.getElementById('loading').style.display === 'none', null, { timeout: 180000 });
  const st = () => page.evaluate(() => { const T = document.getElementById('title'); return { gf: __fv3.info.gf, level: __fv3.info.level, shown: !T.hidden, text: T.textContent, hud: getComputedStyle(__fv3.hud.cv).display, menu: __fv3.menu.page, rows: [...document.querySelectorAll('#menu [data-id]')].map(b => b.dataset.id), on: __fv3.B.sounds(), song: !!document.querySelector('iframe').contentWindow.__sf('Music.song'), ready: __fv3.B.ui().resumeT, tune: !!__fv3.tune && __fv3.tune.on, at: __fv3.tune ? __fv3.tune.step : 0, vol: __fv3.tune ? __fv3.tune.fader.gain.value : 0, hint: document.getElementById('tapHint').classList.contains('on'), focus: document.activeElement.id }; });
  const loaded = (n, shown) => page.waitForFunction(([n, shown]) => __fv3.info.level === n && document.getElementById('loading').style.display === 'none' && document.getElementById('title').hidden !== shown, [n, shown], { timeout: 90000 }).catch(() => {});
  await loaded(2, true); await page.waitForTimeout(700); const a = await st(); await page.waitForTimeout(500); const b = await st(); await page.screenshot({ path: SHOTS ? SHOTS + '/title.png' : undefined });
  check('the page opens on the title screen, the level waiting behind it, without the HUD', a.shown && /Start.*Level 2/.test(a.text) && a.hud === 'none' && !a.on && a.gf === b.gf, { a, b });
  await page.click('#menuBtn'); const m = await st(); await page.click('#menu [data-id=resume]'); await page.click('#levelBtn'); const l = await st(); await page.click('#menu [data-id=back]'); const k = await st();
  check('the menu and the levels open over the title and lead back to it', m.menu === 'main' && !m.rows.includes('restart') && !m.rows.includes('freeze') && l.menu === 'level' && !k.menu && k.shown && k.ready <= 0 && k.gf === a.gf, { m, l, k });
  await page.touchscreen.tap(190, 450); await page.waitForFunction(() => __fv3.tune && __fv3.tune.step > 8, null, { timeout: 15000 }).catch(() => {}); const o = await st();
  check('a tap beside START brings the title its own music, not the level its song', a.hint && !a.tune && o.tune && o.at > 8 && o.vol > 0.1 && !o.song && !o.hint, { a, o });
  await page.tap('#startBtn'); await page.waitForFunction(g => __fv3.B.sounds() && __fv3.info.gf > g, a.gf, { timeout: 15000 }).catch(() => {}); const c = await st();
  check('START, and only that, starts the level, with its sound and song', o.shown && o.gf === a.gf && !c.shown && !c.tune && c.hud !== 'none' && c.on && c.song && c.gf > a.gf, { o, c });
  await page.click('#menuBtn'); await page.click('#menu [data-id=level]'); await page.click('#menu [data-id=l3]'); await loaded(3, false); await page.waitForFunction(() => __fv3.info.gf > 3, null, { timeout: 15000 }).catch(() => {}); const d = await st();
  check('a level chosen in the menu starts without the title', !d.shown && d.on && d.gf > 3, d);
  await page.evaluate(() => { const f = __fv3; document.querySelector('iframe').contentWindow.__sf('gameOver()'); f.opt.paused = true; for (let i = 0; i < 400 && f.B.ui().state === 'over'; i++) { f.step(5); if (f.B.ui().state === 'over') f.B.confirm(); } f.step(1); }); await loaded(3, true); const e = await st();
  check('after GAME OVER comes the title, with the same level', e.shown && /Level 3/.test(e.text) && e.focus === 'startBtn', e); await page.waitForFunction(() => __fv3.tune.on, null, { timeout: 9000 }).catch(() => {}); const e2 = await st();
  check('with its music, and the level silent', e2.tune && !e2.song, e2);
  await page.keyboard.press('ArrowDown'); const f1 = (await st()).focus; await page.keyboard.press('ArrowUp'); await page.keyboard.press('Enter'); await page.waitForFunction(g => __fv3.info.gf > g, e.gf, { timeout: 15000 }).catch(() => {}); const g = await st();
  check('the title works by keys', f1 === 'levelBtn' && !g.shown && g.gf > e.gf && g.song && !g.tune, { f1, g });
  await page.click('#menuBtn'); await page.click('#menu [data-id=title]'); await loaded(3, true); const h = await st();
  check('Quit to title', h.shown && !h.menu, h); await page.close();
}

const run = q => q.catch(e => { fail++; console.log('FAIL ' + e.message); }), closeAll = async () => { for (const c of browser.contexts()) await c.close(); };
await Promise.all([pc(), phone(), lag(), sound()].map(run)); await closeAll();
await run(start()); await closeAll(); /* (alone: its page plays on by itself, and beside the others it starved them on CI's machine) */
/* Feuervogel 3D's own page (feuervogel3D/): the same game, with the redesigned levels on without a ?land= */
{
  const page = await browser.newPage(); page.on('pageerror', e => errors.push('own page: ' + e.message));
  await page.goto(BASE + 'feuervogel3D/?level=6&god=1&sound=0&quality=low&bloom=0&shadows=0');
  await page.waitForFunction(() => window.__fv3 && window.__fv3.info && window.__fv3.info.state === 'play' && document.getElementById('loading').style.display === 'none', null, { timeout: 180000 });
  const o = await page.evaluate(() => ({ land: window.__fv3.opt.land, land3: document.querySelector('iframe').contentWindow.FV3B.land3 }));
  check('feuervogel3D/ plays the redesigned levels', o.land === 'valley' && o.land3 === true, o);
  /* the end of the game: level 6's score card, the summary, THE END, and only then, when the player goes on, a new game */
  const fin = () => page.evaluate(() => { const f = __fv3, sf = s => document.querySelector('iframe').contentWindow.__sf(s), seen = [], see = () => { const u = f.B.ui(), k = u.results ? 'results' : u.congrats ? 'summary' : u.state; if (seen[seen.length - 1] !== k) seen.push(k); return u; };
    f.opt.paused = true; f.step(60); sf("run.score = 5000; run.lives = 1; player.wpn = 'L'; player.lvl = 3; world.enemies.length = 0; app.msg = null; openResults()"); let next = ''; for (let i = 0; i < 1500 && see().state !== 'over' && f.info.level === 6; i++) { next = f.B.ui().next; if (i % 60 === 59) f.B.confirm(); f.step(1); } const begin = f.B.ui().begin; f.step(300); f.draw(); f.drawUI(); const u = see();
    return { seen, next, begin, won: u.won, score: u.score, lives: u.lives, stage: u.stage, wpn: sf('player.wpn + player.lvl'), level: f.info.level, loops: f.info.loops, loop: f.opt.loop }; });
  const e1 = await fin();
  check('after level 6 of the first loop: its score card, the summary, then level 1 of the second loop, with score, lives and weapon', e1.seen.join() === 'results,summary,play' && e1.next === '1+' && e1.begin > 0 && e1.level === 1 && e1.loops === 1 && e1.loop === 1 && e1.stage === '1+' && e1.score > 5000 && e1.lives >= 1 && e1.wpn === 'L3', e1);
  await page.evaluate(() => { __fv3.menu.open('level'); document.querySelector('#menu [data-id=l6]').click(); });
  await page.waitForFunction(() => window.__fv3.info.level === 6 && window.__fv3.info.state === 'play' && document.getElementById('loading').style.display === 'none', null, { timeout: 60000 });
  const e = await fin();
  check('after level 6 of the second: its score card, the summary, then THE END, which waits', e.next === 'END' && e.seen.join() === 'results,summary,play,over' && e.won === true && e.score > 0, e);
  await page.evaluate(() => { for (let i = 0; i < 90 && __fv3.info.state === 'over'; i++) { __fv3.B.confirm(); __fv3.step(1); } });
  await page.waitForFunction(() => window.__fv3.info.level === 1 && window.__fv3.info.state === 'play' && document.getElementById('loading').style.display === 'none', null, { timeout: 60000 }).catch(() => {});
  const e2 = await page.evaluate(() => ({ level: __fv3.info.level, score: __fv3.info.score, won: __fv3.B.ui().won, loops: __fv3.info.loops }));
  check('and a new game starts at level 1 of the first loop', e2.level === 1 && e2.loops === 0 && e2.score === 0 && !e2.won, e2);
  await page.keyboard.press('Escape'); await page.click('#menu [data-id=flat]'); await page.waitForFunction(() => typeof window.__sf === 'function', null, { timeout: 30000 }).catch(() => {});
  check('its menu quits to the 2D game', page.url() === BASE, page.url()); await page.close();
}
check('no page errors', errors.length === 0, errors.slice(0, 5));
await browser.close();
console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
