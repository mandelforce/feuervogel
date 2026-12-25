// Feuervogel 3D's ground net and light shadows (demos/threejs/net.js): no gaps, no holes, nothing left out that shows.
// Node only: node --test tests/net.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { netNeed, netIndex, sunward, manyShadows } from '../demos/threejs/net.js';
const rough = (i, j) => 9 * Math.max(0, Math.sin(i * 0.21 + j * 0.13)) + (i > 40 && i < 52 ? 14 : 0) + (i > 70 ? 0 : Math.sin(i * 1.7) * 0.05);
const net = (ni, nj, f, eps) => { const H = Float32Array.from({ length: ni * nj }, (_, q) => f(q % ni, q / ni | 0)), need = netNeed(ni, nj, (a, b, m) => Math.abs((H[a] + H[b]) / 2 - H[m]) / eps); return { H, need, idx: netIndex(ni, nj, need) }; };

test('it covers the ground exactly once, every triangle facing up', () => { for (const [ni, nj] of [[113, 17], [225, 33]]) for (const f of [rough, () => 0]) { const { idx } = net(ni, nj, f, 0.2); let area = 0; for (let t = 0; t < idx.length; t += 3) { const [a, b, c] = [0, 1, 2].map(k => [idx[t + k] % ni, idx[t + k] / ni | 0]), s = (b[1] - a[1]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[1] - a[1]); assert.ok(s > 0, 'turned over'); area += s / 2; } assert.equal(area, (ni - 1) * (nj - 1)); } });
test('no gaps: every edge inside is shared by two triangles', () => { const ni = 225, nj = 33, { idx } = net(ni, nj, rough, 0.2), E = new Map(); for (let t = 0; t < idx.length; t += 3) for (let k = 0; k < 3; k++) { const a = idx[t + k], b = idx[t + (k + 1) % 3], q = Math.min(a, b) + ',' + Math.max(a, b); E.set(q, (E.get(q) || 0) + 1); }
  for (const [q, n] of E) { const [a, b] = q.split(',').map(Number), rim = [a, b].every(v => v < ni) || [a, b].every(v => v >= ni * (nj - 1)) || [a, b].every(v => v % ni === 0) || [a, b].every(v => v % ni === ni - 1); assert.equal(n, rim ? 1 : 2, 'edge ' + q); } });
test('flat ground is two triangles a tile; a net that needs everything keeps everything', () => { assert.equal(net(113, 17, () => 3, 0.2).idx.length / 3, 14); assert.equal(netIndex(113, 17, netNeed(113, 17, () => 2)).length / 3, 112 * 16 * 2); });
test('the ground lies where it lay', () => { const ni = 113, nj = 17, { H, idx } = net(ni, nj, rough, 0.2); let worst = 0; for (let t = 0; t < idx.length; t += 3) { const P = [0, 1, 2].map(k => [idx[t + k] % ni, idx[t + k] / ni | 0, H[idx[t + k]]]), [a, b, c] = P, d = (b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1]);
  for (let j = Math.min(a[1], b[1], c[1]); j <= Math.max(a[1], b[1], c[1]); j++) for (let i = Math.min(a[0], b[0], c[0]); i <= Math.max(a[0], b[0], c[0]); i++) { const u = ((i - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (j - a[1])) / d, v = ((b[0] - a[0]) * (j - a[1]) - (i - a[0]) * (b[1] - a[1])) / d; if (u < 0 || v < 0 || u + v > 1) continue; worst = Math.max(worst, Math.abs(a[2] + u * (b[2] - a[2]) + v * (c[2] - a[2]) - H[j * ni + i])); } } assert.ok(worst < 0.8, 'off by ' + worst); });
test('the shadow map gets the faces turned from the sun, not those turned to it', () => { const pos = [0, 0, 0, 0, 0, 1, 1, 0, 0], up = [0, 1, 2], down = [0, 2, 1], L = [-1, 2, -1]; assert.equal(sunward(pos, up, L).length, 0); assert.deepEqual(sunward(pos, down, L), down); });

test('a thing drawn many times over has a shadow material of its own, but not one with holes or one given to it', () => {
  class Many { constructor(material, colour) { this.customDepthMaterial = undefined; this.material = material; this.instanceColor = colour || null; } }
  let made = 0; manyShadows(Many, () => ({ n: ++made }));
  const a = new Many({ alphaTest: 0 }), b = new Many({ alphaTest: 0 }), c = new Many({ alphaTest: 0 }, {}), holes = new Many({ alphaTest: 0.5 }), given = new Many({ alphaTest: 0 }), g = {};
  given.customDepthMaterial = g;
  assert.ok(a.customDepthMaterial); assert.equal(a.customDepthMaterial, b.customDepthMaterial); assert.notEqual(a.customDepthMaterial, c.customDepthMaterial);
  assert.equal(holes.customDepthMaterial, undefined); assert.equal(given.customDepthMaterial, g); assert.equal(made, 2);
});
