/* The Three.js demo (demos/threejs/): the real game, Enigma Campaign in Vogelfrei, drawn in 3D.
   The page runs the game itself in a hidden frame (demos/threejs/bridge.js) and draws its world with Three.js.
   This loads the page, steps the game by hand (window.__fv3) and checks: the game starts in Vogelfrei 448, level 1 starts on the carrier in 3D (the Feuervogel on its deck, its anti-aircraft guns as 3D mounts that aim as the game does and track the ship),
   its ground and its enemies are drawn (the planes and tanks as 3D models, turned as the game turns them), the ship is the standard Feuervogel and banks in a turn, the camera follows the ship across the wide world, shots score,
   the Nova uses a bomb, a death costs a life, level 1's boss (the Iron Leviathan) gets its 3D hull, which turns with its deck art in its "Hard to port", its guns the carrier's 3D mounts turned to the game's aim, its deck raised amidships,
   level 3 is a night level, the frame loop draws, and neither page nor bridge reports errors.
   Serve the folder (python3 -m http.server), then: node tests/threejs-demo.mjs [--verbose]
   Prints only failures and a count of the checks that passed, unless --verbose. */
import { chromium } from 'playwright';

const BASE = (process.env.STARFALL_URL || 'http://localhost:8000/').replace(/\/?$/, '/');
const VERBOSE = process.argv.includes('--verbose');
let pass = 0, fail = 0;
const check = (name, ok, info) => { if (ok) { pass++; if (VERBOSE) console.log('ok   ' + name + (info !== undefined ? '  ' + JSON.stringify(info) : '')); } else { fail++; console.log('FAIL ' + name + (info !== undefined ? '  ' + JSON.stringify(info) : '')); } };

const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 560, height: 900 } });
const errors = [];
page.on('pageerror', e => errors.push(e.message));
/* (the game asks its leaderboard host for scores; a test server without network refuses that, which is not the demo's fault) */
page.on('console', m => { if (m.type() === 'error' && !/leaderboard|workers\.dev|Failed to load resource|net::ERR/i.test(m.text())) errors.push(m.text()); });

const ready = n => page.waitForFunction(k => { const f = window.__fv3; return f && f.info && f.info.level === k && document.getElementById('loading').style.display === 'none'; }, n, { timeout: 180000 });

await page.goto(BASE + 'demos/threejs/?level=1&god=1&sound=0');
await ready(1);
await page.evaluate(() => { window.__fv3.opt.paused = true; });

const l1 = await page.evaluate(() => { const f = window.__fv3, i = f.info; return { W: i.W, state: i.state, level: i.level, night: i.night, plan: !!f.B.plan(), warn: f.B.warn.slice() }; });
check('the game runs level 1 in Vogelfrei 448', l1.W === 448 && l1.state === 'play' && l1.level === 1, l1);
check('level 1 is a day level', l1.night === false, l1);
check('the level has its ground plan', l1.plan, l1);

/* level 1's start: the carrier (the Graf Zeppelin) in 3D, the Feuervogel on its deck, its guns on their sponsons; gone once it has fallen behind */
const cv = await page.evaluate(() => {
  const f = window.__fv3; for (let i = 0; i < 60; i++) { f.step(1); f.draw(); }
  const C = f.B.carrier(), m = f.carrier3, out = { C: !!C, model: !!m, vis: !!(m && m.grp.visible), scale: m ? m.grp.scale.x : 0, s: C ? C.s : 0, meshes: 0, alt: f.info.p.alt, shipY: f.ship.position.y };
  if (m) m.grp.traverse(o => { if (o.isMesh) out.meshes++; });
  const sc = document.createElement('canvas'); sc.width = sc.height = 1024;
  const gl = f.B.drawAtlas(sc.getContext('2d')).filter(e => e.onCv === 'gun'), guns = gl.map(e => f.cvGuns.get(e.id)).filter(Boolean);
  out.guns = guns.length; out.gunCards = gl.filter(e => f.cards.has(e.id)).length; out.gunY = guns.map(g => +g.grp.position.y.toFixed(2));
  out.aimed = gl.every(e => { const g = f.cvGuns.get(e.id); return !g || Math.abs(g.yaw.rotation.y + e.ga) < 1e-6; });
  out.mounts = m ? m.mounts.length : 0;
  const pl = f.info.p, C2 = f.B.carrier(); out.tracking = m ? m.mounts.filter(q => { const want = Math.atan2((pl.y - C2.y) / C2.s - q.v, (pl.x - C2.x) / C2.s - q.u), d = Math.atan2(Math.sin(want + q.yaw.rotation.y), Math.cos(want + q.yaw.rotation.y)); return Math.abs(d) < 0.1; }).length : 0;
  const L = f.B.carrierLive(); out.life = [L.parked.length, m ? m.parked.filter(q => q.visible).length : -1, L.crew.length, m ? m.crew.count : -1];
  let n = 0; while (f.B.carrier() && n < 4000) { f.step(50); n += 50; } f.draw();
  out.goneAt = n; out.hidden = !!(m && !m.grp.visible);
  return out;
});
check('level 1 starts on the carrier, built in 3D', cv.C && cv.model && cv.vis && cv.meshes > 10, cv);
check("the carrier's model follows the game's scale", Math.abs(cv.scale - cv.s) < 1e-6 && cv.s > 1, cv);
check('the Feuervogel stands on its deck', cv.alt === 0 && cv.shipY > 18 && cv.shipY < 30, cv);
check("the carrier's deck guns are 3D mounts on their sponsons, not cards", cv.guns >= 4 && cv.gunCards === 0 && cv.gunY.every(y => Math.abs(y - 12 * cv.s) < 0.01), cv);
check("the deck guns turn to the game's aim", cv.aimed, cv);
check("the island's turrets and the light AA guns track the Feuervogel", cv.mounts === 14 && cv.tracking >= 10, cv);
check('the planes parked on its deck and its crew are models, as many as the game has', cv.life[0] === 6 && cv.life[1] === 6 && cv.life[2] === 16 && cv.life[3] === 16, cv);
check('the carrier goes once it has fallen behind', cv.goneAt < 4000 && cv.hidden, cv);

/* flying: the ground scrolls, chunks and enemy cards are built, shots score */
const fly = await page.evaluate(() => {
  const f = window.__fv3, s0 = f.info.scroll; f.step(1500); f.keepChunks(8); f.draw();
  return { scrolled: f.info.scroll - s0, score: f.info.score, chunks: f.chunks.size, cards: f.cards.size, warn: f.B.warn.slice() };
});
check('the ground scrolls', fly.scrolled > 400, fly);
check('ground chunks are built round the view', fly.chunks >= 3, fly);
check("the game's enemies are drawn as cards", fly.cards > 0, fly);
check('shots score', fly.score > 0, fly);

/* the planes: 3D models, not cards, each nose along the game's heading (flown on until some are in the air) */
const pl = await page.evaluate(() => {
  const f = window.__fv3, sc = document.createElement('canvas'); sc.width = sc.height = 1024;
  let ents = [], n = 0;
  do { f.step(30); n += 30; f.draw(); ents = f.B.drawAtlas(sc.getContext('2d')).filter(e => e.plane); } while (ents.filter(e => e.air).length < 2 && n < 3000);
  f.draw();
  const out = { n, planes: ents.length, types: [...new Set(ents.map(e => e.type))], models: 0, asCards: 0, worst: 0 };
  for (const e of ents) { if (f.cards.has(e.id)) out.asCards++; const o = f.planes.get(e.id); if (!o) continue; out.models++;
    o.grp.updateMatrixWorld(true); const p0 = o.grp.position, nose = o.grp.localToWorld(p0.clone().set(0, 0, 10)).sub(p0);
    const d = Math.atan2(Math.sin(Math.atan2(nose.z, nose.x) - e.h), Math.cos(Math.atan2(nose.z, nose.x) - e.h)); out.worst = Math.max(out.worst, Math.abs(d)); }
  return out;
});
check('the planes are 3D models, not cards', pl.planes >= 2 && pl.models === pl.planes && pl.asCards === 0, pl);
check("each plane's nose points along the game's heading", pl.models > 0 && pl.worst < 0.01, pl);

