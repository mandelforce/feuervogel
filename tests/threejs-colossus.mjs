/* The Three.js demo (demos/threejs/), level 2's boss: the Sand Colossus as a 3D model (models-colossus.js). The fight is the game's own.
   Plays level 2 up to the boss and checks: the model stands where the game has it and turns with it, as wide and long as its art; its guns point where the game aims them and can turn
   all the way round without touching anything; its tracks run with the ground; what it drives over is crushed; the cracks in its armour glow brighter as its core is worn down;
   its sandstorm is seen; in its last stand its aim lines are; beaten, a burnt wreck stays and leaves with the ground.
   Serve the folder (python3 -m http.server), then: node tests/threejs-colossus.mjs [--verbose]; FRONT=beast, grille or plain checks its other faces */
import { chromium } from 'playwright';
import { clipOf, heightOf } from './threejs-clip.mjs';

const BASE = (process.env.STARFALL_URL || 'http://localhost:8000/').replace(/\/?$/, '/'), VERBOSE = process.argv.includes('--verbose');
let pass = 0, fail = 0;
const t0 = Date.now(), check = (name, ok, info) => { if (VERBOSE) console.log(((Date.now() - t0) / 1000).toFixed(0) + ' s'); if (ok) { pass++; if (VERBOSE) console.log('ok   ' + name + '  ' + JSON.stringify(info)); } else { fail++; console.log('FAIL ' + name + '  ' + JSON.stringify(info)); } };
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), page = await browser.newPage({ viewport: { width: 300, height: 480 } }), errors = [];
page.on('pageerror', e => errors.push(e.message));
page.on('console', m => { if (m.type() === 'error' && !/leaderboard|workers\.dev|Failed to load resource|net::ERR/i.test(m.text())) errors.push(m.text()); });
await page.goto(BASE + 'demos/threejs/?level=2&god=1&sound=0&clouds=0' + (process.env.LAND ? '&land=' + process.env.LAND : '') + (process.env.FRONT ? '&front=' + process.env.FRONT : ''));
await page.waitForFunction(() => { const f = window.__fv3; return f && f.info && f.info.level === 2 && f.info.state === 'play' && document.getElementById('loading').style.display === 'none'; }, null, { timeout: 90000 });

const at = await page.evaluate(() => {
  const f = window.__fv3; f.opt.paused = true; let n = 0; while (!f.info.boss && n < 20000) { f.step(100); n += 100; }
  window.sf = document.querySelector('iframe').contentWindow.__sf; window.boss = () => window.sf("world.enemies.find(e => e.type === 'boss')");
  /* (its armour holds until the test wants it down) */
  window.go = (n, each) => { for (let i = 0; i < n; i++) { const b = window.boss(); if (b && !b.dying) b.parts.forEach(p => { if (!p.dead) p.hp = Math.max(p.hp, p.keep === undefined ? p.maxhp : p.keep); }); f.step(1); f.groundWork(); f.groundWork(); if (i % 8 === 0 || i === n - 1) f.draw(); if (each) each(i); } };
  window.go(260); const o = f.fort3, b = window.boss(); return { n, kind: b && b.kind, model: !!o, cards: f.cards.has(o ? o.id : -1), warn: f.B.warn.slice() };
});
check("level 2's boss is the Sand Colossus and has its 3D model, not a picture", at.kind === 'fortress' && at.model && !at.cards, at);

