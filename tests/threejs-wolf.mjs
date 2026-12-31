/* The Three.js demo (demos/threejs/), level 5's boss: the Winter Wolf as a 3D model (models-wolf.js). The fight is the game's own.
   Plays level 5 up to the boss and checks: each car of its two trains stands and turns where the game has it, as wide and long as its art; its guns stand and point where the game has them and can
   turn without touching anything, the head thrown back or not; its wheels turn with the way it makes; it howls and its rockets leave the rack one by one; it spits fire as its core fires; shot off,
   a gun leaves a stub; a beaten train stays as a burnt wreck, both leave with the ground; snow does not glow.
   Serve the folder (python3 -m http.server), then: node tests/threejs-wolf.mjs [--verbose] */
import { chromium } from 'playwright';
import { clipOf, heightOf } from './threejs-clip.mjs';

const BASE = (process.env.STARFALL_URL || 'http://localhost:8000/').replace(/\/?$/, '/'), VERBOSE = process.argv.includes('--verbose');
let pass = 0, fail = 0;
const t0 = Date.now(), check = (name, ok, info) => { if (VERBOSE) console.log(((Date.now() - t0) / 1000).toFixed(0) + ' s'); if (ok) { pass++; if (VERBOSE) console.log('ok   ' + name + '  ' + JSON.stringify(info)); } else { fail++; console.log('FAIL ' + name + '  ' + JSON.stringify(info)); } };
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), page = await browser.newPage({ viewport: { width: 300, height: 480 } }), errors = [];
page.on('pageerror', e => errors.push(e.message));
page.on('console', m => { if (m.type() === 'error' && !/leaderboard|workers\.dev|Failed to load resource|net::ERR/i.test(m.text())) errors.push(m.text()); });
await page.goto(BASE + 'demos/threejs/?level=5&god=1&sound=0&clouds=0');
await page.waitForFunction(() => { const f = window.__fv3; return f && f.info && f.info.level === 5 && f.info.state === 'play' && document.getElementById('loading').style.display === 'none'; }, null, { timeout: 90000 });

const at = await page.evaluate(() => {
  const f = window.__fv3; f.opt.paused = true; let n = 0; while (!f.info.boss && n < 20000) { f.step(100); n += 100; }
  window.sf = document.querySelector('iframe').contentWindow.__sf; window.boss = () => window.sf("world.enemies.find(e => e.type === 'boss')"); window.part = (ti, k) => window.boss().parts.find(p => p.tr === ti && p.k === k);
  /* (its armour holds until the test wants it down) */
  window.go = (n, each) => { for (let i = 0; i < n; i++) { const b = window.boss(); if (b && !b.dying) b.parts.forEach(p => { if (!p.dead) p.hp = Math.max(p.hp, p.keep === undefined ? p.maxhp : p.keep); }); f.step(1); if (i % 8 === 0 || i === n - 1) f.draw(); if (each) each(i); } };
  window.go(260); const o = f.wolf3, T = o.trains[0], y0 = T.cars[0].last, r0 = T.roll; window.go(40);
  return { n, kind: window.boss().kind, cards: f.cards.has(o.id), on: o.trains.map(T => T.grp.visible), roll: +(T.roll - r0).toFixed(2), way: +(T.cars[0].last - y0).toFixed(1), glow: f.bloom.threshold, warn: f.B.warn.slice() };
});
check("level 5's boss is the Winter Wolf and has its 3D model, not a picture", at.kind === 'train' && !at.cards && !at.warn.length, at);
check('only its first train is there at first', at.on[0] && !at.on[1], at);
check('its wheels turn with the way it makes over the ground', Math.abs(at.way) > 5 && Math.abs(at.roll - at.way / 4.4) < 0.2, at);
check('the snow does not glow', at.glow > 1.2, at.glow);

