/* The Three.js demo (demos/threejs/), the new landscape on level 2's pass (?land=: landform.js, canyon.js), flown from before the pass to its fort.
   Checks: without ?land= the plan is the game's own; with it the ground is built from the field, coarser than the old one; the guns of the side valleys stand in their pits; what drives over the gorge
   stands on its bridges; no vehicle stands in rock; the viaduct's middle span falls when the game's does; a blast burns the plants; no page errors.
   Serve the folder (python3 -m http.server), then: node tests/threejs-canyon.mjs [--verbose] */
import { chromium } from 'playwright';

const BASE = (process.env.STARFALL_URL || 'http://localhost:8000/').replace(/\/?$/, '/'), VERBOSE = process.argv.includes('--verbose');
let pass = 0, fail = 0;
const check = (name, ok, info) => { if (ok) { pass++; if (VERBOSE) console.log('ok   ' + name + '  ' + JSON.stringify(info)); } else { fail++; console.log('FAIL ' + name + '  ' + JSON.stringify(info)); } };
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), errors = [];
async function open(q, from = 3040) {
  const page = await browser.newPage({ viewport: { width: 240, height: 420 } }); page.on('pageerror', e => errors.push(e.message)); page.on('console', m => { if (m.type() === 'error' && !/leaderboard|workers\.dev|Failed to load resource|net::ERR/i.test(m.text())) errors.push(m.text()); });
  await page.goto(BASE + 'demos/threejs/?level=2&god=1&sound=0&clouds=0&quality=low&at=' + from + q);
  await page.waitForFunction(() => { const f = window.__fv3; return f && f.info && f.info.state === 'play' && document.getElementById('loading').style.display === 'none'; }, null, { timeout: 90000 }); await page.evaluate(() => { window.__fv3.opt.paused = true; }); return page;
}
const tris = () => { const f = window.__fv3; let n = 0, m = 0; for (const c of f.chunks.values()) { n += c.ter.geometry.index.count / 3; m++; } return Math.round(n / m); };
const old = await open(''), a = await old.evaluate(`(() => { const S = document.querySelector('iframe').contentWindow.__sf('run.sortie.plan'); return { land: !!S.land3, own: S.slots.filter(s => s.land).length, tris: (${tris})(), canyon: !!window.__fv3.canyon }; })()`); await old.close();
check('without ?land= the plan and the ground are as they were', !a.land && !a.own && !a.canyon, a);
const page = await open('&land=red');
const r = await page.evaluate(() => {
  const f = window.__fv3, sf = document.querySelector('iframe').contentWindow.__sf, P = sf('run.sortie.plan'), y0 = sf('run.sortie.planY0'), K = f.B.K(), mine = P.slots.filter(s => s.land), got = new Set(), o = { want: mine.length, rock: [], deck: {}, low: 99, steps: 0, spans: [] };
  while (f.info.scroll < 3960 && o.steps < 5000 && f.info.state === 'play') {
    sf('player.x = W / 2; world.ebul.length = 0; 0'); f.step(1); f.groundWork(); f.groundWork(); o.steps++; if (o.steps % 10) continue;
    if (f.info.boss) sf("world.enemies = world.enemies.filter(e => e.type !== 'boss'); 0");
    for (const e of world()) { const k = P.K[Math.round(y0 - e.y) * P.W + Math.round(e.x)]; if (e.t === 'flak') for (const s of mine) if (Math.hypot(s.x - e.x, y0 - s.y - e.y) < 4) got.add(s.id);
      if (!['troop', 'flak', 'bridge'].includes(e.t) && (k === K.CLIFF || k === K.RAVINE)) o.rock.push(e.t);
      if ((k === K.BRIDGE || k === K.RBRIDGE) && f.canyon.over(e.y) && e.y > -f.info.scroll) { const h = f.hAt(e.x, e.y); o.deck[e.t] = (o.deck[e.t] || 0) + 1; o.low = Math.min(o.low, h); } }
    const c = [...f.chunks.values()].find(q => q.span); if (c && !o.spans.length) { f.draw(); o.spans.push(c.span.visible); sf("bridgeDown.add('via0'); 0"); f.draw(); o.spans.push(c.span.visible); sf("bridgeDown.delete('via0'); 0"); }
  }
  function world() { return sf('world.enemies.filter(e => e.wy !== undefined && e.ground).map(e => ({ t: e.type, x: e.wx, y: e.wy }))'); }
  o.guns = got.size; o.tris = Math.min(...[...f.chunks.values()].map(q => q.ter.geometry.index.count / 3)); const c = [...f.chunks.values()].find(q => q.plants && q.plants.list.length); const t = c.plants.list[0]; sf(`worldDamage(${t.x}, ${t.y}, 12); 0`); f.step(1); o.burnt = !!t.gone; f.draw(); o.draws = f.renderer.info.render.calls; o.scroll = Math.round(f.info.scroll); return o;
});
check('the new ground takes fewer triangles than the old', r.tris < a.tris * 0.3, { now: r.tris, before: a.tris });
check('every gun of the side valleys stands in its pit', r.guns === r.want && r.want === 4, r);
check('no vehicle stands in the rock or the gorge', r.rock.length === 0, r);
check('what crosses the gorge stands on a bridge', Object.keys(r.deck).length > 0 && r.low > 2.2, r);
check('the viaduct loses its middle span when it is shot down', r.spans.join() === 'true,false', r);
check('a blast burns the plants', r.burnt, r);
await page.close();
/* the journey, in each style: its shader builds and draws, the companies on the summits are there and stay up there */
for (const style of ['relief', 'arcade', 'film', 'poster']) {
  const pg = await open('&land=journey&style=' + style, 2780); const full = style === 'relief';
  const j = await pg.evaluate(full => { const f = window.__fv3, sf = document.querySelector('iframe').contentWindow.__sf, P = sf('run.sortie.plan'), y0 = sf('run.sortie.planY0'), T = P.land3.tanks, got = new Set(), o = { want: T.length, steps: 0, low: 99 };
    while (full && f.info.scroll < 3150 && o.steps < 3000 && f.info.state === 'play') { sf('player.x = W / 2; world.ebul.length = 0; 0'); f.step(1); f.groundWork(); f.groundWork(); o.steps++; if (o.steps % 10) continue;
      for (const e of sf('world.enemies.filter(e => e.wy !== undefined && e.ground).map(e => ({ t: e.type, x: e.wx, y: e.wy }))')) T.forEach((q, i) => { if (q.t === e.t && Math.hypot(q.x - e.x, y0 - q.y - e.y) < 3 && e.y > -f.info.scroll) { got.add(i); o.low = Math.min(o.low, f.hAt(e.x, e.y)); } }); }
    for (let i = 0; i < 60; i++) f.groundWork(); f.draw(); o.got = got.size; o.draws = f.renderer.info.render.calls; o.bad = f.renderer.info.programs.filter(p => p.diagnostics && !p.diagnostics.runnable).length; return o; }, full);
  if (full) check('the tank companies stand on their summits', j.got === j.want && j.want >= 6 && j.low > 20, j); check(`the journey draws in the style ${style}`, j.bad === 0 && j.draws > 20, j); await pg.close();
}
/* the valley (?land=valley: place.js, place3d.js): one place, flown from its salt lake to the crest behind the gorge */
{ const pg = await open('&land=valley', 2780), v = await pg.evaluate(() => { const f = window.__fv3, sf = document.querySelector('iframe').contentWindow.__sf, P = sf('run.sortie.plan'), y0 = sf('run.sortie.planY0'), K = f.B.K(), D = P.land3, T = D.tanks, got = new Set(), o = { want: T.length, steps: 0, up: 99, low: 99, stuck: [], draws: 0 };
    while (f.info.scroll < 3960 && o.steps < 6000 && f.info.state === 'play') { sf('player.x = W / 2; world.ebul.length = 0; 0'); f.step(1); f.groundWork(); f.groundWork(); o.steps++; if (o.steps % 12) continue; if (f.info.boss) sf("world.enemies = world.enemies.filter(e => e.type !== 'boss'); 0"); if (!(o.steps % 480)) { f.draw(); o.draws = Math.max(o.draws, f.renderer.info.render.calls); }
      for (const e of sf('world.enemies.filter(e => e.wy !== undefined && e.ground).map(e => ({ t: e.type, x: e.wx, y: e.wy }))')) { if (e.y < -f.info.scroll) continue; const h = f.hAt(e.x, e.y), i = T.findIndex(q => q.t === e.t && Math.hypot(q.x - e.x, y0 - q.y - e.y) < 3); if (i >= 0) { got.add(i); o.up = Math.min(o.up, h); continue; } const k = P.K[Math.round(y0 - e.y) * P.W + Math.round(e.x)]; if (k === K.BRIDGE || k === K.RBRIDGE) o.low = Math.min(o.low, h); else if (e.t !== 'troop' && e.t !== 'bridge' && Math.abs(h - 2.2) > 2.7) o.stuck.push([e.t, Math.round(e.x), Math.round(y0 - e.y), Math.round(h)].join()); } }
    f.draw(); o.stuck = [...new Set(o.stuck)].slice(0, 8); o.got = got.size; o.houses = D.houses.length; o.bad = f.renderer.info.programs.filter(p => p.diagnostics && !p.diagnostics.runnable).length; return o; });
  check('the valley: its tanks stand on their ridges', v.got === v.want && v.up > 13, v); check('the valley: what crosses the gorge stands on a bridge', v.low > 2.2 && v.low < 90, v); check('the valley: no other vehicle stands on a slope or in the river', v.stuck.length === 0, v); check('the valley: its ground draws', v.bad === 0 && v.draws > 20, v); await pg.close(); }
check('no page errors', errors.length === 0, errors.slice(0, 5));
await browser.close();
console.log(fail ? `${fail} FAILED, ${pass} passed` : `all ${pass} passed`);
process.exit(fail ? 1 : 0);
