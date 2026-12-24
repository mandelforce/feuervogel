// Feuervogel 3D's wooded mountains (demos/threejs/forest.js, level 4 with ?land=valley): what has to hold for its land over five seeds.
// Node only: node --test tests/forest.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import fs from 'node:fs';
const rq = createRequire(import.meta.url), CG = rq('../tools/citygen.js'), K = CG.K, read = f => fs.readFileSync(new URL('../demos/threejs/' + f, import.meta.url), 'utf8');
const done = new Map(), load = f => { if (!done.has(f)) done.set(f, 'data:text/javascript;base64,' + Buffer.from(read(f).replace(/'\.\/([\w-]+\.js)'/g, (_, q) => JSON.stringify(load(q)))).toString('base64')); return done.get(f); };
const FO = await import(load('forest.js')), { segs, len } = FO.forestSegs();
const PRESET = 'ironForest', make = seed => { const P = CG.generate({ seed, preset: PRESET, params: { W: 448, L: len * 64, roadEnd: 224, segs: segs.map(g => ({ ...g })) } }), D = FO.shapeForest({ level: 4, forest3: true, segs, len }, P, K); return { P, D, F: D && FO.forestField(P, K) }; };
const ALL = [12345, 7, 1000, 8919, 424242].map(make), h = (F, x, y) => F.H[Math.round((y - F.y0) / 2) * F.w + Math.round(x / 2)];

test('every seed has its valley, and every height is a number the ship flies clear of', () => { for (const { D, F } of ALL) { assert.ok(D && D.forest); let hi = 0; for (const v of F.H) { if (!Number.isFinite(v)) assert.fail('height ' + v); hi = Math.max(hi, v); } assert.ok(hi < 34, 'highest ' + hi); } });
test('five strips of fire, one after the other, all before the dam', () => { for (const { D } of ALL) { assert.equal(D.fires.length, 5); D.fires.forEach((q, i) => { assert.ok(q.y < D.dam.y - 300); if (i) assert.ok(q.y - D.fires[i - 1].y >= 60, 'too close'); }); } });
test('the dam holds a lake back: water above it stands higher than the valley below', () => { for (const { D, F } of ALL) { const [x] = D.river(D.dam.y - 60); assert.ok(FO.LAKE - h(F, x, D.dam.y - 60) > 5); assert.ok(D.dam.rx - 62 > D.dam.x0 - 24 && D.dam.rx + 62 < 448, 'its gates are on the map'); } });
test('the river keeps clear of the road', () => { for (const { D, P } of ALL) for (let y = 300; y < D.dam.y; y += 8) { const [x, w] = D.river(y); assert.ok(x - w - P.mx[y] > 40, 'row ' + y); } });
test('the tank company stands where the flood goes', () => { for (const { D } of ALL) { assert.ok(D.flood.length >= 3); for (const q of D.flood) assert.ok(q.y < D.dam.y && Math.abs(q.x - D.river(q.y)[0]) < 110); } });
test('the same seed gives the same land; other levels are left alone', () => { assert.deepEqual(make(7).F.H, ALL[1].F.H); const P = CG.generate({ seed: 7, preset: PRESET, params: { W: 448, L: len * 64, roadEnd: 224, segs: segs.map(g => ({ ...g })) } }); assert.ok(!FO.shapeForest({ level: 5, segs, len }, P, K)); });
