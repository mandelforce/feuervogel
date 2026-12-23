/* The Three.js demo (demos/threejs/), The Moth as a 3D model (models-moth.js) and the Ravens' first prototype in the air. The fight is the game's own.
   Starts the Campaign's second loop (?loop=2) and brings the duel of level 6 on at once. Checks: The Moth and the old hull are models, not pictures, over the middle of the wide world, The Moth above the
   other; its size, its eyespots, its engines and its guns are where the game has them; its wings beat and nothing of them reaches the body, the engines or the ground; the eyespots open and glow as it winds
   up its dust, and every puff is drawn where it can touch the ship; the engines flicker before a lunge and flare through it; it turns about to break off; shot down it falls burning to the ground and
   lies there as a wreck, which leaves with the ground; on its pad it stands with its wings still; the first pass has no Moth.
   Serve the folder (python3 -m http.server), then: node tests/threejs-moth.mjs [--verbose] */
import { chromium } from 'playwright';

const BASE = (process.env.STARFALL_URL || 'http://localhost:8000/').replace(/\/?$/, '/'), VERBOSE = process.argv.includes('--verbose');
let pass = 0, fail = 0; const t0 = Date.now();
const check = (name, ok, info) => { if (VERBOSE) console.log(((Date.now() - t0) / 1000).toFixed(0) + ' s'); if (ok) { pass++; if (VERBOSE) console.log('ok   ' + name + '  ' + JSON.stringify(info)); } else { fail++; console.log('FAIL ' + name + '  ' + JSON.stringify(info)); } };
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), page = await browser.newPage({ viewport: { width: 300, height: 480 } }), errors = [];
page.on('pageerror', e => errors.push(e.message));
page.on('console', m => { if (m.type() === 'error' && !/leaderboard|workers\.dev|Failed to load resource|net::ERR/i.test(m.text())) errors.push(m.text()); if (/not found in the game/.test(m.text())) errors.push(m.text()); });
await page.goto(BASE + 'demos/threejs/?level=6&loop=2&god=1&sound=0&clouds=0');
await page.waitForFunction(() => { const f = window.__fv3; return f && f.info && f.info.level === 6 && f.info.state === 'play' && document.getElementById('loading').style.display === 'none'; }, null, { timeout: 90000 });

const at = await page.evaluate(() => {
  const f = window.__fv3; f.opt.paused = true; window.sf = document.querySelector('iframe').contentWindow.__sf; f.step(60); window.sf('spawnProtoDuel(() => {}); 0');
  window.moth = window.sf("world.enemies.find(e => e.type === 'protoDuel' && e.hull === 'moth')"); window.old = window.sf("world.enemies.find(e => e.type === 'protoDuel' && e.hull === 'old')"); window.hold = 1;
  window.go = (n, each) => { for (let i = 0; i < n; i++) { if (window.hold && !window.moth.dying) { window.moth.hp = window.moth.maxhp * window.hold; window.old.hp = window.old.maxhp; } f.step(1); if (i % (each ? 3 : 10) === 0 || i === n - 1) { f.draw(); if (each) each(i); } } };
  window.go(6); window.M = f.ravens.get(window.moth.__fv); window.O = f.ravens.get(window.old.__fv); const y0 = window.M.grp.position.y, p0 = window.M.body.rotation.x; window.go(180);
  return { loops: f.B.loops(), moth: !!window.M && window.M.moth, old: !!window.O && !window.O.moth, cards: f.cards.has(window.moth.__fv) || f.cards.has(window.old.__fv), x: [window.moth.x, window.old.x], in: [y0, p0].map(v => +v.toFixed(2)), y: [window.M.grp.position.y, window.O.grp.position.y].map(v => +v.toFixed(1)), at: [window.M.grp.position.x + 224 - window.moth.x, window.M.grp.position.z + f.info.scroll - window.moth.y], warn: f.B.warn.slice() };
});
check('The Moth and the old hull are models, not pictures, where the game has them', at.loops === 1 && at.moth && at.old && !at.cards && !at.warn.length && at.at.every(v => Math.abs(v) < 0.01), at);
check('they fight over the middle of the wide world, The Moth above the other, and come in from above', at.x.every(x => x > 150 && x < 298) && at.y[0] - at.y[1] > 14 && at.in[0] > at.y[0] + 25 && at.in[1] > 0.2, at);

