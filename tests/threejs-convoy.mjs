/* The Three.js demo (demos/threejs/), the convoys (bridge.js, CONVOY) and the tracks (tracks3d.js).
   Checks: vehicles start and stay apart (the usual gap; two that queue at a road's end may come closer); once they see the ship they do different things; people get out and run; rifles never become a shot that can hit; only the RPG does, after its warning; tracks are laid behind them.
   Serve the folder (python3 -m http.server), then: node tests/threejs-convoy.mjs [--verbose] */
import { chromium } from 'playwright';

const BASE = (process.env.STARFALL_URL || 'http://localhost:8000/').replace(/\/?$/, '/'), VERBOSE = process.argv.includes('--verbose');
let pass = 0, fail = 0;
const check = (name, ok, info) => { if (ok) { pass++; if (VERBOSE) console.log('ok   ' + name + '  ' + JSON.stringify(info)); } else { fail++; console.log('FAIL ' + name + '  ' + JSON.stringify(info)); } };
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), errors = [];
async function fly(url) {
  const page = await browser.newPage({ viewport: { width: 200, height: 360 } }); page.on('pageerror', e => errors.push(e.message));
  await page.goto(BASE + 'demos/threejs/?god=1&sound=0&quality=low&clouds=0&' + url);
  await page.waitForFunction(() => { const f = window.__fv3; return f && f.info && f.info.state === 'play' && document.getElementById('loading').style.display === 'none'; }, null, { timeout: 90000 });
  const r = await page.evaluate(() => {
    const f = window.__fv3, B = f.B, sf = document.querySelector('iframe').contentWindow.__sf, o = { near: 999, men: 0, wind: 0, early: 0, foe: 0, warned: 0 }; f.opt.paused = true;
    sf('world.scrollTarget = world.scrollV = .4; window.foe = 0; const e0 = eshot; eshot = function (x, y, a, sp, kind) { const near = world.enemies.some(e => (e.type === "tank" || e.type === "htank" || e.type === "flak" || e.type === "bunker" || e.type === "popup") && Math.hypot(e.x - x, e.y - y) < 24); if (!near && world.enemies.some(e => (e.type === "troop" || (e.cvk && ["truck", "staff", "moto", "acar"].includes(e.type))) && Math.hypot(e.x - x, e.y - y) < 4)) { window.foe++; (window.who = window.who || []).push(kind + " " + world.enemies.filter(e => Math.hypot(e.x - x, e.y - y) < 24).map(e => e.type + (e.cvk ? ":" + e.cvk.k : "") + (e.dying || e.dead ? "!" : "")).join()); } return e0.apply(this, arguments); }; 0');
    let rk = 0, wind = 0;
    for (let n = 0; n < 1500; n++) {
      if (n % 10 === 0) sf('world.enemies = world.enemies.filter(e => e.ground || e.rpg); world.shots.length = 0; world.enc = null; 0');
      if (n % 190 === 5) sf('convoy(-34 - Math.floor(world.scroll), ' + (n % 380 < 190) + '); lightVehicle(-240 - Math.floor(world.scroll)); 0');
      const m = B.rpgMen()[0]; wind = m ? Math.max(wind, m.wind) : wind; if (B.convoys.rockets > rk) { rk = B.convoys.rockets; if (wind < 0.98) o.early++; wind = 0; }
      if (n % 5 === 0) { const g = B.convoyGap(); o.near = Math.min(o.near, g); const d = B.convoyGap(true); if (d < 999) { (o.gaps = o.gaps || []).push(d); } o.men = Math.max(o.men, sf('count("troop")')); }
      f.step(1); if (n % 12 === 0) f.draw();
    }
    o.gaps = (o.gaps || []).sort((p, q) => p - q); o.usual = o.gaps.length ? o.gaps[o.gaps.length >> 1] : 999; delete o.gaps; return Object.assign(o, { did: B.convoys.did, rockets: B.convoys.rockets, pots: B.convoys.pots, foe: sf('window.foe'), who: sf('(window.who || []).slice(0, 4)'), clips: B.clips().length, laid: f.tracks.laid, warn: B.warn.slice() });
  });
  await page.close(); return r;
}
const R = await Promise.all([fly('level=2&at=800'), fly('level=3&at=900'), fly('level=1&land=valley&at=2700')]), sum = k => R.reduce((n, r) => n + (r.did[k] || 0), 0);
check('they drive with room between them', R.every(r => r.near > 4 && r.usual > 16), R.map(r => [r.near, r.usual]));
check('they do different things: scatter, stop and flee, stop and fire, race, hold', sum('scatter') >= 3 && sum('flee') >= 1 && sum('fight') >= 1 && sum('race') + sum('hold') >= 2, R.map(r => r.did));
check('their people get out', R.every(r => r.men >= 4), R.map(r => r.men));
check('rifles and machine guns fire, and none of it is a shot that can hit', R.reduce((n, r) => n + r.pots, 0) > 30 && R.every(r => r.foe === 0), R);
check('an RPG comes only after its whole warning', R.some(r => r.rockets > 0) && R.every(r => r.early === 0), R);
check('no vehicle ends inside another', R.every(r => r.clips === 0), R.map(r => r.clips));
check('tracks lie behind them', R.every(r => r.laid > 20), R.map(r => r.laid));
check('no warnings, no page errors', R.every(r => !r.warn.length) && !errors.length, [R.map(r => r.warn), errors.slice(0, 4)]);
await browser.close();
console.log(fail ? `${fail} FAILED, ${pass} passed` : `all ${pass} passed`);
process.exit(fail ? 1 : 0);