const pose = await page.evaluate(() => {
  const f = window.__fv3, o = f.fort3, V = o.grp.position.constructor; window.go(200); const b = window.boss(); o.grp.updateMatrixWorld(true);
  const out = { dx: 0, turn: Math.abs(o.grp.rotation.y + (b.hd || 0)), hd: b.hd, err: 0, off: 0, guns: o.guns.length };
  b.parts.forEach((p, i) => { const y = o.guns[i].m.yaw, p0 = y.localToWorld(new V()), v = y.localToWorld(new V(10, 0, 0)).sub(p0), a = Math.atan2(v.z, v.x) - p.ang; out.err = Math.max(out.err, Math.abs(Math.atan2(Math.sin(a), Math.cos(a)))); const q = o.grp.position; out.off = Math.max(out.off, Math.hypot(p0.x - q.x - p.ox, p0.z - q.z - p.oy)); });
  const box = [99, -99, 99, -99], w = new V(), hull = [o.tilt.children[0], ...o.belts]; for (const m of hull) { const P = m.geometry.attributes.position; for (let i = 0; i < P.count; i++) { box[0] = Math.min(box[0], P.getX(i)); box[1] = Math.max(box[1], P.getX(i)); box[2] = Math.min(box[2], P.getZ(i)); box[3] = Math.max(box[3], P.getZ(i)); } } out.box = box.map(v => +v.toFixed(1));
  /* the belts' upper side faces up (they were once built inside out, for every tank) */
  const P = o.belts[0].geometry.attributes.position, a = new V(), c = new V(); out.up = 0; out.down = 0; for (let i = 0; i < P.count; i += 3) { w.fromBufferAttribute(P, i); a.fromBufferAttribute(P, i + 1).sub(w); c.fromBufferAttribute(P, i + 2).sub(w); if (w.y < 12) continue; const n = a.cross(c); if (Math.abs(n.y) > 0.9 * n.length()) n.y > 0 ? out.up++ : out.down++; }
  return out;
});
check('it turns with the game, and its guns stand and point where the game has them', pose.guns === 6 && pose.turn < 0.01 && pose.err < 0.01 && pose.off < 2.5, pose);
check('it is as wide and long as its art (96 x 112)', Math.abs(pose.box[1] - pose.box[0] - 96) < 3 && Math.abs(pose.box[3] - pose.box[2] - 112) < 3, pose.box);
const high = await page.evaluate(heightOf, ['fort3', 0]);
check('it stands over half as high as it is wide, and the ship is still seen whole over its great turret', high.tall > 50 && high.on === 1 && high.sorts < 32 && !high.raw && !high.still && high.hides > 40, high);
check("the tracks' upper side can be seen", pose.up > 0 && pose.down === 0, pose);
const clip = await page.evaluate(clipOf, 'fort3');
check('its guns can turn all the way round and touch neither each other nor the hull', clip.bad.length === 0, clip);

const run = await page.evaluate(() => {
  const f = window.__fv3, o = f.fort3, b = window.boss(), r0 = o.run.slice(), g0 = b.y - f.info.scroll; window.go(120);
  const flat = () => [...f.chunks.values()].some(r => (r.trees ? r.trees.children.flatMap(m => m.userData.trees) : []).concat(r.plants ? r.plants.list : []).some(t => t.flat)); for (let i = 0; i < 6 && !flat(); i++) window.go(80); /* (sparse scrub on the new land: on until it has met some) */
  const under = { standing: 0, flat: 0, all: 0 }, hd = b.hd || 0, c = Math.cos(hd), s = Math.sin(hd), wy = b.y - f.info.scroll;
  for (const rec of f.chunks.values()) for (const t of [...(rec.trees ? rec.trees.children.flatMap(m => m.userData.trees) : []), ...(rec.plants ? rec.plants.list : [])]) { under.all++; if (t.flat) under.flat++; const dx = t.x - b.x, dy = t.y - wy; if (!t.gone && Math.abs(dx * c + dy * s) < 44 && Math.abs(dy * c - dx * s) < 52) under.standing++; }
  return { ran: o.run.map((v, i) => +(v - r0[i]).toFixed(1)), ground: +(wy - g0).toFixed(1), under };
});
check('its tracks run with the ground (it backs away up the screen)', run.ground < -20 && run.ran.every(v => Math.abs(v - run.ground) < 12), run);
check('what it drives over is crushed, nothing stands up through it', run.under.standing === 0 && run.under.flat > 0, run.under);

