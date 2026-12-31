// Feuervogel 3D's wooded mountains (demos/threejs/forest.js, level 4 with ?land=valley): what has to hold for its land over five seeds.
// Node only: node --test tests/forest.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import fs from 'node:fs';
const rq = createRequire(import.meta.url), CG = rq('../tools/citygen.js'), K = CG.K, read = f => fs.readFileSync(new URL('../demos/threejs/' + f, import.meta.url), 'utf8');
const done = new Map(), load = f => { if (!done.has(f)) done.set(f, 'data:text/javascript;base64,' + Buffer.from(read(f).replace(/'\.\/([\w-]+\.js)'/g, (_, q) => JSON.stringify(load(q)))).toString('base64')); return done.get(f); };
const HI = await import(load('hill.js')), FO = await import(load('forest.js')), { segs, len } = FO.forestSegs();
const PRESET = 'ironForest', make = seed => { const P = CG.generate({ seed, preset: PRESET, params: { W: 448, L: len * 64, roadEnd: 224, segs: segs.map(g => ({ ...g })) } }), D = FO.shapeForest({ level: 4, forest3: true, segs, len }, P, K); return { P, D, F: D && FO.forestField(P, K) }; };
const ALL = [12345, 7, 1000, 8919, 424242].map(make), h = (F, x, y) => F.H[Math.round((y - F.y0) / 2) * F.w + Math.round(x / 2)];

test('every seed has its valley, and every height is a number the ship flies clear of', () => { for (const { D, F } of ALL) { assert.ok(D && D.forest); let hi = 0; for (const v of F.H) { if (!Number.isFinite(v)) assert.fail('height ' + v); hi = Math.max(hi, v); } assert.ok(hi < 34, 'highest ' + hi); } });
test('five strips of fire, one after the other, all before the dam', () => { for (const { D } of ALL) { assert.equal(D.fires.length, 5); D.fires.forEach((q, i) => { assert.ok(q.y < D.dam.y - 300); if (i) assert.ok(q.y - D.fires[i - 1].y >= 60, 'too close'); }); } });
test('the dam holds a lake back: water above it stands higher than the valley below', () => { for (const { D, F } of ALL) { const [x] = D.river(D.dam.y - 60); assert.ok(FO.LAKE - h(F, x, D.dam.y - 60) > 5); assert.ok(D.dam.rx - 62 > D.dam.x0 - 24 && D.dam.rx + 62 < 448, 'its gates are on the map'); } });
test('the river keeps clear of the road', () => { for (const { D, P } of ALL) for (let y = 300; y < D.dam.y; y += 8) { const [x, w] = D.river(y); assert.ok(x - w - P.mx[y] > 40, 'row ' + y); } });
test('the tank company stands where the flood goes', () => { for (const { D } of ALL) { assert.ok(D.flood.length >= 3); for (const q of D.flood) assert.ok(q.y < D.dam.y && Math.abs(q.x - D.river(q.y)[0]) < 110); } });
test('the same seed gives the same land; other levels are left alone', () => { assert.deepEqual(make(7).F.H, ALL[1].F.H); const P = CG.generate({ seed: 7, preset: PRESET, params: { W: 448, L: len * 64, roadEnd: 224, segs: segs.map(g => ({ ...g })) } }); assert.ok(!FO.shapeForest({ level: 5, segs, len }, P, K)); });
test('the hill begins well before the castle and goes up in steps; the road over it is a ramp', () => { assert.ok(HI.FOOT <= -500); let up = 0, was = HI.slopeAt(60, -600), run = 0; for (let u = -600; u < HI.GORGE - 12; u += 2) { const z = HI.slopeAt(60, u); if (z > was + 0.8) run += z - was; else if (run) { if (run > 14) up++; run = 0; } was = z; } assert.ok(up >= 3, up + ' steps');
  for (let u = -600; u < HI.GORGE - 40; u += 2) assert.ok(Math.abs(HI.slopeAt(0, u + 2, 0) - HI.slopeAt(0, u, 0)) < 1.9, 'the road at ' + u); });
test('the land falls away beside the hill, deeper and deeper; the gorge lies before the walls', () => { for (const { D, F } of ALL) { assert.ok(h(F, 440, D.gate - 300) < -25 && h(F, 6, D.gate - 300) < -25); assert.ok(h(F, 120, D.gate - 50) < -35); assert.ok(D.flank(150, D.gate + 200) > D.flank(150, D.gate - 400) + 40); assert.equal(D.flank(150, 900), 0); } });
test('the ruin\'s hill lies between road and river, before the dam: rock steps up to a level court, a flat place under each gun', () => { for (const { D, P, F } of ALL) { const q = D.hill; assert.ok(q, 'no hill'); assert.ok(q.y + q.r < D.dam.y - 250, 'too near the dam'); assert.ok(q.x - q.r * 0.7 > P.mx[Math.round(q.y)], 'on the road'); assert.ok(h(F, q.x, q.y + 8) > 18 && h(F, q.x, q.y + 8) < 26); assert.equal(q.guns.length, 5);
  for (const g of q.guns) { const z = [[0, 0], [-6, 0], [6, 0], [0, -6], [0, 6]].map(([a, b]) => h(F, g.x + a, g.y + b)); assert.ok(Math.max(...z) - Math.min(...z) < 2.5, 'a gun on a slope: ' + z.map(v => v.toFixed(1))); assert.ok(Math.abs(g.x - D.river(g.y)[0]) > D.river(g.y)[1] + 6, 'a gun in the river'); } } });
