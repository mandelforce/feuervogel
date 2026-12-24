// What people built in Feuervogel 3D's desert (demos/threejs/sites.js, village.js): every kind of building at every damage, and everything that is no building, over several seeds, gives plates of sound numbers that
// stand on their ground. Node only: node --test tests/sites.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createRequire } from 'node:module';
const rq = createRequire(import.meta.url), CG = rq('../tools/citygen.js'), K = CG.K, read = f => fs.readFileSync(new URL('../demos/threejs/' + f, import.meta.url), 'utf8'), url = s => 'data:text/javascript;base64,' + Buffer.from(s).toString('base64');
const SI = await import(url(read('sites.js').replace("'./village.js'", JSON.stringify(url(read('village.js'))))));
const plans = [1000, 8919, 16838].map(seed => CG.generate({ seed, preset: 'sandSea', params: { segs: CG.PRESETS.sandSea.segs.map(g => ({ ...g })), W: 448, railMargin: 80 } }));
class Plates { constructor() { this.lo = [1e9, 1e9, 1e9]; this.hi = [-1e9, -1e9, -1e9]; this.n = 0; this.bad = 0; }
  pt(p, k) { for (const v of [...p, ...k]) if (!Number.isFinite(v)) this.bad++; if (k.some(v => v < 0 || v > 1)) this.bad++; p.forEach((v, i) => { this.lo[i] = Math.min(this.lo[i], v); this.hi[i] = Math.max(this.hi[i], v); }); }
  tri(a, b, c, k) { this.n++; for (const p of [a, b, c]) this.pt(p, k); } quad(a, b, c, d, k) { this.tri(a, b, c, k); this.tri(a, c, d, k); }
  box(x0, y0, z0, x1, y1, z1, k, t = k) { assert.ok(x1 > x0 && y1 > y0 && z1 > z0, `a box turned inside out: ${[x0, y0, z0, x1, y1, z1]}`); this.n += 10; this.pt([x0, y0, z0], k); this.pt([x1, y1, z1], t.map(v => Math.min(1, v))); }
  turn(x, z, R, n, s, u = 0, sx = 1) { this.n += R.length * n * 2; for (const [y, r, k] of R) { this.pt([x - r * sx, y, z - r], k.map(v => Math.min(1, v))); this.pt([x + r * sx, y, z + r], k.map(v => Math.min(1, v))); } } }
const kinds = new Map(); for (const P of plans) for (const it of P.items) if (it.w > 1 && it.h > 1 && it.t !== 'gone') { const k = [it.t, it.part, it.style, it.label, it.lean].join('/'); if (!kinds.has(k)) kinds.set(k, []); if (kinds.get(k).length < 6) kinds.get(k).push(it); }

test('every building, whole and at every damage, is sound, on its ground and inside its place', () => {
  assert.ok(kinds.size > 25, `${kinds.size} kinds`);
  for (const [k, list] of kinds) for (const it of list) for (const dmg of [0, 1, 2, 3, 4, 'hit']) { const T = new Plates(), H = SI.siteHeight(it); assert.ok(H > 2 && H < 30, k + ' height ' + H);
    SI.siteBuilding(T, { x: 100, z: -50, w: it.w, d: it.h, y: 5, H, it: { ...it, dmg: dmg === 'hit' ? 0 : dmg, fire: dmg === 3 }, fell: dmg === 'hit', cx: 100, cz: -50 }); assert.ok(T.n > 8 && T.n < 12000, `${k} dmg ${dmg}: ${T.n} plates`); assert.equal(T.bad, 0, `${k} dmg ${dmg}`);
    assert.ok(T.lo[1] < 5 && T.hi[1] > 5.3 && T.hi[1] < 5 + H + 14, `${k} dmg ${dmg}: from ${T.lo[1]} to ${T.hi[1]}`); assert.ok(T.lo[0] > 100 - it.w / 2 - 9 && T.hi[0] < 100 + it.w / 2 + 9 && T.lo[2] > -50 - it.h / 2 - 9 && T.hi[2] < -50 + it.h / 2 + 9, `${k} dmg ${dmg} spreads: ${T.lo} ${T.hi} for ${it.w} x ${it.h}`); } });

test('what is no building is sound too and lies in its own rows', () => {
  for (const P of plans) { const L = SI.siteThings(P, { K, X: x => x - 224, Z: y => -y, hAt: () => 3, land: P.land ? P.land.y0 : 0, railAt: () => (P.rail ? P.rail.x : -99) }); assert.ok(L.length > 400, `${L.length} things`); let n = 0;
    for (const t of L) { const T = new Plates(); t.f(T); assert.equal(T.bad, 0, 'row ' + t.y); n += T.n; assert.ok(-T.hi[2] > t.y - 64 && -T.lo[2] < t.y + 64, `row ${t.y}: ${-T.hi[2]} to ${-T.lo[2]}`); } assert.ok(n < 600000, `${n} plates`); } });
