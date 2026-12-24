/* The Three.js demo (demos/threejs/), level 1's Landing on the chalk coast (?land=valley; bridge.js, LAND).
   Checks: boats come and land; the cliff guns mark a lane before every shell, the shell sinks what is in it and nothing else; it kills the ship inside the lane only; the chalk brings the cliff down and buries what stands
   below; with the guns gone tanks come ashore; the Shadow Wing arrives after that and marks every strike; left alone, the level still goes on.
   Serve the folder (python3 -m http.server), then: node tests/threejs-landing.mjs [--verbose] */
import { chromium } from 'playwright';

const BASE = (process.env.STARFALL_URL || 'http://localhost:8000/').replace(/\/?$/, '/'), VERBOSE = process.argv.includes('--verbose');
let pass = 0, fail = 0;
const check = (name, ok, info) => { if (ok) { pass++; if (VERBOSE) console.log('ok   ' + name + '  ' + JSON.stringify(info)); } else { fail++; console.log('FAIL ' + name + '  ' + JSON.stringify(info)); } };
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), errors = [];
async function fly(mode, frames) {
  const page = await browser.newPage({ viewport: { width: 200, height: 360 } }); page.on('pageerror', e => errors.push(e.stack.slice(0, 300)));
  await page.goto(BASE + 'demos/threejs/?level=1&land=valley&at=1832&god=1&sound=0&quality=low&clouds=0');
  await page.waitForFunction(() => { const f = window.__fv3; return f && f.info && f.info.state === 'play' && document.getElementById('loading').style.display === 'none'; }, null, { timeout: 90000 });
  const r = await page.evaluate(([mode, frames]) => {
    const f = window.__fv3, B = f.B, sf = document.querySelector('iframe').contentWindow.__sf, o = { st: [], fired: 0, short: 0, boats: 0, tanksMax: 0, marks: 0, wing: 0, wingBefore: 0, hitIn: 0, hitOut: 0, minScroll: 9 }; f.opt.paused = true;
    let was = [null, null], lockT = [0, 0], lost0 = 0;
    for (let n = 0; n < frames; n++) {
      const l = B.landing(); if (l) {
        if (o.st.at(-1) !== l.st) o.st.push(l.st); o.boats = Math.max(o.boats, l.boats.length); o.tanksMax = Math.max(o.tanksMax, l.tanks.length); if (l.mark && l.mark.t === 1) o.marks++;
        l.guns.forEach((g, i) => { if (g.k === 'lock') lockT[i]++; if (g.k === 'fire' && was[i] !== 'fire') { o.fired++; if (lockT[i] < 50) o.short++; } if (g.k !== 'lock' && g.k !== 'fire') lockT[i] = 0; was[i] = g.k; if (g.out && !o['out' + i]) o['out' + i] = g.out; });
        const g = l.guns.find(q => !q.out); if (g && g.gun >= 0 && (mode === 'gun' || mode === 'chalk')) sf('player.x += Math.max(-3, Math.min(3, ' + (mode === 'gun' ? g.x : g.cx) + ' - player.x)); 0');
        const w = sf('world.enemies.some(e => e.type === "wing")'); if (w) { o.wing = o.wing || n; if (l.st === 'run' || l.st === 'won') o.wingBefore++; }
      }
      f.step(1);
    }
    const l = B.landing(); return Object.assign(o, l && { landed: l.landed, lost: l.lost, died: l.died, hits: l.hits, saved: l.saved }, { warn: B.warn.slice() });
  }, [mode, frames]);
  await page.close(); return r;
}
/* the lane, seen from the ship: hold it inside, then outside */
async function lane() {
  const page = await browser.newPage({ viewport: { width: 200, height: 360 } }); page.on('pageerror', e => errors.push(e.stack.slice(0, 300)));
  await page.goto(BASE + 'demos/threejs/?level=1&land=valley&at=1952&god=1&sound=0&quality=low&clouds=0');
  await page.waitForFunction(() => { const f = window.__fv3; return f && f.info && f.info.state === 'play' && document.getElementById('loading').style.display === 'none'; }, null, { timeout: 90000 });
  const r = await page.evaluate(() => {
    const f = window.__fv3, B = f.B, sf = document.querySelector('iframe').contentWindow.__sf, out = { in: [], beside: [] }; f.opt.paused = true; sf('window.hits = 0; die = function (k) { if (k === "cliffgun") window.hits++; }; 0'); let shots = 0, was = [0, 0];
    for (let n = 0; n < 2200 && shots < 6; n++) { const l = B.landing(); if (l) { const g = l.guns.find(q => q.k === 'lock' || q.k === 'fire'); sf('world.enemies = world.enemies.filter(e => e.ground); world.shots.length = 0; player.inv = 0; 0');
        if (g && !l.guns.some(q => q !== g && (q.k === 'fire' || q.k === 'lock'))) { const side = shots % 2 ? B.LAND.hw + 9 : 0, u = Math.min(120, g.L - 30); sf('player.x = ' + (g.mx + Math.cos(g.a) * u - Math.sin(g.a) * side) + '; player.y = ' + (g.my + Math.sin(g.a) * u + Math.cos(g.a) * side) + '; 0'); }
        l.guns.forEach((q, i) => { if (was[i] === 'fire' && q.k !== 'fire') { out[shots % 2 ? 'beside' : 'in'].push(sf('window.hits')); sf('window.hits = 0; 0'); shots++; } was[i] = q.k; }); }
      f.step(1); }
    return out; });
  await page.close(); return r;
}
const [a, b, c, d] = await Promise.all([fly('gun', 2400), fly('chalk', 1700), fly('idle', 3600), lane()]);
check('boats come in waves and land; the guns sink some', a.landed >= 5 && c.lost >= 6 && c.landed >= 3 && a.boats >= 6, [a, c]);
check('no shell without its lane marked for 50 frames first', c.fired >= 10 && c.short === 0 && a.short === 0, [a, c]);
check('inside the lane the shell kills the ship, beside it never', d.in.length >= 2 && d.beside.length >= 2 && d.in.some(q => q > 0) && d.beside.every(q => q === 0), d);
check('the gun can be shot down, and the chalk brings down the cliff', a.out0 === 'gun' && a.out1 === 'gun' && b.out0 === 'cliff' && b.out1 === 'cliff', [a, b]);
check('then the tanks land, and only then comes the Shadow Wing', a.tanksMax >= 4 && a.wing > 0 && a.wingBefore === 0 && a.st.join().startsWith('run,won,hunt'), a);
check('it marks and strikes the tanks', a.marks >= 3 && a.hits >= 3 && a.died >= 2, a);
check('left alone the level goes on: fewer tanks, the Wing comes all the same', c.wing > 0 && c.tanksMax >= 1 && c.tanksMax <= a.tanksMax, c);
check('no warnings, no page errors', !a.warn.length && !b.warn.length && !c.warn.length && !errors.length, [a.warn, errors.slice(0, 4)]);
await browser.close();
console.log(fail ? `${fail} FAILED, ${pass} passed` : `all ${pass} passed`);
process.exit(fail ? 1 : 0);
