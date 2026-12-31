/* The Three.js demo (demos/threejs/), everything that is fired as 3D models (models-shots.js), and the balance of the effects. Level 3, by night, where they glared most.
   Checks: every kind of enemy bullet and every shot of the player's is a model where the game has it, pointing where it flies, no longer painted; a mortar's shell flies high while the mark on the ground stays painted;
   what is to be picked up is a model too (each weapon in small in its ball, or its letter), below a bullet over it, and does not glare; the Arc and the great laser are there; all are gone when the game's are; and neither bullets, a hit, a big blast nor the player's own fire turn much of the picture white; hits throw splinters, a volley flashes at the nose.
   Serve the folder (python3 -m http.server), then: node tests/threejs-shots.mjs [--verbose] */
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
  const f = window.__fv3, sf = document.querySelector('iframe').contentWindow.__sf, out = {}; f.opt.paused = true; f.step(1200); f.keepChunks(20);
  const clean = () => { sf('(() => { world.shots.length = world.ebul.length = world.enemies.length = world.items.length = world.parts.length = arcs.length = 0; beam = null; player.charge = 0; player.x = vfCam() + 112; player.y = 260; })()'); };
  const n = k => f.shots3.parts[k].count, all = () => Object.fromEntries(Object.entries(f.shots3.parts).filter(([, m]) => m.count).map(([k, m]) => [k, m.count]));
  /* where the i-th of a kind is, in the game's coordinates, and its heading */
  const at = (k, i = 0) => { const e = f.shots3.parts[k].instanceMatrix.array, o = i * 16; return { x: e[o + 12] + 224, y: e[o + 14] + f.info.scroll, h: e[o + 13], a: Math.atan2(e[o + 10], e[o + 8]) }; };
  /* what the overlay has painted near a place */
  const ink = (x, y, r = 9) => { const d = f.ov.getContext('2d').getImageData(Math.round(x - r), Math.round(y - r), 2 * r, 2 * r).data; let c = 0; for (let i = 3; i < d.length; i += 4) if (d[i] > 8) c++; return c; };
  const c2 = document.createElement('canvas'), g = c2.getContext('2d', { willReadFrequently: true }), cv = f.renderer.domElement; c2.width = 150; c2.height = 240;
  const light = () => { f.draw(); g.drawImage(cv, 0, 0, 150, 240); const d = g.getImageData(0, 0, 150, 240).data; let m = 0, w = 0; for (let i = 0; i < d.length; i += 4) { const y = 0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2]; m += y; if (y > 200) w++; } return [+(m / 36000).toFixed(1), +(100 * w / 36000).toFixed(2)]; };
  sf('player.cd = player.mcd = 99; 0'); clean(); f.step(12); /* (the last volley's flash and hits fade first) */ clean(); f.draw(); out.none = all(); const cam = sf('vfCam()');
  const KIND = { s: 'orb', B: 'big', shell: 'shell', flak: 'flak', rocket: 'rocket', srocket: 'salvo', mega: 'mega', amine: 'mine', fbomb: 'bomb' };
  out.foe = {}; let i = 0; for (const [k, m] of Object.entries(KIND)) { clean(); const x = cam + 20 + 20 * i++, y = 90; sf(`world.ebul.push({ x: ${x}, y: ${y}, vx: 1, vy: 1, a: 0.8, r: 2, kind: '${k}', life: 200, max: 200, fuse: 9 }); 0`); f.draw(); const p = at(m); out.foe[k] = [n(m), Math.hypot(p.x - x, p.y - y) < 0.01, ink(x, y)]; if (k === 'shell') out.heading = p.a; }
  clean(); sf(`world.ebul.push({ x: ${cam + 60}, y: 100, sx: ${cam + 60}, sy: 60, tx: ${cam + 60}, ty: 150, vx: 0, vy: 0, r: 0, kind: 'mortar', life: 50, max: 100, a: 0 }); 0`); let mark = 0; for (let k = 0; k < 8; k++) { f.step(1); f.draw(); mark = Math.max(mark, ink(cam + 60, 150)); } out.mortar = [n('mortar'), at('mortar').h, mark];
  const X = cam + 40; const SH = { lance: `{ k: 'l', lv: 3, w: 6, h: 14, t: 9 }`, laser: `{ k: 's', hl: 3, a: -PI / 2 }`, dart: `{ k: 's', sl: 3, rk: 0, a: -PI / 2 }`, seeker: `{ k: 'h', lv: 3 }`, bolt: `{ k: 'l', w: 2, h: 12, drone: true }` };
  out.mine = {}; for (const [m, o] of Object.entries(SH)) { clean(); sf(`world.shots.push(Object.assign({ x: ${X}, y: 120, vx: 0, vy: -5 }, ${o})); 0`); f.draw(); const p = at(m); out.mine[m] = [n(m), Math.abs(p.x - X) < 0.01, Math.abs(p.a + Math.PI / 2) < 0.01, ink(X, 120)]; }
  clean(); sf('(() => { const pts = []; for (let k = 0; k < 12; k++) pts.push([player.x, player.y - 12 - k * 8]); arcs.push({ pts, w: 3, hit: true, f: gf, edge: 0 }); })()'); f.draw(); out.arc = [f.shots3.rope.mesh.visible, f.shots3.rope.n, ink(sf('player.x'), 200)];
  clean(); sf('beam = { t: 60, max: 100, w: 16 }; 0'); f.draw(); { const q = f.shots3.ray.mesh; out.beam = [q.visible, Math.abs(q.position.x + 224 - sf('player.x')), Math.abs(q.position.z + f.info.scroll - sf('player.y') + 18), q.material.uniforms.size.value.y, ink(sf('player.x'), 120)]; } clean(); f.draw(); out.dark3 = [f.shots3.rope.mesh.visible, f.shots3.ray.mesh.visible];
  /* to be picked up: each kind, and a spark about to go out (it flickers) */
  out.items = {}; for (const [k, o] of Object.entries({ S: "kind: 'W', w: 'S'", L: "kind: 'W', w: 'L'", H: "kind: 'W', w: 'H'", A: "kind: 'W', w: 'A'", nova: "kind: 'B', w: 'S'", medal: "kind: 'M'", gem: "kind: 'A'", spark: "kind: 'S', life: 200" })) { clean(); sf(`world.items.push({ x: ${X}, y: 120, t: 8, ${o} }); world.ebul.push({ x: ${X}, y: 120, vx: 0, vy: 0, a: 1.5, r: 2, kind: 's', life: 99, max: 99 }); 0`); f.draw(); const p = at(k); out.items[k] = [n(k), Math.hypot(p.x - X, p.y - 120) < 0.01, ink(X, 120, 12), at('orb').h - p.h > 4 && f.shots3.parts.orb.renderOrder > f.shots3.parts[k].renderOrder]; }
  /* in each weapon ball the weapon in small, or, with the letters on, its letter */
  out.inside = Object.fromEntries([false, true].map(abc => { f.opt.letters = abc; return [abc, [...'SLHA'].map(w => { clean(); sf(`world.items.push({ x: ${X}, y: 120, t: 8, kind: 'W', w: '${w}' }); 0`); f.draw(); return Object.keys(all()).filter(k => /^(in|abc)/.test(k)).join() + n('glass'); }).join(' ')]; })); f.opt.letters = false;
  out.flick = [0, 4].map(q => { clean(); sf(`world.items.push({ x: ${X}, y: 120, t: 8, kind: 'S', life: ${40 + q} }); 0`); f.draw(); return n('spark') + (ink(X, 120) ? 9 : 0); });
  /* the light: bullets all over, a hit, a big blast */
  clean(); f.fire.clear(); f.smoke.clear(); out.dark = light(); sf('(() => { const c = vfCam(); for (let i = 0; i < 60; i++) world.ebul.push({ x: c + 12 + i % 10 * 21, y: 60 + (i / 10 | 0) * 28, vx: 0, vy: 0, a: 1.5, r: 2, kind: ["s", "B", "shell", "rocket"][i % 4], life: 99, max: 99 }); })()'); out.bullets = light(); clean();
  sf("(() => { const c = vfCam(); for (let i = 0; i < 12; i++) world.items.push({ x: c + 20 + i % 6 * 34, y: 80 + (i / 6 | 0) * 50, t: 8, kind: 'WWWWBA'[i % 6], w: 'SLHA'[i % 4] }); })()"); out.lit = light(); clean();
  sf("(() => { const e = G('htank', vfCam() + 112, 150 - Math.floor(world.scroll), tankStats({ hd: 1, ta: 1, v: 0 })); e.hit = 3; world.enemies.push(e); })()"); out.hit = light(); clean();
  sf("(() => { boom(vfCam() + 112, 150, 20, 'a'); })()"); f.step(1); clean(); out.blast = [light()]; for (let k = 0; k < 4; k++) { f.step(3); clean(); out.blast.push(light()); }
  /* the player's hits and muzzle: each weapon fired at a tank that cannot die, at its first and its super level; the splinters lie at the target, not at the ship; the light of it all; and the laser wiping out a bullet */
  const aimAt = (w, lv) => { clean(); sf(`(() => { world.later.length = 0; player.wpn = '${w}'; player.lvl = ${Math.min(4, lv)}; player.sup = ${lv > 4 ? 'SUP_MAX' : 0}; player.supT = ${lv > 4 ? 600 : 0}; player.cd = player.mcd = 0; const e = G('htank', vfCam() + 112, 120 - Math.floor(world.scroll), tankStats({ hd: 1, ta: 1, v: 0 })); e.turHp = e.hp = 1e6; world.enemies.push(e); })()`); };
  out.hits = {}; for (const w of 'SLHA') for (const lv of [1, 5]) { aimAt(w, lv); let near = 0, nose = 0, white = 0; for (let k = 0; k < 44; k++) { f.step(1); if (k % 2) continue; f.draw(); const c = sf('[vfCam(), player.y]'); let a = 0, b = 0; for (let j = 0; j < n('streak'); j++) { const p = at('streak', j); if (p.y < 190) a++; else if (Math.abs(p.y - c[1]) < 45) b++; } near = Math.max(near, a); nose = Math.max(nose, b); if (k > 30) white = Math.max(white, light()[1]); } out.hits[w + lv] = [near, nose, white]; }
  aimAt('L', 3); for (let k = 0; k < 40; k++) { f.step(1); f.draw(); if (f.gunLit.on) out.lamp = f.flashes.filter(q => q.t >= q.life && q.l.intensity > 300).length; } for (const q of f.flashes) q.t = 0, q.life = 99, q.i0 = 0; f.draw(); out.lampOff = f.gunLit.on; for (const q of f.flashes) q.t = q.life = 1;
  clean(); f.step(12); clean(); sf("player.wpn = 'S'; player.lvl = 1; player.sup = 0; overheatT = 0; world.ebul.push({ x: player.x, y: 120, vx: 0, vy: 0, a: 1.5, r: 2, kind: 's', life: 99, max: 99 }); fireBeam(1); 0"); f.step(2); f.draw(); out.wiped = [sf('world.ebul.filter(b => !b.dead && b.x === player.x && b.y === 120).length'), f.hits3.filter(h => h.w === 'Z').length];
  sf('player.wpn = "S"; world.shots.length = 0; player.cd = 9999; 0'); clean(); f.step(12); clean(); f.draw(); out.left = all(); out.warn = f.B.warn.slice(); return out;
});
check('nothing fired, nothing drawn', Object.keys(r.none).length === 0, r.none);
check('every enemy bullet is one model, where the game has it, and no longer painted', Object.values(r.foe).every(q => q[0] === 1 && q[1] && q[2] === 0), r.foe);
check('a bullet points where it flies', Math.abs(r.heading - 0.8) < 0.01, r.heading);
check("a mortar's shell flies high; its mark on the ground stays", r.mortar[0] === 1 && r.mortar[1] > 70 && r.mortar[2] > 5, r.mortar);
check("the player's shots are models, nose up, no longer painted", Object.values(r.mine).every(q => q[0] === 1 && q[1] && q[2] && q[3] === 0), r.mine);
check('what is to be picked up is one model, where the game has it, no longer painted, and under a bullet', Object.values(r.items).every(q => q[0] === 1 && q[1] && q[2] === 0 && q[3]), r.items);
check('a weapon ball holds the weapon in small, or its letter if so wished', r.inside.false === 'inS1 inL1 inH1 inA1' && r.inside.true === 'abcS1 abcL1 abcH1 abcA1', r.inside);
check('a spark about to go out flickers', r.flick[0] + r.flick[1] === 1, r.flick);
check('a dozen pickups by night do not glare', r.lit[0] - r.dark[0] < 14 && r.lit[1] - r.dark[1] < 1.5, [r.dark, r.lit]);
check('the Arc is lightning along its strand', r.arc[0] && r.arc[1] > 20 && r.arc[2] === 0, r.arc);
check('the great laser starts at the nose and reaches past the top of the picture', r.beam[0] && r.beam[1] < 0.01 && r.beam[2] < 0.01 && r.beam[3] > 300 && r.beam[4] === 0, r.beam);
check('both go out with the game\'s', !r.dark3[0] && !r.dark3[1], r.dark3);
check('sixty bullets by night do not glare', r.bullets[0] - r.dark[0] < 14 && r.bullets[1] - r.dark[1] < 1.5, [r.dark, r.bullets]);
check('a hit is no white lamp', r.hit[1] - r.dark[1] < 0.3, [r.dark, r.hit]);
check('a big blast lights the picture without whitening it', r.blast[1][0] > r.dark[0] + 0.5 && r.blast.every(q => q[0] - r.dark[0] < 18 && q[1] - r.dark[1] < 1.5), [r.dark, ...r.blast]);
check("a hit throws splinters at the target, a volley a flash at the nose, for every weapon", Object.values(r.hits).every(q => q[0] > 2 && q[1] > 0), r.hits);
check("the player's own fire glows without whitening the picture", Object.values(r.hits).every(q => q[2] - r.dark[1] < 4), [r.dark, r.hits]);
check('by night the fire lights the ground with a lamp the explosions leave free, and goes without when they need all', r.lamp === 1 && r.lampOff === false, [r.lamp, r.lampOff]);
check('a bullet the great laser wipes out bursts', r.wiped[0] === 0 && r.wiped[1] >= 1, r.wiped);
check('all are taken away again', Object.keys(r.left).length === 0 && !r.warn.length, [r.left, r.warn]);
check('no page errors', errors.length === 0, errors.slice(0, 5));
await browser.close();
console.log(fail ? `${fail} FAILED, ${pass} passed` : `all ${pass} passed`);
process.exit(fail ? 1 : 0);