/* a plane shot down: as in the game, its wings catch fire (flames at both wingtips once it has burned a while), it spins down and hits
   the ground: a wreck that burns on land, a splash and an oil slick at sea */
const cr = await page.evaluate(() => {
  const f = window.__fv3, sf = document.querySelector('iframe').contentWindow.__sf;
  const e = sf('(() => { const e = world.enemies.find(e => e.type === "fighter" && !e.crash && !e.dead); if (e) { startCrash(e); e.hp = 1e9; } window.__cr = e; return e ? e.__fv : null; })()');
  if (e == null) return { none: true };
  const out = { flames: 0, far: 0, frames: 0, }, add = f.fire.add;
  let lastWater = false, X = 0, WY = 0;
  f.fire.add = function (q) { const o = f.planes.get(e); if (o && sf('window.__cr.crash && !window.__cr.dead')) { const p = o.grp.position, d = Math.hypot(q.x - p.x, q.z - p.z); if (d < 3 + 14 * o.grp.scale.x) out.flames++; else out.far++; } return add.apply(this, arguments); };
  try { for (let i = 0; i < 100 && !sf('window.__cr.dead'); i++) { f.step(1); out.frames++; X = sf('window.__cr.x'); WY = sf('window.__cr.y - world.scroll'); lastWater = f.B.water(X, WY); f.draw(); } }
  finally { f.fire.add = add; }
  f.step(1); f.draw();
  out.dead = sf('!!window.__cr.dead'); out.water = lastWater; const at = f.wrecks.filter(w => Math.hypot(w.x - (X - 224), w.wy - WY) < 6); out.wrecks = at.length; out.oil = at.some(w => w.oil);
  return out;
});
check('a plane shot down burns from its wings and falls', !cr.none && cr.dead && cr.frames >= 80 && cr.flames > cr.frames * 2, cr);
check('it hits the ground: a burning wreck on land, a splash and an oil slick at sea', cr.dead && cr.wrecks === 1 && cr.oil === cr.water, cr);

/* the tanks: a tank and a heavy tank put on the ground in view; 3D hull and turret, each turned as the game turns them; a turret shot off leaves a stub */
const tk = await page.evaluate(() => {
  const f = window.__fv3, sf = document.querySelector('iframe').contentWindow.__sf;
  const ids = sf(`(() => { const c = vfCam(), wy = Math.floor(H * 0.3) - Math.floor(world.scroll), L = [G('tank', c + 70, wy, tankStats({ hd: 2.0, ta: 0.6, v: 0 })), G('htank', c + 150, wy, tankStats({ hd: 1.2, ta: 2.6, v: 0 }))];
    for (const e of L) { e.cd = 99999; world.enemies.push(e); } return L; })()`);
  f.step(1); f.draw();
  const sc = document.createElement('canvas'); sc.width = sc.height = 1024;
  const ents = f.B.drawAtlas(sc.getContext('2d')).filter(e => e.tank), out = { tanks: ents.length, keys: ents.map(e => e.tank), models: 0, asCards: 0, hullErr: 0, turErr: 0 };
  const ang = v => Math.atan2(v.z, v.x), dif = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));
  for (const e of ents) { if (f.cards.has(e.id)) out.asCards++; const o = f.tanks.get(e.id); if (!o) continue; out.models++; o.grp.updateMatrixWorld(true);
    const p0 = o.grp.position.clone(), hn = o.grp.localToWorld(o.grp.position.clone().set(0, 0, 10)).sub(p0);
    const t0 = o.turret.localToWorld(o.turret.position.clone().set(0, 0, 0)), tn = o.turret.localToWorld(o.turret.position.clone().set(0, 0, 10)).sub(t0);
    out.hullErr = Math.max(out.hullErr, dif(ang(hn), e.hdT)); out.turErr = Math.max(out.turErr, dif(ang(tn), e.ta)); }
  ids[0].turDead = true; f.draw(); const o0 = f.tanks.get(ids[0].__fv); out.stub = !!(o0 && o0.stub.visible && !o0.turret.visible);
  const mine = ids.map(e => e.__fv); for (const e of ids) e.dead = true; f.step(1); f.draw(); out.left = mine.filter(id => f.tanks.has(id)).length;
  return out;
});
check('the tanks are 3D models, not cards', tk.tanks >= 2 && tk.models === tk.tanks && tk.asCards === 0, tk);
check("a tank's hull and turret each turn as the game turns them", tk.hullErr < 0.15 && tk.turErr < 0.15, tk);
check('a turret shot off leaves a stub', tk.stub, tk);
check('a tank gone from the game goes from the scene', tk.left === 0, tk);

/* the trains: every car a 3D model, turned as the game turns its art (by PI running up, by e.ang on a curve), the flak gun aimed */
const tr = await page.evaluate(() => {
  const f = window.__fv3, sf = document.querySelector('iframe').contentWindow.__sf;
  const ids = sf(`(() => { const c = vfCam(), wy = y => y - Math.floor(world.scroll), tid = ++world.trainId; world.trainLeft[tid] = 7;
    const L = [G('loco', c + 60, wy(200), { train: tid, hp: 999, hh: 20, v: 0 }), G('loco', c + 100, wy(200), { train: tid, hp: 999, hh: 19, v: 0, diesel: true })];
    ['boxcar', 'flatcar', 'tankcar', 'ammocar'].forEach((k, i) => L.push(G(k, c + 60, wy(164 - i * 30), { train: tid, hp: 999, v: 0, ga: 2.2, ta: 0.7, cd: 99999 })));
    L.push(G('flatcar', c + 160, wy(180), { train: tid, hp: 999, v: 0, up: true, ang: 0.2, ga: -1.0, cd: 99999 }));
    for (const e of L) world.enemies.push(e); return L; })()`);
  f.step(1); f.draw();
  const sc = document.createElement('canvas'); sc.width = sc.height = 1024;
  const ents = f.B.drawAtlas(sc.getContext('2d')).filter(e => e.car), out = { cars: ents.length, keys: [...new Set(ents.map(e => e.car))].sort(), models: 0, asCards: 0, carErr: 0, gunErr: 0, turErr: 0 };
  const ang = v => Math.atan2(v.z, v.x), dif = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b))), dir = o => { o.updateMatrixWorld(true); const p0 = o.localToWorld(new o.position.constructor(0, 0, 0)); return ang(o.localToWorld(new o.position.constructor(0, 0, 10)).sub(p0)); };
  for (const e of ents) { if (f.cards.has(e.id)) out.asCards++; const o = f.trains.get(e.id); if (!o) continue; out.models++;
    out.carErr = Math.max(out.carErr, dif(dir(o.grp), Math.PI / 2 + (e.up ? Math.PI : 0) + e.ang));
    if (o.gun) out.gunErr = Math.max(out.gunErr, dif(dir(o.gun), e.ga));
    if (o.tank) out.turErr = Math.max(out.turErr, dif(dir(o.tank.turret), e.ta)); }
  const mine = ids.map(e => e.__fv); for (const e of ids) e.dead = true; f.step(1); f.draw(); out.left = mine.filter(id => f.trains.has(id)).length;
  return out;
});
check('the trains are 3D models, not cards (every kind of car)', tr.cars >= 7 && tr.models === tr.cars && tr.asCards === 0 && ['ammocar', 'boxcar', 'flatcar', 'loco', 'locoD', 'tankcar'].every(k => tr.keys.includes(k)), tr);
check('each car turns as the game turns its art, the flak gun and the tank car turret to their aim', tr.carErr < 0.01 && tr.gunErr < 0.01 && tr.turErr < 0.01, tr);
check('a train gone from the game goes from the scene', tr.left === 0, tr);

