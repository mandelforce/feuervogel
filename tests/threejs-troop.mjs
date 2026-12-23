/* The Three.js demo (demos/threejs/), the soldiers as 3D models (models-troop.js), all drawn together, one draw for each part.
   Checks: riflemen and machine gunners side by side, each man staying what he is; each stands where the game has him and faces his way; his legs stride with the way he makes and rest when he does; what he has in his arms goes with what he does; men on the march keep step; those thrown by
   a blast, under a parachute and dead on the ground are there; no pictures; a crowd costs only a few draws and never more men than there is room for.
   Serve the folder (python3 -m http.server), then: node tests/threejs-troop.mjs [--verbose] */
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
  const P = () => f.troop3.parts, clean = () => sf("world.enemies.length = 0; world.parts = world.parts.filter(q => q.kind !== 'thrown'); world.decals.length = 0; chutes.length = 0; world.ebul.length = 0; world.shots.length = 0; 0");
  /* a field where a man can stand still: he is set each time, so the game's own rules do not move him */
  const put = (x, y, o) => { const e = sf(`(e => { world.enemies.push(e); return e; })(G('troop', ${x}, ${y} - world.scroll, { hd: 0, scared: 0 }))`); Object.assign(e, o); return e; };
  /* (the men are in two parts, the riflemen's and the gunners': `men` has them all, `near` the one nearest to a place of the game's) */
  const at = (k, i) => { const m = P()[k], a = m.instanceMatrix.array, j = i * 16, s = Math.hypot(a[j], a[j + 1], a[j + 2]); return { x: a[j + 12], y: a[j + 13], z: a[j + 14], s, fx: a[j + 8] / s, fz: a[j + 10] / s, up: a[j + 5] / s, ly: a[j + 9] / s }; }, counts = () => { const C = {}; for (const [k, m] of Object.entries(P())) if (m.count) { const q = k === 'man2' ? 'man' : k === 'mg' ? 'rifle' : k; C[q] = (C[q] || 0) + m.count; } return C; };
  const men = () => ['man', 'man2'].flatMap(k => Array.from({ length: P()[k].count }, (_, i) => Object.assign(at(k, i), { mg: k === 'man2' }))), near = (x, wy) => men().sort((a, b) => Math.hypot(a.x + 224 - x, a.z - wy) - Math.hypot(b.x + 224 - x, b.z - wy))[0];
  clean(); f.draw(); out.none = counts(); const c = sf('W / 2');
  /* where he is, which way */
  const a = put(c, 100, { hd: 0, idle: 999 }), b = put(c + 30, 130, { hd: Math.PI / 2, idle: 999 }); f.draw(); const A = near(a.wx, a.wy), B = near(b.wx, b.wy); out.off = [[a, A], [b, B]].map(([e, m]) => Math.hypot(m.x + 224 - e.wx, m.z - 1 - e.wy)); out.face = [[A.fx, A.fz], [B.fx, B.fz]].map(v => v.map(q => +q.toFixed(2))); out.idleArms = counts(); { const g = P().man.geometry; g.computeBoundingBox(); out.wide = +((g.boundingBox.max.x - g.boundingBox.min.x) * A.s).toFixed(1); }
  /* strides: walked by hand along x, a pixel a frame's third */
  const rest = [at('leg', 0).ly, at('leg', 1).ly]; let far = 0, opp = 0; b.dead = true; a.idle = 0; for (let i = 0; i < 60; i++) { a.wx += 0.32; f.info.gf++; a.idle = 0; sf('world.enemies.splice(1); 0'); f.draw(); const l = at('leg', 0).ly, q = at('leg', 1).ly; far = Math.max(far, Math.abs(l - q)); if (Math.abs(l - q) > 0.5) opp += Math.sign(l) !== Math.sign(q) ? 1 : 0; } out.rest = Math.abs(rest[0] - rest[1]); out.far = +far.toFixed(2); out.opp = opp;
  /* what each does, what he has in his arms */
  const kinds = {}, one = (n, o) => { clean(); put(c, 120, o); f.draw(); kinds[n] = Object.keys(counts()).filter(k => k !== 'man' && k !== 'leg').join('+'); };
  one('walk', {}); one('march', { march: true, lane: 0, v: 0.2 }); one('run', { scared: 50 }); one('flag', { flag: true }); one('crate', { carry: true }); one('hose', { spray: true }); one('gun', { post: { wx: c + 12, wy: 120 - f.info.scroll, cd: 5 } }); out.kinds = kinds;
  /* a column keeps step */
  clean(); for (let i = 0; i < 5; i++) put(c, 60 + i * 7, { march: true, lane: 0, v: 0.2 }); f.draw(); out.step = new Set([0, 1, 2, 3, 4].map(i => at('leg', i * 2).ly.toFixed(3))).size;
  /* the blast throws them, they fall, they lie there */
  clean(); for (let i = 0; i < 4; i++) put(c + i * 4, 120, { idle: 999 }); f.draw(); out.stay = [men().filter(m => m.mg).length]; sf(`blastTroops(${c} + 6, 124, 20); 0`); f.draw(); out.stay.push(men().filter(m => m.mg).length); out.thrown = [sf("world.parts.filter(q => q.kind === 'thrown').length"), men().length]; let high = 0; const y0 = men()[0].y; for (let i = 0; i < 60; i++) { f.step(1); sf('world.enemies.length = 0; 0'); f.draw(); if (sf("world.parts.some(q => q.kind === 'thrown')")) high = Math.max(high, men()[0].y - y0); } out.high = +high.toFixed(1); out.stay.push(men().filter(m => m.mg).length); out.dead = [sf("world.decals.filter(d => d.kind === 'body').length"), men().length]; out.lies = Math.max(...men().map(m => Math.abs(m.up)));
  /* parachutes: from the planes' height to the ground */
  clean(); sf(`chutes.push({ x: ${c}, y: 100, t: 0, life: 200, ph: 1 }); 0`); f.draw(); const q0 = men()[0], cn = at('canopy', 0); out.chute = [counts().canopy, +(cn.y - q0.y).toFixed(1), +Math.hypot(cn.x - q0.x, cn.z - q0.z).toFixed(1)]; sf('chutes[0].t = 199; 0'); f.draw(); out.fell = +(q0.y - men()[0].y).toFixed(1); sf('chutes[0].falling = 1; 0'); f.draw(); out.torn = counts().torn;
  /* a crowd, beyond the room there is */
  clean(); for (let i = 0; i < 130; i++) put(c - 60 + (i % 13) * 9, 40 + Math.floor(i / 13) * 9, { idle: 999 }); f.draw(); out.crowd = counts(); { const n = k => P()[k].geometry.attributes.position.count / 3; out.tris = Math.max(n('man') + n('rifle'), n('man2') + n('mg')) + 2 * n('leg'); out.gunners = P().man2.count; } out.draws = Object.values(P()).filter(m => m.visible).length; out.cards = f.cards.size; clean(); f.draw(); out.left = counts(); out.men = f.troopMen.size; out.warn = f.B.warn.slice(); return out;
});
/* the two armies' kits: the same parts for the same work, the Allies paler than the enemy from above, and few enough triangles */
const kits = await page.evaluate(async () => { const { troopKit, TROOP_LOOKS } = await import('./models-troop.js'), out = {};
  for (const look of TROOP_LOOKS) { const K = troopKit(look), n = k => K[k].attributes.position.count / 3, o = out[look] = { parts: Object.keys(K).sort().join(), tris: Math.max(n('man') + n('rifle'), n('man2') + n('mg')) + 2 * n('leg'), light: [] };
    /* how light each man is from straight above: the mean of his upward faces, by the area they show */
    for (const k of ['man', 'man2']) { const c = K[k].attributes.color.array, q = K[k].attributes.position.array; let sum = 0, area = 0; for (let i = 0; i < q.length; i += 9) { const a = (q[i + 5] - q[i + 2]) * (q[i + 6] - q[i]) - (q[i + 3] - q[i]) * (q[i + 8] - q[i + 2]); if (a <= 0) continue; area += a; sum += a * (0.21 * c[i] + 0.72 * c[i + 1] + 0.07 * c[i + 2]); } o.light.push(+(sum / area).toFixed(3)); } }
  return out; });
