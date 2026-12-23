/* The Three.js demo (demos/threejs/), level 4's boss: Ravenhold as a 3D model (models-castle.js). The fight is the game's own.
   Plays level 4 up to the castle and through it and checks: the castle stands where the game has it, the ground, the trees and the houses under it are gone; what drives and stands in it stands on its
   floors and walls, and no gun on the walls stands inside a fort; the gates and the houses are models and leave a ruin; the keep's guns stand and point where the game has them and can turn without
   touching anything; the tower's top follows the game's; the eye opens with its armour; the ring turns with the Raven's Wheel and the crows circle; beaten, the keep stays as a burnt ruin, the
   Ravens' prototype climbs away, and the castle leaves with the ground.
   Serve the folder (python3 -m http.server), then: node tests/threejs-castle.mjs [--verbose] */
import { chromium } from 'playwright';
import { clipOf } from './threejs-clip.mjs';

const BASE = (process.env.STARFALL_URL || 'http://localhost:8000/').replace(/\/?$/, '/'), VERBOSE = process.argv.includes('--verbose');
let pass = 0, fail = 0;
const t0 = Date.now(), check = (name, ok, info) => { if (VERBOSE) console.log(((Date.now() - t0) / 1000).toFixed(0) + ' s'); if (ok) { pass++; if (VERBOSE) console.log('ok   ' + name + '  ' + JSON.stringify(info)); } else { fail++; console.log('FAIL ' + name + '  ' + JSON.stringify(info)); } };
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), page = await browser.newPage({ viewport: { width: 300, height: 480 } }), errors = [];
page.on('pageerror', e => errors.push(e.message));
page.on('console', m => { if (m.type() === 'error' && !/leaderboard|workers\.dev|Failed to load resource|net::ERR/i.test(m.text())) errors.push(m.text()); });
await page.goto(BASE + 'demos/threejs/?level=4&god=1&sound=0&clouds=0');
await page.waitForFunction(() => { const f = window.__fv3; return f && f.info && f.info.level === 4 && f.info.state === 'play' && document.getElementById('loading').style.display === 'none'; }, null, { timeout: 90000 });

const at = await page.evaluate(() => {
  const f = window.__fv3; f.opt.paused = true; let n = 0; while (!f.info.boss && n < 20000) { f.step(50); n += 50; }
  window.sf = document.querySelector('iframe').contentWindow.__sf; window.boss = () => window.sf("world.enemies.find(e => e.type === 'boss')"); window.part = k => window.boss().parts.find(p => p.k === k);
  /* (its guns hold until the test wants them down; the inner gate falls as soon as it holds the ship up) */
  window.go = (n, each) => { for (let i = 0; i < n; i++) { const b = window.boss(); if (b && !b.dying) { b.parts.forEach(p => { if (!p.dead) p.hp = Math.max(p.hp, p.keep === undefined ? p.maxhp : p.keep); }); if (b.holding && b.gate2 && !b.gate2.dead) window.gone = window.sf("(g => { kill(g); return true; })(world.enemies.find(e => e.type === 'cgate' && e.inner))"); } f.step(1); if (i % 10 === 0 || i === n - 1) f.draw(); if (each && each(i)) break; } };
  window.go(60); const o = f.castle3, b = window.boss(); return { n, kind: b && b.kind, model: !!o, card: f.cards.has(o ? o.id : -1), gate: o && o.grp.position.z - b.gateWy, keep: o && o.keep.position.z - b.wy, warn: f.B.warn };
});
check("level 4's boss is Ravenhold and has its 3D model, not a picture", at.kind === 'castle' && at.model && !at.card && !at.warn.length, at);
check('its gate and its keep stand where the game has them', at.gate === 0 && Math.abs(at.keep) < 0.01, at);

