/* The Three.js demo (demos/threejs/), level 1 on its new coast (?land=valley) flown from its very start to the end, by a simple pilot who only aims, once with the starting weapon and once with a strong one.
   Checks: the new coast is there when the level is begun normally (not only when jumped to with ?at=); the scenes come in their order; the level is over within six and a half minutes or so; once half a side's guns or both turrets of an end are gone the
   magazine takes the rest; what hides a gun there is a model; no warnings.
   Serve the folder (python3 -m http.server), then: node tests/threejs-length.mjs   (about a minute and a half; STARFALL_URL for another server) */
import { chromium } from 'playwright';
const BASE = (process.env.STARFALL_URL || 'http://localhost:8000/').replace(/\/?$/, '/'), browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
let ok = 0, bad = 0; const check = (name, good, info) => { if (good) ok++; else { bad++; console.log('FAIL ' + name + '  ' + JSON.stringify(info)); } };
async function fly(level) {
  const page = await browser.newPage({ viewport: { width: 200, height: 360 } }), errors = []; page.on('pageerror', e => errors.push(e.message));
  await page.goto(BASE + 'demos/threejs/?level=1&land=valley&god=1&sound=0&quality=low&clouds=0'); await page.waitForFunction(() => window.__fv3 && __fv3.info && __fv3.info.state === 'play' && document.getElementById('loading').style.display === 'none', null, { timeout: 90000 });
  const o = await page.evaluate(level => {
    const f = __fv3, B = f.B, sf = document.querySelector('iframe').contentWindow.__sf, o = { coast: !!(f.canyon.land && f.canyon.land.coast), seen: [], end: 0, chain: [], covers: 0, cards: 0 }; f.opt.paused = true; let boss = false, was = '';
    for (let i = 0; i < 24000; i++) {
      const w = B.lev(), b = B.broadside(), l = B.landing(); if (w) boss = true; const k = w ? 'boss' : b && b.st === 'broad' ? 'broadside' : l && l.st === 'run' ? 'landing' : ''; if (k && k !== was) { o.seen.push(k); was = k; }
      if (w) for (const s of [-1, 1]) { const n = w.sides.filter(q => q.s === s && q.dead).length; if (n >= 4 && !o.chain.some(c => c[0] === s)) o.chain.push([s, i, 0]); const c = o.chain.find(c => c[0] === s); if (c && n === 8 && !c[2]) c[2] = i - c[1]; }
      if (boss && (!w || B.ui().clear)) { o.end = i / 60; break; }
      sf(level === 1 ? 'player.lvl = 1; player.wpn = "S"; 0' : 'player.lvl = 4; 0');
      sf('(() => { const e = world.enemies.find(e => e.type === "boss"); let x = null; if (e && e.lv) { const L = e.parts.filter(p => !p.dead && !p.off && (p.k !== "core" || !p.armored) && p.k !== "tower" && p.k !== "funnel" && e.y + p.oy > 5 && e.y + p.oy < player.y - 10 && (e.lv.run < 3 || Math.abs(e.x + p.ox - 224) < 90)); L.sort((a, b) => Math.abs(e.x + a.ox - player.x) - Math.abs(e.x + b.ox - player.x)); if (L[0]) x = e.x + L[0].ox; } else { const L = world.enemies.filter(e => !e.dead && !e.dying && e.y > 20 && e.y < player.y - 20); L.sort((a, b) => Math.abs(a.x - player.x) - Math.abs(b.x - player.x)); if (L[0]) x = L[0].x; } if (x !== null) player.x += Math.max(-2.2, Math.min(2.2, x - player.x)); player.y = 350; })(); 0');
      f.step(1); if (i % 4 === 0) f.groundWork(); if (i % 240 === 0) { f.draw(); o.covers = Math.max(o.covers, f.covers.size); o.cards = Math.max(o.cards, sf('world.enemies.filter(e => e.type === "camo").length')); }
    }
    o.warn = B.warn; return o; }, level);
  await page.close(); return { ...o, errors };
}
const R = await Promise.all([fly(1), fly(4)]);
check('begun normally, the level has its new coast', R.every(r => r.coast), R.map(r => r.coast));
check('the landing, the broadside, the boss, in that order', R.every(r => r.seen.join() === 'landing,broadside,boss'), R.map(r => r.seen));
check('over within six minutes and a half (the crossing before the landing is 21 s longer than it was, and the battle behind the beach takes some 45 s), with the starting weapon and with a strong one', R.every(r => r.end > 200 && r.end <= 385), R.map(r => r.end));
check('half a side gone, its magazine takes the rest, one gun after the other', R.every(r => r.chain.length === 2 && r.chain.every(c => c[2] > 0 && c[2] <= 60)), R.map(r => r.chain));
check('what hides a gun is a model', R.some(r => r.cards > 0 && r.covers > 0), R.map(r => [r.cards, r.covers]));
check('no warnings, no errors', R.every(r => !r.warn.length && !r.errors.length), R.map(r => [r.warn, r.errors]));
await browser.close(); console.log(bad ? bad + ' FAILED, ' + ok + ' passed' : 'all ' + ok + ' passed'); process.exit(bad ? 1 : 0);
