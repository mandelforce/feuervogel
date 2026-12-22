/* The Three.js demo's hunting tanks (demos/threejs/bridge.js, HUNT): on level 1 tanks also leave their convoy, drive in from the side and come up from
   behind. Flies the farmland and checks where they come from, that they fire (never without the glow first), stay out of the water and in sight.
   Serve the folder (python3 -m http.server), then: node tests/threejs-hunt.mjs [--verbose]
   Prints only failures and a count of the checks that passed, unless --verbose. */
import { chromium } from 'playwright';

const BASE = (process.env.STARFALL_URL || 'http://localhost:8000/').replace(/\/?$/, '/');
const VERBOSE = process.argv.includes('--verbose');
let pass = 0, fail = 0;
const check = (name, ok, info) => { if (ok) { pass++; if (VERBOSE) console.log('ok   ' + name + (info !== undefined ? '  ' + JSON.stringify(info) : '')); } else { fail++; console.log('FAIL ' + name + (info !== undefined ? '  ' + JSON.stringify(info) : '')); } };

const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 280, height: 450 } });
const errors = [];
page.on('pageerror', e => errors.push(e.message));
/* (the game asks its leaderboard host for scores; a test server without network refuses that, which is not the demo's fault) */
page.on('console', m => { if (m.type() === 'error' && !/leaderboard|workers\.dev|Failed to load resource|net::ERR/i.test(m.text())) errors.push(m.text()); });

/* the hunting tanks (bridge.js, HUNT): from the side, from behind and out of a convoy, on a freshly loaded level 1 */
await page.goto(BASE + 'demos/threejs/?level=1&god=1&sound=0&quality=low'); await page.waitForFunction(() => window.__fv3 && window.__fv3.info && window.__fv3.info.state === 'play' && document.getElementById('loading').style.display === 'none', null, { timeout: 120000 });
const hu = await page.evaluate(() => {
  const f = window.__fv3, B = f.B; f.opt.paused = true; const sf = document.querySelector('iframe').contentWindow.__sf, out = { max: 0, wet: 0, hid: 0, early: 0, seen: {}, side: null, rear: null, brk: null };
  const hold = () => { const p = f.info.p; if (p) B.nudge(224 - p.x, 240 - p.y); };
  while (f.info.scroll < 2150) { hold(); f.step(1); }
  const aimed = {}, old = new Set(B.hunters().map(h => h.id)); /* (those already under way are not judged) */
  while (f.info.scroll < 3100) {
    hold(); f.step(1); const L = B.hunters(), c = f.info.cam; out.max = Math.max(out.max, L.length);
    if (L.length < 2 && !out.brk) out.brk = B.hunt('break', 1) || B.hunt('break', -1); else if (L.length < 2 && !out.side) out.side = B.hunt('side', 1) || B.hunt('side', -1); else if (L.length < 2 && !out.rear) out.rear = B.hunt('rear', 1) || B.hunt('rear', -1);
    if (f.info.gf % 15 === 0) { f.groundWork(); f.draw(); }
    for (const h of L) {
      if (old.has(h.id)) continue;
      const q = out.seen[h.id] = out.seen[h.id] || { kind: h.kind, x0: h.x - c, y0: h.y, shots: 0, near: 999, below: 0 }, p = f.info.p, n = 3 - h.shots;
      if (h.aim > 0) aimed[h.id] = (aimed[h.id] || 0) + 1; if (n > q.shots) { if ((aimed[h.id] || 0) < 40) out.early++; aimed[h.id] = 0; q.shots = n; if (h.y > p.y + 40) q.below++; }
      q.near = Math.min(q.near, Math.round(Math.hypot(h.x - p.x, h.y - p.y))); if (B.water(h.x, h.wy)) out.wet++;
      if (f.info.gf % 15 === 0 && h.t > 60 && h.y > 0 && h.y < f.info.H) for (const r of f.chunks.values()) if (r.trees) for (const m of r.trees.children) for (const t of m.userData.trees) if (!t.bush && !t.down && !t.gone && Math.hypot(t.x - h.x, t.y - h.wy) < 6 + t.r * 0.8) out.hid++;
    }
  }
  out.seen = Object.values(out.seen); out.warn = B.warn.slice(); return out;
});
const huK = k => hu.seen.filter(q => q.kind === k);
check('hunting tanks come from the side, from behind and out of a convoy', hu.side && hu.rear && huK('side').length && huK('rear').length && huK('break').length, hu);
check('from the side and from behind they start outside the picture', huK('side').every(q => q.x0 < -20 || q.x0 > 244) && huK('rear').every(q => q.y0 > 380), hu);
check('they fire, those behind the ship from behind it', huK('rear').some(q => q.below > 0) && hu.seen.some(q => q.kind !== 'rear' && q.shots > 0), hu);
check('every shell is announced by the muzzle glow', hu.early === 0, hu);
check('at most two at once, none in the water, none hidden by a tree', hu.max <= 2 && hu.wet === 0 && hu.hid === 0, hu);
check('the hunting tanks report no errors', hu.warn.length === 0, hu);

check('no page errors', errors.length === 0, errors.slice(0, 5));

await browser.close();
console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
