/* The Three.js demo (demos/threejs/), the Black Fortress as a 3D model (models-skyfort.js). The fight is the game's own.
   Runs level 6 up to its boss on its pad and steps through the fight. Checks: it is a model, not a picture, where the game has it; as wide and long as its art, engines, guns, bay and core in the game's
   places; on the pad it stands on its wheels, its propellers still, then runs them up, climbs and folds its wheels; its guns point where the game aims and nothing touches them, whichever way they turn; an
   engine shot out stops and goes dark with its orb and its conduit, and the ship leans to that side; the beak opens as the core charges; with all four gone the great orb turns violet; the lances unfold;
   beaten it breaks in two, the halves fall to either side and lie burnt on the ground until it leaves the screen.
   Serve the folder (python3 -m http.server), then: node tests/threejs-skyfort.mjs [--verbose] */
import { chromium } from 'playwright';
import { clipOf } from './threejs-clip.mjs';

const BASE = (process.env.STARFALL_URL || 'http://localhost:8000/').replace(/\/?$/, '/'), VERBOSE = process.argv.includes('--verbose');
let pass = 0, fail = 0; const t0 = Date.now();
const check = (name, ok, info) => { if (VERBOSE) console.log(((Date.now() - t0) / 1000).toFixed(0) + ' s'); if (ok) { pass++; if (VERBOSE) console.log('ok   ' + name + '  ' + JSON.stringify(info)); } else { fail++; console.log('FAIL ' + name + '  ' + JSON.stringify(info)); } };
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), page = await browser.newPage({ viewport: { width: 300, height: 480 } }), errors = [];
page.on('pageerror', e => errors.push(e.message));
page.on('console', m => { if (m.type() === 'error' && !/leaderboard|workers\.dev|Failed to load resource|net::ERR/i.test(m.text())) errors.push(m.text()); if (/not found in the game/.test(m.text())) errors.push(m.text()); });
await page.goto(BASE + 'demos/threejs/?level=6&god=1&sound=0&clouds=0');
await page.waitForFunction(() => { const f = window.__fv3; return f && f.info && f.info.level === 6 && f.info.state === 'play' && document.getElementById('loading').style.display === 'none'; }, null, { timeout: 90000 });

const at = await page.evaluate(() => {
  const f = window.__fv3; f.opt.paused = true; let n = 0; while (!f.info.boss && n < 20000) { f.step(50); n += 50; } window.sf = document.querySelector('iframe').contentWindow.__sf; window.boss = window.sf("world.enemies.find(e => e.type === 'boss')");
  /* (whole until the test says otherwise: every part keeps its health) */
  window.hold = true; window.go = (n, until, each = 6) => { let i = 0; for (; i < n && !(until && until()); i++) { if (window.hold && !window.boss.dying) for (const p of window.boss.parts) if (!p.dead) p.hp = p.maxhp; f.step(1); if (i % each === 0) f.draw(); } f.draw(); return i; };
  window.off = k => window.boss.parts.filter(p => p.k === 'engine')[k].dead = true;
  f.draw(); const b = window.boss, o = f.sky3; return { kind: b.kind, model: !!o, card: f.cards.size && f.cards.has(b.__fv), phase: b.phase, at: o && [o.grp.position.x + 224 - b.x, o.grp.position.z + f.info.scroll - b.y], gear: o && o.gear.visible, size: o && o.grp.scale.x, warn: f.B.warn.slice() };
});
check("level 6's boss is the Black Fortress and has its 3D model, not a picture", at.kind === 'skyfort' && at.model && !at.card && !at.warn.length, at);

const pad = await page.evaluate(() => {
  const f = window.__fv3, o = f.sky3, out = {}; window.go(1500, () => window.boss.phase === 'spool'); out.y = +(o.grp.position.y - o.gy).toFixed(1); out.gear = o.gear.visible; out.rpm = o.engines[0].rpm; out.at = [o.grp.position.x + 224 - window.boss.x, o.grp.position.z + f.info.scroll - window.boss.y].map(v => +v.toFixed(2));
  window.go(300, () => window.boss.phase === 'lift'); out.rpm2 = +o.engines[0].rpm.toFixed(2); window.go(400, () => window.boss.phase === 'fight'); window.go(20); out.up = +o.grp.position.y.toFixed(1); out.gear2 = o.gear.visible; out.size = o.grp.scale.x; return out;
});
check('it stands on its wheels, its propellers still, where the game has it', pad.gear && pad.rpm < 0.1 && pad.y > 9 && pad.y < 12 && pad.at.every(v => Math.abs(v) < 0.4), pad);
check('it runs up its propellers, climbs and folds its wheels', pad.rpm2 > 0.8 && pad.up > 22 && !pad.gear2 && Math.abs(pad.size - 1) < 0.02, pad);