const pose = await page.evaluate(() => {
  const f = window.__fv3, o = f.wolf3, V = o.grp.position.constructor; window.sf("yardActivate(world.enemies.find(e => e.type === 'boss'), 1)"); window.go(420);
  const out = { err: 0, off: 0, guns: 0, cross: 0 };
  for (let k = 0; k < 6; k++) { window.go(41); const b = window.boss(), x0 = o.trains[0].cars[0].grp.position.x - (window.sf("(b => yardPose(b.trains[0], b.trains[0].y).x)(world.enemies.find(e => e.type === 'boss'))")); o.grp.updateMatrixWorld(true); out.guns = 0;
    for (const T of o.trains) for (const c of T.cars) { out.cross = Math.max(out.cross, Math.abs(Math.sin(c.grp.rotation.y))); for (const g of c.guns) { const p = b.parts[g.at], y = g.m.yaw, p0 = y.localToWorld(new V()), v = y.localToWorld(new V(10, 0, 0)).sub(p0), a = Math.atan2(v.z, v.x) - p.ang; out.guns++; out.err = Math.max(out.err, Math.abs(Math.atan2(Math.sin(a), Math.cos(a)))); out.off = Math.max(out.off, Math.hypot(p0.x - x0 - (b.x + p.ox), p0.z - (b.y + p.oy - f.info.scroll))); } } }
  const box = m => { const B = [99, -99, 99, -99], P = m.geometry.attributes.position, C = m.geometry.attributes.color; for (let i = 0; i < P.count; i++) { if (C.getX(i) + C.getY(i) + C.getZ(i) < 0.03) continue; B[0] = Math.min(B[0], P.getX(i)); B[1] = Math.max(B[1], P.getX(i)); B[2] = Math.min(B[2], P.getZ(i)); B[3] = Math.max(B[3], P.getZ(i)); } return B.map(v => +v.toFixed(1)); };
  out.loco = box(o.trains[0].cars[0].hull[0]); out.car = box(o.trains[0].cars[1].hull[0]); out.cross = +out.cross.toFixed(2); return out;
});
check('both trains\' guns stand and point where the game has them', pose.guns === 10 && pose.err < 0.01 && pose.off < 0.7, pose);
check('locomotive and cars are about as wide and long as their art (30 x 56, 26 x 44)', Math.abs(pose.loco[1] - pose.loco[0] - 30) < 2.5 && Math.abs(pose.loco[3] - 28) < 2.5 && Math.abs(pose.loco[2] + 28) < 3 && Math.abs(pose.car[1] - pose.car[0] - 26) < 2.5 && Math.abs(pose.car[3] - 22) < 1.5 && Math.abs(pose.car[2] + 22) < 3.5, pose);
const high = await page.evaluate(heightOf, ['wolf3', 0]);
check('its trains stand higher than they are wide, and the ship is still seen whole over them', high.tall > 34 && high.on === 1 && high.sorts < 32 && !high.raw, high);

for (const [ti, back] of [[0, 0], [0, 1], [1, 0], [1, 1]]) for (const ci of back ? [0] : [0, 1, 2, 3]) {
  await page.evaluate(([ti, ci, back]) => { const f = window.__fv3, T = f.wolf3.trains[ti], c = T.cars[ci], bp = []; if (!ci) T.head.rotation.x = back ? -0.48 : 0; c.guns.forEach((g, i) => { bp[i] = { k: g.k === 'loco' ? 'main' : g.k, x: g.x, y: g.z }; if (g.lift) g.lift.rotation.z = 0; }); f.wolfcar = { grp: c.grp, keep: c.grp, guns: c.guns, e: { bp }, hull: c.hull.map(m => [m]), lids: ci ? [] : [T.core], rotor: { children: [] } }; }, [ti, ci, back]);
  const clip = await page.evaluate(clipOf, 'wolfcar');
  check(`${ti ? 'Omega' : 'Alpha'}'s ${['locomotive', 'second car', 'rocket car', 'flak car'][ci]}${back ? ', its head thrown back,' : ''}: its guns turn all the way round and nothing touches`, clip.bad.length === 0 && Math.max(...clip.reach) < 21, clip);
}

