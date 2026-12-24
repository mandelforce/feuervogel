/* The Three.js demo (demos/threejs/), the two sets of models of its small things: the detailed ones and the simple ones (models-simple.js; ?models=simple, or Menu, Picture, Small models).
   Checks: every tank, boat, ground defence and road vehicle exists in both; a simple one has the same fields, size, pivots and muzzles, sound geometry and far fewer triangles; the address and the menu choose, and the choice is
   remembered; what is about changes its model where it stands and keeps its place, a sinking ship keeps the one it had; the loading screen warms only the chosen set; the showroom shows either, or both side by side.
   Serve the folder (python3 -m http.server), then: node tests/threejs-simple.mjs [--verbose] */
import { chromium } from 'playwright';

const BASE = (process.env.STARFALL_URL || 'http://localhost:8000/').replace(/\/?$/, '/'), VERBOSE = process.argv.includes('--verbose');
let pass = 0, fail = 0;
const check = (name, ok, info) => { if (ok) { pass++; if (VERBOSE) console.log('ok   ' + name + '  ' + JSON.stringify(info)); } else { fail++; console.log('FAIL ' + name + '  ' + JSON.stringify(info)); } };
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), errors = [];
const open = async q => { const c = await browser.newContext({ viewport: { width: 200, height: 360 } }), page = await c.newPage(); page.on('pageerror', e => errors.push(e.stack.slice(0, 300))); await page.goto(BASE + 'demos/threejs/?sound=0&quality=low&clouds=0&' + q); return page; };
const flying = page => page.waitForFunction(() => { const f = window.__fv3; return f && f.info && f.info.state === 'play' && document.getElementById('loading').style.display === 'none'; }, null, { timeout: 100000 });