/* the boats: the PT boat, the destroyer and the submarine are 3D models, turned as the game draws them, every gun turned to its aim;
   the submarine under the water when it dives; a boat sunk goes down (it stays while it sinks, then goes from the scene) */
const bt = await page.evaluate(() => {
  const f = window.__fv3, sf = document.querySelector('iframe').contentWindow.__sf;
  const ids = sf(`(() => { const c = vfCam(), wy = y => y - Math.floor(world.scroll);
    const L = [G('pt', c + 50, wy(190), { ta: 1.2, cd: 99999, v: 0, dx: 0 }), G('destroyer', c + 130, wy(180), { hp: 999, maxhp: 999, ta: 0.4, tb: 2.4, cdA: 99999, cdB: 99999, v: 0 }),
      G('sub', c + 210, wy(190), { st: 'up', stT: 99999, ta: -2.0, cd: 99999, mslT: 0 }), G('sub', c + 260, wy(190), { st: 'under', stT: 99999, ta: 1.0, cd: 99999 })];
    for (const e of L) world.enemies.push(e); return L; })()`);
  f.step(1); f.draw();
  const sc = document.createElement('canvas'); sc.width = sc.height = 1024;
  const ents = f.B.drawAtlas(sc.getContext('2d')).filter(e => e.boat), out = { boats: ents.length, keys: [...new Set(ents.map(e => e.boat))].sort(), models: 0, asCards: 0, hullErr: 0, gunErr: 0, guns: 0 };
  const ang = v => Math.atan2(v.z, v.x), dif = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b))), dir = o => { o.updateMatrixWorld(true); const p0 = o.localToWorld(new o.position.constructor(0, 0, 0)); return ang(o.localToWorld(new o.position.constructor(0, 0, 10)).sub(p0)); };
  for (const e of ents) { if (f.cards.has(e.id)) out.asCards++; const o = f.boats.get(e.id); if (!o) continue; out.models++;
    out.hullErr = Math.max(out.hullErr, dif(dir(o.grp), e.bh));
    for (const g of o.guns) { out.guns++; out.gunErr = Math.max(out.gunErr, dif(dir(g.t), g.aim === 'tb' ? e.tb : e.ta)); } }
  const y = e => { const o = f.boats.get(e.__fv); return o ? +o.grp.position.y.toFixed(2) : null; };
  out.subUp = y(ids[2]); out.subUnder = y(ids[3]);
  const d = ids[1]; sf('(() => { const d = world.enemies.find(e => e.type === "destroyer" && e.hp === 999); d.hp = 0; killE(d); })()'); f.step(1); f.draw();
  const od = f.boats.get(d.__fv); out.sinking = !!(od && od.sink);
  f.step(200); f.draw(); out.sunkY = od && od.sink.parts ? Math.max(...od.sink.parts.map(h => h.position.y)) : y(d);
  f.step(150); f.draw(); out.sunkGone = !f.boats.has(d.__fv);
  const mine = ids.map(e => e.__fv); for (const e of ids) e.dead = true; f.step(1); f.draw(); out.left = mine.filter(id => f.boats.has(id)).length;
  return out;
});
check('the boats are 3D models, not cards (the PT boat, the destroyer, the submarine)', bt.boats >= 4 && bt.models === bt.boats && bt.asCards === 0 && ['destroyer', 'pt', 'sub'].every(k => bt.keys.includes(k)), bt);
check('each boat lies as the game draws it, every gun turned to its aim', bt.hullErr < 0.01 && bt.guns >= 5 && bt.gunErr < 0.02, bt) /* (0.02: a hull that heels in its turn tilts its guns with it) */;
check('a submarine under the water when it dives, on it when surfaced', bt.subUnder < -5 && Math.abs(bt.subUp) < 0.5, bt);
check('a boat sunk goes down, then from the scene; the others go when the game drops them', bt.sinking && bt.sunkY < -3 && bt.sunkGone && bt.left === 0, bt);

/* the ground defences: every kind a 3D model from its own art, every gun turned to the game's aim (the AA fort's four each to its own),
   the radar's antenna and the searchlight's lamp turned as the game turns them, the pop-up turret risen when up and hidden when down */
const gd = await page.evaluate(() => {
  const f = window.__fv3, sf = document.querySelector('iframe').contentWindow.__sf;
  const ids = sf(`(() => { const c = vfCam(), wy = y => y - Math.floor(world.scroll), Z = { cd: 1e9, hp: 999 }, A = o => Object.assign(o, Z);
    const L = [G('flak', c + 40, wy(150), A({ ga: 1.0, barrels: 1 })), G('flak', c + 95, wy(150), A({ ga: 2.0, barrels: 2 })), G('bunker', c + 150, wy(150), A({ ga: 1.2 })), G('fortgun', c + 205, wy(150), A({ ga: 2.2 })),
      G('aatower', c + 40, wy(95), A({ gas: [0.5, 1.5, 2.5, 3.0] })), G('sam', c + 95, wy(95), A({ ga: 1.4 })), G('search', c + 150, wy(95), A({ ba: 1.2, ph: 0 })), G('radar', c + 205, wy(95), A({ rot: 0.5 })),
      G('arty', c + 40, wy(40), A({ ga: 1.9 })), G('popup', c + 95, wy(40), A({ st: 'up', stT: 1e9, ga: 1.3 })), G('flak', c + 205, wy(40), A({ ga: 2.6, barrels: 4 }))];
    for (const e of L) world.enemies.push(e); return L; })()`);
  f.step(1); f.draw();
  const sc = document.createElement('canvas'); sc.width = sc.height = 1024;
  const ents = f.B.drawAtlas(sc.getContext('2d')).filter(e => e.def), out = { defs: ents.length, keys: [...new Set(ents.map(e => e.def))].sort(), models: 0, asCards: 0, gunErr: 0, guns: 0, antErr: 1, lampErr: 1 };
  const ang = v => Math.atan2(v.z, v.x), dif = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b))), dir = o => { o.updateMatrixWorld(true); const p0 = o.localToWorld(new o.position.constructor(0, 0, 0)); return ang(o.localToWorld(new o.position.constructor(0, 0, 10)).sub(p0)); };
  for (const e of ents) { if (f.cards.has(e.id)) out.asCards++; const o = f.defs.get(e.id); if (!o) continue; out.models++;
    o.guns.forEach((q, i) => { out.guns++; out.gunErr = Math.max(out.gunErr, dif(dir(q.t), e.def === 'aatower' ? e.gas[i] : e.ga)); });
    if (o.ant) out.antErr = dif(dir(o.ant), e.rot);
    if (o.lamp) { o.lamp.updateMatrixWorld(true); const p0 = o.lamp.localToWorld(new o.lamp.position.constructor(0, 0, 0)), v = o.lamp.localToWorld(new o.lamp.position.constructor(0, 0, 10)).sub(p0); out.lampErr = dif(ang(v), e.ba); out.lampUp = +v.y.toFixed(2); }
    if (o.pop) { out.pops = (out.pops || []).concat(e.st); if (e.st === 'up') out.popY = +o.pop.position.y.toFixed(2); else out.downVis = o.pop.visible; } }
  const pu = ids.find(e => e.type === 'popup'); pu.st = 'down'; pu.stT = 1e9; f.step(1); f.draw(); { const o = f.defs.get(pu.__fv); out.downVis = o ? o.pop.visible : null; }
  const mine = ids.map(e => e.__fv); for (const e of ids) e.dead = true; f.step(1); f.draw(); out.left = mine.filter(id => f.defs.has(id)).length;
  return out;
});
check('the ground defences are 3D models, not cards (every kind)', gd.defs >= 11 && gd.models === gd.defs && gd.asCards === 0 && ['aatower', 'arty', 'bunker', 'flak', 'fortgun', 'popup', 'radar', 'sam', 'search'].every(k => gd.keys.includes(k)), gd);
check("every defence's gun turns to the game's aim (the AA fort's four each its own), the radar and the searchlight too", gd.guns >= 12 && gd.gunErr < 0.01 && gd.antErr < 0.01 && gd.lampErr < 0.01 && gd.lampUp > 0, gd);
check('the pop-up turret is risen when up, hidden in its hatch when down; defences the game drops go from the scene', gd.popY > -2 && gd.downVis === false && gd.left === 0, gd);

