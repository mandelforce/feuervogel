/* Level 5's winter land and its gorge in the 3D demo (demos/threejs/winter.js, gorge.js): the shapes, from the plan alone. node --test tests/winter.test.mjs */
import test from 'node:test'; import assert from 'node:assert/strict'; import { createRequire } from 'node:module';
import { winterSegs, shapeWinter, BOSS_LEAD } from '../demos/threejs/winter.js';
import * as G from '../demos/threejs/gorge.js';
const C = createRequire(import.meta.url)('../tools/citygen.js'), M = winterSegs();
const make = seed => { const P = C.generate({ seed, preset: 'winterGorge', params: { segs: M.segs.map(g => ({ t: g.t, n: g.n })), W: 448 } }), S = { level: 5, winterLand: true, segs: M.segs, bossAt: M.bossAt }; return { P, S, D: shapeWinter(S, P, C.K) }; };
for (const seed of [12345, 7, 2024]) test('the winter land, seed ' + seed, () => {
  const { P, S, D } = make(seed), mx = y => P.mx[Math.round(y)];
  assert.ok(D.dam, 'the lake is dammed'); assert.ok(D.G0 > D.dam.y + 300 && D.G0 < P.L - 1000, 'the gorge begins behind the dam'); assert.equal(Math.round(S.bossAt * 64), D.G0 - BOSS_LEAD);
  assert.ok(D.slabs.length >= 3, 'snow hangs over the road in several places'); for (const s of D.slabs) { const m = mx(s.y); assert.ok((s.x - m) * (s.to - m) < 0, 'its snow runs over the road'); assert.ok(s.y > D.shore.y && s.y < D.dam.y); }
  assert.ok(D.storm[0] < D.storm[1] && D.storm[1] < D.dam.y); for (const q of D.tanks) assert.ok(q.y - D.dam.y > 25, 'no gun stands on the rails over the dam');
});
test('the same seed gives the same land', () => { const a = make(7).D, b = make(7).D; assert.deepEqual(a.slabs, b.slabs); assert.deepEqual(Array.from(a.F.H.slice(4000, 4400)), Array.from(b.F.H.slice(4000, 4400))); });
test('the gorge: rails on the ledges, bridges between them, room for the ship, rock on both sides', () => {
  for (let u = 400; u < 8400; u += 9) {
    const on = G.BRIDGES.some(b => u > b - 5 && u < b + G.CROSS + 5), c = G.CX(u);
    for (const k of [0, 1]) { const a = G.trackA(k, u); if (!on) assert.ok(Math.abs(G.gorgeY(a, u) - G.DECK) < 0.5, `rail ${k} lies on its ledge at ${u}`); assert.ok(Math.abs(a - c) <= G.TRACK + 0.01); }
    assert.ok(Math.abs(G.lineAt(0, u) + G.lineAt(1, u)) < 1e-9, 'the two lines mirror each other');
    for (const s of [0, 1]) { const f = G.footAt(u, s), d = s ? 1 : -1; assert.ok(f > 88); assert.ok(G.gorgeY(c + d * (f + 45), u) > 60, 'the wall stands over the ship'); } assert.ok(G.gorgeY(c, u) < -80, 'the river lies far below');
  }
  for (let u = G.ICE_A + 10; u < G.ICE_B - 300; u += 13) { const c = G.CX(u); for (const s of [0, 1]) { const [a, y] = G.vault(u, s ? 0.14 : Math.PI - 0.14); assert.ok(Math.abs(a - c) > G.footAt(u, s) - 8, 'the ice stands back from where the ship may fly'); assert.ok(y > 20); } for (let q = 14; q <= 30; q++) assert.ok(G.vault(u, Math.PI * q / 44)[1] > 215, 'the hall is high'); }
  assert.ok(G.BRIDGES.every(b => b + G.CROSS < G.ICE_A - 700)); assert.ok(Math.abs(G.gorgeY(0, G.ICE_B + 100)) < 12, 'level land on the far side');
  for (const q of G.CORNICES) assert.ok(G.BRIDGES.every(b => q.u < b - 60 || q.u > b + G.CROSS + 60));
});
for (const seed of [12345, 7, 2024]) test('level 5\'s places on the way, seed ' + seed, () => {
  const { P, D } = make(seed), F = D.F, q = (x, y) => ((y - D.y0) >> 1) * F.w + (x >> 1), h = (x, y) => F.H[q(x, y)]; let ice = 0, all = 0; for (let x = 4; x < 446; x += 6) for (let y = D.lake.y - 60; y < D.lake.y + 60; y += 6) { all++; if (F.icy[q(x, y)]) ice++; } assert.ok(ice / all > 0.97, 'the lake reaches from side to side: ' + ice / all);
  assert.ok(P.items.every(o => o.t === 'gone' || !F.icy[q(Math.min(446, Math.max(0, o.x0 + o.w / 2)), o.y0 + o.h / 2)] || o.y0 < D.shore.y + 60 || o.y0 > D.dam.y - 60), 'no house on the lake'); assert.ok(D.floes.length >= 4); for (const f of D.floes) { assert.ok(F.icy[q(f.x, f.y)], 'a thin place on the ice'); assert.equal(f.men.length, 3); }
  const C = D.cable; assert.ok(C && C.y > D.lake.y + D.lake.r * 0.9 && C.xb - C.xa > 280); for (let u = 0; u <= 1; u += 0.02) assert.ok(C.top - 20 * u * (1 - u) - 11 > h(C.xa + (C.xb - C.xa) * u, C.y) || u < 0.08 || u > 0.92, 'the cabins clear the ground at ' + u); assert.ok(D.chalets.length >= 6, D.chalets.length + ' chalets'); for (const c of D.chalets) assert.ok(c.z + 17 < 34, 'a roof under the ship');
  assert.ok(D.mill.y > C.y + 60 && D.mill.y + 70 < D.storm[0] + 40); let hi = 0; for (const v of F.H) hi = Math.max(hi, v); assert.ok(hi < 34); });
