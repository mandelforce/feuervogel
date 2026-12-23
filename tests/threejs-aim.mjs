/* The Three.js demo (demos/threejs/): the player's aim and the ship's heart (main.js: AIM, seenAt, heart).
   Checks: ground targets are hit where they are seen (the middle of the 3D model as the camera shows it, carried up to the height of the shots), all over the screen, by shots, seekers, laser and Arc, and not at the
   flat game's old spot above it; planes are hit where they were; a boss's guns likewise; the laser's charge is shown on the ship (chargeLit), not as a ring round it; the dot shows the one spot where a bullet hurts, on top of the ship, and goes with it.
   Serve the folder (python3 -m http.server), then: node tests/threejs-aim.mjs [--verbose] */
import { chromium } from 'playwright';

const BASE = (process.env.STARFALL_URL || 'http://localhost:8000/').replace(/\/?$/, '/'), VERBOSE = process.argv.includes('--verbose');
let pass = 0, fail = 0;
const check = (name, ok, info) => { if (ok) { pass++; if (VERBOSE) console.log('ok   ' + name + '  ' + JSON.stringify(info)); } else { fail++; console.log('FAIL ' + name + '  ' + JSON.stringify(info)); } };
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), errors = [], notes = [];
async function open(level) {
  const page = await browser.newPage({ viewport: { width: 280, height: 450 } }); page.on('pageerror', e => errors.push(e.message)); page.on('console', m => { if (/not found in the game/.test(m.text())) notes.push(m.text()); });
  await page.goto(BASE + `demos/threejs/?level=${level}&god=1&sound=0&quality=low&clouds=0`);
  await page.waitForFunction(() => { const f = window.__fv3; return f && f.info && f.info.state === 'play' && document.getElementById('loading').style.display === 'none'; }, null, { timeout: 90000 });
  await page.evaluate(() => {
    const f = window.__fv3, sf = window.sf = document.querySelector('iframe').contentWindow.__sf; f.opt.paused = true; f.step(500);
    sf('world.enemies.length = 0; world.shots.length = 0; world.ebul.length = 0; 0');
    /* a point of the 3D world, as the camera shows it, on the plane of the shots: the game's x, y */
    window.onPlane = v => { const c = f.camera.position, t = (c.y - 37) / (c.y - v.y); return [c.x + (v.x - c.x) * t + 224, c.z + (v.z - c.z) * t + f.info.scroll]; };
    window.mid = o => { const b = new o.position.constructor(), q = []; o.updateMatrixWorld(true); o.traverse(m => { if (m.isMesh && !m.isInstancedMesh && m.visible) { m.geometry.computeBoundingBox(); const g = m.geometry.boundingBox; for (const p of [g.min, g.max]) q.push(p.clone().applyMatrix4(m.matrixWorld)); } }); const r = k => (Math.min(...q.map(p => p[k])) + Math.max(...q.map(p => p[k]))) / 2; b.set(r('x'), r('y'), r('z')); return b; };
  });
  return page;
}
const [p2, p3] = await Promise.all([open(2), open(3)]);

const r = await p2.evaluate(() => {
  const f = window.__fv3, sf = window.sf, out = { shots: [], old: 0, aim: [] };
  for (const type of ['tank', 'bunker', 'flak']) for (const y of [40, 150, 270]) for (const dx of [-85, 0, 85]) {
    sf('world.enemies.length = 0; world.shots.length = 0; world.ebul.length = 0; 0');
    sf(`window.tt = G('${type}', vfCam() + SW / 2 + ${dx}, ${y} - world.scroll, { hp: 1e6, noGuard: true }); tt.t = 5; world.enemies.push(tt); groundPos(tt); 0`);
    for (let i = 0; i < 9; i++) f.draw();
    const id = sf('tt.__fv'), o = [f.tanks, f.defs].map(m => m.get(id)).find(Boolean); if (!o) { out.shots.push([type, y, dx, 'no model']); continue; }
    const s = window.onPlane(window.mid(o.grp)), w = sf('fvSeen(tt, tt.x, tt.y)'), e = sf('[tt.x, tt.y]');
    /* one still shot there: does the game's own test take it? */
    const hit = (x, y1) => { sf(`tt.hp = 1e6; world.shots.length = 0; world.shots.push({ x: ${x}, y: ${y1}, vx: 0, vy: 0, a: 0, dmg: 1, k: 's', w: 1, h: 1, c: 1, rg: 1e9, dd: 0 }); 0`); f.step(1); const h = sf('tt.hp') < 1e6; sf('world.shots.length = 0; 0'); return h; };
    const hh = sf('tt.hh'); out.shots.push([type, y, dx, Math.round((s[0] - w[0]) * 10) / 10, Math.round((s[1] - w[1]) * 10) / 10, hit(...s), Math.round((s[1] - e[1]) * 10) / 10]);
    if (w[1] - e[1] > 6 && hit(e[0], e[1] - hh + 1)) out.old++;
  }
  /* the other weapons: all aim through the same place */
  sf(`world.enemies.length = 0; window.tt = G('bunker', vfCam() + SW / 2 + 60, 60 - world.scroll, { hp: 1e6, noGuard: true }); world.enemies.push(tt); groundPos(tt); 0`); f.draw(); f.draw();
  const w = sf('fvSeen(tt, tt.x, tt.y)'); out.seek = Math.hypot(...sf('targetPos(tt)').map((v, i) => v - w[i])); out.arc = sf(`[!!arcTouch(${w[0]}, ${w[1]}), !!arcTouch(tt.x, tt.y - tt.hh + 1)]`);
  /* planes: as in the flat game */
  sf(`window.pl = E('fighter', { x: vfCam() + 60, y: 60, hp: 9 }); 0`); out.plane = sf('fvSeen(pl, pl.x, pl.y).join() === [pl.x, pl.y].join()');
  return out;
});
check('every changed line was found in the game', notes.length === 0, notes);
check('a ground target is hit where it is seen: within 3 px, top to bottom, left to right', r.shots.length === 27 && r.shots.every(q => q[5] === true && Math.abs(q[3]) < 3 && Math.abs(q[4]) < 3), r.shots);
check('and no longer at the old spot above it', r.old === 0, r.old);
check('seekers and the Arc aim at the same place', r.seek < 0.01 && r.arc[0] && !r.arc[1], [r.seek, r.arc]);
check('planes are hit where they were', r.plane, r.plane);

