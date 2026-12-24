/* The Three.js demo (demos/threejs/), what can be shot down on level 2's new land (?land=valley; bases.js, works3d.js, WORKS in bridge.js).
   Checks: the ship's own shots bring down a hall of each base, a derrick and a platform at sea, half way they show it, then they lie in ruins and pay; a shot is not stopped by a roof; houses and holy places are spared;
   fuel sets off its neighbour; the fort's gate shot down lets the tanks through; a train runs through the station under its roof; nothing of it on the old land.
   Serve the folder (python3 -m http.server), then: node tests/threejs-works.mjs [--verbose] */
import { chromium } from 'playwright';

const BASE = (process.env.STARFALL_URL || 'http://localhost:8000/').replace(/\/?$/, '/'), VERBOSE = process.argv.includes('--verbose');
let pass = 0, fail = 0;
const check = (name, ok, info) => { if (ok) { pass++; if (VERBOSE) console.log('ok   ' + name + '  ' + JSON.stringify(info)); } else { fail++; console.log('FAIL ' + name + '  ' + JSON.stringify(info)); } };
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), errors = [];
async function shoot(at, parts, q = '&land=valley') {
  const page = await browser.newPage({ viewport: { width: 240, height: 420 } }); page.on('pageerror', e => errors.push(e.message));
  await page.goto(BASE + `demos/threejs/?level=2&god=1&sound=0&quality=low&clouds=0&at=${at}${q}`);
  await page.waitForFunction(() => { const f = window.__fv3; return f && f.info && f.info.state === 'play' && document.getElementById('loading').style.display === 'none'; }, null, { timeout: 90000 });
  const r = await page.evaluate(parts => {
    const f = window.__fv3, sf = document.querySelector('iframe').contentWindow.__sf, B = f.B, o = { hits: {}, n: 0 }; f.opt.paused = true; f.step(2); f.keepChunks(40); f.draw();
    const w = B.works(); if (!w) return null; o.n = w.list.length;
    const model = it => { for (const rec of f.chunks.values()) { const b = rec.village && rec.village.list.find(q => q.it === it); if (b) return b; } return null; };
    const clear = () => sf('world.ebul.length = 0; world.enemies = world.enemies.filter(e => e.war); 0');
    for (const part of parts) {
      const sc = f.info.scroll, W = B.works(), b = W.list.find(q => !q.dead && (q.it.part === part || q.it.style === part || q.it.t === part) && q.wy + sc > 60 && q.wy + sc < 360); if (!b) { o.hits[part] = 'none in view'; continue; }
      sf('world.shots.length = 0; 0'); const s0 = sf('run.score'), before = W.lost; let n = 0, half = null, through = 0;
      while (!b.dead && n < 400) { n++; clear(); const [x, y] = [b.sx || b.x, b.sy || b.wy + f.info.scroll]; sf(`player.x = 20; player.y = H - 20; world.shots.length < 40 && world.shots.push({ x: ${x}, y: ${y + b.hh + 8}, vx: 0, vy: -7, a: -PI / 2, dmg: 2, k: 's', w: 3, h: 7, tst: 1 }); 0`); f.step(1); if (sf(`world.shots.some(s => s.tst && s.y < ${y - b.hh - 6})`)) through++; if (b.half && half === null) { f.draw(); half = !!(model(b.it) || {}).hurt; } }
      const late = B.works().lost; for (let i = 0; i < 30; i++) { clear(); f.step(1); } for (let i = 0; i < 8; i++) f.draw(); const m = model(b.it); o.hits[part] = { n, hp: b.max, half, through, fell: !!(m && m.fell), down: B.isDown(b.it), paid: sf('run.score') - s0, more: B.works().lost - before - 1 };
    }
    return o;
  }, parts);
  await page.close(); return r;
}
/* a train on its way: does it pass under the station's roof, and is the roof above it? */
async function train() {
  const page = await browser.newPage({ viewport: { width: 240, height: 420 } }); page.on('pageerror', e => errors.push(e.message));
  await page.goto(BASE + 'demos/threejs/?level=2&god=1&sound=0&quality=low&clouds=0&at=430&land=valley');
  await page.waitForFunction(() => { const f = window.__fv3; return f && f.info && f.info.state === 'play' && document.getElementById('loading').style.display === 'none'; }, null, { timeout: 90000 });
  const r = await page.evaluate(() => {
    const f = window.__fv3, B = f.B, P = B.plan(), it = P.plan.items.find(q => q.style === 'glass'); f.opt.paused = true; f.step(2); f.keepChunks(40); f.draw(); let mesh = null, b = null; for (const rec of f.chunks.values()) { const q = rec.village && rec.village.list.find(v => v.it === it); if (q) { b = q; mesh = rec.village.m; } } if (!b) return null;
    const a = mesh.geometry.attributes.position.array, x0 = it.x0 + it.tracks[0] - 224; let low = 99, high = 0; for (let i = 0; i < a.length; i += 3) if (Math.abs(a[i] - x0) < 7.6 && a[i + 2] > b.wy0 && a[i + 2] < b.wy0 + b.h) { const h = a[i + 1] - b.y; if (h > 3) low = Math.min(low, h); high = Math.max(high, h); } return { low, high };
  });
  await page.close(); return r;
}
/* nothing planted: the ship flies under what it can see of a kind and holds its first gun on it. How many steps each took, how many got away */
async function own(at, part) {
  const page = await browser.newPage({ viewport: { width: 240, height: 420 } }); page.on('pageerror', e => errors.push(e.message));
  await page.goto(BASE + `demos/threejs/?level=2&god=1&sound=0&quality=low&clouds=0&at=${at}&land=valley`);
  await page.waitForFunction(() => { const f = window.__fv3; return f && f.info && f.info.state === 'play' && document.getElementById('loading').style.display === 'none'; }, null, { timeout: 90000 });
  const r = await page.evaluate(part => { const f = window.__fv3, sf = document.querySelector('iframe').contentWindow.__sf, B = f.B, o = { took: [] }; f.opt.paused = true; f.step(2); const L = B.works().list.filter(b => b.it.part === part), n = new Map(); for (let i = 0; i < 1100; i++) { const t = L.find(b => !b.dead && b.sx && b.sy > 20 && b.sy < 330); sf('world.ebul.length = 0; world.enemies.length = 0; player.x = ' + (t ? t.sx : 300) + '; player.y = H - 30; 0'); if (t) n.set(t, (n.get(t) || 0) + 1); f.step(1); } for (const [b, k] of n) o.took.push([k, b.dead]); return o; }, part);
  await page.close(); return r;
}
/* what is destroyed on the ground leaves its wreck in a crater, till it has left the screen */
async function wrecks() {
  const page = await browser.newPage({ viewport: { width: 240, height: 420 } }); page.on('pageerror', e => errors.push(e.message));
  await page.goto(BASE + 'demos/threejs/?level=2&god=1&sound=0&quality=low&clouds=0&at=4440&land=valley');
  await page.waitForFunction(() => { const f = window.__fv3; return f && f.info && f.info.state === 'play' && document.getElementById('loading').style.display === 'none'; }, null, { timeout: 90000 });
  const r = await page.evaluate(() => { const f = window.__fv3, sf = document.querySelector('iframe').contentWindow.__sf, o = {}; f.opt.paused = true; f.step(1); f.keepChunks(40); f.draw(); const quiet = 'world.ebul.length = 0; player.x = 20; player.y = H - 14; world.shots.length = 0; ';
    sf(quiet + "world.enemies.length = 0; for (const q of [['tank', 150], ['htank', 230], ['truck', 300]]) world.enemies.push(G(q[0], q[1], 150 - world.scroll, tankStats({ road: false, hd: 1, v: 0, summit: true }))); makeFlak(190, 220 - world.scroll); 0"); f.step(1); f.draw(); f.draw();
    for (let i = 0; i < 12; i++) { sf(quiet + "for (const e of world.enemies) if (e.ground && e.type !== 'troop' && !e.dead) damage(e, 999); 0"); f.step(1); } f.draw(); o.n = f.remains.list.length; o.models = f.remains.list.filter(q => q.grp && q.grp.parent).length; o.left = f.tanks.size; for (let i = 0; i < 300; i++) { sf(quiet + 'world.enemies.length = 0; 0'); f.step(1); if (i % 50 === 0) f.draw(); } o.later = f.remains.list.length; for (let i = 0; i < 700; i++) { sf(quiet + 'world.enemies.length = 0; 0'); f.step(1); } f.draw(); o.gone = f.remains.list.length; return o; });
  await page.close(); return r;
}
async function gate() {
  const page = await browser.newPage({ viewport: { width: 240, height: 420 } }); page.on('pageerror', e => errors.push(e.message));
  await page.goto(BASE + 'demos/threejs/?level=2&god=1&sound=0&quality=low&clouds=0&at=3590&land=valley');
  await page.waitForFunction(() => { const f = window.__fv3; return f && f.info && f.info.state === 'play' && document.getElementById('loading').style.display === 'none'; }, null, { timeout: 90000 });
  const r = await page.evaluate(() => {
    const f = window.__fv3, sf = document.querySelector('iframe').contentWindow.__sf, B = f.B, o = { in: 0 }; f.opt.paused = true;
    for (let n = 0; n < 2300; n++) { const w = B.chase(); if (w) o.came = 1; if (o.came && !w) break; sf('world.ebul.length = 0; world.enemies = world.enemies.filter(e => e.war); player.x = 30; player.y = 70; 0'); if (w && !w.open && w.gate + f.info.scroll > 60) { const W = B.works(), g = W.list.find(q => q.it.part === 'fortgate' && !q.it.open); if (g.sx && n % 3 === 0) sf(`world.shots.push({ x: ${g.sx}, y: ${g.sy + 12}, vx: 0, vy: -6, a: -PI / 2, dmg: 4, k: 's', w: 3, h: 7 }); 0`); else if (!g.sx) sf('world.shots.push({ x: 5, y: 60, vx: 0, vy: -6, a: -PI / 2, dmg: 1, k: "s", w: 3, h: 7 }); 0'); }
      f.step(1); if (n % 60 === 0) f.draw(); if (w) { o.how = w.how; o.end = w.tanks.map(t => t.k).join(); o.paid = w.tanks.filter(t => t.paid).length; const P = B.plan().plan; for (const t of w.tanks) if (t.k === 'go') for (const q of B.works().list) if (!q.dead && q.it.part !== 'fortgate' && Math.abs(t.x - q.x) < q.hw + 7 && Math.abs(t.wy - q.wy) < q.hh + 7) { o.in++; o.what = q.it.part; } } }
    return o;
  });
  await page.close(); return r;
}
const [[port, sea, oil], [st, tr, old, wr], [term, air, fort, ownRig], [drive, ownOil]] = await Promise.all([(async () => [await shoot(430, ['glass', 'signalbox', 'tank']), await shoot(700, ['rig']), await shoot(1230, ['derrick', 'pump'])])(), (async () => [await shoot(2240, ['gantry', 'station', 'stores', 'hall']), await train(), await shoot(2060, ['station'], ''), await wrecks()])(), (async () => [await shoot(2960, ['terminal']), await shoot(3150, ['hangar', 'tank']), await shoot(4150, ['forttower', 'command', 'magazine']), await own(0, 'rig')])(), (async () => [await gate(), await own(1100, 'derrick')])()]);
for (const [k, r] of Object.entries({ port, sea, oil, station: st, terminal: term, airfield: air, fort })) for (const [p, h] of Object.entries(r.hits)) check(`${k}, ${p}: the ship's shots bring it down, and it pays`, h.down === 2 && h.fell && h.paid > 0 && h.n < 300, h);
const every = [port, sea, oil, st, term, air, fort].flatMap(r => Object.values(r.hits));
check('half shot down it shows', every.filter(h => h.hp >= 9).length > 5 && every.filter(h => h.hp >= 9).every(h => h.half), every.map(h => [h.hp, h.half]));
check('the shots fly on over the roofs', every.filter(h => h.hp > 12).every(h => h.through > 0), every.map(h => h.through));
check('the fuel dump goes up together', air.hits.tank.more >= 1, air.hits.tank);
check('a train has room under the station roof, and the roof is over it', tr && tr.low > 18 && tr.high > 22, tr);
check("the fort's gate shot down: the tanks drive through, touching nothing", drive.how === 'gate' && drive.paid >= 2 && drive.in === 0, drive);
check('the ship alone, with its first gun, brings down platforms and derricks while they are in view', ownRig.took.length >= 1 && ownRig.took.every(q => q[1] && q[0] < 420) && ownOil.took.length >= 3 && ownOil.took.filter(q => q[1] && q[0] < 300).length >= 3, [ownRig, ownOil]);
check('destroyed tanks, lorries and guns lie in their craters until they have left the screen', wr.n >= 4 && wr.models >= 4 && wr.left === 0 && wr.later === wr.n && wr.gone === 0, wr);
check('nothing of it on the old land', old === null, old);
check('no page errors', errors.length === 0, errors.slice(0, 5));
await browser.close();
console.log(fail ? `${fail} FAILED, ${pass} passed` : `all ${pass} passed`);
process.exit(fail ? 1 : 0);
