/* The Three.js demo (demos/threejs/), what people built on level 2's new land (?land=valley) as models: the houses (village.js), the port, the trench line, the airfield and the fort (sites.js).
   Checks: every building of the plan has its model and none the old box; they stand on the ground, as high as they should; the plan's damage shows; no painted ground is left where they stand in the desert; a blast turns a
   building into a heap that stays, and spares its neighbours; a gun on a roof stands on it; what is no building is there too, at every place; the oasis has its houses; the old land keeps its boxes; not too heavy to draw.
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
    const P = f.B.plan(), o = { plan: 0, models: 0, boxes: 0, bad: [], low: [], heaps: 0, paint: 0, nan: 0, tris: 0, dmg: {}, huts: 0, site: 0, runs: 0 }, C = f.chunks;
    const F = f.canyon && f.canyon.field, at = (x, wy) => F.paint[Math.max(0, Math.min(F.h - 1, Math.round((P.planY0 - wy - F.y0) / 2))) * F.w + Math.round(x / 2)];
    const high = (a, b) => { let m = -99; for (let i = 0; i < a.length; i += 3) if (a[i] > b.x0 - 224 && a[i] < b.x0 + b.w - 224 && a[i + 2] > b.wy0 && a[i + 2] < b.wy0 + b.h) m = Math.max(m, a[i + 1]); return m - b.y; };
    const ps = [...C.keys()]; for (const it of [...P.plan.items, ...(f.canyon && f.canyon.land && f.canyon.land.place && P.plan.built || [])]) if (it.w > 1 && it.h > 1 && it.t !== 'gone') { const cy = P.planY0 - it.y0 - it.h + 1 + it.h / 2; if (C.has(-Math.floor(cy / 64))) o.plan++; }
    for (const [, rec] of C) { if (rec.bld) o.boxes += rec.bld.userData.list.filter(b => b.ht > 0).length; if (rec.site) { const q = rec.site.geometry.attributes.position.array; o.site += q.length / 9; for (const v of q) if (!Number.isFinite(v)) o.nan++; } if (!rec.village) continue; const a = rec.village.m.geometry.attributes.position.array; o.tris += a.length / 9; for (const v of a) if (!Number.isFinite(v)) o.nan++;
      for (const b of rec.village.list) { o.models++; o.dmg[b.it.dmg] = (o.dmg[b.it.dmg] || 0) + 1; const h = high(a, b); if (b.it.t === 'cube' && !b.it.lean && b.it.dmg < 3 && (h < b.ht * 0.7 || h > b.ht + 11) || b.it.t !== 'cube' && h < (b.it.dmg > 1 ? 0.8 : b.ht * 0.6)) o.bad.push([b.it.id, h, b.ht]); if (P.planY0 - b.wy0 > 720 && at(b.x0 + b.w / 2, b.wy0 + b.h / 2) > 0) o.paint++; if (b.gun) o.guns = (o.guns || 0) + 1; } }
    let hit = null; for (const [, rec] of C) if (rec.village) { const b = rec.village.list.find(q => q.it.t === 'cube' && q.it.dmg === 0 && !q.it.lean && q.w > 12); if (b) { hit = { rec, b }; break; } }
    if (hit) { const { rec, b } = hit, n = rec.village.list.length, before = high(rec.village.m.geometry.attributes.position.array, b); f.groundDamage(b.x0 + b.w / 2, b.wy0 + b.h / 2, 4); f.step(1); f.draw(); const all = [...C.values()].flatMap(q => q.village ? q.village.list : []); o.blast = { before, after: high(rec.village.m.geometry.attributes.position.array, b), fell: all.filter(q => q.fell).length, same: rec.village.list.length === n }; f.step(300); f.draw(); o.stays = b.fell && rec.village.list.includes(b); }
    if (f.canyon && f.canyon.land) o.huts = f.canyon.land.houses.length; o.calls = f.renderer.info.render.calls; return o;
  });
  await page.close(); return r;
}
const [[v, port], [old, ho], [air, fort]] = await Promise.all([(async () => [await look(1560), await look(260)])(), (async () => [await look(1560, ''), await look(3260)])(), (async () => [await look(2960), await look(3860)])()]);
const all = { village: v, port, airfield: air, fort };
for (const [k, r] of Object.entries(all)) { check(k + ': every building has its model, none the old box', r.plan > (k === 'village' || k === 'port' ? 25 : 5) && r.models === r.plan && r.boxes === 0, [r.plan, r.models, r.boxes]); check(k + ': as high as they should be, no broken numbers', r.bad.length === 0 && r.nan === 0, [r.bad, r.nan]); check(k + ': what is no building is there', r.site > 1500 && r.site < 120000, Math.round(r.site)); check(k + ': no painted ground under them in the desert', r.paint === 0, r.paint); }
check("the plan's damage is there: whole houses and broken ones", v.dmg[0] > 5 && Object.keys(v.dmg).length >= 4, v.dmg);
check('the guns on roofs have their roofs', v.guns === 2, v.guns);
check('a blast turns one house into a heap that stays, its neighbours stand', !!v.blast && v.blast.after < v.blast.before * 0.75 && v.blast.fell === 1 && v.blast.same && v.stays, [v.blast, v.stays]);
check('the oasis has its houses', ho.huts >= 8, ho.huts);
check('light enough to draw', v.tris > 3000 && v.tris < 90000, v.tris);
check('the old land keeps its own', old.plan > 25 && old.models === 0 && old.boxes >= old.plan, [old.plan, old.models, old.boxes]);
check('no page errors', errors.length === 0, errors.slice(0, 4));
await browser.close();
console.log(fail ? `${fail} FAILED, ${pass} passed` : `all ${pass} passed`);
process.exit(fail ? 1 : 0);