/* the road vehicles: each a 3D model, turned to the game's heading, gone with the game's */
const rvt = await page.evaluate(() => {
  const f = window.__fv3, sf = document.querySelector('iframe').contentWindow.__sf;
  const ids = sf(`(() => { const c = vfCam(), wy = y => y - Math.floor(world.scroll), Z = { hp: 999, v: 0, __still: true };
    for (const T of [ENT.truck, ENT.ftruck]) if (!T.__still) { const u = T.update; T.update = function (e) { if (e.__still) return groundPos(e); return u.call(this, e); }; T.__still = true; } /* (parked where they are put: off a route, the game's drive along it does not apply) */
    const L = [['truck', 0.3], ['ftruck', 1.2], ['acar', 2.0], ['staff', 2.9], ['moto', 4.0]].map(([t, hd], k) => G(t, c + 40 + k * 40, wy(90), Object.assign({ hd }, Z)));
    for (const e of L) world.enemies.push(e); return L; })()`);
  f.step(1); f.draw();
  const sc = document.createElement('canvas'); sc.width = sc.height = 1024;
  const ents = f.B.drawAtlas(sc.getContext('2d')).filter(e => e.rv), out = { n: ents.length, keys: ents.map(e => e.rv).sort(), models: 0, asCards: 0, hdErr: 0, wheeled: 0, tall: 0 };
  const dif = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));
  for (const e of ents) { if (f.cards.has(e.id)) out.asCards++; const o = f.rvs.get(e.id); if (!o) continue; out.models++;
    o.grp.updateMatrixWorld(true); const V = o.grp.position.constructor, p0 = o.grp.localToWorld(new V(0, 0, 0)), v = o.grp.localToWorld(new V(0, 0, 10)).sub(p0); out.hdErr = Math.max(out.hdErr, dif(Math.atan2(v.z, v.x), e.hdT));
    const K = f.rvKitFor(e.rv); if (K.tyres) out.wheeled++; K.body.computeBoundingBox(); if (K.body.boundingBox.max.y + K.lift > 4) out.tall++; }
  const mine = ids.map(e => e.__fv); for (const e of ids) e.dead = true; f.step(1); f.draw(); out.left = mine.filter(id => f.rvs.has(id)).length;
  return out;
});
check('the road vehicles are 3D models, not cards (truck, fuel truck, armoured car, staff car, motorcycle)', rvt.n === 5 && rvt.models === 5 && rvt.asCards === 0 && rvt.tall === 5 && rvt.wheeled === 5, rvt);
check("each road vehicle turns to the game's heading; the ones the game drops go from the scene", rvt.hdErr < 0.01 && rvt.left === 0, rvt);
check('the bridge reports no drawing errors', fly.warn.length === 0, fly);

/* the camera: the ship at the world's far left shows its far left, at the far right its far right */
const cam = await page.evaluate(() => {
  const f = window.__fv3, out = {};
  f.B.nudge(-999, 0); f.step(90); out.left = f.info.cam;
  f.B.nudge(999, 0); f.step(90); out.right = f.info.cam;
  f.B.nudge(224 - f.info.p.x, 0); f.step(90); out.mid = f.info.cam; out.x = f.info.p.x;
  return out;
});
check('the camera reaches the far left', cam.left < 12, cam);
check('the camera reaches the far right', cam.right > 212, cam);
check('the camera centres on a centred ship', Math.abs(cam.mid - 112) < 24, cam);

/* the ship: the standard Feuervogel, a model of its own (its size: with the other models, below), banking in a turn */
const sh = await page.evaluate(() => {
  const f = window.__fv3, body = f.ship && f.ship.userData.body, mesh = body && body.children[0], out = { tris: mesh ? mesh.geometry.attributes.position.count / 3 : 0, flames: f.ship.userData.flames.length };
  f.draw(); for (let i = 0; i < 20; i++) { f.B.nudge(-2, 0); f.step(1); f.draw(); } out.roll = body.rotation.z; f.B.nudge(120, 0); f.step(2);
  return out;
});
check('the ship is the Feuervogel built by hand, its two engines burning', sh.tris > 1000 && sh.flames === 2, sh);
check('the ship banks in a turn', Math.abs(sh.roll) > 0.2, sh);
/* it moves its wings (models-jaeger.js: pose): right of the screen is side 1, a feather's rotation.y times its side is how far it is spread; its embers glow up while it fires */
const wings = await page.evaluate(() => {
  const f = window.__fv3, U = f.ship.userData, M = U.moving, outer = s => M.find(m => m.userData.side === s && m.userData.i === 3), front = s => M.find(m => m.userData.side === s && m.userData.i === undefined), read = () => ({ L: +(outer(-1).rotation.y * -1).toFixed(3), R: +outer(1).rotation.y.toFixed(3), fL: +front(-1).rotation.x.toFixed(3), fR: +front(1).rotation.x.toFixed(3), glow: +U.body.children[0].material.emissiveIntensity.toFixed(2) });
  const go = (dx, dy, n = 25) => { for (let i = 0; i < n; i++) { f.B.nudge(dx, dy); f.step(1); f.draw(); } return read(); }, out = { n: M.length };
  go(0, 0, 40); f.B.nudge(0, 100); go(0, 0, 60); out.rest = read(); out.fires = f.info.p.fires; out.ahead = go(0, -3); go(0, 0, 40); out.back = go(0, 3); f.B.nudge(-90, 0); go(0, 0, 60); out.right = go(3, 0); return out;
});
check('its feathers fold when it dashes ahead and spread when it falls back', wings.n === 10 && Math.abs(wings.rest.L) < 0.03 && wings.ahead.L < -0.05 && wings.ahead.R < -0.05 && wings.back.L > 0.08 && wings.back.R > 0.08, wings);
check('in a turn to the right the right wing folds, the left one spreads, and the front wings tilt against each other', wings.right.R < -0.04 && wings.right.L > 0.06 && wings.right.fR < -0.2 && wings.right.fL > 0.2, wings);
check('its embers glow up while it fires', wings.fires === true && wings.rest.glow > 1.4, wings);

/* level 1's sea (water.js): on, knowing the shore, calm before the boss, a ring where something falls in; the menu's painted sea and back; a night version */
const sea = await page.evaluate(() => {
  const f = window.__fv3, out = { north: !!f.sea.on, wind: f.sea.wind }, W = 225, d = f.shoreField.image.data, R = f.shoreField.image.height; let wet = 0, dry = 0, bad = 0;
  for (const [p, c] of f.chunks) { const r0 = ((-p * 32) % R + R) % R; for (let j = 2; j < 30; j += 3) for (let i = 2; i < W - 2; i += 3) { const v = d[((r0 + j) * W + i) * 2]; if (v > 8) { wet++; if (c.h[j * W + i] > 0.5) bad++; } else if (!v) dry++; } }
  Object.assign(out, { wet, dry, bad });
  const n0 = f.sea.rings.length ? f.sea.rings[0].gf : -1; document.querySelector('iframe').contentWindow.__sf('splash(100, 100, 8)'); f.step(1); f.draw(); out.ring = f.sea.rings[0].gf > n0 && f.sea.on.mat.uniforms.uRip.value[0].z >= 0;
  f.opt.water = 'painted'; f.makeWater(false); f.draw(); out.painted = !f.sea.on; f.opt.water = 'north'; f.makeWater(true); f.draw(); out.night = f.sea.on.mat.uniforms.uNight.value; f.makeWater(false); f.draw(); out.back = !!f.sea.on;
  return out;
});
check('level 1 has the northern sea, a light breeze over it', sea.north && sea.wind === 0, sea);
check('the sea knows the shore: land, water, and no water distance on high ground', sea.wet > 100 && sea.dry > 100 && sea.bad <= (sea.wet + sea.dry) * 0.005, sea);
check('a splash makes a ring on it', sea.ring, sea);
check('the painted sea can be chosen, and the northern one again, also at night', sea.painted && sea.night === 1 && sea.back, sea);

