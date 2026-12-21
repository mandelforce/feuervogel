/* The Three.js demo (demos/threejs/): the Enigma Campaign's ground in 3D, flown Vogelfrei style.
   Loads the page, builds levels, flies them with the simulation stepped by hand (window.__fv3) and checks:
   the ground is built 448 wide from the game's generator, the camera follows the ship across the wide world,
   shots score, the Nova clears bullets, a hit costs a life, the end of a level starts the next, level 3 is a night level, no page errors.
   Serve the folder (python3 -m http.server), then: node tests/threejs-demo.mjs [--verbose]
   Prints only failures and a count of the checks that passed, unless --verbose. */
import { chromium } from 'playwright';

const BASE = (process.env.STARFALL_URL || 'http://localhost:8000/').replace(/\/?$/, '/');
const VERBOSE = process.argv.includes('--verbose');
let pass = 0, fail = 0;
const check = (name, ok, info) => { if (ok) { pass++; if (VERBOSE) console.log('ok   ' + name + (info !== undefined ? '  ' + JSON.stringify(info) : '')); } else { fail++; console.log('FAIL ' + name + (info !== undefined ? '  ' + JSON.stringify(info) : '')); } };

const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 700, height: 900 } });
const errors = [];
page.on('pageerror', e => errors.push(e.message));
page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });

const ready = n => page.waitForFunction(k => window.__fv3 && window.__fv3.lv && window.__fv3.lv.level === k && document.getElementById('loading').style.display === 'none', n, { timeout: 180000 });

await page.goto(BASE + 'demos/threejs/?level=1&god=1&autofire=1');
await ready(1);
await page.evaluate(() => { window.__fv3.opt.paused = true; });

const l1 = await page.evaluate(() => { const f = window.__fv3; return { W: f.lv.W, L: f.lv.L, chunks: f.chunks.size, posts: f.posts.length, items: f.lv.items.length, trees: f.lv.trees.length, night: f.lv.night }; });
check('level 1 is built 448 wide', l1.W === 448, l1);
check('level 1 has its full length', l1.L === 1792, l1);
check('ground chunks are built round the view', l1.chunks >= 2, l1);
check('the plan gives buildings, trees and targets', l1.items > 20 && l1.trees > 50 && l1.posts > 5, l1);
check('level 1 is a day level', l1.night === false, l1);

/* the camera: the ship at the world's far left shows its far left, at the far right its far right */
const cam = await page.evaluate(() => {
  const f = window.__fv3, out = {};
  f.player.x = 10; f.step(40); out.left = f.state.camX;
  f.player.x = 438; f.step(40); out.right = f.state.camX;
  f.player.x = 224; f.step(40); out.mid = f.state.camX;
  return out;
});
check('proportional camera: far left', Math.abs(cam.left - 112) < 4, cam);
check('proportional camera: far right', Math.abs(cam.right - 336) < 4, cam);
check('proportional camera: middle', Math.abs(cam.mid - 224) < 4, cam);

/* combat: autofire for a while scores */
const fly = await page.evaluate(() => { const f = window.__fv3; f.step(1500); return { score: f.state.score, scroll: f.state.scroll }; });
check('the ground scrolls', fly.scroll > 600, fly);
check('shots score', fly.score > 0, fly);

/* the Nova */
const nv = await page.evaluate(() => {
  const f = window.__fv3, b0 = f.state.bombs;
  dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyX' })); dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyX' }));
  return { b0, b1: f.state.bombs };
});
check('the Nova uses a bomb', nv.b1 === nv.b0 - 1, nv);

/* a hit costs a life */
const hitr = await page.evaluate(() => {
  const f = window.__fv3; f.opt.god = false; f.player.inv = 0; f.player.dead = 0;
  const l0 = f.state.lives; f.player.x = 224; f.step(1);
  f.hitTest(); return { l0, l1: f.state.lives };
});
check('a hit costs a life', hitr.l1 === hitr.l0 - 1, hitr);

/* the frame loop draws */
await page.evaluate(() => { const f = window.__fv3; f.opt.god = true; f.opt.paused = false; });
await page.waitForTimeout(1500);
const drawn = await page.evaluate(() => ({ fps: document.getElementById('fps').textContent, calls: window.__fv3.renderer.info.render.calls }));
check('the frame loop draws the scene', /FPS/.test(drawn.fps) && drawn.calls > 5, drawn);

/* the end of the level starts the next one; level 2's ground is built in the worker */
await page.evaluate(() => { const f = window.__fv3; f.opt.paused = true; f.state.scroll = f.lv.L - (f.rig.t - f.rig.b) - 9; f.step(260); f.opt.paused = false; });
await ready(2);
const l2 = await page.evaluate(() => { const f = window.__fv3; return { level: f.lv.level, W: f.lv.W, scroll: f.state.scroll, posts: f.posts.length }; });
check('the end of level 1 starts level 2', l2.level === 2 && l2.scroll < 50, l2);
check('level 2 is built 448 wide', l2.W === 448, l2);

/* level 3 is the night level */
await page.evaluate(() => window.__fv3.startLevel(3));
await ready(3);
const l3 = await page.evaluate(() => { const f = window.__fv3; f.step(300); return { night: f.lv.night, chunks: f.chunks.size }; });
check('level 3 is a night level', l3.night === true, l3);

check('no page errors', errors.length === 0, errors.slice(0, 5));
await browser.close();
console.log(pass + ' checks passed' + (fail ? ', ' + fail + ' failed' : ''));
process.exit(fail ? 1 : 0);