const size = await page.evaluate(() => {
  const o = window.M, V = o.grp.position.constructor, v = new V(), B = [99, -99, 99, -99]; o.wings.forEach(w => { w.fore.rotation.z = w.hind.rotation.z = 0; }); o.feel.rotation.set(0, 0, 0); o.grp.updateMatrixWorld(true); const inv = o.body.matrixWorld.clone().invert();
  for (const m of o.skins) { const P = m.geometry.attributes.position, C = m.geometry.attributes.color; for (let i = 0; i < P.count; i++) { if (C.getX(i) + C.getY(i) + C.getZ(i) < 0.03) continue; v.fromBufferAttribute(P, i).applyMatrix4(m.matrixWorld).applyMatrix4(inv); B[0] = Math.min(B[0], v.x); B[1] = Math.max(B[1], v.x); B[2] = Math.min(B[2], v.z); B[3] = Math.max(B[3], v.z); } }
  const spot = m => { m.getWorldPosition(v); v.applyMatrix4(inv); return [+v.x.toFixed(1), +v.z.toFixed(1)]; };
  return { box: B.map(q => +q.toFixed(1)), eyes: o.lenses.filter(l => l.material === o.eyeMat).map(spot), ring: window.__fv3.B.DUST.ring, jets: o.flames.map(spot), game: window.sf('protoEngines(SPR.protoMoth, 1)'), art: window.sf('[SPR.protoMoth.w, SPR.protoMoth.h]') };
});
check('it is as wide and long as its art', Math.abs(size.box[1] - size.box[0] - size.art[0]) < 3 && Math.abs(size.box[3] - size.box[2] - size.art[1]) < 3 && Math.abs(size.box[0] + size.box[1]) < 0.2, size);
check('its big eyespots and its engines are where the game has them', size.eyes.every(([x, z]) => Math.abs(Math.abs(x) - size.ring) < 0.1 && z === 2) && size.game.every(([x, z]) => size.jets.some(j => Math.hypot(j[0] - x, j[1] - z) < 1)), size);

/* the wings through their whole beat: do the engines and the hindwing keep clear of each other, and the wings of the feelers and the head? (points a quarter unit apart, in cells of half a unit) */
const clear = await page.evaluate(() => {
  const o = window.M, V = o.grp.position.constructor, a = new V(), b = new V(), c = new V(), p = new V(), K = o.K, out = { low: 99, feel: 99 };
  const cells = (g, f) => { const P = g.attributes.position, C = g.attributes.color; for (let i = 0; i < P.count; i += 3) { if (C.getX(i) + C.getY(i) + C.getZ(i) < 0.03) continue; a.fromBufferAttribute(P, i); b.fromBufferAttribute(P, i + 1); c.fromBufferAttribute(P, i + 2); const n = Math.min(40, Math.ceil(Math.max(a.distanceTo(b), b.distanceTo(c), c.distanceTo(a)) * 4)); for (let u = 0; u <= n; u++) for (let w = 0; w <= n - u; w++) f(p.copy(a).multiplyScalar(1 - (u + w) / n).addScaledVector(b, u / n).addScaledVector(c, w / n)); } };
  /* in the wing's own frame, right side: the engines (deeper than 1.2 below the hinge, clear of the root) against the hindwing turned by the most it trails the forewing */
  const pods = new Set(), key = (x, y, z) => Math.round(x * 2) + ',' + Math.round(y * 2) + ',' + Math.round(z * 2); cells(K.fore[0], q => { if (q.y < -0.3 && q.z < -1.9) pods.add(key(q.x, q.y, q.z)); out.low = Math.min(out.low, q.y); });
  out.hit = 0; for (const t of [-0.06, -0.03, 0, 0.02]) { const C = Math.cos(t), S = Math.sin(t); cells(K.hind[0], q => { if (pods.has(key(q.x * C - q.y * S, q.x * S + q.y * C, q.z))) { out.hit++; out.at = [q.x, q.y, q.z].map(v => +v.toFixed(1)); } }); }
  cells(K.feelers, q => { out.feel = Math.min(out.feel, q.z); }); out.feel = +out.feel.toFixed(1); out.low = +out.low.toFixed(1); return out;
});
check('the hindwings keep clear of the engines, whatever the beat', clear.hit === 0, clear);