/* the quality: AUTO steps down while the frames come too slowly, stops where they come in time, and takes its steps back when they all gain nothing at 30 a second (a phone's low power mode) */
const ql = await page.evaluate(() => {
  const f = window.__fv3, c = f.renderer.domElement, run = (ms, n) => { for (let i = 0; i < n; i++) f.autoQuality(ms / 1000); return f.quality; }, out = { w0: c.width };
  f.opt.quality = 'auto'; f.setQuality(0); out.fast = run(16.7, 300); out.slow = run(60, 70); run(60, 400); out.floor = f.quality; f.draw(); out.lowW = f.sea.on.rt.width;
  f.setQuality(0); f.sea.on && f.draw(); run(33.3, 80); out.lpm1 = f.quality; run(33.3, 500); out.lpm = f.quality; f.opt.quality = 'high'; out.fixed = run(60, 300); f.setQuality(0); f.draw(); out.seaW = f.sea.on.rt.width; out.w = c.width;
  const beds = [...f.chunks.values()].map(q => [q.ter.geometry.drawRange.count, q.ter.geometry.index.count]); out.skipped = beds.reduce((s, b) => s + 1 - Math.min(1, b[0] / b[1]), 0); return out;
});
check('the quality steps down for a slow device only, and not for the low power mode', ql.fast === 0 && ql.slow === 1 && ql.floor === 3 && ql.lpm1 === 1 && ql.lpm === 0 && ql.fixed === 0 && ql.w === ql.w0 && ql.lowW < ql.seaW, ql);
check('the sea bed under the sea is not drawn', ql.skipped > 0.5, ql);

/* smooth play: the game's steps on a clock of whole milliseconds (Safari's), and nothing built in play that the loading screen can build */
const sm = await page.evaluate(() => {
  const f = window.__fv3, run = (hz, n) => { const o = {}; let last = 0, all = 0; for (let i = 1; i <= n; i++) { const t = Math.round(i * 1000 / hz + (i % 3) * 0.3), k = f.stepsFor((t - last) / 1000); last = t; if (i > 9) { o[k] = (o[k] || 0) + 1; all += k; } } return { o, rate: all / (n - 9) * hz }; };
  const out = { hz60: run(60, 1200), hz120: run(120, 2400), hz30: run(30, 600) };
  f.rec.start(); let now = 0; for (let i = 0; i < 160; i++) { f.rec.begin(now += i === 90 ? 80 : 16); f.step(2); f.rec.mark('game'); f.groundWork(); f.rec.mark('ground'); if (i % 8 === 0) f.draw(); f.rec.end(); }
  out.models = f.rec.frames.flatMap(q => q.notes).filter(s => /^model/.test(s)); out.text = f.rec.stop(); out.kit = f.kits('plane', 'pfeil') && f.kits('plane', 'pfeilL') && f.kits('def', 'flak');
  const sc = f.info.scroll; out.holes = 0; for (let y = 0; y < f.view.H; y += 32) if (!f.chunks.has(-Math.floor((y - sc) / 64))) out.holes++;
  return out;
});
check('one step of the game a frame at 60 a second, on a clock of whole milliseconds; as many a second at 120 and 30', Object.keys(sm.hz60.o).join() === '1' && ['hz120', 'hz30'].every(k => Math.abs(sm[k].rate - 60) < 0.7), sm);
check('no model is built in play, and the ground is there in time', sm.models.length === 0 && sm.kit && sm.holes === 0, sm);
check('the lag recorder reports the frames and the late one', /160 frames|159 frames/.test(sm.text) && /late frames: 1 /.test(sm.text) && /worst frames/.test(sm.text), sm);

/* the overlay (shots, bullets, pickups, the game's own drawing) must stay clear elsewhere: a full-screen pass of the game drawn into it would cover the 3D picture */
const ovr = await page.evaluate(() => {
  const f = window.__fv3, c = document.createElement('canvas'); c.width = 448; c.height = 512; const x = c.getContext('2d', { willReadFrequently: true }), out = { most: 0, any: 0 };
  for (let i = 0; i < 25; i++) { f.step(20); document.querySelector('iframe').contentWindow.__sf('boom(200, 200, 40)'); f.step(3); x.clearRect(0, 0, 448, 512); f.B.drawOverlay(x, 0, 0); const d = x.getImageData(0, 0, 448, 512).data; let n = 0; for (let k = 3; k < d.length; k += 4) if (d[k] > 8) n++; out.most = Math.max(out.most, n / (448 * 512)); out.any += n; }
  return out;
});
check("the overlay leaves the 3D picture clear (no full-screen pass of the game's in it)", ovr.any > 0 && ovr.most < 0.08, ovr);

/* the atlas: only the slots in use and changed are sent to the graphics chip, and what is there is what the game drew */
const at = await page.evaluate(() => {
  const f = window.__fv3, gl = f.renderer.getContext(), ts = gl.texSubImage2D, out = { full: 0, small: 0, worn: 0, bad: 0, seen: 0 };
  gl.texSubImage2D = function (...a) { const q = a[a.length - 1]; if (q && q.width === 1024 && q.height === 1024) out.full++; else if (a.length === 9 && (a[4] === 64 || a[4] === 128)) out.small++; return ts.apply(this, a); };
  for (let i = 0; i < 400 && out.worn < 40; i++) { f.step(8); f.groundWork(); f.draw(); if (f.cards.size) out.worn++; }
  delete gl.texSubImage2D;
  const T = f.renderer.properties.get(f.atlasTex).__webglTexture, fb = gl.createFramebuffer(), old = gl.getParameter(gl.READ_FRAMEBUFFER_BINDING); gl.bindFramebuffer(gl.READ_FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.READ_FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, T, 0);
  for (const c of f.cards.values()) {
    const s = c.s, a = new Uint8Array(s * s * 4); gl.readPixels(c.sx, 1024 - c.sy - s, s, s, gl.RGBA, gl.UNSIGNED_BYTE, a); const b = f.actx.getImageData(c.sx, c.sy, s, s).data;
    for (let y = 0; y < s; y++) for (let x = 0; x < s; x++) { const i = (y * s + x) * 4, j = ((s - 1 - y) * s + x) * 4; if (b[i + 3] > 200) out.seen++; if (Math.abs(a[j + 3] - b[i + 3]) > 2 || (b[i + 3] > 200 && Math.abs(a[j] - b[i]) > 2)) out.bad++; }
  }
  gl.bindFramebuffer(gl.READ_FRAMEBUFFER, old); gl.deleteFramebuffer(fb); return out;
});
check('only the changed slots of the atlas are sent, and they are right', at.full === 0 && at.small > 0 && at.worn >= 40 && at.seen > 50 && at.bad === 0, at);

/* the Nova */
const nv = await page.evaluate(() => { const f = window.__fv3, b0 = f.info.bombs; f.B.bomb(); f.step(2); return { b0, b1: f.info.bombs }; });
check('the Nova uses a bomb', nv.b1 === nv.b0 - 1, nv);