const howl = await page.evaluate(() => {
  const f = window.__fv3, o = f.wolf3, T = o.trains[0], c = window.part(0, 'core'), out = { up: 0, rack: 0, left: [] }; c.keep = c.maxhp * 0.6; c.hp = c.keep; window.boss().trains[0].packN = 0;
  window.go(230, i => { const t = window.boss().trains[0]; if (t.pack && i % 3 === 0) { out.howled = true; f.draw(); if (t.pack.t < 70) { out.up = Math.min(out.up, T.head.rotation.x); out.red = T.eyeMat.color.r > T.eyeMat.color.b; } out.rack = Math.max(out.rack, T.rack.lift.rotation.z); const n = T.rack.rockets.filter(q => q.visible).length; if (out.left[out.left.length - 1] !== n) out.left.push(n); } });
  window.go(60); out.end = [+T.head.rotation.x.toFixed(2), +T.rack.lift.rotation.z.toFixed(2)]; out.up = +out.up.toFixed(2); return out;
});
check('it throws its head back and howls, its eyes red, and its rockets leave the rack one by one', howl.howled && howl.up < -0.28 && howl.red && howl.rack > 0.7 && howl.left.join() === '6,5,4,3,2,1' && howl.end[0] > -0.16 && howl.end[1] < 0.1, howl);
const spit = await page.evaluate(() => { const T = window.__fv3.wolf3.trains[1]; let n = 0, best = 0; window.go(400, i => { if (i % 5) return; window.__fv3.draw(); if (T.jerk === 1) n++; best = Math.max(best, T.jawMat.color.r); }); return { n, best: +best.toFixed(1) }; });
check('it spits fire as its core fires', spit.n >= 2 && spit.best > 2, spit);

const lost = await page.evaluate(() => { const o = window.__fv3.wolf3; window.boss().parts.forEach(p => { if (p.tr === 0 && p.k !== 'core') { p.hp = 0; p.dead = true; } }); window.go(10); const G = o.trains[0].cars.flatMap(c => c.guns); return { stubs: G.filter(g => g.stub.visible).length, guns: G.filter(g => g.m.grp.visible).length, other: o.trains[1].cars.flatMap(c => c.guns).filter(g => g.m.grp.visible).length }; });
check('shot off, its guns leave stubs', lost.stubs === 5 && lost.guns === 0 && lost.other === 5, lost);

const end = await page.evaluate(() => {
  const f = window.__fv3, o = f.wolf3, out = {}, S = f.info.scroll, down = ti => { const c = window.part(ti, 'core'); c.keep = 0; let n = 0; for (; n < 1200 && window.boss() && !window.boss().trains[ti].dead; n += 10) { c.hp = 1; window.sf(`(b => { damagePart(b, b.parts.find(q => q.k === 'core' && q.tr === ${ti}), 99); })(world.enemies.find(e => e.type === 'boss'))`); window.go(10); } window.go(4); out['n' + ti] = n; };
  down(0); const T = o.trains[0], z = T.cars[1].grp.position.z; out.first = T.dead === 1 && o.trains[1].dead === 0 && T.grp.visible; window.go(20); out.still = Math.abs(T.cars[1].grp.position.z - z) < 0.01;
  down(1); for (let i = 0; i < 60 && window.boss(); i++) { f.step(15); f.draw(); } out.gone = !window.boss(); f.draw(); out.wreck = !!f.wolf3 && o.trains[1].dead === 1; let i = 0; for (; i < 80 && f.wolf3; i++) { f.step(50); f.draw(); } out.left = !f.wolf3; out.i = i; return out;
});
check('a beaten train stays on its rails as a burnt wreck while the other fights on', end.first && end.still, end);
check('both beaten, the wrecks stay and leave with the ground', end.gone && end.wreck && end.left, end);
check('no errors', errors.length === 0, errors.slice(0, 5));

await browser.close();
console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
