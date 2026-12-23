/* The Three.js demo (demos/threejs/), the Talons (the player's escort drones) as 3D models (models-talon.js).
   Checks: one to pick up is a model, not a picture; picked up it becomes a drone that swoops in from above and docks; both are seen where the game has them; the claw snaps as they fire, spreads and folds with the speed;
   they never touch the ship, however hard it turns; a third one flashes gold; they go when the ship is lost.
   Serve the folder (python3 -m http.server), then: node tests/threejs-talon.mjs [--verbose] */
import { chromium } from 'playwright';

const BASE = (process.env.STARFALL_URL || 'http://localhost:8000/').replace(/\/?$/, '/'), VERBOSE = process.argv.includes('--verbose');
let pass = 0, fail = 0;
const check = (name, ok, info) => { if (ok) { pass++; if (VERBOSE) console.log('ok   ' + name + '  ' + JSON.stringify(info)); } else { fail++; console.log('FAIL ' + name + '  ' + JSON.stringify(info)); } };
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), page = await browser.newPage({ viewport: { width: 300, height: 480 } }), errors = [];
page.on('pageerror', e => errors.push(e.message));
page.on('console', m => { if (m.type() === 'error' && !/leaderboard|workers\.dev|Failed to load resource|net::ERR/i.test(m.text())) errors.push(m.text()); });
await page.goto(BASE + 'demos/threejs/?level=3&god=1&sound=0&clouds=0');
await page.waitForFunction(() => { const f = window.__fv3; return f && f.info && f.info.level === 3 && f.info.state === 'play' && document.getElementById('loading').style.display === 'none'; }, null, { timeout: 90000 });
const r = await page.evaluate(() => {
  const f = window.__fv3, sf = document.querySelector('iframe').contentWindow.__sf, out = {}; f.opt.paused = true; f.step(1200);
  const go = (n, each) => { for (let i = 0; i < n; i++) { sf('world.enemies.length = 0; world.ebul.length = 0; 0'); if (each) each(i); f.step(1); f.draw(); } }, p = sf('player');
  sf('world.items.length = 0; player.drones = 0; 0'); f.draw(); out.none = [f.talons.length, f.talonItems.size];
  /* the pickup: the overlay's picture of it must be gone, so drawItem is counted */
  sf("window.__ti = 0; const d0 = drawItem; drawItem = it => { if (it.kind === 'T') window.__ti++; return d0(it); }; world.items.push(mkItem('T', player.x + 90, player.y - 90)); 0"); go(3); out.item = f.talonItems.size; const it = [...f.talonItems.values()][0], gi = sf("world.items.find(i => i.kind === 'T')"); out.itemOff = it ? Math.hypot(it.grp.position.x + 224 - gi.x, it.grp.position.z + f.info.scroll - gi.y) : 99; out.pics = sf('window.__ti');
  gi.x = p.x; gi.y = p.y; go(2); out.taken = [p.drones, f.talons.length, f.talonItems.size]; out.fall = [f.talons[0].grp.position.y]; go(24); out.fall.push(f.talons[0].grp.position.y); out.docked = f.talons[0].docked;
  sf("world.items.push(mkItem('T', player.x, player.y)); 0"); go(30); out.two = [p.drones, f.talons.length];
  /* where they are seen: in the picture, against the point of the flying plane the game has them at (in game pixels) */
  const V = f.talons[0].grp.position.constructor, seenAt = v => { const q = v.clone().project(f.camera); return [q.x, q.y]; };
  out.seen = 0; const look = () => f.talons.forEach((o, i) => { const d = p.dr[i], a = seenAt(o.grp.position), g = new V(d.x - 224, f.ship.position.y, d.y - f.info.scroll), b = seenAt(g), c = seenAt(g.clone().add(new V(1, 0, 0))); out.seen = Math.max(out.seen, Math.hypot(a[0] - b[0], (a[1] - b[1]) * f.camera.aspect ** -1) / Math.abs(c[0] - b[0])); });
  look();
  /* the gap between ship and Talons, straight up and down: on a grid of half a pixel, the ship's highest point and the Talon's lowest */
  const each = (root, fn) => root.traverse(m => { if (!m.isMesh || !m.visible || m.material.transparent || m.material.blending === 2) return; const g = m.geometry, P = g.attributes.position, I = g.index, n = I ? I.count : P.count, a = new V(), b = new V(), c = new V(), q = new V();
    for (let i = 0; i < n; i += 3) { [a, b, c].forEach((v, k) => v.fromBufferAttribute(P, I ? I.getX(i + k) : i + k).applyMatrix4(m.matrixWorld)); const s = Math.min(24, Math.ceil(Math.max(a.distanceTo(b), b.distanceTo(c), c.distanceTo(a)) / 0.35)); for (let u = 0; u <= s; u++) for (let w = 0; w <= s - u; w++) { q.set(0, 0, 0).addScaledVector(a, u / s).addScaledVector(b, w / s).addScaledVector(c, (s - u - w) / s); fn(q); } } });
  const gap = () => { const top = new Map(), key = q => Math.round(q.x * 2) * 1e6 + Math.round(q.z * 2); let g = 99; f.ship.updateMatrixWorld(true); each(f.ship, q => { const k = key(q); if (!(top.get(k) > q.y)) top.set(k, q.y); }); for (const o of f.talons) { o.grp.updateMatrixWorld(true); each(o.body, q => { const t = top.get(key(q)); if (t !== undefined) g = Math.min(g, q.y - t); }); } return +g.toFixed(2); };
  /* how far apart the claws' tips are */
  const tips = () => { const q = f.talons[0].claws.map(m => { const P = m.geometry.attributes.position; let b = 0; for (let i = 1; i < P.count; i++) if (P.getZ(i) > P.getZ(b)) b = i; return new V().fromBufferAttribute(P, b).applyEuler(m.rotation).add(m.position).x; }); return +Math.abs(q[0] - q[1]).toFixed(2); };
  out.gaps = [gap()]; out.fan = []; let kick = 0; const x0 = p.x;
  go(60, i => { p.x = Math.max(20, Math.min(sf('W') - 20, x0 + 70 * Math.sin(i / 18))); if (i % 6 === 5) { out.gaps.push(gap()); look(); } kick = Math.max(kick, ...f.talons.map(o => o.kick)); }); out.kick = kick;
  const y0 = p.y; go(16, () => { p.y -= 2.4; }); out.fan.push(tips()); out.gaps.push(gap()); go(24, () => { p.y += 2.4; }); out.fan.push(tips()); out.gaps.push(gap()); p.y = y0; go(20);
  sf("world.items.push(mkItem('T', player.x, player.y)); 0"); const n0 = f.fire.p.length; go(2); out.gold = f.fire.p.length - n0; out.still = f.talons.length;
  sf("player.drones = 0; 0"); f.step(1); f.draw(); out.gone = f.talons.length; out.warn = f.B.warn.slice(); return out;
});
check('a Talon to pick up is a model where the game has it, not a picture', r.none.join() === '0,0' && r.item === 1 && r.itemOff < 0.01 && r.pics === 0 && !r.warn.length, r);
check('picked up, it swoops in from above and docks', r.taken.join() === '1,1,0' && r.fall[0] > r.fall[1] + 15 && r.docked, r);
check('two of them fly along', r.two.join() === '2,2', r);
check('they are seen where the game has them', r.seen < 0.6, r);
check('they never touch the ship, however hard it turns', Math.min(...r.gaps) > 0.5, r);
check('the claw snaps as they fire', r.kick === 1, r);
check('the claw spreads as the ship falls back and folds as it dashes ahead', r.fan[1] > r.fan[0] + 2, r);
check('a third one flashes gold, and there are still two', r.gold >= 20 && r.still === 2, r);
check('they go when the ship is lost', r.gone === 0, r);
check('no page errors', errors.length === 0, errors.slice(0, 5));
await browser.close();
console.log(fail ? `${fail} FAILED, ${pass} passed` : `all ${pass} passed`);
process.exit(fail ? 1 : 0);