/* a death costs a life (god mode off) */
const hit = await page.evaluate(() => {
  const f = window.__fv3; f.opt.god = false; f.step(1);
  const fr = document.querySelector('iframe'), l0 = f.info.lives;
  fr.contentWindow.__sf('player.inv = 0; die("test")'); f.step(240);
  const l1 = f.info.lives; f.opt.god = true; f.step(1); return { l0, l1 };
});
check('a death costs a life', hit.l1 === hit.l0 - 1, hit);

/* the frame loop draws */
await page.evaluate(() => { window.__fv3.opt.paused = false; });
await page.waitForTimeout(1500);
const drawn = await page.evaluate(() => ({ fps: document.getElementById('fps').textContent, calls: window.__fv3.renderer.info.render.calls }));
check('the frame loop draws the scene', /FPS/.test(drawn.fps) && drawn.calls > 5, drawn);
await page.evaluate(() => { window.__fv3.opt.paused = true; });

/* level 1's boss: the Iron Leviathan, with a 3D hull */
const boss = await page.evaluate(() => {
  const f = window.__fv3; let n = 0;
  while (!f.info.boss && n < 14000) { f.step(100); n += 100; }
  f.step(60); f.draw();
  return { at: n, boss: f.info.boss, boss3: !!f.boss3, level: f.info.level };
});
check("level 1's boss arrives", boss.boss && boss.level === 1, boss);
check('the Iron Leviathan gets its 3D hull', boss.boss3, boss);
const wind = await page.evaluate(() => { const f = window.__fv3, w0 = f.sea.wind; f.step(300); f.draw(); const w1 = f.sea.wind; f.step(320); f.draw(); return { w0, w1, w2: f.sea.wind, u: f.sea.on.mat.uniforms.uWind.value }; });
check('the wind rises for the Iron Leviathan', wind.w0 < 0.2 && wind.w1 > 0.4 && wind.w1 < 0.7 && wind.w2 === 1 && wind.u === 1, wind);

/* its "Hard to port" turn: the 3D hull turns with the game's heading */
const turn = await page.evaluate(() => {
  const f = window.__fv3, sf = document.querySelector('iframe').contentWindow.__sf;
  const glow = open => { sf(`(() => { const c = flagship().parts.find(q => q.k === 'core'); c.armored = ${!open}; c.hit = 0; })()`); /* (hit: a shot that has just landed flashes it white) */ let m = 0; for (let k = 0; k < 40; k++) { f.info.gf += 1; f.draw(); m = Math.max(m, f.boss3.core.material.color.r); } return +m.toFixed(2); };
  const petals = f.boss3.open, shut = glow(false), petals0 = f.boss3.open, open = glow(true); for (let k = 0; k < 80; k++) f.draw(); const petals1 = f.boss3.open;
  sf("(() => { const b = flagship(); if (b) { const c = b.parts.find(q => q.k === 'core'); c.hp = Math.min(c.hp, c.maxhp * 0.6); } })()");
  let t = 0;
  for (let i = 0; i < 3000; i++) { const b = sf('flagship()'); if (!b) break; if (b.ram) t = b.ram.t; if (t >= 230) break; b.parts.forEach(q => { if (q.k === 'core') q.hp = Math.max(q.hp, q.maxhp * 0.5); }); f.step(1); }
  f.draw(); const b = sf('flagship()'), hd = b ? b.hd || 0 : 0;
  return { t, hd, rotY: f.boss3 ? f.boss3.grp.rotation.y : null, shut, open, petals, petals0, petals1 };
});
check('the Leviathan comes about ("Hard to port")', turn.t >= 230 && Math.abs(turn.hd) > 0.5, turn);
check('its 3D hull turns with it', turn.rotY !== null && Math.abs(turn.rotY + turn.hd) < 0.01, turn);
check('its reactor lies open once the turrets are gone, and glows brighter', turn.shut > 0 && turn.open > turn.shut * 2, turn);
check('its petals of armour are shut over the reactor while the turrets live, and open once they are gone', turn.petals === 0 && turn.petals0 === 0 && turn.petals1 === 1, turn);

/* its guns: the carrier's 3D mounts (four main turrets, four AA guns), each turned to the game's aim through the turn, none left in the
   deck art; its deck raised amidships (the deckhouse, the bridge, the funnel) */
const lg = await page.evaluate(() => {
  const f = window.__fv3, o = f.boss3; if (!o) return null;
  const e = o.e, V = o.grp.position.constructor, out = { guns: o.guns.length, main: (e.bp || []).filter(p => p.k === 'main').length, err: 0, live: 0 };
  o.grp.updateMatrixWorld(true);
  (e.bp || []).forEach((p, i) => { const g = o.guns[i]; if (p.dead || !g) return; out.live++; const p0 = g.m.yaw.localToWorld(new V(0, 0, 0)), v = g.m.yaw.localToWorld(new V(10, 0, 0)).sub(p0), a = Math.atan2(v.z, v.x);
    out.err = Math.max(out.err, Math.abs(Math.atan2(Math.sin(a - p.a), Math.cos(a - p.a)))); });
  const deck = o.grp.children[1]; deck.geometry.computeBoundingBox(); out.top = +deck.geometry.boundingBox.max.y.toFixed(1);
  return out;
});
check("the Leviathan's guns are the carrier's 3D mounts (4 turrets, 4 AA), each turned to the game's aim", lg && lg.guns === 8 && lg.main === 4 && lg.live > 0 && lg.err < 0.01, lg);
/* no gun of it can touch anything, whichever way it points: turned all the way round, a gun fills a round space, so wide at each height (env); no other
   part of the ship and no other gun's space may reach into it (the gun's own ring, tub or barbette below it does not count) */
const clip = await page.evaluate(() => {
  const o = window.__fv3.boss3, V = o.grp.position.constructor, H = 0.25, out = { bad: [], tight: 99 }, inv = o.grp.matrixWorld.clone().invert(), a = new V(), b = new V(), c = new V(), q = new V();
  const each = (mesh, M, f, ink) => { const p = mesh.geometry.attributes.position, C = mesh.geometry.attributes.color; for (let i = 0; i < p.count; i += 3) { if (ink && C.getX(i) + C.getY(i) + C.getZ(i) < 0.03) continue; /* (ink: without the outline's shell, which is only seen from its far side) */ a.fromBufferAttribute(p, i).applyMatrix4(M); b.fromBufferAttribute(p, i + 1).applyMatrix4(M); c.fromBufferAttribute(p, i + 2).applyMatrix4(M); const n = Math.min(60, Math.ceil(Math.max(a.distanceTo(b), b.distanceTo(c), c.distanceTo(a)) / 0.5)) || 1; for (let u = 0; u <= n; u++) for (let v = 0; u + v <= n; v++) f(q.set(0, 0, 0).addScaledVector(a, u / n).addScaledVector(b, v / n).addScaledVector(c, 1 - (u + v) / n)); } };
  o.grp.updateMatrixWorld(true);
  const G = o.guns.map((g, i) => { const e = o.e.bp[i], env = new Map(); let low = 99; g.m.yaw.traverse(m => { if (m.isMesh) each(m, inv.clone().multiply(m.matrixWorld), p => { const k = Math.floor(p.y / H), r = Math.hypot(p.x - e.x, p.z - e.y); low = Math.min(low, p.y); if (r > (env.get(k) || 0)) env.set(k, r); }, true); }); return { x: e.x, z: e.y, k: e.k, env, low, reach: Math.max(...env.values()) }; });
  const hit = (n, d) => { out.tight = Math.min(out.tight, d); if (d < 0.4) out.bad.push(n + ' ' + d.toFixed(2)); };
  const wall = G.map(() => [99, null]), test = (p, main) => G.forEach((g, i) => { if (main === false && g.k === 'main') return; const d = Math.hypot(p.x - g.x, p.z - g.z); if (d > g.reach || d < (g.k === 'main' ? 10 : 8)) return; const r = g.env.get(Math.floor(p.y / H)); if (r !== undefined && d - r < wall[i][0]) wall[i] = [d - r, [p.x, p.y, p.z].map(v => +v.toFixed(1))]; });
  for (const m of o.grp.children.slice(0, 2)) each(m, inv.clone().multiply(m.matrixWorld), p => test(p), true);
  /* the petals: shut while a main turret lives, open only once all four are gone, so open they concern the small guns alone */
  const im = o.petals, t = im.matrixWorld.clone(), f3 = window.__fv3, sf = document.querySelector('iframe').contentWindow.__sf, arm = v => sf(`flagship().parts.find(q => q.k === 'core').armored = ${v}`), was = arm('flagship().parts.find(q => q.k === "core").armored'); out.petals = [];
  for (const shut of [true, false]) { arm(shut); o.open = -1; f3.draw(); out.petals.push(o.open); for (let i = 0; i < im.count; i++) { im.getMatrixAt(i, t); each(im, t.clone(), p => test(p, shut), true); } }
  arm(was); o.open = -1; f3.draw();
  G.forEach((g, i) => { if (wall[i][1]) hit(g.k + ' at ' + g.x + ',' + g.z + ' against ' + wall[i][1], wall[i][0]); for (let j = i + 1; j < G.length; j++) { const h = G[j], D = Math.hypot(h.x - g.x, h.z - g.z); for (const [k, r] of g.env) if (h.env.has(k)) hit(g.k + ' ' + g.z + ' and ' + h.k + ' ' + h.z + ' at height ' + k * H, D - r - h.env.get(k)); } });
  out.bad = [...new Set(out.bad)].slice(0, 12); out.tight = +out.tight.toFixed(2); out.reach = G.map(g => +g.reach.toFixed(1)); return out;
});
check('its guns can turn all the way round and touch neither each other nor the ship', clip.bad.length === 0 && clip.petals.join() === '0,1', clip);
check('its deck is raised amidships (deckhouse, bridge, funnel)', lg && lg.top > 20, lg);