const beat = await page.evaluate(() => { const o = window.M, F = [9, -9], H = [9, -9]; let odd = 0; window.go(150, () => { const [r, l] = o.wings; F[0] = Math.min(F[0], r.fore.rotation.z); F[1] = Math.max(F[1], r.fore.rotation.z); H[0] = Math.min(H[0], r.hind.rotation.z - r.fore.rotation.z); H[1] = Math.max(H[1], r.hind.rotation.z - r.fore.rotation.z); odd = Math.max(odd, Math.abs(r.fore.rotation.z + l.fore.rotation.z)); }); return { F, H, odd }; });
check('its wings beat together, the hindwings a little behind and never up through the forewings', beat.F[1] > 0.08 && beat.F[0] < -0.08 && beat.F[1] < 0.11 && beat.odd < 1e-6 && beat.H[1] < 0.021 && beat.H[0] > -0.1, beat);

const dust = await page.evaluate(() => {
  const f = window.__fv3, o = window.M, d = () => window.moth.dd, out = { rest: 0, tel: 0, most: 0, n: 0, off: 0, kinds: 0 }; Object.assign(window.moth.dd, { s: 'wait', t: 40 });
  window.go(38); out.rest = o.eyeMat.color.r; window.go(110, () => { if (d().s === 'tel') out.tel = Math.max(out.tel, o.eyeMat.color.r); if (d().s === 'spray') out.most = Math.max(out.most, o.open); const D = window.sf('world.dust'), P = f.dustP.p; out.n = Math.max(out.n, D.length); if (P.length !== D.length) out.off = 99; D.forEach((q, i) => { out.off = Math.max(out.off, Math.hypot(P[i].x + 224 - q.x, P[i].z + f.info.scroll - q.y)); }); });
  window.go(60); out.after = o.eyeMat.color.r; return out;
});
check('its eyespots open and glow as it winds up its dust, and close again', dust.rest < 1.2 && dust.tel > 3 && dust.most > 0.95 && dust.after < 1.3, dust);
check('every puff of dust is drawn where the game has it', dust.n > 40 && dust.off < 0.01, dust);
const veil = await page.evaluate(() => { const f = window.__fv3, c = document.createElement('canvas'); c.width = 448; c.height = 500; const x = c.getContext('2d', { willReadFrequently: true }), sum = () => { x.clearRect(0, 0, 448, 500); f.B.drawOverlay(x, 0, 0); const D = x.getImageData(168, 20, 100, 40).data; let n = 0; for (let i = 3; i < D.length; i += 4) n += D[i] > 0; return n / 4000; }; window.sf('world.veil = null; 0'); const a = sum(); window.sf('world.veil = { t: 200, age: 60 }; 0'); const b = sum(); window.sf('world.veil = null; 0'); return { a, b }; });
check('dust on the ship clouds the view', veil.a < 0.6 && veil.b > 0.95, veil);

const lunge = await page.evaluate(() => { const o = window.M, out = { dark: 0, lit: 0, len: 0, rest: 9, pitch: 0 }; window.hold = 0.3; window.go(2); window.go(370, () => { const f = o.flames[0]; if (window.moth.blink) out[f.visible ? 'lit' : 'dark']++; else if (window.moth.flare > 0.9) out.len = Math.max(out.len, f.scale.z); else if (!window.moth.flare) out.rest = Math.min(out.rest, f.scale.z); out.pitch = Math.max(out.pitch, o.body.rotation.x); }); return out; });
check('its engines flicker before a lunge and flare through it, its nose down', lunge.dark > 2 && lunge.lit > 2 && lunge.len > lunge.rest * 1.8 && lunge.pitch > 0.12, lunge);

const flee = await page.evaluate(() => { window.old.flee = true; const y = window.old.y; window.go(70); return { turn: +window.O.grp.rotation.y.toFixed(2), up: y - window.old.y }; });
check('it turns about to break off', Math.abs(flee.turn - Math.PI) < 0.05 && flee.up > 20, flee);