const size = await page.evaluate(() => {
  const f = window.__fv3, o = f.sky3, V = o.grp.position.constructor, v = new V(), B = [999, -999, 999, -999]; o.beak.forEach(b => b.rotation.set(0, 0, 0)); o.grp.updateMatrixWorld(true); const inv = o.body.matrixWorld.clone().invert(); let tris = 0;
  for (const m of [...o.hull.map(h => h[0]), ...o.engines.map(q => q.m)]) { const P = m.geometry.attributes.position, C = m.geometry.attributes.color; tris += P.count / 3; for (let i = 0; i < P.count; i++) { if (C.getX(i) + C.getY(i) + C.getZ(i) < 0.03) continue; v.fromBufferAttribute(P, i).applyMatrix4(m.matrixWorld).applyMatrix4(inv); B[0] = Math.min(B[0], v.x); B[1] = Math.max(B[1], v.x); B[2] = Math.min(B[2], v.z); B[3] = Math.max(B[3], v.z); } }
  const off = (m, p) => { m.getWorldPosition(v); v.applyMatrix4(inv); return Math.hypot(v.x - p.box, v.z - p.boy); }, P = window.boss.parts, by = k => P.filter(p => p.k === k);
  return { box: B.map(q => +q.toFixed(1)), art: window.sf('[SPR.skyfort.w, SPR.skyfort.h]'), tris, engines: by('engine').map((p, i) => +off(o.engines[i].g, p).toFixed(2)), guns: o.guns.map(g => +off(g.m.grp, P[g.at]).toFixed(2)), core: +off(o.core.q, by('core')[0]).toFixed(2), kinds: o.guns.map(g => g.k).join() };
});
check('it is as wide and long as its art', Math.abs(size.box[1] - size.box[0] - size.art[0]) < 8 && Math.abs(size.box[3] - size.box[2] - size.art[1]) < 5 && Math.abs(size.box[0] + size.box[1]) < 0.4, size);
check('its engines, its six guns and its core are where the game has them', size.engines.length === 4 && size.guns.length === 6 && [...size.engines, ...size.guns, size.core].every(d => d < 0.05), size);

const aim = await page.evaluate(() => { const f = window.__fv3, o = f.sky3, V = o.grp.position.constructor, out = { err: 0, n: 0 }; window.go(240, () => { const e = o.e; if (f.info.gf % 6) return false; o.grp.updateMatrixWorld(true); for (const g of o.guns) { const p0 = g.m.grp.getWorldPosition(new V()), v = g.m.yaw.localToWorld(new V(10, 0, 0)).sub(p0), a = Math.atan2(v.z, v.x) - e.bp[g.at].a; out.err = Math.max(out.err, Math.abs(Math.atan2(Math.sin(a), Math.cos(a)))); out.n++; } return false; }); return out; });
check('its guns point where the game aims', aim.n > 60 && aim.err < 0.05, aim);
const clip = await page.evaluate(clipOf, 'sky3');
check('its guns turn all the way round and nothing touches', clip.bad.length === 0, clip);

const bay = await page.evaluate(() => { const o = window.__fv3.sky3, out = { max: 0, min: 9 }; window.go(420, () => { out.max = Math.max(out.max, o.bay); out.min = Math.min(out.min, o.bay); return false; }, 3); return out; });
check('its bay opens for the drones and shuts again', bay.max > 0.7 && bay.min < 0.05, bay);

const lean = await page.evaluate(() => {
  const o = window.__fv3.sky3, q = o.engines, lum = m => m.color.r + m.color.g + m.color.b, out = { v: [lum(q[1].v)] }; window.off(1); window.off(3); window.go(260); out.v.push(lum(q[1].v), lum(q[0].v)); out.flame = [q[1].f.visible, q[0].f.visible]; out.rpm = [q[1].rpm, q[0].rpm].map(v => +v.toFixed(2)); out.turn = o.grp.rotation.y; out.roll = o.body.rotation.z; out.tilt = window.boss.tilt; return out;
});
check('an engine shot out stops and goes dark with its conduit; the others burn on', lean.v[1] < 0.1 && lean.v[2] > 0.8 && !lean.flame[0] && lean.flame[1] && lean.rpm[0] < 0.1 && lean.rpm[1] > 0.9, lean);
check('it leans to that side, as the game turns it', lean.tilt > 0.05 && Math.abs(lean.turn + lean.tilt) < 0.01 && lean.roll < -0.04, lean);