/* level 3 is the night level */
await page.evaluate(() => window.__fv3.startLevel(3));
await ready(3);
const l3 = await page.evaluate(() => { const f = window.__fv3; f.opt.paused = true; f.step(600); f.keepChunks(8); f.draw(); return { level: f.info.level, night: f.info.night, chunks: f.chunks.size, warn: f.B.warn.slice() }; });
check('level 3 is a night level', l3.level === 3 && l3.night === true, l3);
check('level 3 builds its ground', l3.chunks >= 3, l3);

/* back to level 1: the carrier is there again (the scene is cleared between levels; the model is kept) */
await page.evaluate(() => window.__fv3.startLevel(1));
await ready(1);
const again = await page.evaluate(() => { const f = window.__fv3; f.opt.paused = true; f.step(20); f.draw(); const m = f.carrier3; return { night: f.info.night, C: !!f.B.carrier(), vis: !!(m && m.grp.visible), inScene: !!(m && m.grp.parent), guns: f.cvGuns.size }; });
check('level 1 after the night level is by day again', again.night === false, again);
check('level 1 again starts on the carrier', again.C && again.vis && again.inScene && again.guns >= 4, again);

/* level 1's trees: the game's own, no wood grown over its meadows, and no tall crown by a road where the tanks drive (low bushes may stand there) */
await page.goto(BASE + 'demos/threejs/?level=1&god=1&sound=0'); /* (loaded afresh: the level in its day look) */
await ready(1);
await page.evaluate(() => { window.__fv3.opt.paused = true; });
const trees = await page.evaluate(() => {
  const f = window.__fv3; while (f.info.scroll < 2818) f.step(20); f.keepChunks(12);
  const out = { trees: 0, listed: 0, bushes: 0, hedges: 0, near: 0, tallBushes: 0, chunks: 0 };
  for (const [p, rec] of f.chunks) {
    const ci = f.B.chunkInfo(p), c = f.B.chunk(p); if (!ci || ci.plan || !c || !c.trees) continue; out.chunks++;
    out.listed += c.trees.filter(t => t.y >= -p * 64 && t.y < -p * 64 + 64).length;
    if (rec.trees) for (const m of rec.trees.children) for (const t of m.userData.trees) {
      if (t.hedge) { out.hedges++; if (t.r > 2.6) out.tallBushes++; continue; }
      out.trees++; const l = f.B.lines(t.y), d = Math.abs(t.x - l.road) - l.half;
      if (t.bush) { out.bushes++; if (t.r > 2.2) out.tallBushes++; } else if (d - t.r < 8) out.near++;
    }
  }
  return out;
});
check("level 1's trees are the game's own, none grown on its meadows", trees.chunks >= 4 && trees.trees > 50 && trees.trees <= trees.listed, trees);
check('no tall tree stands by a road, only low bushes', trees.near === 0 && trees.bushes > 0 && trees.tallBushes === 0, trees);

/* level 1's countryside (land.js): hedges, streams without surf, what tanks and blasts leave, dust, and all of it cleared for a new level */
check('hedges stand along the fields, low', trees.hedges > 100, trees);
const ld = await page.evaluate(() => {
  const f = window.__fv3, sf = document.querySelector('iframe').contentWindow.__sf, out = { stream: 0, surf: 0, deco: 0 }, d = f.shoreField.image.data, R = f.shoreField.image.height; while (f.info.scroll < 3322) f.step(20); f.keepChunks(12); /* (where a stream crosses the farmland) */
  const plants = () => [...f.chunks.values()].flatMap(r => r.trees ? r.trees.children : []).flatMap(m => m.userData.trees.map((t, i) => ({ t, m, i })));
  for (const [p, r] of f.chunks) { if (r.deco) out.deco++; const r0 = ((-p * 32) % R + R) % R; for (let j = 0; j < 32; j++) for (let i = 0; i < 225; i++) { const o = ((r0 + j) * 225 + i) * 2; if (d[o] > 4) out[d[o + 1] ? 'stream' : 'surf']++; } }
  const T = plants().filter(q => !q.t.bush), a = T[0], up = q => { const e = q.m.instanceMatrix.array; return e[q.i * 16 + 5] / Math.hypot(e[q.i * 16 + 4], e[q.i * 16 + 5], e[q.i * 16 + 6]); };
  out.up0 = up(a); f.land.roll({ x: a.t.x, wy: a.t.y - 1, hdT: 0 }, false); out.byCar = !!a.t.down; f.land.roll({ x: a.t.x, wy: a.t.y - 1, hdT: 0 }, true); out.byTank = !!a.t.down; f.step(40); out.up1 = up(a); out.still = f.land.falling.length;
  const b = T.find(q => !q.t.down && !q.t.gone), n0 = f.land.marks; sf('worldDamage(' + b.t.x + ',' + b.t.y + ',14)'); f.step(1); out.burnt = !!b.t.gone; out.stumps = f.land.marks.stumps - n0.stumps; out.craters = f.land.marks.craters - n0.craters;
  const h = [...f.chunks.values()].filter(r => r.bld && r.bld.userData.list.length).map(r => [r, r.bld.userData.list[0]])[0]; if (h) { sf('worldDamage(' + (h[1].x0 + h[1].w / 2) + ',' + (h[1].wy0 + h[1].h / 2) + ',10)'); f.step(1); out.ruin = !!h[0].ruin; out.smokes = f.land.smokes.length; }
  for (let i = 0; i < 400; i++) f.land.burn(a.t.x, a.t.y, 14); f.draw(); out.warn = f.B.warn.slice();
  return out;
});
check('the inland water is streams, no surf on them', ld.stream > 100 && ld.surf === 0, ld);
check('the older farmland has its stooks, fences and poles', ld.deco >= 3, ld);
check('a tank fells the tree it drives over, a car does not', ld.up0 > 0.99 && !ld.byCar && ld.byTank && ld.up1 < 0.4 && ld.still === 0, ld);
check('a blast leaves a stump and a crater, a fallen house a smoking ruin', ld.burnt && ld.stumps >= 1 && ld.craters >= 1 && ld.ruin && ld.smokes >= 1, ld);
check('the countryside reports no errors', ld.warn.length === 0, ld);

