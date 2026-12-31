/* The Three.js demo (demos/threejs/), level 3's boss: the Night Hammer as a 3D model (models-hammer.js). The fight is the game's own.
   Plays level 3 up to the boss and checks: the model stands where the game has it, as wide and long as its art; its guns point where the game aims them and can turn without touching
   anything; its wheels turn with the way it makes; its searchlights' beams lie where the game catches the ship, and turn red once it is caught; the rings round its barrel light up as it winds
   up a shot, and the barrel recoils when it fires; a star shell has its pool of light; shot off, a part leaves a stub; beaten, a burnt wreck stays and leaves with the ground.
   Serve the folder (python3 -m http.server), then: node tests/threejs-hammer.mjs [--verbose] */
import { chromium } from 'playwright';
import { clipOf, heightOf } from './threejs-clip.mjs';

const BASE = (process.env.STARFALL_URL || 'http://localhost:8000/').replace(/\/?$/, '/'), VERBOSE = process.argv.includes('--verbose');
let pass = 0, fail = 0;
const t0 = Date.now(), check = (name, ok, info) => { if (VERBOSE) console.log(((Date.now() - t0) / 1000).toFixed(0) + ' s'); if (ok) { pass++; if (VERBOSE) console.log('ok   ' + name + '  ' + JSON.stringify(info)); } else { fail++; console.log('FAIL ' + name + '  ' + JSON.stringify(info)); } };
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), page = await browser.newPage({ viewport: { width: 300, height: 480 } }), errors = [];
page.on('pageerror', e => errors.push(e.message));
page.on('console', m => { if (m.type() === 'error' && !/leaderboard|workers\.dev|Failed to load resource|net::ERR/i.test(m.text())) errors.push(m.text()); });
await page.goto(BASE + 'demos/threejs/?level=3&god=1&sound=0&clouds=0');
await page.waitForFunction(() => { const f = window.__fv3; return f && f.info && f.info.level === 3 && f.info.state === 'play' && document.getElementById('loading').style.display === 'none'; }, null, { timeout: 90000 });

const at = await page.evaluate(() => {
  const f = window.__fv3; f.opt.paused = true; let n = 0; while (!f.info.boss && n < 20000) { f.step(100); n += 100; }
  window.sf = document.querySelector('iframe').contentWindow.__sf; window.boss = () => window.sf("world.enemies.find(e => e.type === 'boss')"); window.part = k => window.boss().parts.find(p => p.k === k);
  /* (its armour holds until the test wants it down) */
  window.go = (n, each) => { for (let i = 0; i < n; i++) { const b = window.boss(); if (b && !b.dying) b.parts.forEach(p => { if (!p.dead) p.hp = Math.max(p.hp, p.keep === undefined ? p.maxhp : p.keep); }); f.step(1); if (i % 8 === 0 || i === n - 1) f.draw(); if (each) each(i); } };
  window.go(120); const o = f.rail3, b = window.boss(), y0 = b.y - f.info.scroll, r0 = o.roll; window.go(60); return { n, kind: b && b.kind, model: !!o, cards: f.cards.has(o ? o.id : -1), roll: +(o.roll - r0).toFixed(2), way: +(b.y - f.info.scroll - y0).toFixed(1), dark: o.guns.filter(g => g.lens).every(g => g.lens.material.type === 'MeshStandardMaterial'), pools: f.spots.filter(s => s.pool.visible).length, warn: f.B.warn.slice() };
});
check("level 3's boss is the Night Hammer and has its 3D model, not a picture", at.kind === 'railgun' && at.model && !at.cards && !at.warn.length, at);
check('its wheels turn with the way it makes over the ground', Math.abs(at.way) > 5 && Math.abs(at.roll - at.way / 4) < 0.4, at);
check('its searchlights are still dark while it rolls in', at.dark && at.pools === 0, at);

const pose = await page.evaluate(() => {
  const f = window.__fv3, o = f.rail3, V = o.grp.position.constructor; window.go(240); const b = window.boss(); o.grp.updateMatrixWorld(true);
  const out = { err: 0, off: 0, guns: o.guns.length };
  b.parts.forEach((p, i) => { const y = o.guns[i].m.yaw, p0 = y.localToWorld(new V()), v = y.localToWorld(new V(10, 0, 0)).sub(p0), a = Math.atan2(v.z, v.x) - p.ang; out.err = Math.max(out.err, Math.abs(Math.atan2(Math.sin(a), Math.cos(a)))); const q = o.grp.position; out.off = Math.max(out.off, Math.hypot(p0.x - q.x - p.ox, p0.z - q.z - p.oy)); });
  const box = [99, -99, 999, -999]; for (const [m] of o.hull) { const P = m.geometry.attributes.position; for (let i = 0; i < P.count; i++) { box[0] = Math.min(box[0], P.getX(i)); box[1] = Math.max(box[1], P.getX(i)); box[2] = Math.min(box[2], P.getZ(i)); box[3] = Math.max(box[3], P.getZ(i)); } } out.box = box.map(v => +v.toFixed(1)); return out;
});
check('its guns stand and point where the game has them', pose.guns === 7 && pose.err < 0.01 && pose.off < 0.1, pose);
check('it is about as wide and long as its art (74 x 212 without its outline)', Math.abs(pose.box[1] - pose.box[0] - 75) < 3 && Math.abs(pose.box[2] + 138.5) < 2.5 && Math.abs(pose.box[3] - 76) < 2.5, pose.box);
const high = await page.evaluate(heightOf, ['rail3', 0]);
check('it stands half as high as it is wide, and the ship is still seen whole over its great barrel', high.tall > 48 && high.on === 1 && high.sorts < 32 && !high.raw && !high.still && high.hides > 40, high);
const clip = await page.evaluate(clipOf, 'rail3');
check('its small guns turn all the way round, its barrel as far as it swings, and nothing touches', clip.bad.length === 0, clip);

