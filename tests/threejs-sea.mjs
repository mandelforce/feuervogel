/* The Three.js demo (demos/threejs/): the sea of levels 2 to 5 on their new land (?land=valley; water.js, CLIMATE). At each level's start the sea is level 1's shader in the level's own climate; it lies where the land says
   there is sea and nowhere above dry ground; inland (rivers, lakes, the gorge) it is not drawn at all; the menu's painted sea and back; no broken shader.
   Serve the folder (python3 -m http.server), then: node tests/threejs-sea.mjs   (about half a minute; --verbose lists every check; STARFALL_URL for another server) */
import { chromium } from 'playwright';
const BASE = (process.env.STARFALL_URL || 'http://localhost:8000/').replace(/\/?$/, '/'), VERBOSE = process.argv.includes('--verbose'), errors = [];
let pass = 0, fail = 0; const check = (name, ok, info) => { if (ok) { pass++; if (VERBOSE) console.log('ok   ' + name + '  ' + JSON.stringify(info)); } else { fail++; console.log('FAIL ' + name + '  ' + JSON.stringify(info)); } };
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const INLAND = { 2: 1700, 3: 1500, 4: 1700, 5: 2700 }, seen = {};
async function level(n) {
  const page = await browser.newPage({ viewport: { width: 200, height: 320 } }); page.on('pageerror', e => errors.push(e.message));
  await page.goto(BASE + 'demos/threejs/?land=valley&god=1&sound=0&quality=low&clouds=0&level=' + n);
  await page.waitForFunction(() => window.__fv3 && __fv3.info && __fv3.info.state === 'play' && document.getElementById('loading').style.display === 'none', null, { timeout: 90000 });
  const v = await page.evaluate(to => {
    const f = __fv3, W = 225; f.opt.paused = true; f.step(1);
    const look = () => { for (let i = 0; i < 500; i++) f.groundWork(); f.draw(); const d = f.shoreField.image.data, R = f.shoreField.image.height, o = { on: !!f.sea.on, seen: f.water.visible, wet: 0, high: 0 };
      for (const [p, c] of f.chunks) { const r0 = ((-p * 32) % R + R) % R; for (let j = 2; j < 30; j += 3) for (let i = 2; i < W - 2; i += 3) if (d[((r0 + j) * W + i) * 2] > 8) { o.wet++; if (c.h[j * W + i] > 0.5) o.high++; } } return o; };
    const out = { start: look(), tint: f.sea.on && f.sea.on.mat.uniforms.uTint.value.toArray().join(), ice: f.sea.on && f.sea.on.mat.uniforms.uMix.value.z };
    f.opt.water = 'painted'; f.makeWater(false); f.draw(); out.painted = !f.sea.on; f.opt.water = 'north'; f.makeWater(f.info.night); f.draw(); out.back = !!f.sea.on;
    f.B.jump(to); f.step(2); out.inland = look(); out.bad = f.renderer.info.programs.filter(p => p.diagnostics && !p.diagnostics.runnable).length; return out;
  }, INLAND[n]);
  await page.close(); seen[n] = v.tint;
  check(`level ${n}: the sea at its start is the sea shader's`, v.start.on && v.start.seen && v.start.wet > 300, v.start);
  check(`level ${n}: no sea over dry ground`, v.start.high <= v.start.wet * 0.01, v.start);
  check(`level ${n}: inland there is none, rivers and lakes are the land's own`, v.inland.wet === 0 && !v.inland.seen, v.inland);
  check(`level ${n}: the menu's painted sea and back; every shader runs`, v.painted && v.back && v.bad === 0, v);
  check(`level ${n}: drift ice only in winter`, (v.ice > 0) === (n === 5), v.ice);
}
await Promise.all([2, 3, 4, 5].map(level));
check('each level has a sea of its own colour', new Set(Object.values(seen)).size === 4, seen);
check('no page errors', errors.length === 0, errors.slice(0, 5));
await browser.close(); console.log(fail ? `${fail} FAILED, ${pass} passed` : `all ${pass} passed`); process.exit(fail ? 1 : 0);