const laser = await page.evaluate(() => { const o = window.__fv3.sky3, b = window.boss, out = { rest: +o.open.toFixed(2) }; if (!b.fl) { b.foreDone = true; b.flT = 640; } out.wait = window.go(900, () => b.fl && b.fl.ph === 'charge' && b.fl.t > 85); out.open = +o.open.toFixed(2); out.swell = +o.core.q.scale.x.toFixed(2); window.go(260, () => !b.fl); window.go(60); out.shut = +o.open.toFixed(2); return out; });
check('its beak opens as the core charges, the core swells, and it shuts again', laser.open > 0.75 && laser.swell > 1.25 && laser.shut < 0.1, laser);

const last = await page.evaluate(() => {
  const f = window.__fv3, o0 = f.sky3, b = window.boss, teal = o0.great.tint; window.off(0); window.off(2); window.go(30); const out = { turned: o0.great.tint !== teal && o0.great.tint === o0.core.tint };
  /* (the lances are in the fight only where the game puts them there: given to it here, and the model made anew) */
  window.sf("(e => { for (const s of [-1, 1]) e.parts.push({ k: 'lance', ox: s * 92, oy: 6, hp: 100, maxhp: 100, ang: 1.57, cd: 999, hit: 0, dead: false, hw: 8, hh: 11, off: true }); return 0; })(world.enemies.find(e => e.type === 'boss'))");
  o0.grp.parent.remove(o0.grp); o0.id = -5; window.go(4); const o = f.sky3; out.pods = o.pods.length; out.in = o.pods.some(p => p.g.visible); for (const p of b.parts) if (p.k === 'lance') p.off = false; window.go(90); out.out = o.pods.map(p => +p.out.toFixed(2)); out.at = o.pods.map(p => [p.g.position.x, p.g.position.z].map(v => +v.toFixed(1))); return out;
});
check('with its last engine gone the great orb turns violet', last.turned, last);
check('its lances unfold under the wing tips', last.pods === 2 && !last.in && last.out.every(v => v > 0.95) && last.at.every(([x, z]) => Math.abs(Math.abs(x) - 92) < 0.1 && Math.abs(z - 6) < 1), last);

const end = await page.evaluate(() => {
  const f = window.__fv3, o = f.sky3, b = window.boss, V = o.grp.position.constructor, X = () => o.halves.map(h => { const v = h.h.getWorldPosition(new V()); return [+(v.x - o.grp.position.x).toFixed(1), +(v.y - o.gy).toFixed(1)]; }), out = {};
  window.hold = false; b.dying = 340; window.go(60); out.whole = !o.halves[0].torn.visible; window.go(200, () => b.split > 60); out.torn = o.halves.every(h => h.torn.visible); out.a = X(); window.go(200, () => b.split > 170); out.b = X(); window.go(200, () => b.dead); window.go(12); out.c = X(); out.wreck = f.sky3 === o && o.dead === 1; out.lit = [o.eyes, o.core.q, o.great.q, ...o.engines.map(q => q.f)].some(q => q.visible);
  let n = 0; while (f.sky3 && n < 3000) { f.step(40); f.draw(); n += 40; } out.left = n; return out;
});
check('beaten it breaks along the keel, a half to either side, falling', end.whole && end.torn && end.a[0][0] > 40 && end.a[1][0] < -40 && end.b[0][0] > end.a[0][0] && end.b[0][1] < end.a[0][1] && end.c[0][1] < end.b[0][1], end);
check('its halves lie burnt on the ground and leave with it', end.wreck && !end.lit && end.c.every(q => q[1] > 0 && q[1] < 12) && end.left > 40 && end.left < 3000, end);
check('no page errors', errors.length === 0, errors.slice(0, 5));
await browser.close();
console.log(fail ? `${fail} FAILED, ${pass} passed` : `all ${pass} passed`);
process.exit(fail ? 1 : 0);
