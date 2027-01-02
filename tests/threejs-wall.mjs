/* Feuervogel 3D, level 4's coast wall (demos/threejs/wall.js): every gun of its plan stands there when the coast is flown over, the casemates have their own model, whose gun keeps to its slit, they fire, and they can be shot.
   Serve the folder (python3 -m http.server), then: node tests/threejs-wall.mjs   (--verbose lists every check; STARFALL_URL for another server) */
import { chromium } from 'playwright';
const BASE = (process.env.STARFALL_URL || 'http://localhost:8000/').replace(/\/?$/, '/'), VERBOSE = process.argv.includes('--verbose'), errors = []; let ok = 0, bad = 0;
const check = (name, pass, seen) => { if (pass) ok++; else bad++; if (!pass || VERBOSE) console.log((pass ? 'ok   ' : 'FAIL ') + name + '  ' + JSON.stringify(seen)); };
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), p = await b.newPage({ viewport: { width: 360, height: 576 } });
p.on('pageerror', e => errors.push(e.message));
await p.goto(BASE + 'demos/threejs/?land=valley&god=1&sound=0&quality=low&clouds=0&level=4');
await p.waitForFunction(() => window.__fv3 && __fv3.info && __fv3.info.state === 'play' && document.getElementById('loading').style.display === 'none', null, { timeout: 180000 });
const r = await p.evaluate(() => {
  const f = __fv3, s = document.querySelector('iframe').contentWindow.__sf; f.opt.paused = true; const plan = s('run.sortie.plan.land3.wall.guns.map(g => ({ x: g.x, y: g.y, t: g.t }))'), met = {}, out = { plan: plan.length, wide: 0, shots: 0 };
  s('player.x = 20; player.y = H - 30; 0');
  for (let i = 0; i < 400 && f.info.scroll < 190; i++) { s('player.x = 20; 0'); f.step(4); f.groundWork(); for (const e of s('world.enemies.filter(e => e.ground && (e.type === "bunker" || e.type === "flak")).map(e => ({ x: e.wx, y: run.sortie.planY0 - e.wy, t: e.cas ? "casemate" : e.type, ga: e.ga, cd: e.cd }))')) { met[e.t + e.x + ',' + e.y] = 1; if (e.t === 'casemate' && Math.abs(e.ga - Math.PI / 2) > 0.86) out.wide++; } out.shots = Math.max(out.shots, s('world.ebul.length')); }
  out.met = plan.filter(g => met[g.t + g.x + ',' + g.y]).length; f.draw();
  out.before = s('world.enemies.filter(e => e.cas && !e.dead && e.y > 0).length'); out.score = s('run.score'); s('world.enemies.filter(e => e.cas && e.y > 0).forEach(e => damage(e, 1)); 0'); out.held = s('world.enemies.filter(e => e.cas && !e.turDead && e.y > 0).length'); for (let i = 0; i < 2; i++) { s('world.enemies.filter(e => e.cas && e.y > 0).forEach(e => damage(e, 999)); 0'); f.step(20); } f.draw(); out.after = s('world.enemies.filter(e => e.cas && !e.dead && e.y > 0).length'); out.gain = s('run.score') - out.score; return out;
});
check('every gun of the wall is there', r.met === r.plan && r.plan >= 10, r); check('the casemates\' guns keep to their slits', r.wide === 0, r.wide); check('the coast fires', r.shots > 3, r.shots); check('the casemates\' guns outlast a hit', r.held === 2, r.held); check('the casemates can be shot, and pay', r.before === 2 && r.after === 0 && r.gain >= 5200, r); check('no errors', !errors.length, errors);
await b.close(); console.log(`${ok} passed, ${bad} failed`); process.exit(bad ? 1 : 0);
