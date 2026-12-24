/* The Three.js demo (demos/threejs/), level 5 on its winter land (?level=5&land=valley): what waits on the way (winter-rules.js) and the fight in the gorge (gorge-rules.js).
   Checks: a snow slope shot loose buries the convoy under it; the grey train runs over the dam; the fight goes mouth, Alpha, Omega, quake, turn, run, out, turn2, end and then the results; a wagon lost in the middle takes all behind it;
   Omega's core is shut but for its howl; a slide kills on its side and not on the other; the walls stop the ship and its shots; the avalanche kills; no way out is too long; the picture stays within its budget; no warnings.
   Serve the folder (python3 -m http.server), then: node tests/threejs-gorge.mjs   (about a minute; STARFALL_URL for another server) */
import { chromium } from 'playwright';
const BASE = (process.env.STARFALL_URL || 'http://localhost:8000/').replace(/\/?$/, '/'), browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
let ok = 0, bad = 0; const check = (name, good, info) => { if (good) ok++; else { bad++; console.log('FAIL ' + name + '  ' + JSON.stringify(info)); } };
async function open(q) {
  const page = await browser.newPage({ viewport: { width: 300, height: 540 } }), errors = []; page.on('pageerror', e => errors.push(e.message));
  await page.goto(BASE + 'demos/threejs/?level=5&land=valley&sound=0&quality=low&clouds=0&' + q); await page.waitForFunction(() => window.__fv3 && __fv3.info && __fv3.info.state === 'play' && document.getElementById('loading').style.display === 'none', null, { timeout: 120000 });
  await page.evaluate(() => { __fv3.opt.paused = true; window.sf = document.querySelector('iframe').contentWindow.__sf; window.go = (n, js, stop) => { for (let i = 0; i < n; i++) { if (js) sf(js + ';0'); __fv3.step(1); if (i % 4 === 0) __fv3.groundWork(); if (stop && sf(stop)) return i; } return stop ? -1 : n; }; }); return { page, errors };
}
/* the way there */
{ const { page, errors } = await open('god=1&at=1000');
  const r = await page.evaluate(() => { const o = {}; go(3000, 'world.ebul.length = 0; player.x = 224; player.y = 340', 'world.enemies.some(e => e.type === "gwslab" && e.y > 60)'); sf('world.enemies.forEach(e => { if (e.type === "gwslab") damage(e, 999); }); 0'); go(70); o.slab = sf('(() => { const s = FV3B.winterState().slabs.find(s => s.t >= 0); return s ? [s.t, s.n] : null; })()'); __fv3.draw(); o.calls = __fv3.renderer.info.render.calls; return o; });
  check('a slope of snow shot loose buries what stands under it', r.slab && r.slab[1] >= 1, r); check('no errors on the way', !errors.length, errors); await page.close(); }
{ const { page, errors } = await open('god=1&at=3000');
  const r = await page.evaluate(() => { const o = {}; o.at = go(2400, 'player.y = 340', 'FV3B.winterState().dam.t > 60'); __fv3.draw(); o.train = !!sf('FV3B.winter().dam'); o.gone = go(400, '', '!FV3B.winter().dam'); return o; });
  check('the grey train runs over the dam and is gone', r.at >= 0 && r.train && r.gone > 0, r); check('no errors at the dam', !errors.length, errors); await page.close(); }
