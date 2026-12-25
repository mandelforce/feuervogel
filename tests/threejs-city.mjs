/* The Three.js demo (demos/threejs/), level 6's new city (?level=6&land=valley), flown from its start to the end by a simple pilot who aims and keeps to the lanes the game marks as free, once with the starting weapon and once with a strong one.
   Checks: the scenes and the boss's acts come in their order; the view leans forward for the two hunts and the chase; tanks are met and shot; what stands in the way can be passed; the level lasts four to six minutes; a frame stays within the limits
   (200 draws, 450,000 triangles); plain ?level=6 still has the old city; no warnings, no errors.
   Serve the folder (python3 -m http.server), then: node tests/threejs-city.mjs   (about a minute; STARFALL_URL for another server; --verbose prints what was measured) */
import { chromium } from 'playwright';
const BASE = (process.env.STARFALL_URL || 'http://localhost:8000/').replace(/\/?$/, '/'), browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
let ok = 0, bad = 0; const check = (name, good, info) => { if (good) ok++; else { bad++; console.log('FAIL ' + name + '  ' + JSON.stringify(info)); } };
async function open(query) { const page = await browser.newPage({ viewport: { width: 200, height: 360 } }), errors = []; page.on('pageerror', e => errors.push(e.message)); page.on('console', m => { if (m.type() === 'error' && /THREE|NaN/.test(m.text())) errors.push(m.text().slice(0, 160)); }); await page.goto(BASE + 'demos/threejs/?god=1&sound=0&quality=low&clouds=0&' + query); await page.waitForFunction(() => window.__fv3 && __fv3.info && __fv3.info.state === 'play' && document.getElementById('loading').style.display === 'none', null, { timeout: 90000 }); return { page, errors }; }
async function fly(level) {
  const { page, errors } = await open('level=6&land=valley');
  const o = await page.evaluate(level => {
    const f = __fv3, B = f.B, sf = document.querySelector('iframe').contentWindow.__sf, o = { seen: [], hits: {}, draws: 0, tris: 0, lean: 0, end: 0, bul: 0, near: 0, left: {} }; f.opt.paused = true; let was = '', nearT = -99;
    const real = B.hitShip; B.hitShip = why => { o.hits[why] = (o.hits[why] | 0) + 1; return real(why); };
    for (let i = 0; i < 27000; i++) {
      const c = B.city(); if (!c) { o.lost = true; break; } const k = c.gol ? c.gol.st : c.scene; if (k !== was) { if (c.gol) o.left[was] = c.gol.e.parts.filter(p => !p.dead).map(p => p.id).join(); o.seen.push([k, Math.round(i / 60)]); was = k; } if (c.gol && c.gol.wreck) { o.end = i / 60; o.kills = c.kills; o.met = c.seen; o.hunts = c.hunts; break; }
      sf(level === 1 ? 'player.lvl = 1; player.wpn = "S"; 0' : 'player.lvl = 4; 0');
      sf(`(() => { const c = FV3B.city(), p = player, sc = world.scroll; let x = null, best = 1e9; const say = (tx, ty, w) => { if (ty < 6 || ty > p.y - 14 || Math.abs(tx - 224) > (FV3B.lowCity ? 88 : 200)) return; const d = Math.abs(tx - p.x) - (w || 0) + (p.y - ty) * 0.15; if (d < best) { best = d; x = tx; } };
        for (const e of world.enemies) { if (e.dead || e.dying || e.untarget) continue; if (e.type === "boss") { for (const q of e.parts) if (!q.dead && !q.off) say(e.x + q.ox, e.y + q.oy, 30); } else if (e.type !== "pod" || 1) { const s = fvSeen(e, e.x, e.y); say(s[0], s[1], e.big ? 20 : 0); } }
        for (const m of c.marks) if (m.free) { const y = m.wy + sc; if (y > p.y - 210 && y < p.y + 30 && Math.abs(p.x - m.x) > m.w * 0.22) x = m.x; else if (y > p.y - 150 && y < p.y + 30 && x !== null) x = Math.max(m.x - m.w * 0.25, Math.min(m.x + m.w * 0.25, x)); }
        for (const m of c.marks) if (!m.free && m.fly && m.a < 0.5) { const y = m.wy + sc; if (y > p.y - 160 && y < p.y + 20 && Math.abs(p.x - m.x) < 22) x = m.x + (p.x > m.x ? 30 : -30); }
        if (x !== null) p.x += Math.max(-2.4, Math.min(2.4, x - p.x)); p.y = 350; })(); 0`);
      f.step(1); if (i % 4 === 0) f.groundWork(); if (sf('world.ebul.some(b => !b.dead && b.r !== 0 && Math.hypot(b.x - player.x, b.y - player.y) < 5) ? 1 : 0') && i - nearT > 90) { nearT = i; o.near++; } o.bul = Math.max(o.bul, sf('world.ebul.length'));
      if (i % 200 === 0) { f.draw(); const r = f.renderer.info.render; o.draws = Math.max(o.draws, r.calls); o.tris = Math.max(o.tris, r.triangles); if (c.dive) o.lean = Math.max(o.lean, f.tilt); }
    }
    o.warn = B.warn; return o; }, level);
  await page.close(); return { ...o, errors };
}
async function plain() { const { page, errors } = await open('level=6'), r = await page.evaluate(() => { const f = __fv3; f.opt.paused = true; f.step(60); f.draw(); return { city: !!f.B.city(), on: !!f.city.on, traffic: f.B.traffic.on }; }); await page.close(); return { ...r, errors }; }
const [a, b, old] = await Promise.all([fly(1), fly(4), plain()]), R = [a, b]; if (process.argv.includes('--verbose')) for (const r of R) console.log(JSON.stringify(r));
check('the scenes and the acts of the boss, in their order', R.every(r => r.seen.map(s => s[0]).join() === 'sea,harbour,avenue,square,river,ruins,over,chase,climb,back,hatch,in,out'), R.map(r => r.seen));
check('over within four to six minutes', R.every(r => r.end >= 240 && r.end <= 360), R.map(r => r.end));
check('the view leans forward in the hunts', R.every(r => r.lean > 1.05), R.map(r => r.lean));
check('tanks are met, and shot', R.every(r => r.met > 40 && r.kills > r.met * 0.4), R.map(r => [r.kills, r.met, r.hunts]));
check('who keeps to the free lanes gets past everything that stands or falls', R.every(r => !Object.keys(r.hits).length), R.map(r => r.hits));
check('200 draws and 450,000 triangles a frame at the most', R.every(r => r.draws <= 200 && r.tris <= 450000), R.map(r => [r.draws, r.tris]));
check('without ?land=valley the old city', !old.city && !old.on && old.traffic, old);
check('no warnings, no errors', R.every(r => !r.warn.length && !r.errors.length) && !old.errors.length, [...R.map(r => [r.warn, r.errors]), old.errors]);
await browser.close(); console.log(bad ? bad + ' FAILED, ' + ok + ' passed' : 'all ' + ok + ' passed'); process.exit(bad ? 1 : 0);