const hurt = await page.evaluate(() => {
  const f = window.__fv3, o = f.fort3, b = window.boss(), core = b.parts.find(p => p.k === 'core'), out = { whole: o.K.mats.hull.emissiveIntensity, storm: 0 };
  core.keep = core.hp = core.maxhp * 0.8; window.go(230, () => { out.storm = Math.max(out.storm, f.info.storm ? f.info.storm[0] : 0); }); out.sand = f.sandN; out.at80 = o.K.mats.hull.emissiveIntensity; window.go(360);
  core.keep = core.hp = core.maxhp * 0.28; window.go(40); out.at28 = o.K.mats.hull.emissiveIntensity; /* (the second sandstorm comes before the last stand) */ for (let i = 0; i < 1500 && !b.last; i += 10) window.go(10); out.last = !!b.last; const cv = document.createElement('canvas'); cv.width = 448; cv.height = 900; const x = cv.getContext('2d', { willReadFrequently: true }), px = () => { x.clearRect(0, 0, 448, 900); f.B.drawOverlay(x, 0, 0); const d = x.getImageData(0, 0, 448, 900).data; let k = 0; for (let i = 3; i < d.length; i += 4) if (d[i]) k++; return k; };
  for (let i = 0; i < 900 && !(b.wind > 12); i++) { b.parts.forEach(p => { if (!p.dead) p.hp = p.keep === undefined ? p.maxhp : p.keep; }); f.step(1); } f.draw(); out.wind = b.wind || 0; const w = b.wind; out.lines = px(); b.wind = 0; out.none = px(); b.wind = w; return out;
});
check('the cracks in its armour glow brighter as its core is worn down', hurt.whole < 0.1 && hurt.at80 > hurt.whole && hurt.at28 > hurt.at80 * 2, hurt);
check('its sandstorm comes, and sand is seen driving across the screen', hurt.storm > 0.2 && hurt.sand > 100, hurt);
check('in its last stand the aim lines are drawn', hurt.last && hurt.wind > 0 && hurt.lines > hurt.none + 100, hurt);

const end = await page.evaluate(() => {
  const f = window.__fv3, o = f.fort3, b = window.boss(); if (b.co) { /* (the new land: it burns, then the film shot; threejs-colossus-fight.mjs looks at both) */ window.sf("(e => { const c = e.parts.find(p => p.k === 'core'); e.last = true; c.hp = 1; c.armored = false; damagePart(e, c, 99999); })(world.enemies.find(e => e.type === 'boss')); 0"); for (let i = 0; i < 2400 && !window.sf('app.results'); i++) { f.step(1); if (i % 10 === 0) f.draw(); } }
  else { b.dying = 40; for (let i = 0; i < 70; i++) { f.step(1); if (i % 5 === 0) f.draw(); } } f.draw(); if (b.co) return { film: true, results: !!window.sf('app.results'), wreck: f.fort3 === o, blown: !o.guns[o.e.bp.findIndex(p => p.k === 'core')].m.grp.visible }; const out = { gone: !window.boss(), wreck: f.fort3 === o && !!o.dead, small: o.guns.filter(g => g.m.grp.visible).length };
  let n = 0; while (f.fort3 && n < 1500 && f.info.level === 2) { f.step(20); f.draw(); n += 20; } return Object.assign(out, { after: n, left: !f.fort3, level: f.info.level });
});
check('beaten, it stays as a burnt wreck, its turret askew (after the film shot: blown off), the small guns gone', end.film ? end.results && end.wreck && end.blown : end.gone && end.wreck && end.small === 1, end);
const warn = await page.evaluate(() => window.__fv3.B.warn.slice());
check('neither page nor bridge reports errors', errors.length === 0 && warn.length === 0, { errors, warn });
console.log(`${pass} passed, ${fail} failed`); await browser.close(); process.exit(fail ? 1 : 0);