const none = o => Object.keys(o).length === 0;
check('no soldiers, nothing drawn', none(r.none) && none(r.left) && r.men === 0 && !r.warn.length, r);
check('each stands where the game has him', Math.max(...r.off) < 0.01, r);
check('he is small beside a house: four to five pixels across the shoulders', r.wide > 3.4 && r.wide < 5, r);
check('and faces his way', r.face[0][0] > 0.99 && r.face[1][1] > 0.99, r);
check('his legs stride, one against the other, and rest when he does', r.rest < 0.05 && r.far > 1 && r.opp > 20, r);
check('what he has in his arms goes with what he does', JSON.stringify(r.kinds) === JSON.stringify({ walk: 'rifle', march: 'rifle', run: 'up', flag: 'up+flag', crate: 'crate', hose: 'hose', gun: 'load' }), r);
check('men on the march keep step', r.step === 1, r);
check('a blast throws them into the air', r.thrown.join() === '4,4' && r.high > 5, r);
check('and the dead lie on the ground', r.dead[0] >= 1 && r.dead[0] === r.dead[1] && r.lies < 0.1, r);
check('half of them are machine gunners, and a man stays what he is as he is thrown and falls', r.gunners > 30 && r.gunners < 66 && r.stay[0] === 2 && new Set(r.stay).size === 1, r);
check('a parachutist hangs under his canopy, down from the planes to the ground', r.chute[0] === 1 && r.chute[1] > 7 && r.chute[2] < 4 && r.fell > 15 && r.torn === 1, r);
check('a crowd costs a few draws, no pictures, and no more than there is room for', r.crowd.man === 96 && r.draws <= 5 && r.cards === 0 && r.tris < 1100, r);
check('the Allies: the same parts as the enemy, clearly paler from above, no heavier', kits.axis.parts === kits.allied.parts && Math.min(...kits.allied.light) > 1.5 * Math.max(...kits.axis.light) && kits.allied.tris < 1100, kits);
check('no page errors', errors.length === 0, errors.slice(0, 5));
await browser.close();
console.log(fail ? `${fail} FAILED, ${pass} passed` : `all ${pass} passed`);
process.exit(fail ? 1 : 0);