const yard = await page.evaluate(() => {
  const f = window.__fv3, o = f.castle3, b = window.boss(); let trees = 0, all = 0, houses = 0; const off = [], stood = { tank: 0, bunker: 0, aatower: 0 }, V = o.grp.position.constructor; let tight = 99, wall = 0;
  window.go(700, i => { if (i % 50) return false;
    for (const rec of f.chunks.values()) { if (rec.trees) for (const m of rec.trees.children) for (const t of m.userData.trees) { all++; if (!t.gone && f.castleAt(t.x, t.y) !== null) trees++; } if (rec.bld) for (const h of rec.bld.userData.list) if (f.castleAt(h.x0 + h.w / 2, h.wy0 + h.h / 2) !== null) houses++; }
    for (const e of window.sf("world.enemies.filter(e => !e.dead && (e.type === 'bunker' || e.type === 'aatower') && e.y > -20 && e.y < H)")) { const d = f.defs.get(e.__fv); if (!d) continue; stood[e.type]++; const u = b.gateWy - e.wy, x = Math.abs(e.x - 224), want = e.type === 'bunker' ? 15 : 3; if (Math.abs(d.grp.position.y + 0.2 - want) > 0.25) off.push([e.type, u, x, d.grp.position.y]); }
    /* no gun on the wall in a fort: their squares, 39 and 25 wide */
    const F = [...f.defs.values()]; for (const p of F) for (const q of F) if (p.key === 'bunker' && q.key === 'aatower' && p.grp.visible) { const r = 12.3 * p.grp.scale.x + 19.4, g = Math.max(Math.abs(p.grp.position.x - q.grp.position.x), Math.abs(p.grp.position.z - q.grp.position.z)) - r; if (g < tight) tight = g; }
    return false; });
  window.go(1); return { trees, all, houses, off: off.slice(0, 5), stood, tight: +tight.toFixed(1), kinds: [...f.yards.values()].map(y => y.e.yard) };
});
check('no tree and no house stands in it', yard.trees === 0 && yard.houses === 0 && yard.all > 100, yard);
check('its wall guns stand on the walls, its forts on the ground', yard.off.length === 0 && yard.stood.bunker > 5 && yard.stood.aatower > 3, yard);
check('no gun on the walls stands in a fort', yard.tight > -0.5, yard);

const gate = await page.evaluate(() => { const f = window.__fv3; window.go(4000, () => window.gone); window.go(4); const g = [...f.yards.values()].find(y => y.e.yard === 'gate' && y.ruin); return { gone: !!window.gone, ruin: !!g, meshes: g && g.grp.children.length, y: g && g.grp.position.y }; });
check('a gate shot down leaves a ruin', gate.gone && gate.ruin && gate.meshes === 1 && gate.y === 3, gate);

const pose = await page.evaluate(() => {
  const f = window.__fv3, o = f.castle3, V = o.grp.position.constructor; window.go(6000, () => window.boss().halt); window.go(200); const b = window.boss(); o.keep.updateMatrixWorld(true); const out = { halt: !!b.halt, err: 0, off: 0, guns: o.guns.length };
  b.parts.forEach((p, i) => { const g = o.guns[i], p0 = g.m.grp.localToWorld(new V()); out.off = Math.max(out.off, Math.hypot(p0.x + 224 - b.x - p.ox, p0.z - b.wy - p.oy)); if (p.k === 'core') return; const v = g.m.yaw.localToWorld(new V(10, 0, 0)).sub(p0), a = Math.atan2(v.z, v.x) - p.ang; out.err = Math.max(out.err, Math.abs(Math.atan2(Math.sin(a), Math.cos(a)))); });
  const c = window.part('core'), w = o.pupil.localToWorld(new V(-5, 0, 0)).sub(o.pupil.localToWorld(new V())), a = Math.atan2(w.z, w.x) - c.ang; out.look = Math.abs(Math.atan2(Math.sin(a), Math.cos(a))); out.lid = o.lid; out.kinds = [...f.yards.values()].map(y => y.e.yard); if ([...f.ravens.values()].find(o => !o.moth && o.at === 'pad')) out.kinds.push('proto'); out.top = o.top.position.y; return out;
});
check('its guns stand and point where the game has them, on the keep and on the leaning tower', pose.halt && pose.guns === 8 && pose.err < 0.02 && pose.off < 0.1 && pose.top < 34, pose);
check('its eye looks where the core aims, half shut', pose.look < 0.02 && pose.lid > 0.3 && pose.lid < 0.5, pose);
check("the houses in the keep's yard and the prototype on its pad are models", ['barracks', 'armoury', 'proto'].every(k => pose.kinds.includes(k)), pose.kinds);
const clip = await page.evaluate(clipOf, 'castle3');
check('its guns turn all the way round and nothing touches', clip.bad.length === 0, clip);