/* the fight */
{ const { page, errors } = await open('god=1&at=3560');
  const r = await page.evaluate(() => {
    const o = { seen: [], tris: 0, calls: 0 }, S = 'FV3B.gwState()', ph = () => sf(S + ' && ' + S + '.ph'), pic = () => { __fv3.draw(); const q = __fv3.renderer.info.render; o.tris = Math.max(o.tris, q.triangles); o.calls = Math.max(o.calls, q.calls); }, to = (p, n, js) => { const k = go(n, js, S + ' && ' + S + '.ph === "' + p + '"'); if (k >= 0) o.seen.push(p); pic(); return k; }, wing = 'world.enemies.forEach(e => { if (e.type === "wing") e.dead = true; })';
    to('mouth', 2400, wing); to('alpha', 900, wing + '; player.y = 330'); go(260, 'player.lvl = 1'); pic();
    /* the walls */
    sf('player.x = 5; 0'); go(2); o.wall = sf('player.x > FV3B.gwTest.walls(player.y)[0]'); go(40, 'player.x = 5'); o.shots = sf('(() => world.shots.every(b => { const w = FV3B.gwTest.walls(b.y); return b.dead || b.x > w[0] - 12 && b.x < w[1] + 12; }))()');
    /* the wagon in the middle */
    sf('(() => { const e = FV3B.gwState().e; e.parts.forEach(p => { if (p.tr === 0 && p.car === 2) { p.off = false; damagePart(e, p, 9999); } }); })(); 0'); go(80); o.cars = sf('FV3B.gwState().e.trains[0].cars.map(c => c.st)');
    sf('(() => { const e = FV3B.gwState().e; e.parts.forEach(p => { if (p.tr === 0 && p.car === 1) { p.off = false; damagePart(e, p, 9999); } }); })(); 0'); o.back = go(500, '', 'FV3B.gwState().e.trains[0].st === "duel"'); pic(); go(30);
    sf('(() => { const e = FV3B.gwState().e, c = e.parts.find(p => p.tr === 0 && p.k === "core"); damagePart(e, c, 9999); })(); 0'); if (ph() === 'omega') o.seen.push('omega'); o.held = go(900, '', 'FV3B.gwState().e.trains[1].st === "hold"');
    const core = 'FV3B.gwState().e.parts.find(p => p.tr === 1 && p.k === "core")'; go(20); const h0 = sf(core + '.hp'); sf('damagePart(FV3B.gwState().e, ' + core + ', 10); 0'); o.shut = h0 - sf(core + '.hp'); o.howl = go(700, '', '!' + core + '.armored'); const h1 = sf(core + '.hp'); sf('damagePart(FV3B.gwState().e, ' + core + ', 10); 0'); o.open = h1 - sf(core + '.hp'); pic();
    sf('damagePart(FV3B.gwState().e, ' + core + ', 9999); 0'); if (ph() === 'quake') o.seen.push('quake'); sf('FV3B.gwState().u = 7400; 0'); to('turn', 300); go(40); pic(); to('run', 200); o.start = sf('FV3B.gwState().u'); let n = 0; while (n < 2600 && ph() === 'run') { go(60); n += 60; if (n % 240 === 0) pic(); } o.run = n; if (ph() === 'out') o.seen.push('out'); to('turn2', 500); to('end', 300); go(100); pic(); o.done = go(900, '', 'app.state !== "play" || app.results'); o.warn = __fv3.B.warn; return o; });
  check('the fight goes its whole way', r.seen.join() === 'mouth,alpha,omega,quake,turn,run,out,turn2,end' && r.done >= 0, [r.seen, r.done]); check('the walls stop the ship and its shots', r.wall && r.shots, [r.wall, r.shots]); check('a wagon lost in the middle takes all behind it', r.cars.join() === 'on,on,gone,gone', r.cars);
  check('the locomotive comes back alone', r.back > 0, r.back); check('Omega: its core is shut but for the howl', r.held > 0 && r.howl >= 0 && r.shut < 2 && r.open > 5, [r.held, r.howl, r.shut, r.open]); check('the way out is never longer than half a minute', r.start < 6600 && r.run <= 1900, [r.start, r.run]);
  check('the picture stays within its budget', r.calls <= 260 && r.tris <= 520000, [r.calls, r.tris]); check('no warnings, no errors', !r.warn.length && !errors.length, [r.warn, errors]); await page.close(); }
/* what kills */
{ const { page, errors } = await open('god=0&at=3560');
  const r = await page.evaluate(() => {
    const o = {}, wing = 'world.enemies.forEach(e => { if (e.type === "wing" || e.type === "fighter" || e.type === "missile") e.dead = true; }); world.ebul.length = 0; if (FV3B.gwState() && FV3B.gwState().ph === "alpha") FV3B.gwState().e.trains[0].stun = 9'; go(3400, wing + '; player.inv = 2', 'FV3B.gwState() && FV3B.gwState().ph === "alpha" && FV3B.gwState().t > 90');
    const put = s => { sf('player.inv = 0; FV3B.gwState().slides.length = 0; FV3B.gwTest.slide(FV3B.gwTest.uAt(300) + FV3B.gwState().v * FV3B.SLIDE.warn, -1, "snow"); 0'); return go(130, wing + '; player.y = 300; player.x = FV3B.gwTest.xAt(FV3B.gorgeShape.CX(FV3B.gwTest.uAt(300)) + ' + s * 66 + ')', 'player.dead'); };
    o.far = put(1); o.near = put(-1); go(400, wing + '; run.lives = 3', '!player.dead'); sf('FV3B.gwTest.quake(); 0'); go(700, 'player.inv = 5', 'FV3B.gwState().ph === "run"'); sf('player.inv = 0; 0'); o.snow = go(200, 'FV3B.gwState().next = 99; player.y = H - 2', 'player.dead'); return o; });
  check('a slide kills on its own side, and not on the other', r.far === -1 && r.near > 60, r); check('the avalanche kills', r.snow >= 0, r); check('no errors', !errors.length, errors); await page.close(); }
await browser.close(); console.log(bad ? bad + ' FAILED, ' + ok + ' passed' : 'all ' + ok + ' passed'); process.exit(bad ? 1 : 0);
