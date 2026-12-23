/* The Three.js demo (demos/threejs/), the small things that fly as 3D models (models-small.js): the weapon pod, the homing missile, the Black Fortress's drone, the star shell. They fly as the game flies them.
   Puts them into level 3. Checks: models, not pictures, where the game has them; as big as their art; missiles and drones point where they fly, drones roll into a turn; a missile fired from the ground climbs from it, one
   fired in the air does not; the star shell's parachute shows only once it has burst; a pod shot down bursts into splinters, one that leaves the screen does not; all are taken away again.
   Serve the folder (python3 -m http.server), then: node tests/threejs-small.mjs [--verbose] */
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
  /* (nothing else about, no shots: only what the test puts there) */
  const clean = keep => { sf('world.shots.length = 0; world.ebul.length = 0; 0'); const E = sf('world.enemies'); for (let i = E.length - 1; i >= 0; i--) if (!keep.includes(E[i])) E.splice(i, 1); };
  const add = s => sf('(e => { world.enemies.push(e); return e; })(' + s + ')'), go = (n, keep, each) => { for (let i = 0; i < n; i++) { clean(keep); f.step(1); clean(keep); f.draw(); if (each) each(i); } }, of = e => f.smalls.get(e.__fv);
  clean([]); f.draw(); const c = sf('W / 2'), pod = add(`E('pod', { x: ${c - 70}, y: 60 })`), mis = add(`E('missile', { x: ${c}, y: 40, h: 1.2, v: 0.9, life: 420 })`), dr = add(`E('rdrone', { x: ${c + 50}, y: 40, h: PI / 2, side: 1 })`), fl = add(`E('flare', { x: ${c + 80}, y: 200, sx: ${c + 80}, sy: 200, tx: ${c + 80}, ty: 90, ft: 0, r: 0, life: 300 })`), all = [pod, mis, dr, fl];
  out.off = 0; out.head = 0; out.roll = 0; out.chute = []; out.low = 99;
  go(30, all, i => { for (const e of all) { const o = of(e); out.off = Math.max(out.off, Math.hypot(o.grp.position.x + 224 - e.x, o.grp.position.z + f.info.scroll - e.y)); } for (const e of [mis, dr]) { const d = Math.PI / 2 - e.h - of(e).grp.rotation.y; out.head = Math.max(out.head, Math.abs(Math.atan2(Math.sin(d), Math.cos(d)))); } out.roll = Math.max(out.roll, Math.abs(of(dr).body.rotation.z)); out.low = Math.min(out.low, of(mis).grp.position.y); });
  out.kinds = all.map(e => of(e).K.key); out.cards = f.cards.size; out.chute.push(of(fl).mesh.visible); go(30, all); out.chute.push(of(fl).mesh.visible, of(fl).glow.visible);
  out.size = all.map(e => { const g = of(e).mesh.geometry; g.computeBoundingBox(); const b = g.boundingBox; return [b.max.x - b.min.x, b.max.z - b.min.z].map(v => +v.toFixed(1)); }); out.night = of(pod).K.mat.emissiveIntensity;
  const top = o => { o.mesh.geometry.computeBoundingBox(); return o.grp.position.y + o.mesh.geometry.boundingBox.max.y; }; out.top = +top(of(pod)).toFixed(1);
  /* from the ground: beside a pop-up turret */
  const site = add(`G('flak', ${c - 40}, 120 - world.scroll, {})`); go(2, [pod, site]); out.gone = f.smalls.size; const m2 = add(`E('missile', { x: ${c - 40}, y: 114, h: -PI / 2, v: 0.9, life: 420 })`); out.climb = []; let nose = 0; go(40, [pod, site, m2], i => { if (i % 13 === 0) out.climb.push(+of(m2).grp.position.y.toFixed(1)); nose = Math.min(nose, of(m2).body.rotation.x); }); out.nose = +nose.toFixed(2);
  const n0 = f.fire.p.length; clean([]); f.draw(); out.burst = f.fire.p.length - n0; out.left = f.smalls.size;
  const p2 = add(`E('pod', { x: ${c}, y: H + 14 })`); f.draw(); out.there = f.smalls.size; const n1 = f.fire.p.length; clean([]); f.draw(); out.quiet = f.fire.p.length - n1; out.left2 = f.smalls.size; out.warn = f.B.warn.slice(); return out;
});
check('pod, missile, drone and star shell are models, not pictures', r.kinds.join() === 'pod,missile,rdrone,flare' && r.cards === 0 && !r.warn.length, r);
check('each is where the game has it', r.off < 0.01, r);
check('each is about as big as its art', r.size[0][0] > 16 && r.size[0][0] < 23 && r.size[0][1] < 25 && r.size[1][1] > 17 && r.size[1][1] < 22 && r.size[2][0] > 11 && r.size[2][0] < 17 && r.size[3][0] > 10 && r.size[3][0] < 17, r);
check('missile and drone point where they fly, and the drone rolls into its turn', r.head < 0.01 && r.roll > 0.3, r);
check('the pod lies under the shots, so none is hidden', r.top < 37, r);
check('the parachute shows once the star shell has burst', r.chute.join() === 'false,true,true', r);
check('a missile from the ground climbs, nose up; one fired in the air stays there', r.climb[0] < 16 && r.climb[1] > r.climb[0] && r.climb[2] > r.climb[1] && r.climb[3] > 31 && r.nose < -0.5 && r.low > 31, r);
check('a pod shot down bursts into splinters; one that leaves the screen does not', r.burst >= 15 && r.quiet <= 0, r);
check('all are taken away again', r.gone === 1 && r.left === 0 && r.there === 1 && r.left2 === 0, r);
check('no page errors', errors.length === 0, errors.slice(0, 5));
await browser.close();
console.log(fail ? `${fail} FAILED, ${pass} passed` : `all ${pass} passed`);
process.exit(fail ? 1 : 0);