const h = await p3.evaluate(() => {
  const f = window.__fv3, sf = window.sf, out = {};
  /* the heart */
  sf('player.inv = 0; world.enemies.length = 0; world.ebul.length = 0; 0'); f.step(1); f.draw(); const p = f.info.p, a = window.onPlane(f.heart.position); out.dot = [f.heart.visible, Math.hypot(a[0] - p.x, a[1] - p.y), f.heart.material.depthTest, f.halo.renderOrder < f.heart.renderOrder && f.heart.renderOrder < f.shots3.parts.orb.renderOrder];
  /* the laser's charge, on the ship */
  const at = (c, over) => { sf(`player.charge = ${c}; overheatT = ${over || 0}; 0`); f.info.p = f.B.info().p; f.draw(); return [f.chargeU.value.z, f.chargeU.value.w, f.chargeDim.value, f.halo.visible ? f.halo.scale.x : 0, f.heart.scale.x]; };
  out.charge = [at(0), at(50), at(100), at(0, 90)]; sf('player.charge = 0; overheatT = 0; 0'); f.step(1);
  /* the boss, a ground one: each gun is hit where the camera shows it */
  sf("world.enemies.length = 0; spawnBoss(); 0"); for (let i = 0; i < 1500 && !sf("world.enemies.some(e => e.type === 'boss' && e.y > 60)"); i++) f.step(1); f.draw(); f.draw();
  const L = [f.fort3, f.rail3].find(Boolean); out.boss = L ? sf("window.bb = world.enemies.find(e => e.type === 'boss'); bb.parts.map(p => fvSeen(bb, bb.x + p.ox, bb.y + p.oy, p))").map((w, i) => { const s = window.onPlane(L.guns[i].m.grp.getWorldPosition(L.grp.position.clone())); return Math.hypot(s[0] - w[0], s[1] - w[1]); }) : [];
  f.B.god = f.opt.god = false; sf("player.inv = 0; player.dead = false; world.enemies.length = 0; world.ebul.length = 0; run.shield = 0; 0"); const lives = f.info.lives; sf('eshot(player.x, player.y, 0, 0); 0'); f.step(2); f.draw(); out.gone = [f.info.p.dead, f.heart.visible, lives]; return out;
});
check('the dot marks the ship\'s heart, over the ship and under the enemy\'s bullets', h.dot[0] && h.dot[1] < 0.6 && h.dot[2] === false && h.dot[3], h.dot);
{ const [none, half, full, over] = h.charge; check('the laser\'s charge runs out from the orb: none, half way, ready and brightest; overheated, the lines are dark; the orb itself keeps its size', none.join() === '0,0,0,0,1' && half[0] === 0.5 && half[2] === 1 && full[0] === 1 && full[1] > half[1] && full[3] > half[3] && half[3] > 0 && over[1] === 0 && over[2] === 1 && over[3] === 0 && h.charge.every(q => q[4] === 1), h.charge); }
check('a boss\'s guns are hit where they are seen, within 3 px', h.boss.length > 2 && h.boss.every(d => d < 3), h.boss);
check('a bullet there hits; the dot goes with the ship', h.gone[0] && !h.gone[1], h.gone);
check('no page errors', errors.length === 0, errors.slice(0, 5));
await browser.close();
console.log(fail ? `${fail} FAILED, ${pass} passed` : `all ${pass} passed`);
process.exit(fail ? 1 : 0);
