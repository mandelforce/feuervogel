// Feuervogel 3D's night land (demos/threejs/night.js, level 3 with ?land=valley): what has to hold for its land over five seeds.
// Node only: node --test tests/night.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import fs from 'node:fs';
const rq = createRequire(import.meta.url), CG = rq('../tools/citygen.js'), K = CG.K, read = f => fs.readFileSync(new URL('../demos/threejs/' + f, import.meta.url), 'utf8'), url = s => 'data:text/javascript;base64,' + Buffer.from(s).toString('base64');
const mods = {}, load = f => mods[f] || (mods[f] = url(read(f).replace(/from '\.\/([\w-]+\.js)'/g, (_, g) => 'from ' + JSON.stringify(load(g))))), N = await import(load('night.js'));
const { segs, len: n } = N.nightSegs(), S = { level: 3, night3: true, segs, len: n }, make = seed => { const P = CG.generate({ seed, preset: 'longNight', params: { W: 448, railMargin: 80, yardShift: 112, ...N.nightParams(S) } }), D = N.shapeNight(S, P, K); return { P, D, F: N.nightField(P, K) }; };
const ALL = [12345, 7, 1000, 8919, 424242].map(make), at = (F, M, x, y) => M[Math.round((y - F.y0) / 2) * F.w + Math.round(x / 2)];

test('the stretches fill the level: 64 chunks, the power works before the airfield, the marshalling yard last', () => { assert.equal(n, 64); const t = segs.map(g => g.t); assert.ok(t.indexOf('industrial_power') < t.indexOf('airbase_searchlight')); assert.equal(t[t.length - 1], 'station_marshalling'); segs.forEach((g, i) => assert.equal(g.start, i ? segs[i - 1].start + segs[i - 1].n : 0)); });
test('every height and every colour is a number, and no ground reaches the ship', () => { for (const { F } of ALL) for (const M of [F.H, F.tone, F.glow, F.nx, F.nz]) for (const v of M) if (!Number.isFinite(v) || (M === F.H && v > 27)) assert.fail('' + v); });
test('there is a power station to shoot at, with a turbine hall', () => { for (const { P } of ALL) assert.ok(P.items.some(i => i.label === 'Turbine hall' && i.t !== 'gone')); });
test('the railway runs all the way to the gun, up the middle, without a kink', () => { for (const { D } of ALL) for (const [y, xs] of D.rails) { if (y < 340) continue; assert.ok(xs.some(x => Math.abs(x - 224) < 40), 'row ' + y + ': ' + xs); } });
test('the heath comes round again without a seam', () => { for (const { F } of ALL) for (const [M, k, most] of [[F.H, 1, 0.5], [F.tone, 4, 0.05], [F.glow, 4, 0.2]]) { const a = (F.h - 1) * F.w, b = (F.h - 1 - N.NLOOP / 2) * F.w; for (let i = 0; i < F.w * k; i++) assert.ok(Math.abs(M[a * k + i] - M[b * k + i]) < most, 'cell ' + i); } });
test('the same seed gives the same land', () => { assert.deepEqual(make(7).F.H, ALL[1].F.H); });
test('the fields: at least five kinds of crop, each field with an edge and a middle, stooks and fences have what they ask of the land', () => { for (const { D, F } of ALL) { const kinds = new Set(F.crop); kinds.delete(0); assert.ok(kinds.size >= 5, 'kinds ' + kinds.size); let edge = 0, mid = 0; for (let q = 0; q < F.crop.length; q++) if (F.crop[q]) { if (F.edge[q] < 2) edge++; else if (F.edge[q] > 8) mid++; } assert.ok(edge > 500 && mid > 5000, edge + ' ' + mid); assert.equal(F.track.length, F.crop.length); assert.ok(D.fences.length > 5, 'fences ' + D.fences.length); for (const t of D.fences) assert.ok(at(F, F.dR, t.x, t.y) > 0, 'a fence in the river'); } });
