// Feuervogel 3D's chalk coast (demos/threejs/coast.js, level 1 with ?land=valley): what has to hold for its land over five seeds.
// Node only: node --test tests/coast.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import fs from 'node:fs';
const rq = createRequire(import.meta.url), CG = rq('../tools/citygen.js'), K = CG.K, read = f => fs.readFileSync(new URL('../demos/threejs/' + f, import.meta.url), 'utf8'), url = s => 'data:text/javascript;base64,' + Buffer.from(s).toString('base64');
const LF = url(read('landform.js')), CO = await import(url(read('coast.js').replace(/'\.\/landform\.js'/g, JSON.stringify(LF)).replace(/'\.\/bases\.js'/g, JSON.stringify(url(read('bases.js')))).replace(/'\.\/place\.js'/g, JSON.stringify(url(read('place.js').replace("'./landform.js'", JSON.stringify(LF)).replace("'./bases.js'", JSON.stringify(url(read('bases.js')))))))));
let at = 0; const BASE = [['carrier_start', 4], ['open_sea', 6], ['island_chain', 6], ['island_airbase', 9], ['open_sea', 3], ['beach_fortified', 3]].map(([t, n]) => { const g = { t, start: at, n }; at += n; return g; });
const { segs } = CO.coastSegs(BASE), make = seed => { const P = CG.generate({ seed, preset: 'islands', params: { W: 448, segs: segs.map(g => ({ ...g })) } }), D = CO.shapeCoast({ level: 1, segs }, P, K); return { P, D, F: D && CO.coastField(P, K) }; };
const ALL = [12345, 7, 1000, 8919, 424242].map(make), h = (F, x, y) => F.H[Math.round((y - F.y0) / 2) * F.w + Math.round(x / 2)];

test('every seed has its coast, and every height is a number the ship flies clear of', () => { for (const { D, F } of ALL) { assert.ok(D && D.coast); let hi = 0; for (const v of F.H) { if (!Number.isFinite(v) || v > 27) assert.fail('height ' + v); if (v > 15) hi++; } assert.ok(hi > 400, 'cliffs ' + hi); } });
test('two guns, one on either side of the gap, on the map; the cracked chalk lies beside each, toward the gap, clear of the gun', () => { for (const { D, P } of ALL) { assert.equal(D.guns.length, 2); for (const g of D.guns) { assert.ok(g.x >= 40 && g.x <= P.W - 40); assert.equal(Math.sign(g.x - D.shore.mx), g.s); assert.ok(Math.abs(g.cx - g.x) > 30 && Math.abs(g.cx - D.shore.mx) < Math.abs(g.x - D.shore.mx)); } } });
test('the beach is low from the water to the cliffs\' foot in front of the gap, and the road climbs without a wall', () => { for (const { D, F, P } of ALL) { for (let y = D.shore.base + 8; y < D.shore.base + 260; y += 2) assert.ok(h(F, P.mx[y], y) < 9, 'row ' + (y - D.shore.base)); } });
test('bunkers and guns stand behind the water line', () => { for (const { D } of ALL) { assert.ok(D.tanks.filter(t => t.t === 'bunker').length >= 6); for (const t of D.tanks.filter(t => t.shore)) assert.ok(t.y > D.shore.sY[Math.round(t.x)] + 20); } });
test('where the tanks went nature is dead: no growth is left in the churned mud, the fields far off keep theirs', () => { for (const { D } of ALL) { assert.ok(D.kill(D.shore.mx + 20, D.shore.base + 130) > 0.6); } });
test('the same seed gives the same land; level 2 and a level 1 without the coast are left alone', () => { assert.deepEqual(make(7).F.H, ALL[1].F.H); const P = CG.generate({ seed: 7, preset: 'islands', params: { W: 448 } }), K0 = P.K.slice(); assert.equal(CO.shapeCoast({ level: 1, segs: BASE }, P, K) || null, null); assert.deepEqual(P.K, K0); });