const light = await page.evaluate(() => {
  const f = window.__fv3, out = { max: 0, white: 0, red: 0, n: 0 };
  window.go(420, i => { if (i % 8) return; const b = window.boss(), L = b.parts.filter(p => p.k === 'light'), S = f.spots.filter(s => s.pool.visible); if (S.length < 2) return; out.n++; L.forEach((p, k) => { const u = S[k].u; out.max = Math.max(out.max, Math.hypot(u.uB.value.x - (p.sx + f.rail3.grp.position.x - b.x), u.uB.value.z + f.info.scroll - p.sy)); const red = u.uC.value.r > 3 * u.uC.value.g; if (red !== p.caught > 0) out.wrong = (out.wrong || 0) + 1; red ? out.red++ : out.white++; }); });
  return out;
});
check('its searchlights\' pools lie where the game catches the ship, red while they have it', light.n > 20 && light.max < 0.1 && !light.wrong && light.white > 0 && light.red > 0, light);

const shot = await page.evaluate(() => {
  const f = window.__fv3, o = f.rail3, C = () => { const a = o.coils.instanceColor.array; return Array.from({ length: a.length / 3 }, (_, i) => +a[i * 3].toFixed(2)); }, out = { rest: 0 };
  for (let i = 0; i < 900 && !(window.boss().chargeT > 74); i++) window.go(1); out.rest = C(); let half = null, back = 0, glow = false;
  for (let i = 0; i < 90; i++) { f.step(1); f.draw(); const c = window.boss().chargeT; if (c > 36 && c < 40) half = C(); if (c > 0 && c < 4) { out.full = C(); glow = o.glow.visible; } back = Math.max(back, -o.core.slide.position.x); } out.half = half; out.back = +back.toFixed(1); out.glow = glow; window.go(120); out.home = +(-o.core.slide.position.x).toFixed(2); return out;
});
check('the rings round its barrel light up one after another as it winds up', shot.half && shot.full && shot.half[0] > 1.5 && shot.half[6] < 0.6 && shot.full.every(v => v > 1.5) && shot.rest.every(v => v < 0.8), shot);
check('its muzzle glows, and the barrel recoils and runs out again', shot.glow && shot.back > 7 && shot.home < 1.3, shot);

const star = await page.evaluate(() => { const f = window.__fv3; window.part('core').keep = window.part('core').maxhp * 0.58; window.part('core').hp = window.part('core').keep; let best = 0, off = 99; window.go(260, i => { if (i % 8) return; const F = window.sf("world.enemies.filter(e => e.type === 'flare' && !e.dead && e.r > 1)"); const S = f.spots.filter(s => s.pool.visible && !s.cone.visible); if (F.length && S.length === F.length) { best = Math.max(best, S.length); off = Math.min(off, Math.abs(S[0].u.uR.value - 4 - F[0].r)); } }); return { best, off }; });
check('its star shells have their pools of light', star.best >= 1 && star.off < 0.1, star);

const lost = await page.evaluate(() => { const f = window.__fv3, o = f.rail3, b = window.boss(); b.parts.forEach(p => { if (p.k !== 'core') { p.hp = 0; p.dead = true; } }); window.go(10); return { stubs: o.guns.filter(g => g.stub.visible).length, guns: o.guns.filter(g => g.m.grp.visible).length, cones: f.spots.filter(s => s.cone.visible).length }; });
check('shot off, its small guns leave stubs and its lights go out', lost.stubs === 6 && lost.guns === 1 && lost.cones === 0, lost);

const end = await page.evaluate(() => {
  const f = window.__fv3, c = window.part('core'); c.keep = 0; c.hp = 0; window.sf("(b => { b.parts.forEach(p => { p.hp = 0; }); })(world.enemies.find(e => e.type === 'boss'))"); let n = 0; const out = {};
  window.sf("(b => { const p = b.parts.find(q => q.k === 'core'); p.hp = 1; })(world.enemies.find(e => e.type === 'boss'))"); for (; n < 900 && window.boss(); n += 10) { const b = window.boss(); if (!b.dying && n % 30 === 0) window.sf("(b => { const p = b.parts.find(q => q.k === 'core'); world.shots.push({ x: b.x + p.ox, y: b.y + p.oy + 4, vx: 0, vy: -1, dmg: 99, r: 6, kind: 'v', life: 60 }); })(world.enemies.find(e => e.type === 'boss'))"); f.step(10); f.draw(); if (b.dying) out.dying = true; }
  out.gone = !window.boss(); f.draw(); const o = f.rail3; out.wreck = !!o && o.dead === 1 && o.grp.visible; const z = o && o.grp.position.z; f.step(30); f.draw(); out.still = !!o && Math.abs(o.grp.position.z - z) < 0.01; out.cones = f.spots.filter(s => s.pool.visible).length; for (let i = 0; i < 200 && f.rail3; i++) { f.step(20); f.draw(); } out.left = !f.rail3; return out;
});
check('beaten, it stays as a burnt wreck on its rails and leaves with the ground', end.dying && end.gone && end.wreck && end.still && end.cones === 0 && end.left, end);
check('no errors', errors.length === 0, errors.slice(0, 5));

await browser.close();
console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
