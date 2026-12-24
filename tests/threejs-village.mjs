/* The Three.js demo (demos/threejs/), the desert's houses as models (village.js) on level 2's new land (?land=valley).
   Checks: every house of the plan's village has its model and none has the old box; they stand on the ground, as high as they should; the plan's damage shows; their painted roofs are off the ground; a blast turns a house into
   a heap that stays, and spares its neighbours; the oasis has its houses; the old land keeps its boxes; not too heavy to draw.
   Serve the folder (python3 -m http.server), then: node tests/threejs-village.mjs [--verbose] */
import { chromium } from 'playwright';

const BASE = (process.env.STARFALL_URL || 'http://localhost:8000/').replace(/\/?$/, '/'), VERBOSE = process.argv.includes('--verbose');
let pass = 0, fail = 0;
const check = (name, ok, info) => { if (ok) { pass++; if (VERBOSE) console.log('ok   ' + name + '  ' + JSON.stringify(info)); } else { fail++; console.log('FAIL ' + name + '  ' + JSON.stringify(info)); } };
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), errors = [];
async function look(at, q = '&land=valley') {
  const page = await browser.newPage({ viewport: { width: 240, height: 420 } }); page.on('pageerror', e => errors.push(e.message));
  await page.goto(BASE + `demos/threejs/?level=2&god=1&sound=0&quality=low&clouds=0&at=${at}${q}`);
  await page.waitForFunction(() => { const f = window.__fv3; return f && f.info && f.info.state === 'play' && document.getElementById('loading').style.display === 'none'; }, null, { timeout: 90000 });
  const r = await page.evaluate(() => {
    const f = window.__fv3; f.opt.paused = true; f.step(2); f.keepChunks(40); f.draw();
    const P = f.B.plan(), o = { plan: 0, models: 0, boxes: 0, bad: [], low: [], heaps: 0, paint: 0, nan: 0, tris: 0, dmg: {}, huts: 0 }, C = f.chunks;
    const F = f.canyon && f.canyon.field, at = (x, wy) => F.paint[Math.max(0, Math.min(F.h - 1, Math.round((P.planY0 - wy - F.y0) / 2))) * F.w + Math.round(x / 2)];
    const high = (a, b) => { let m = -99; for (let i = 0; i < a.length; i += 3) if (a[i] > b.x0 - 224 && a[i] < b.x0 + b.w - 224 && a[i + 2] > b.wy0 && a[i + 2] < b.wy0 + b.h) m = Math.max(m, a[i + 1]); return m - b.y; };
    const ps = [...C.keys()]; for (const it of P.plan.items) if (it.t === 'cube') { const cy = P.planY0 - it.y0 - it.h + 1 + it.h / 2; if (C.has(-Math.floor(cy / 64))) o.plan++; }
    for (const [, rec] of C) { if (rec.bld) o.boxes += rec.bld.userData.list.filter(b => b.ht > 0).length; if (!rec.village) continue; const a = rec.village.m.geometry.attributes.position.array; o.tris += a.length / 9; for (const v of a) if (!Number.isFinite(v)) o.nan++;
      for (const b of rec.village.list) { o.models++; o.dmg[b.it.dmg] = (o.dmg[b.it.dmg] || 0) + 1; const h = high(a, b); if (!b.it.lean && b.it.dmg < 3 && (h < b.ht * 0.7 || h > b.ht + 11)) o.bad.push([b.it.id, h, b.ht]); if (at(b.x0 + b.w / 2, b.wy0 + b.h / 2) > 0) o.paint++; } }
    let hit = null; for (const [, rec] of C) if (rec.village) { const b = rec.village.list.find(q => q.it.dmg === 0 && !q.it.lean && q.w > 12); if (b) { hit = { rec, b }; break; } }
    if (hit) { const { rec, b } = hit, n = rec.village.list.length, before = high(rec.village.m.geometry.attributes.position.array, b); f.groundDamage(b.x0 + b.w / 2, b.wy0 + b.h / 2, 4); f.draw(); const all = [...C.values()].flatMap(q => q.village ? q.village.list : []); o.blast = { before, after: high(rec.village.m.geometry.attributes.position.array, b), fell: all.filter(q => q.fell).length, same: rec.village.list.length === n }; f.step(300); f.draw(); o.stays = b.fell && rec.village.list.includes(b); }
    if (f.canyon && f.canyon.land) o.huts = f.canyon.land.houses.length; o.calls = f.renderer.info.render.calls; return o;
  });
  await page.close(); return r;
}
const [v, old, ho] = await Promise.all([look(1560), look(1560, ''), look(3260)]);
check('every house of the village has its model, none the old box', v.plan > 25 && v.models === v.plan, [v.plan, v.models, v.boxes]);
check('they are as high as they should be', v.bad.length === 0 && v.nan === 0, [v.bad, v.nan]);
check("the plan's damage is there: whole houses and broken ones", v.dmg[0] > 5 && Object.keys(v.dmg).length >= 4, v.dmg);
check('their painted roofs are off the ground', v.paint === 0, v.paint);
check('a blast turns one house into a heap that stays, its neighbours stand', !!v.blast && v.blast.after < v.blast.before * 0.75 && v.blast.fell === 1 && v.blast.same && v.stays, [v.blast, v.stays]);
check('the oasis has its houses', ho.huts >= 8, ho.huts);
check('light enough to draw', v.tris > 3000 && v.tris < 90000, v.tris);
check('the old land keeps its own', old.plan > 25 && old.models === 0 && old.boxes >= old.plan, [old.plan, old.models, old.boxes]);
check('no page errors', errors.length === 0, errors.slice(0, 4));
await browser.close();
console.log(fail ? `${fail} FAILED, ${pass} passed` : `all ${pass} passed`);
process.exit(fail ? 1 : 0);