async function flight() {
  const page = await open('level=1&land=valley&at=1960&god=1'); await flying(page);
  const kits = await page.evaluate(() => {
    const f = window.__fv3, out = {}; f.opt.paused = true; out.start = f.opt.models;
    const L = [[f.tankKitFor, ['tank', 'htank', 'drillG', 'drillS', 'buechseD', 'buechseN', 'ally', 'allyD']], [f.boatKitFor, ['pt', 'destroyer', 'sub']], [f.defKitFor, ['flak', 'flak2', 'flak4', 'flakZ', 'bunker', 'aatower', 'fortgun', 'sam', 'search', 'radar', 'arty', 'popup']], [f.rvKitFor, ['truck', 'ftruck', 'acar', 'staff', 'moto']]];
    const tris = g => (g.index ? g.index.count : g.attributes.position.count) / 3, box = g => { g.computeBoundingBox(); return g.boundingBox; }, GUNS = ['tur', 'gun', 'barrels', 'popGun'];
    /* the muzzles: where a gun's part reaches furthest forward, and the middle across and in height of what is there, at the left and at the right end */
    const muzzle = g => { const p = g.attributes.position, z = box(g).max.z; let x0 = 99, x1 = -99, y0 = 99, y1 = -99; for (let i = 0; i < p.count; i++) if (p.getZ(i) > z - 1) { x0 = Math.min(x0, p.getX(i)); x1 = Math.max(x1, p.getX(i)); y0 = Math.min(y0, p.getY(i)); y1 = Math.max(y1, p.getY(i)); } return [z, (x0 + x1) / 2, (y0 + y1) / 2]; };
    const plain = (K, skip) => JSON.stringify(Object.keys(K).sort().filter(k => !skip.includes(k) && K[k] !== null && !(K[k] && (K[k].isBufferGeometry || K[k].isMaterial || (Array.isArray(K[k]) && K[k][0] && K[k][0].isMaterial)))).map(k => [k, K[k]]));
    const kinds = K => Object.keys(K).filter(k => K[k] && (K[k].isBufferGeometry || K[k].isMaterial) && k !== 'fit' && k !== 'breakGeo').sort().join();
    out.k = {}; for (const [kit, keys] of L) for (const k of keys) {
      f.opt.models = 'detailed'; const D = kit(k); f.opt.models = 'simple'; const S = kit(k), o = out.k[k] = { two: !!D && !!S && D !== S };
      o.fields = plain(D, ['halves']) === plain(S, ['halves']) && kinds(D) === kinds(S); if (!o.fields) o.diff = [plain(D, []), plain(S, []), kinds(D), kinds(S)];
      const G = K => Object.keys(K).filter(q => K[q] && K[q].isBufferGeometry), sum = K => Math.round(G(K).reduce((n, q) => n + tris(K[q]), 0)); o.tris = [sum(D), sum(S)];
      o.bad = 0; for (const q of G(S)) for (const n of ['position', 'normal']) for (const v of S[q].attributes[n].array) if (!isFinite(v)) o.bad++;
      const size = K => { let x = 0, z0 = 99, z1 = -99, y = 0; for (const q of G(K)) { if (GUNS.includes(q) || q === 'scope' || q === 'lens') continue; const b = box(K[q]); x = Math.max(x, b.max.x - b.min.x); z0 = Math.min(z0, b.min.z); z1 = Math.max(z1, b.max.z); } return [x, z1 - z0]; }, a = size(D), b = size(S); o.size = [...a, ...b].map(v => +v.toFixed(1)); o.off = Math.max(Math.abs(a[0] - b[0]), Math.abs(a[1] - b[1]));
      const g = ['barrels', 'popGun', 'tur', 'gun'].find(q => D[q] && S[q]); if (g) { const m = muzzle(D[g]), n = muzzle(S[g]); o.muzzle = [...m, ...n].map(v => +v.toFixed(2)); o.gunOff = Math.max(...m.map((v, i) => Math.abs(v - n[i]))); }
    }
    f.opt.models = 'detailed'; return out;
  });
  const all = Object.entries(kits.k), pick = (f, ...w) => all.filter(([, o]) => !f(o)).map(([k, o]) => [k, ...w.map(q => o[q])]);
  check('the detailed models are what one gets unasked', kits.start === 'detailed', kits.start);
  check('each of the 28 small things has both models', all.length === 28 && all.every(([, o]) => o.two), pick(o => o.two));
  check('the same fields: mounts, pivots, heights, guns', all.every(([, o]) => o.fields), pick(o => o.fields, 'diff'));
  check('sound geometry, less than 60% of the triangles', all.every(([, o]) => o.bad === 0 && o.tris[1] > 100 && o.tris[1] < o.tris[0] * 0.6), all.map(([k, o]) => [k, ...o.tris]));
  check('as large as the detailed ones', all.every(([, o]) => o.off < 2), VERBOSE ? all.map(([k, o]) => [k, ...o.size]) : pick(o => o.off < 2, 'size'));
  check('every muzzle in the same place', all.filter(([, o]) => o.muzzle).length === 21 && all.every(([, o]) => !o.muzzle || o.gunOff < 0.45), VERBOSE ? all.map(([k, o]) => [k, o.muzzle]) : pick(o => !o.muzzle || o.gunOff < 0.45, 'muzzle'));
  /* the switch, with tanks, guns and boats about */
  const sw = await page.evaluate(async () => {
    const f = window.__fv3, out = {}, all = () => [...f.tanks, ...f.defs, ...f.boats].filter(([, o]) => !o.sink), pose = o => [o.grp.position.x, o.grp.position.y, o.grp.position.z, o.grp.rotation.y, (o.turret || (o.guns && o.guns[0] && o.guns[0].t) || o.grp).rotation.y];
    for (let i = 0; i < 1000; i += 20) f.step(20); f.draw(); const was = new Map(all().map(([id, o]) => [id, [o.K, pose(o)]])), row = () => f.menu.root.querySelector('[data-id=models]');
    f.menu.open('picture'); out.row0 = row().textContent; row().click(); f.draw(); out.row1 = row().textContent; out.set = f.opt.models; out.kept = localStorage.getItem('fv3.models');
    out.n = [was.size, all().length]; out.same = 0; out.moved = 0; for (const [id, o] of all()) { const w = was.get(id); if (!w || w[0] === o.K) out.same++; else out.moved = Math.max(out.moved, ...pose(o).map((v, i) => Math.abs(v - w[1][i]))); }
    out.kids = f.tanks.size + f.defs.size; row().click(); f.draw(); out.back = all().every(([id, o]) => was.get(id)[0] === o.K); row().click(); f.menu.close(); f.opt.paused = true; f.step(5); f.draw(); out.warn = f.B.warn.slice();
    return out;
  });
  check('the menu switches, and remembers it', /DETAILED/.test(sw.row0) && /SIMPLE/.test(sw.row1) && sw.set === 'simple' && sw.kept === 'simple', sw);
  check('what is about changes its model at once, in its place, and back again', sw.n[0] >= 3 && sw.n[0] === sw.n[1] && sw.same === 0 && sw.moved < 1e-6 && sw.back && !sw.warn.length, sw);
  await page.goto(BASE + 'demos/threejs/?sound=0&quality=low&clouds=0&level=1&god=1'); await flying(page);
  check('the next visit has the chosen ones', await page.evaluate(() => window.__fv3.opt.models === 'simple'), 0);
  await page.context().close();
}
async function simpleFlight() {
  const page = await open('level=1&god=1&models=simple'); await flying(page);
  const r = await page.evaluate(() => {
    const f = window.__fv3, out = {}; f.opt.paused = true; out.warm = [f.kits('tank', 'tank~'), f.kits('def', 'flak~'), f.kits('tank', 'ally~'), f.kits('tank', 'tank'), f.kits('def', 'flak')]; out.kept = localStorage.getItem('fv3.models');
    let id = null; for (let i = 0; i < 1500 && id === null; i += 10) { f.step(10); f.draw(); for (const [k, o] of f.boats) if (!o.sink && o.key !== 'sub' && o.grp.position.z + f.info.scroll > 60) id = k; }
    if (id === null) return out; const o = f.boats.get(id); out.key = o.key; const E = document.querySelector('iframe').contentWindow.__sf('world.enemies'), e = E.find(q => q.__fv === id); out.found = !!e; document.querySelector('iframe').contentWindow.__q = e; document.querySelector('iframe').contentWindow.__sf('killE(window.__q); 0');
    f.step(2); f.draw(); out.sink = !!o.sink; const K = o.K; f.setModels('detailed'); f.step(30); f.draw(); out.keeps = o.K === K && f.boats.get(id) === o && o.sink.t > 0; f.step(400); f.draw(); out.gone = !f.boats.has(id); out.warn = f.B.warn.slice(); return out;
  });
  check('?models=simple: the loading screen builds the simple ones and not the others; the address alone is not remembered', r.warm.join() === 'true,true,true,false,false' && r.kept === null, r);
  check('a boat goes down as the model it was, also when the models are changed meanwhile', r.sink && r.keeps && r.gone && !r.warn.length, r);
  await page.context().close();
}
async function room() {
  const page = await open('showroom&item=tank'); await page.waitForFunction(() => window.__fv3room && window.__fv3room.ready, null, { timeout: 100000 });
  const r = await page.evaluate(() => { const R = window.__fv3room, n = () => { let t = 0; R.model.obj.traverse(o => { if (o.isMesh) t += o.geometry.attributes.position.count; }); return t; }, out = { w: [], n: [] }; for (let i = 0; i < 4; i++) { out.w.push(R.which); out.n.push(n()); R.modelsBtn.click(); }
    out.all = R.ITEMS.filter(q => ['TANKS', 'BOATS', 'GROUND DEFENCES', 'ROAD VEHICLES'].includes(q.group)).map(q => { R.show(R.ITEMS.indexOf(q)); return !!R.model && !R.modelsBtn.hidden; }); R.show(R.ITEMS.findIndex(q => q.key === 'fighter')); out.hidden = R.modelsBtn.hidden; out.own = window.__fv3.opt.models; return out; });
  check('the showroom shows both side by side, or either', r.w.join() === 'both,detailed,simple,both' && r.n[0] === r.n[1] + r.n[2] && r.n[2] < r.n[1] && r.n[3] === r.n[0] && r.all.length === 27 && r.all.every(Boolean) && r.hidden && r.own === 'detailed', r);
  await page.context().close();
}
await Promise.all([flight(), simpleFlight(), room()]);
check('no page errors', !errors.length, errors.slice(0, 4));
await browser.close();
console.log(fail ? `${fail} FAILED, ${pass} passed` : `all ${pass} passed`);
process.exit(fail ? 1 : 0);