const fall = await page.evaluate(() => {
  const f = window.__fv3, o = window.M, V = o.grp.position.constructor, out = { y: [] }; window.hold = 0.15; window.go(20); window.hold = 0; const smoke0 = f.ravens.size; window.sf("kill(world.enemies.find(e => e.type === 'protoDuel' && e.hull === 'moth'))"); out.dying = window.moth.dying; const n0 = f.fire.p.length;
  for (let i = 0; i < 9; i++) { window.go(10); out.y.push(+o.grp.position.y.toFixed(1)); } out.fold = +o.wings[0].fore.rotation.z.toFixed(2); out.fire = f.fire.p.length - n0; window.go(12); out.dead = !!window.moth.dead; out.wreck = f.ravens.has(window.moth.__fv) && o.dead; out.lit = o.flames.some(q => q.visible) || o.lenses.some(q => q.visible); out.high = +(o.grp.position.y - Math.max(f.hAt(window.moth.x, o.e.wy), 0.5)).toFixed(1);
  let n = 0; while (f.ravens.has(window.moth.__fv) && n < 1500) { f.step(40); f.draw(); n += 40; } out.left = n; return out;
});
check('shot down it falls burning, one wing folding', fall.dying > 80 && fall.y.every((v, i) => !i || v < fall.y[i - 1]) && fall.y[8] < 14 && fall.fold > 0.45 && fall.fire > 10, fall);
check('its wreck lies on the ground, dark, or sinks, and leaves with the ground', fall.dead && fall.wreck && !fall.lit && fall.high < 4 && fall.left > 60 && fall.left < 1500, fall);

const pad = await page.evaluate(() => {
  const f = window.__fv3, g = window.sf("(() => { const e = E('proto', Object.assign({ x: 224, y: 120, wx: 224, wy: 120 - Math.floor(world.scroll), ground: true, keep: true, untarget: true, hull: 'moth' }, protoBox('proto', 'moth'))); world.enemies.push(e); return e; })()"); window.hold = 0; f.step(2); f.draw(); const o = f.ravens.get(g.__fv); if (!o) return null;
  for (let i = 0; i < 30; i++) { f.step(1); f.draw(); } const out = { y: +o.grp.position.y.toFixed(1), nose: +o.grp.rotation.y.toFixed(2), wing: o.wings[0].fore.rotation.z, jets: o.flames[0].visible }; g.escape = 1; for (let i = 0; i < 215; i++) { f.step(1); if (i % 5 === 0) f.draw(); } out.up = +o.grp.position.y.toFixed(1); out.jets2 = o.flames[0].visible; return out;
});
check('on its pad it stands still, nose up the screen; then it runs up its engines and climbs away', pad && pad.y < 13 && Math.abs(pad.nose - Math.PI) < 0.01 && Math.abs(pad.wing) < 1e-6 && !pad.jets && pad.up > 28 && pad.jets2, pad);

const menu = await page.evaluate(async () => { const f = window.__fv3; f.menu.open('level'); const b = document.querySelector('#menu [data-id=loop]'), a = b.textContent; b.click(); const c = document.querySelector('#menu [data-id=loop]').textContent, was = f.opt.loop; f.startLevel(6); return { a, c, was }; });
await page.waitForFunction(() => { const f = window.__fv3; return document.getElementById('loading').style.display === 'none' && f.info.state === 'play' && f.B.loops() === 0; }, null, { timeout: 60000 });
const first = await page.evaluate(() => { const f = window.__fv3; f.opt.paused = true; f.step(30); window.sf('spawnProtoDuel(() => {}); 0'); f.step(3); f.draw(); return { left: [...f.ravens.values()].map(o => o.moth) }; });
check('the menu switches the second loop off: the first pass flies the old hull alone', /ON/.test(menu.a) && /OFF/.test(menu.c) && menu.was === 0 && first.left.join() === 'false', { menu, first });
check('no page errors', errors.length === 0, errors.slice(0, 5));
await browser.close();
console.log(fail ? `${fail} FAILED, ${pass} passed` : `all ${pass} passed`);
process.exit(fail ? 1 : 0);
