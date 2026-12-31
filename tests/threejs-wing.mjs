/* The Three.js demo (demos/threejs/), the Shadow Wing as 3D models (models-wing.js): the mini boss in the middle of each level, six ships. The fight is the game's own.
   Runs one level after another (or those named) and brings the Wing on by the game's own spawnWing. Checks, on each: it is that level's ship and a model, not a picture, where the game has it; as wide and long as its art; every
   muzzle where the game's shots start; the turret on its back turns all the way round and touches nothing, nor do its guns touch each other; before each attack the guns that will fire glow, and no others;
   they kick back as they fire; no shot starts hidden under it. On the first also: it comes in from above, climbs away when its time is up, smokes and burns as it is hurt; shot down it falls burning to the ground and its
   wreck leaves with it.
   Serve the folder (python3 -m http.server), then: node tests/threejs-wing.mjs [levels, e.g. 135] [--verbose] */
import { chromium } from 'playwright';

const BASE = (process.env.STARFALL_URL || 'http://localhost:8000/').replace(/\/?$/, '/'), VERBOSE = process.argv.includes('--verbose'), LEVELS = (process.argv.slice(2).find(a => /^[1-6]+$/.test(a)) || '123456').split('').map(Number);
let pass = 0, fail = 0; const t0 = Date.now();
const check = (name, ok, info) => { if (VERBOSE) console.log(((Date.now() - t0) / 1000).toFixed(0) + ' s'); if (ok) { pass++; if (VERBOSE) console.log('ok   ' + name + '  ' + JSON.stringify(info)); } else { fail++; console.log('FAIL ' + name + '  ' + JSON.stringify(info)); } };
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), page = await browser.newPage({ viewport: { width: 300, height: 480 } }), errors = [];
page.on('pageerror', e => errors.push(e.message));
page.on('console', m => { if (m.type() === 'error' && !/leaderboard|workers\.dev|Failed to load resource|net::ERR/i.test(m.text())) errors.push(m.text()); if (/not found in the game/.test(m.text())) errors.push(m.text()); });
for (const level of LEVELS) {
  await page.goto(BASE + 'demos/threejs/?level=' + level + '&god=1&sound=0&clouds=0', { timeout: 90000 });
  await page.waitForFunction(n => { const f = window.__fv3; return f && f.info && f.info.level === n && f.info.state === 'play' && document.getElementById('loading').style.display === 'none'; }, level, { timeout: 90000 });
  const L = 'level ' + level + ': ';
  const at = await page.evaluate(() => {
    const f = window.__fv3; f.opt.paused = true; window.sf = document.querySelector('iframe').contentWindow.__sf; f.step(60); window.sf('spawnWing(); 0'); window.wing = window.sf("world.enemies.find(e => e.type === 'wing')"); window.hold = 1;
    window.go = (n, until, each = 6) => { let i = 0; for (; i < n && !(until && until()); i++) { if (window.hold && !window.wing.dying) window.wing.hp = window.wing.maxhp * window.hold; f.step(1); if (i % each === 0) f.draw(); } f.draw(); return i; };
    window.go(8); const o = window.O = f.swings.get(window.wing.__fv), y0 = o && o.grp.position.y; window.go(110);
    return { v: o && o.v, game: window.wing.v, card: f.cards.has(window.wing.__fv), y: [y0, o.grp.position.y].map(v => +v.toFixed(1)), at: [o.grp.position.x + 224 - window.wing.x, o.grp.position.z + f.info.scroll - window.wing.y].map(v => +v.toFixed(2)), warn: f.B.warn.slice() };
  });
  check(L + "its Shadow Wing is a model, that level's own, where the game has it", at.v === level - 1 && at.game === at.v && !at.card && at.at.every(v => Math.abs(v) < 0.01) && !at.warn.length, at);
  if (level === LEVELS[0]) check('it comes in from high above', at.y[0] > at.y[1] + 20, at);

  const size = await page.evaluate(() => {
    const o = window.O, V = o.grp.position.constructor, v = new V(), B = [999, -999, 999, -999], M = o.V.muz, near = (P, a) => P.some(q => Math.hypot(q[0] - a[0], q[1] - a[1]) < 0.4); o.wings.forEach(w => { w.g.rotation.z = 0; }); o.guns.forEach(g => { g.m.position.z = 0; }); o.turret.rotation.y = 0; o.grp.updateMatrixWorld(true); const inv = o.body.matrixWorld.clone().invert();
    /* bins of half a unit from above, to see what a barrel shares with anything else */
    const list = m => { const P = m.geometry.attributes.position, C = m.geometry.attributes.color, out = []; for (let i = 0; i < P.count; i++) { if (C.getX(i) + C.getY(i) + C.getZ(i) < 0.03) continue; v.fromBufferAttribute(P, i).applyMatrix4(m.matrixWorld).applyMatrix4(inv); out.push([v.x, v.y, v.z]); } return out; };
    for (const m of o.skins) for (const [x, , z] of list(m)) { B[0] = Math.min(B[0], x); B[1] = Math.max(B[1], x); B[2] = Math.min(B[2], z); B[3] = Math.max(B[3], z); }
    const muz = o.guns.map(g => { g.m.getWorldPosition(v); v.applyMatrix4(inv); return [v.x + 50, v.z + 20]; }), want = [...M.burst, M.nose, ...M.ports || [], ...M.lanes || []];
    /* the turret turning: at each distance from its middle, the lowest it reaches there against the highest of all else (points a third of a unit apart on every face) */
    const T = [0, 0, 0], low = [], top = [], tris = (m, f) => { const P = m.geometry.attributes.position, C = m.geometry.attributes.color, a = new V(), b = new V(), c = new V(), p = new V(); for (let i = 0; i < P.count; i += 3) { if (C.getX(i) + C.getY(i) + C.getZ(i) < 0.03) continue; [a, b, c].forEach((q, k) => q.fromBufferAttribute(P, i + k).applyMatrix4(m.matrixWorld).applyMatrix4(inv)); const n = Math.min(60, Math.ceil(Math.max(a.distanceTo(b), b.distanceTo(c), c.distanceTo(a)) * 3)); for (let u = 0; u <= n; u++) for (let w = 0; w <= n - u; w++) f(p.copy(a).multiplyScalar(1 - (u + w) / n).addScaledVector(b, u / n).addScaledVector(c, w / n)); } };
    o.turret.getWorldPosition(v).applyMatrix4(inv); T[0] = v.x; T[2] = v.z; const R = p => Math.round(Math.hypot(p.x - T[0], p.z - T[2]) * 2);
    tris(o.turret, p => { const r = R(p); if (r > 9) low[r] = Math.min(low[r] === undefined ? 99 : low[r], p.y); }); for (const m of o.skins) if (m !== o.turret) tris(m, p => { const r = R(p); if (r <= low.length) top[r] = Math.max(top[r] === undefined ? -99 : top[r], p.y); });
    let gap = 99; low.forEach((y, r) => { gap = Math.min(gap, y - Math.max(top[r] || -99, top[r + 1] || -99, top[r - 1] || -99)); });
    const boxes = o.guns.map(g => { const q = list(g.m), a = k => [Math.min(...q.map(p => p[k])), Math.max(...q.map(p => p[k]))]; return [a(0), a(1), a(2)]; }); let cross = 0; boxes.forEach((a, i) => boxes.forEach((b, j) => { if (j > i && [0, 1, 2].every(k => a[k][0] < b[k][1] && b[k][0] < a[k][1])) cross++; }));
    return { box: B.map(q => +q.toFixed(1)), art: (c => { const D = c.getContext('2d').getImageData(0, 0, c.width, c.height).data, a = [999, -1, 999, -1]; for (let i = 3; i < D.length; i += 4) if (D[i]) { const x = (i >> 2) % c.width, y = (i >> 2) / c.width | 0; a[0] = Math.min(a[0], x); a[1] = Math.max(a[1], x); a[2] = Math.min(a[2], y); a[3] = Math.max(a[3], y); } return [a[1] - a[0] + 1, a[3] - a[2] + 1]; })(window.sf('SPR.wingV[' + o.v + '].c')), all: want.every(w => near(muz, w)), extra: muz.filter(m => !near(want, m)).length, n: muz.length, gap: +gap.toFixed(2), reach: low.length / 2, cross, tris: o.skins.reduce((a, m) => a + m.geometry.attributes.position.count / 3, 0) };
  });
  check(L + 'it is as wide and long as its art', Math.abs(size.box[1] - size.box[0] - size.art[0]) < 6 && Math.abs(size.box[3] - size.box[2] - size.art[1]) < 4 && Math.abs(size.box[0] + size.box[1]) < 0.6, size);
  check(L + "every gun's muzzle is where the game's shots start", size.all && !size.extra && size.n >= 3, size);
  check(L + 'its turret turns all the way round and touches nothing, its guns stand clear of each other', size.gap > 0.15 && size.cross === 0, size);

  const war = await page.evaluate(() => {
    const f = window.__fv3, o = window.O, w = window.wing, V = o.grp.position.constructor, v = new V(), out = { seq: o.V.seq, seen: {}, bad: 0, kick: {}, low: 0 }, sup = f.view; let last = null, top = 0;
    window.go(2600, () => { const name = o.V.seq[w.si]; if (w.leaving || (Object.keys(out.seen).length === o.V.seq.length && w.ph === 0)) return true; if (w.ph === 0) window.sf('world.ebul.length = 0; 0');
      if (w.ph === 1 && w.st > 6) { const lit = o.tells.filter(t => t.visible).length, want = window.sf('wingGuns(WING_V[' + o.v + "], '" + name + "').length"); if (lit !== want) out.bad++; out.seen[name] = lit; }
      if (w.ph === 2) { const k = Math.min(...o.guns.map(g => g.m.position.z)); out.kick[name] = +Math.min(out.kick[name] || 0, k).toFixed(1); }
      return false; }, 3);
    for (const m of o.skins) { m.geometry.computeBoundingBox(); const b = m.geometry.boundingBox; v.set(0, b.max.y, 0); m.localToWorld(v); top = Math.max(top, v.y); } out.top = +top.toFixed(1); return out;
  });
  check(L + 'before each attack the guns that will fire glow, and only they', war.seq.every(n => war.seen[n] > 0) && war.bad === 0, war);
  check(L + 'the guns kick back as they fire', ['burst', 'fan', 'curtain', 'lanes'].filter(n => war.seq.includes(n)).every(n => war.kick[n] < -1) && war.top < 37, war);

  if (level === LEVELS[0]) {
    const end = await page.evaluate(() => {
      const f = window.__fv3, o = window.O, w = window.wing, out = {}, n0 = () => { const c = new o.grp.position.constructor(-10, 5, -9); o.grp.updateMatrixWorld(true); o.body.localToWorld(c); return f.fire.p.filter(q => Math.hypot(q.x - c.x, q.z - c.z) < 9).length; }; /* the fire at the engine that is hit */ window.go(40, null, 1); out.whole = n0(); window.hold = 0.2; window.go(60, null, 1); out.hurt = n0(); out.y0 = o.grp.position.y;
      out.big = [o.grp.scale.x, w.hw / o.V.hw]; window.hold = 0; window.sf("(e => { e.hp = 0; kill(e); return 0; })(world.enemies.find(e => e.type === 'wing'))"); out.dying = w.dying; window.go(45); out.y1 = +o.grp.position.y.toFixed(1); out.mid = o.grp.scale.x; out.fold = +o.wings[0].g.rotation.z.toFixed(2); window.go(80, () => w.dead); window.go(8); out.wreck = f.swings.get(w.__fv) === o && o.dead === true; out.y2 = +o.grp.position.y.toFixed(1); out.small = o.grp.scale.x; out.lit = [o.eyes, ...o.flames, ...o.tells].some(q => q.visible);
      let n = 0; while (f.swings.size && n < 3000) { f.step(20); f.draw(); n += 20; } out.left = n;
      window.sf('spawnWing(); 0'); window.wing = window.sf("world.enemies.find(e => e.type === 'wing' && !e.dead)"); window.go(130); const q = f.swings.get(window.wing.__fv); window.hold = 1; window.wing.mt = 2495; const a = q.grp.position.y; window.go(60); out.away = +(q.grp.position.y - a).toFixed(1); window.go(600, () => window.wing.dead); window.go(8); out.gone = f.swings.size === 0; return out;
    });
    check('hurt, it smokes and burns', end.hurt > end.whole + 1, end);
    check('shot down it falls burning, a wing giving way, and lies as a wreck until that leaves the screen', end.dying > 80 && end.y1 < end.y0 - 3 && end.fold > 0.1 && end.wreck && end.y2 < end.y1 - 4 && !end.lit && end.left > 10 && end.left < 3000, end);
    check('in the air it is bigger, to hit as well as to see, and shrinks as it falls, to one and a half times its own size', end.big.every(k => Math.abs(k - 1.75) < 0.01) && end.mid < 1.74 && end.mid > 1.51 && end.small === 1.5, end);
    check('its time up, it climbs away and is gone', end.away > 5 && end.gone, end);
  }
}
check('no page errors', errors.length === 0, errors.slice(0, 5));
await browser.close();
console.log(fail ? `${fail} FAILED, ${pass} passed` : `all ${pass} passed`);
process.exit(fail ? 1 : 0);