const wheel = await page.evaluate(() => {
  const f = window.__fv3, o = f.castle3, out = { crows: 0, err: 0, n: 0 }; window.boss().mt = 895; window.go(700, i => { const w = window.boss().wheel; if (!w || i % 10) return false; f.draw(); out.crows = Math.max(out.crows, o.crows.count); const a = o.rotor.rotation.y + w.a; out.err = Math.max(out.err, Math.abs(Math.atan2(Math.sin(a), Math.cos(a)))); out.n++; out.lid = o.lid; return w.t > 300; });
  window.go(900, () => !window.boss().wheel); return out;
});
check("in the Raven's Wheel the ring turns with its arms, the eye is wide open and the crows circle", wheel.n > 20 && wheel.crows === 12 && wheel.err < 0.02 && wheel.lid > 1, wheel);

const open = await page.evaluate(() => { const f = window.__fv3, o = f.castle3, b = window.boss(); b.parts.forEach(p => { if (p.k !== 'core') { p.hp = 0; p.dead = true; } }); b.open = true; window.go(60); return { stubs: o.guns.filter(g => g.stub.visible).length, guns: o.guns.filter(g => g.m.grp.visible).length, lid: +o.lid.toFixed(2) }; });
check('shot off, its guns leave stubs and the eye opens', open.stubs === 7 && open.guns === 1 && open.lid > 0.9, open);

const end = await page.evaluate(() => {
  const f = window.__fv3, o = f.castle3, b = window.boss(), out = { low: 99, up: 0 }; b.wheelN = 2; b.wheelGap = 0; b.wheel = null; const c = window.part('core'); c.keep = 0; c.hp = 1;
  for (let i = 0; i < 1200 && window.boss(); i++) { const e = window.boss(); if (!e.dying && i % 20 === 0) window.sf("(b => { const p = b.parts.find(q => q.k === 'core'); p.hp = Math.min(p.hp, 1); world.shots.push({ x: b.x + p.ox, y: b.y + p.oy + 4, vx: 0, vy: -1, dmg: 99, r: 6, kind: 'v', life: 60 }); })(world.enemies.find(e => e.type === 'boss'))"); if (e.dying) { out.dying = true; out.low = Math.min(out.low, o.top.position.y); } f.step(1); if (i % 10 === 0) f.draw(); }
  f.draw(); out.gone = !window.boss(); out.wreck = !!f.castle3 && f.castle3.dead === 1 && !o.shaft.visible && o.keep.visible;
  for (let i = 0; i < 500; i++) { f.step(1); if (i % 10 === 0) { f.draw(); const p = [...f.ravens.values()].find(o => !o.moth && o.at === 'pad'); if (p) out.up = Math.max(out.up, p.grp.position.y); } } out.left = ![...f.ravens.values()].find(o => !o.moth && o.at === 'pad'); return out;
});
check('beaten, its tower sinks and the keep stays as a burnt ruin', end.dying && end.gone && end.wreck && end.low < 28, end);
check("the Ravens' prototype climbs away", end.up > 25 && end.left, end);
await page.evaluate(() => { window.__fv3.startLevel(1); });
await page.waitForFunction(() => { const f = window.__fv3; return f.info.level === 1 && document.getElementById('loading').style.display === 'none'; }, null, { timeout: 90000 });
const next = await page.evaluate(() => { const f = window.__fv3; f.draw(); return { castle: !!f.castle3, yards: f.yards.size }; });
check('a new level starts without it', !next.castle && next.yards === 0, next);
check('no errors', errors.length === 0, errors.slice(0, 5));

await browser.close();
console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
