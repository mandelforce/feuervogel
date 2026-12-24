// Feuervogel 3D's landforms (demos/threejs/landform.js): the rules a reshaped plan keeps, over many seeds of level 2. Node only: node --test tests/landform.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createRequire } from 'node:module';
const CG = createRequire(import.meta.url)('../tools/citygen.js'), K = CG.K;
// (an ES module in a .js file, for the browser: Node 20 has to be told)
const LF = await import('data:text/javascript,' + encodeURIComponent(fs.readFileSync(new URL('../demos/threejs/landform.js', import.meta.url), 'utf8')));
const SEGS = CG.PRESETS.sandSea.segs, plan = seed => CG.generate({ seed, preset: 'sandSea', params: { segs: SEGS.map(g => ({ ...g })), W: 448, railMargin: 80 } });
let at = 0; const S = { level: 2, segs: SEGS.map(g => { const q = { ...g, start: at }; at += g.n; return q; }) };
const RUNS = Array.from({ length: 10 }, (_, i) => { const P = plan(1000 + i * 7919), K0 = P.K.slice(), slots = P.slots.map(s => ({ ...s })), D = LF.reshape(S, P, K); return { P, K0, slots, D, F: LF.fieldOf(P, K) }; });

test('only rock and open sand change: roads, railway, bridges and buildings stay', () => {
  for (const { P, K0, D } of RUNS) for (let i = 0; i < K0.length; i++) if (P.K[i] !== K0[i]) { const y = Math.floor(i / P.W); assert.ok(K0[i] === K.CLIFF || K0[i] === K.DESERT, `kind ${K0[i]} changed`); assert.ok(y >= D.y0 && y <= D.y1, 'outside the stretch'); }
});
test('every gun the plan had is still there, and the side valleys have their own', () => {
  for (const { P, slots, D } of RUNS) { slots.forEach((s, i) => assert.deepEqual({ ...P.slots[i] }, s)); assert.equal(P.slots.filter(s => s.land).length, 4); assert.equal(D.valleys.length, 3); assert.equal(D.oases.length, 1); assert.ok(D.buttes.length >= 5, 'buttes ' + D.buttes.length); }
});
test('no rock crowds the road or the railway', () => {
  for (const { P, F, D } of RUNS) for (let y = D.y0; y < D.y1; y += 2) { const m = P.mx[y]; for (let x = Math.ceil(m - 20); x <= m + 20; x++) assert.notEqual(P.K[y * P.W + x], K.CLIFF, `rock at ${x}, ${y}, road at ${m}`);
    const j = (y - D.y0) / 2; for (let i = 0; i < F.w; i++) if (Math.abs(F.rail[j * F.w + i]) < 17) assert.notEqual(P.K[y * P.W + Math.min(P.W - 1, i * 2)], K.CLIFF, `rock beside the rail at ${i * 2}, ${y}`); }
});
test('nothing on the ground reaches the flying height, and the open ground is level', () => {
  for (const { P, F } of RUNS) for (let j = 0; j < F.h; j++) for (let i = 0; i < F.w; i++) { const f = F.f[j * F.w + i], h = LF.heightOf(f); assert.ok(Number.isFinite(f) && h <= LF.TOP && h >= -40, 'height ' + h); }
  for (const { P, F, D } of RUNS) for (let y = D.y0; y < D.y1; y += 2) if (P.K[y * P.W + Math.round(P.mx[y])] === K.ROAD && P.K[Math.max(0, y - 14) * P.W + Math.round(P.mx[y])] === K.ROAD && P.K[Math.min(P.L - 1, y + 14) * P.W + Math.round(P.mx[y])] === K.ROAD) assert.equal(F.f[(y - D.y0) / 2 * F.w + Math.round(P.mx[y] / 2)], 0);
});
test('the leaning view sees every gun of the side valleys, and the road', () => {
  for (const { P, F, D } of RUNS) { for (const s of P.slots) if (s.land) assert.ok(LF.seen(F, s.x, s.y), `gun at ${s.x}, ${s.y}`); for (let y = D.y0 + 40; y < D.y1; y += 6) for (const d of [-8, 0, 8]) assert.ok(LF.seen(F, P.mx[y] + d, y), `road at ${y}`); }
});
test('the game\'s painter can still paint it, and the same seed gives the same land', () => {
  const { P, D } = RUNS[0], n = 32, img = { data: new Uint8ClampedArray(P.W * n * 4) }; for (let y = D.y0; y + n < D.y1; y += n) CG.paint(P, img, y, n, {});
  const Q = plan(1000); LF.reshape(S, Q, K); assert.deepEqual(Q.K, P.K); assert.deepEqual(LF.fieldOf(Q, K).f, RUNS[0].F.f);
});
test('a level without a stretch is left alone', () => { const P = plan(5), K0 = P.K.slice(); assert.equal(LF.reshape({ level: 3, segs: S.segs }, P, K), null); assert.deepEqual(P.K, K0); });

/* the journey (?land=journey) */
const JOUR = Array.from({ length: 10 }, (_, i) => { const P = plan(1000 + i * 7919), K0 = P.K.slice(), D = LF.reshape(S, P, K, true); return { P, K0, D, F: LF.fieldOf(P, K) }; });
test('the journey: five kinds of land in order, and only sand and rock change', () => {
  for (const { P, K0, D } of JOUR) { const s = [D.y0, ...D.scenes, D.y1]; for (let i = 1; i < s.length; i++) assert.ok(s[i] - s[i - 1] > 40, s.join()); for (let i = 0; i < K0.length; i++) if (P.K[i] !== K0[i]) assert.ok(K0[i] === K.CLIFF || K0[i] === K.DESERT, `kind ${K0[i]} changed`); }
});
test('the journey: tanks wait on level summits on both sides of the road, below the flying height, in sight', () => {
  for (const { P, D, F } of JOUR) { assert.equal(D.summits.length, 2); assert.ok(D.tanks.length >= 6); assert.ok(new Set(D.summits.map(q => Math.sign(q.x - P.W / 2))).size === 2);
    for (const q of D.tanks) { const hs = [[0, 0], [-7, 0], [7, 0], [0, -7], [0, 7]].map(([a, b]) => LF.heightOf(F.f[Math.round((q.y + b - F.y0) / 2) * F.w + Math.round((q.x + a) / 2)])); assert.ok(Math.max(...hs) - Math.min(...hs) < 0.01 && hs[0] > 20 && hs[0] <= 22, hs.join()); assert.ok(LF.seen(F, q.x, q.y)); }
    for (const a of D.tanks) for (const b of D.tanks) if (a !== b) assert.ok(Math.abs(a.x - b.x) >= 15 || Math.abs(a.y - b.y) >= 24, `${a.x},${a.y} and ${b.x},${b.y} touch`); }
});
test('the journey: land falls away beside the mountain, terraces rise by the salt, and the road stays level', () => {
  for (const { P, D, F } of JOUR) { let deep = 0, high = 0; for (let j = 0; j < F.h; j++) for (let i = 0; i < F.w; i++) { const h = LF.heightOf(F.f[j * F.w + i]), y = F.y0 + j * 2; assert.ok(h <= LF.TOP && h >= -70); if (y > D.scenes[0] && y < D.scenes[1] && h < -40) deep++; if (y < D.scenes[0] && h > 9) high++; } assert.ok(deep > 4000 && high > 4000, `${deep} ${high}`);
    for (let y = D.y0; y < D.scenes[1]; y += 2) for (const d of [-8, 0, 8]) assert.equal(F.f[(y - D.y0) / 2 * F.w + Math.round((P.mx[y] + d) / 2)], 0, `road at ${y}`); }
});
