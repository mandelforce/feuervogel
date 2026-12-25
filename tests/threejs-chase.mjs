/* The Three.js demo (demos/threejs/), level 2's hunt (bridge.js, CHASE; chase3d.js), on the new land (?land=valley): the Sand Colossus shells the ship and charges it before the fort.
   Checks: it comes by itself, out of sight; the first shell falls beside the ship; a ring stands still for a second before every shell; who stays in it dies, who leaves late is paid; a shell lured onto the fort breaks it and
   the Allied tanks drive through and pay; the craters are dug into the land, clear of the rails; the charge kills in its lane only, once, and flattens the ridges; the two guns can be shot down instead; nothing of it on the
   old land or on another level.
   Serve the folder (python3 -m http.server), then: node tests/threejs-chase.mjs [--verbose] */
import { chromium } from 'playwright';

const BASE = (process.env.STARFALL_URL || 'http://localhost:8000/').replace(/\/?$/, '/'), VERBOSE = process.argv.includes('--verbose');
let pass = 0, fail = 0;
const check = (name, ok, info) => { if (ok) { pass++; if (VERBOSE) console.log('ok   ' + name + '  ' + JSON.stringify(info)); } else { fail++; console.log('FAIL ' + name + '  ' + JSON.stringify(info)); } };
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), errors = [];
/* one flight; how: stay (sits still), dodge (leaves each ring and lane once it has locked), lure (sits over the fort till the ring locks), guns (the two guns shot down) */
async function fly(how, q = '&land=valley&god=1', level = 2) {
  const page = await browser.newPage({ viewport: { width: 240, height: 420 } }); page.on('pageerror', e => errors.push(how + ': ' + e.message));
  await page.goto(BASE + `demos/threejs/?level=${level}&sound=0&quality=low&clouds=0&at=3590${q}`);
  await page.waitForFunction(() => { const f = window.__fv3; return f && f.info && f.info.state === 'play' && document.getElementById('loading').style.display === 'none'; }, null, { timeout: 90000 });
  const r = await page.evaluate(how => {
    const f = window.__fv3, B = f.B, sf = document.querySelector('iframe').contentWindow.__sf, o = { came: 0, rings: [], charges: 0, dead: null, hurtBy: [], pits: [], air: 0 }; f.opt.paused = true;
    const at = (x, y) => sf(`player.x = ${x}; player.y = ${y}; 0`), W = f.info.W, H = f.info.H; let last = null, was = null, tail = 0, hurt = 0, lane = null, c = null;
    for (let n = 0; n < 2600; n++) {
      const w = B.chase(), sc = f.info.scroll; if (!w) { if (o.came) break; if (n > 450) break; sf('world.ebul.length = 0; 0'); f.step(1); continue; }
      if (!o.came) { o.came = 1; o.top = Math.max(...w.tanks.map(t => t.wy)) + sc; o.tanks = w.tanks.map(t => t.k).join(); o.s0 = sf('run.score'); }
      const s = w.shell, q = w.charge, home = [W / 2, H * 0.62]; c = home; const fy = w.box.wy + sc;
      if (how === 'lure' && !w.open && fy > 45 && s && s.k === 'seek') c = [w.box.x - 18, fy];
      if (how !== 'stay' && s && s.k === 'lock' && !s.show && s.t > 34) c = [s.x - 40, s.y];
      if (how !== 'stay' && q && (q.k === 'run' || q.t > 62)) c = [W / 2, q.y + w.hw + 14 > H - 20 ? q.y - w.hw - 14 : q.y + w.hw + 14];
      at(c[0], c[1]); sf('world.ebul.length = 0; world.enemies = world.enemies.filter(e => e.ground); 0');
      if (how === 'guns' && fy > 40 && !w.open) sf('for (const e of world.enemies) if (e.war && !e.turDead) damage(e, 999); 0');
      if (s && s.k === 'lock') { if (!was || was.k !== 'lock') last = { n: 0, x: s.x, y: s.y - sc, gx: s.gx, gwy: s.gwy, show: s.show, h: f.hAt(s.gx, s.gwy) }; last.n++; last.moved = Math.hypot(s.x - last.x, (s.y - sc) - last.y); }
      if (q && !lane) { lane = q; o.charges++; } if (!q && lane) lane = null; if (q) { o.row = q.wy; o.warn = q.k === 'warn' ? q.t : o.warn; if (q.k === 'warn' && q.t === 100) { f.draw(); o.high = Math.max(...[20, 40, 60, 80, 330, 360, 390, 420].map(x => f.hAt(x, q.wy))); } }
      if (sf("encHeld('air')")) o.air++;
      if (q) { o.gun = Math.max(o.gun || 0, q.volleys || 0); if (q.aim > 0 && q.aim !== 36) o.aims = (o.aims || 0) + 1; }
      f.step(1); if (q) o.big = (o.big || 0) + sf("world.ebul.filter(b => b.kind === 'B' && !b.cnt && (b.cnt = 1)).length"); if (n % 2 === 0) f.groundWork(); if (n % 40 === 0 || q && n % 9 === 0) f.draw(); const v = B.chase(); if (o.dead) break;
      if (sf('player.dead') && o.dead === null) { o.dead = s ? 'shell' : q ? 'charge' : 'other'; o.d = last && Math.hypot(c[0] - last.x, c[1] - (last.y + sc)); break; }
      if (v && v.hurt > hurt) { hurt = v.hurt; o.hurtBy.push(s ? 'shell' : 'charge'); }
      if (s && v && !v.shell) { for (let k = 0; k < 5 || k < 80 && f.chase.busy; k++) f.draw(); o.rings.push([last.n, Math.round(last.moved), Math.round(Math.hypot(c[0] - s.x, c[1] - s.y))]); if (f.hAt(last.gx, last.gwy) < last.h - 1) o.pits.push([Math.round(last.h - f.hAt(last.gx, last.gwy)), Math.round(Math.max(...[24, 27, 30].map(d => f.hAt(last.gx + d, last.gwy))) - f.hAt(last.gx, last.gwy))]); }
      if (v) { o.open = v.how; o.end = v.tanks.map(t => t.k).join(); o.paid = v.tanks.filter(t => t.paid).length; o.lured = v.lured; o.n = v.n; } was = s; if (q && !(v && v.charge)) { for (let k = 0; k < 5 || k < 80 && f.chase.busy; k++) f.draw(); o.flat = Math.max(...[20, 40, 60, 80, 330, 360, 390, 420].map(x => f.hAt(x, q.wy))); o.across = [40, 200, 300, 400].map(x => Math.round(f.hAt(x, q.wy))); }
    }
    o.score = sf('run.score') - (o.s0 || 0); f.draw(); o.gone = !B.chase() && !f.chase.ring?.visible && !f.chase.lane?.visible && !f.chase.col; for (let n = 0; n < 200; n++) f.step(1); o.again = !!B.chase(); o.warnings = B.warn.slice(); return o;
  }, how);
  await page.close(); return r;
}
/* the leap before the boss; how: stay or dodge (up the screen, out of the lane) */
async function leap(how) {
  const page = await browser.newPage({ viewport: { width: 240, height: 420 } }); page.on('pageerror', e => errors.push('leap ' + how + ': ' + e.message));
  await page.goto(BASE + 'demos/threejs/?level=2&sound=0&quality=low&clouds=0&god=1&land=valley&at=4640');
  await page.waitForFunction(() => { const f = window.__fv3; return f && f.info && f.info.state === 'play' && document.getElementById('loading').style.display === 'none'; }, null, { timeout: 90000 });
  const r = await page.evaluate(how => { const f = window.__fv3, B = f.B, sf = document.querySelector('iframe').contentWindow.__sf, o = { warn: 0, up: 0, hurt: 0, big: 0, paid: 0 }; f.opt.paused = true; f.step(1); f.keepChunks(40); let seen = false, over = 0, at = null, y = 330;
    for (let n = 0; n < 2600; n++) { const q = B.leap(); y = q && how === 'dodge' && (q.k === 'air' || q.k === 'warn' && q.t > 68) ? Math.max(q.y - 66, y - 5) : q ? y : 330; sf(`world.enemies = world.enemies.filter(e => e.type === 'boss'); world.ebul.length = 0; player.x = 224; player.y = ${y}; player.inv = 0; 0`); const s0 = sf('run.score');
      if (q) { seen = true; if (q.k === 'warn') { o.warn = q.t; if (q.t === 90) { f.draw(); o.lane = f.chase.lane.visible; } } o.up = Math.max(o.up, q.up); if (q.k === 'down') { if (!at) { at = [q.x, q.wy, f.hAt(q.x, q.wy)]; } o.end = q.wy + f.info.scroll; } }
      const lives = sf('run.lives'); f.step(1); if (q && q.k === 'air') { o.paid = Math.max(o.paid, sf('run.score') - s0); } if (q && q.k === 'down') { o.big += sf("world.ebul.filter(b => b.kind === 'B').length"); if (q.t < 60 && q.t % 6 === 0) f.draw(); if (q.t === 60) for (let k = 0; k < 80 && f.chase.busy; k++) f.draw(); if (q.t === 60) o.pit = Math.max(...[24, 30, 34].map(d => f.hAt(at[0] + d, at[1]))) - f.hAt(at[0], at[1]); } if (q && q.k === 'air' && sf('player.dead || player.hitN || player.inv > 0')) o.hurt++;
      if (seen && !B.leap()) { over++; if (sf('world.bossSpawned')) { f.step(2); const b = sf("(() => { const e = world.enemies.find(e => e.type === 'boss'); return e ? [e.kind, e.parts[0].hp / e.parts[0].maxhp] : null; })()"); if (b) { o.boss = b[0]; o.core = b[1]; } o.gap = o.gap || over; if (b) break; } } }
    return o; }, how);
  await page.close(); return r;
}
const [stay, dodge, lure, [guns, mortal, old, four], [leapA, leapB]] = await Promise.all([fly('stay'), fly('dodge'), fly('lure'), (async () => [await fly('guns'), await fly('stay', '&land=valley'), await fly('stay', '&god=1'), await fly('stay', '&god=1&land=valley', 4)])(), (async () => [await leap('stay'), await leap('dodge')])()]);
check('it comes by itself on level 2, out of sight above the screen, six Allied tanks, the first burning', [stay, dodge, lure].every(r => r.came && r.top < 0 && r.tanks === 'dead,wait,wait,wait,wait,wait'), [stay.top, stay.tanks]);
check('a ring stands still on the ground a second before every shell', [stay, dodge, lure].every(r => r.rings.length >= 3 && r.rings.every(q => q[0] >= 60 && q[1] <= 6)), [stay.rings, dodge.rings, lure.rings]);
check('the first shell falls beside the ship; who sits still is hit by the others; the Colossus on the ground runs nobody down who flies', stay.rings[0][2] > 40 && stay.hurtBy.includes('shell') && !stay.hurtBy.includes('charge'), [stay.rings, stay.hurtBy]);
check('they are deadly', mortal.dead === 'shell', mortal);
check('who leaves once it has locked is never hit, and is paid for it', dodge.hurtBy.length === 0 && dodge.score >= 500, [dodge.hurtBy, dodge.score]);
check('the craters are deep and stay', stay.pits.length >= 2 && stay.pits.every(q => q[1] >= 7), stay.pits);
check('a shell lured onto the fort breaks it; the tanks drive through and pay', lure.open === 'shell' && lure.paid >= 2 && lure.score >= 3000 + lure.paid * 500, [lure.open, lure.end, lure.paid, lure.score]);
check('its two guns shot down: the way is free too', guns.open === 'guns' && guns.paid >= 2, [guns.open, guns.end, guns.paid]);
check('the Colossus charges once, warned of in time, and flattens the ridges on its way', [stay, dodge].every(r => r.charges === 1 && r.warn >= 100 && r.high > 9 && r.flat < 6.5), [stay, dodge].map(r => [r.charges, r.warn, r.high, r.flat, r.across]));
check('it crosses firing: three barrels, three salvos, after the lines have stood for half a second', [stay, dodge].every(r => r.gun >= 1 && r.big >= 9 && r.aims >= 30), [stay, dodge].map(r => [r.gun, r.big, r.aims]));
check('before the boss it leaps at the ship: a lane shows it in time, who stays is hit, who leaves is paid; it lands in a crater, fires, backs off the screen, and the Sand Colossus comes, dented by what hit it', leapA.warn >= 100 && leapA.lane && leapA.up > 45 && leapA.hurt >= 1 && !leapB.hurt && leapB.paid >= 1000 && leapA.big >= 9 && leapA.pit > 4 && leapA.end < -60 && leapB.boss === 'fortress' && leapB.core < 0.99 && leapB.core >= 0.87 && leapB.gap > 120 && leapB.gap < 600, [leapA, leapB]);
check('planes hold off while a ring or a lane is up, not all the time', stay.air > 200 && stay.air < 1300, stay.air);
check('it leaves nothing behind and does not come again', [stay, dodge, lure].every(r => r.gone && !r.again && !r.warnings.length), [stay.gone, dodge.gone, lure.gone, stay.warnings]);
check('nothing of it on the old land or on another level', !old.came && !four.came, [old, four]);
check('no page errors', errors.length === 0, errors.slice(0, 5));
await browser.close();
console.log(fail ? `${fail} FAILED, ${pass} passed` : `all ${pass} passed`);
process.exit(fail ? 1 : 0);