/* the showroom (?showroom): every model so far, built from the game's own art, one at a time on the turntable */
await page.goto(BASE + 'demos/threejs/?showroom&item=carrier');
await page.waitForFunction(() => window.__fv3room && window.__fv3room.ready, null, { timeout: 180000 });
const room = await page.evaluate(async () => {
  const R = window.__fv3room, out = [];
  for (let i = 0; i < R.ITEMS.length; i++) {
    R.show(i); const m = R.model; let meshes = 0; if (m) m.obj.traverse(o => { if (o.isMesh) meshes++; });
    out.push({ key: R.ITEMS[i].key, ok: !!m, meshes, r: m ? Math.round(m.r) : 0, inScene: !!(m && m.obj.parent) });
  }
  R.show(0); await new Promise(res => requestAnimationFrame(() => requestAnimationFrame(res)));
  return { items: out, calls: R.renderer.info.render.calls, loading: document.getElementById('loading').style.display, warn: window.__fv3.B.warn.slice() };
});
const roomKeys = ['feuervogel', 'ship-blade', 'ship-sprite', 'ship-feather', 'ship-panzer', 'ship-jet', 'ship-ember', 'ship-falcon', 'ship-eagle', 'ship-phoenix', 'ship-swallow', 'ship-hawk', 'ship-shrike', 'ship-jetbird', 'ship-birdjet', 'ship-firehawk', 'ship-urvogel', 'ship-glut', 'ship-kriegsvogel', 'ship-sturm', 'ship-jaeger', 'ship-nachtjet', 'fighter', 'fighterL', 'pfeil', 'pfeilL', 'heavy', 'bomber', 'sower', 'tank', 'htank', 'drillG', 'drillS', 'buechseD', 'buechseN', 'loco', 'locoD', 'boxcar', 'ammocar', 'flatcar', 'tankcar', 'truck', 'ftruck', 'acar', 'staff', 'moto', 'pt', 'destroyer', 'sub', 'flak1', 'flak2', 'flak4', 'flakZ', 'bunker', 'aatower', 'fortgun', 'sam', 'arty', 'popup', 'search', 'radar', 'flak', 'carrier', 'leviathan'];
/* the models built by hand (models.js): as large as the sprites they replace (so what is hit is what is seen), nose and gun forward, sound geometry */
const hm = await page.evaluate(async () => {
  const f = window.__fv3, B = f.B, out = {}, art = s => { const d = s.c.getContext('2d').getImageData(0, 0, s.w, s.h).data; let l = s.w, r = -1, t = s.h, b = -1; for (let j = 0; j < s.h; j++) for (let i = 0; i < s.w; i++) if (d[(j * s.w + i) * 4 + 3] >= 128) { l = Math.min(l, i); r = Math.max(r, i); t = Math.min(t, j); b = Math.max(b, j); } return [r - l + 1, b - t + 1]; };
  const T = B.tankSprites('tank'), L = { fighter: [f.planeKitFor('fighter'), B.planeSprite('fighter')], tank: [f.tankKitFor('tank'), T.h0], truck: [f.rvKitFor('truck'), B.rvSprite('truck')], pt: [f.boatKitFor('pt'), B.boatSprites('pt').hull], destroyer: [f.boatKitFor('destroyer'), B.boatSprites('destroyer').hull] };
  for (const k of ['fighterL', 'pfeil', 'pfeilL', 'heavy', 'bomber', 'sower']) L[k] = [f.planeKitFor(k), B.planeSprite(k)];
  for (const k of ['htank', 'drillG', 'drillS', 'buechseD', 'buechseN']) L[k] = [f.tankKitFor(k), B.tankSprites(k).h0];
  for (const k of ['ftruck', 'acar', 'staff', 'moto']) L[k] = [f.rvKitFor(k), B.rvSprite(k)];
  for (const k of ['loco', 'locoD', 'boxcar', 'ammocar', 'flatcar']) L[k] = [f.trainKitFor(k), B.trainSprite(k)];
  for (const k of ['flak', 'flak2', 'flak4', 'flakZ', 'bunker', 'aatower', 'fortgun', 'arty']) L[k] = [{ geo: f.defKitFor(k).base }, B.defSprites(k).base];
  const ships = await import(new URL('models-ship.js', location.href).href); for (const k of Object.keys(ships.FORMS)) if (k !== 'sprite' && k !== ships.STANDARD) L['ship-' + k] = [ships.FORMS[k].make(), B.shipSprite()];
  L.feuervogel = [ships.FORMS[ships.STANDARD].make(), B.shipSprite()];
  for (const k in L) { const [K, s] = L[k], a = art(s), gs = [K.geo, K.hull, K.hullMat && K.hullMat.length ? K.wheels : null, K.body, K.tyres, K.sup, K.fit, K.tur, K.gun, ...(K.moving || []).map(m => m.geo.clone().translate(...m.at))].filter(g => g && g.attributes), lo = [9e9, 9e9], hi = [-9e9, -9e9]; let bad = 0, tris = 0;
    for (const g of gs) { tris += g.attributes.position.count / 3; for (const n of ['position', 'normal']) for (const v of g.attributes[n].array) if (!isFinite(v)) bad++; if (g === K.tur || g === K.gun) continue; g.computeBoundingBox(); const q = g.boundingBox; lo[0] = Math.min(lo[0], q.min.x); hi[0] = Math.max(hi[0], q.max.x); lo[1] = Math.min(lo[1], q.min.z); hi[1] = Math.max(hi[1], q.max.z); }
    out[k] = { w: +(hi[0] - lo[0]).toFixed(1), l: +(hi[1] - lo[1]).toFixed(1), art: a, bad, tris }; }
  return out;
});
check('the models built by hand (the Feuervogel, every plane, tank, road vehicle and train, the boats, the defences) are as large as the art they replace, and sound', Object.keys(hm).length === 54 && Object.values(hm).every(o => o.bad === 0 && o.tris > 500 && Math.abs(o.w - o.art[0]) <= 2.6 && Math.abs(o.l - o.art[1]) <= 3.5), hm);

const tkp = await page.evaluate(() => ['tank', 'htank', 'drillG', 'buechseD'].map(k => { const K = window.__fv3.tankKitFor(k); return { k, len: K.len, deck: +K.deck.toFixed(2), guns: K.guns.length, r: K.guns.map(g => +g.r.toFixed(2)) }; }));
check('the tanks stand at real proportions (deck at 0.3 of the hull length)', tkp.every(q => q.deck >= q.len * 0.28), tkp);
check('their guns are barrels of their own (the Drilling has three, none thicker than the art)', tkp.find(q => q.k === 'drillG').guns === 3 && tkp.every(q => q.guns >= 1 && Math.max(...q.r) < 2), tkp);
check('the showroom has every model so far', roomKeys.every(k => room.items.some(q => q.key === k)), room.items.map(q => q.key));
check('the showroom builds each of them', room.items.every(q => q.ok && q.inScene && q.meshes > 0), room.items.filter(q => !(q.ok && q.inScene && q.meshes > 0)));
check("the showroom's carrier and Leviathan are full size, the others in their own pixels", room.items.find(q => q.key === 'carrier').r > 150 && room.items.find(q => q.key === 'leviathan').r > 100 && room.items.find(q => q.key === 'fighter').r < 40, room.items.map(q => q.key + ' ' + q.r));
check('the showroom draws, without bridge warnings', room.calls > 0 && room.loading === 'none' && room.warn.length === 0, { calls: room.calls, warn: room.warn });

check('no page errors', errors.length === 0, errors.slice(0, 5));

await browser.close();
console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
