/* Feuervogel 3D: what stands round the guns of level 4's coast wall (wall.js): sandbags in a half ring toward the sea, a concrete shelter half in the ground behind, ammunition, nets on poles; and the heavy
   casemate, level 1's (casemate3d.js) made smaller, as a gun the game fights with (main.js, defKitFor): its body stays, its gun turns. One material paints it all (surfaceMat) */
import * as THREE from 'three';
import { h2 } from './landform.js';
import { Built, KIND, casemateGeo, gunGeo, surfaceMat } from './casemate3d.js';

const TAU = Math.PI * 2, lin = h => new THREE.Color(h).toArray(), mul = (k, f) => k.map(v => v * f), BAG = lin(0xa08d66), CON = lin(0x938c7c), INK = lin(0x100e0c), WOOD = lin(0x5f4a34), BRASS = lin(0x8a6a2c), NET = [0.20, 0.19, 0.07];
export const CAS = 0.8;

/* round the guns whose rows are in this chunk; null when there are none */
export function wallGeo(D, { here, wyOf, X, hAt }) {
  const B = new Built(), T = B.T;
  for (const [n, g] of D.guns.entries()) if (here(g.y)) { const x = X(g.x), z = wyOf(g.y), r = (i, k = 0) => h2(n * 31 + i, k, 77), ground = (a, b) => hAt(g.x + a, z + b);
    const big = g.t === 'casemate', R = big ? 0 : g.t === 'bunker' ? 13.5 : 11.5;
    if (R) { B.as(KIND.bag); const N = Math.round(R * 2.1); for (let row = 0; row < 2; row++) for (let i = 0; i < N; i++) { const a = -0.25 + (Math.PI + 0.5) * (i + row * 0.5) / N; if (r(i, row) < 0.05 + 0.1 * row) continue; const a0 = Math.cos(a) * R, b0 = Math.sin(a) * R * 0.92; B.bag(x + a0, ground(a0, b0) + 0.15 + row * 0.95, z + b0, -a + Math.PI / 2 + 0.2 * (r(i, 3) - 0.5), i + row * 40, mul(BAG, 0.72 + 0.45 * r(i, 5 + row))); } }
    /* the crew's shelter behind, and the way into it */
    const s = g.s, sx = big ? s * 21 : s * 7, sz = big ? -3 : -R - 4.5; if (g.t !== 'flak' || r(2, 7) < 0.6) { const y = ground(sx, sz); B.as(KIND.cast); B.block(x + sx - 5.4, y - 3, z + sz - 3.6, x + sx + 5.4, y + 2.6, z + sz + 3.6, mul(CON, 0.85 + 0.2 * r(3, 7)), 0.7, 1.1); B.block(x + sx - 3.6, y + 2.4, z + sz - 2.2, x + sx + 3.6, y + 3.5, z + sz + 2, CON, 0.5, 0.8); B.as(KIND.plain); B.block(x + sx - 1.1, y - 0.4, z + sz + 3.3, x + sx + 1.1, y + 1.7, z + sz + 3.75, INK, 0.02, 0.02); B.as(KIND.steel); T.rod([x + sx + 2.2, y + 3.3, z + sz - 0.6], [x + sx + 2.2, y + 5, z + sz - 0.6], 0.4, 0.4, mul(CON, 0.4), 7); }
    /* shells and crates */
    for (let i = 0; i < 4; i++) { const a = (big ? -s * (20 + 2.4 * (i % 2)) : -s * (7.5 + 2.3 * (i % 2))) , b = (big ? 1 : -6.5) - 2.2 * (i >> 1), y = ground(a, b); B.as(KIND.timber); B.block(x + a - 1, y - 0.2, z + b - 0.8, x + a + 1, y + 1.1, z + b + 0.8, mul(WOOD, 0.8 + 0.5 * r(i, 9)), 0.05, 0.05); if (i < 2) { B.as(KIND.steel); for (let j = 0; j < 3; j++) T.rod([x + a - 0.6 + j * 0.6, y + 1.1, z + b], [x + a - 0.6 + j * 0.6, y + 2.5, z + b], 0.24, 0.1, BRASS, 6); } }
  }
  /* nets on four poles, sagging between them */
  for (const [n, o] of D.nets.entries()) if (here(o.y)) { const x = X(o.x), z = wyOf(o.y), R = o.r, r = k => h2(n, k, 83), g = hAt(o.x, z), N = 6, Y = (u, v) => g + 6.2 - 1.5 * Math.sin(u * Math.PI) * Math.sin(v * Math.PI) + 0.5 * Math.sin(u * 9 + n) * Math.sin(v * 7), Pt = (i, j) => { const u = i / N, v = j / N; return [x + (u - 0.5) * 2 * R + 0.9 * Math.sin(j * 2.1 + n), Y(u, v), z + (v - 0.5) * 1.7 * R + 0.9 * Math.sin(i * 1.7 + n)]; };
    B.as(KIND.plain); for (const a of [-0.9, 0.9]) for (const b of [-0.78, 0.78]) T.rod([x + a * R, g - 1, z + b * R], [x + a * R, g + 6.6, z + b * R], 0.24, 0.2, WOOD, 5); B.as(KIND.net); for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) { if (h2(i + n * 9, j, 84) < 0.07) continue; const a = Pt(i, j), b = Pt(i + 1, j), e = Pt(i + 1, j + 1), d = Pt(i, j + 1), m = [x, g - 9, z]; B.tri(a, b, e, NET, m); B.tri(a, e, d, NET, m); } }
  /* steps up the walls: slabs let into the rock, a rope along one side */
  for (const [n, o] of D.steps.entries()) { let last = null; for (let y = o.y0, i = 0; y <= o.y1; y += 1.9, i++) { if (!here(y)) { last = null; continue; } const x = X(o.x) + 1.6 * Math.sin(i * 0.5 + n), z = wyOf(y), g = Math.max(hAt(o.x, z), hAt(o.x, z - 1.9)); B.as(KIND.cast); B.block(x - 2.9, g - 3.2, z - 1.3, x + 2.9, g + 0.75, z + 1, mul(CON, 1.05 + 0.25 * h2(i, n, 85)), 0.12, 0.25); if (i % 3 === 0) { B.as(KIND.iron); const p = [x + 3.3, g + 3.4, z]; T.rod([x + 3.3, g - 0.5, z], p, 0.17, 0.15, mul(WOOD, 0.9), 4); if (last) T.rod(last, p, 0.1, 0.1, BAG, 3); last = p; } } }
  /* the pier: courses of stone on a footing, its deck flagged like the road, kerbs, bollards, a ladder, a lamp at its head, tyres where the boat lies */
  const Q = D.pier; if (Q) { const x = X(Q.x), h = 3.1, s = Math.sign(D.boat.x - Q.x); for (let y = Q.y0, i = 0; y < Q.y1; y += 4, i++) { if (!here(y)) continue; const z = wyOf(y + 2); B.as(KIND.cast); B.block(x - Q.hw - 1.2, -5, z - 2.1, x + Q.hw + 1.2, 0.9, z + 2.1, mul(CON, 0.7), 0.1, 0.1); for (let k = 0; k < 4; k++) { const w = Q.hw * 2 / 4, a = x - Q.hw + k * w; B.block(a + 0.1, 0.5, z - 1.9, a + w - 0.1, h, z + 1.9, mul(CON, 1.0 + 0.28 * h2(i, k, 86)), 0.15, 0.2); } for (const e of [-1, 1]) B.block(x + e * Q.hw - 0.8, h - 0.2, z - 1.9, x + e * Q.hw + 0.8, h + 0.9, z + 1.9, mul(CON, 1.25), 0.15, 0.2);
      if (i % 4 === 2) for (const e of [-1, 1]) { B.as(KIND.iron); T.rod([x + e * (Q.hw - 0.2), h + 0.6, z], [x + e * (Q.hw - 0.2), h + 2.3, z], 0.55, 0.5, INK, 7); T.rod([x + e * (Q.hw - 0.2), h + 2.2, z], [x + e * (Q.hw - 0.2), h + 2.7, z], 0.85, 0.7, mul(INK, 2), 7); } if (i % 3 === 1) { B.as(KIND.plain); T.rod([x + s * (Q.hw + 1.1), 1.9, z], [x + s * (Q.hw + 2), 1.9, z], 1.35, 1.35, INK, 9); } }
    if (here(Q.y0 + 3)) { const z = wyOf(Q.y0 + 3); B.as(KIND.iron); T.rod([x - s * (Q.hw - 1), h, z], [x - s * (Q.hw - 1), h + 9, z], 0.4, 0.28, INK, 6); B.as(KIND.plain); T.lump(x - s * (Q.hw - 1), h + 9.6, z, 0.9, 0.9, [0.6, 0.1, 0.05], [1, 0.25, 0.12], 1, x, h, z, 0); } }
  /* the radar station's hut, its cable drum and mast */
  const O = D.radar; if (O && here(O.y - 15)) { const x = X(O.x), z = wyOf(O.y - 15), g = hAt(O.x, z); B.as(KIND.concrete); B.block(x + 9, g - 3, z - 5, x + 24, g + 6, z + 5, mul(CON, 1.1), 0.8, 1.2); B.as(KIND.plain); for (const a of [12, 16.5, 21]) B.block(x + a - 1, g + 2.4, z + 4.8, x + a + 1, g + 4, z + 5.25, [0.9, 0.72, 0.34], 0.02, 0.02); B.as(KIND.iron); const m = [x + 20, g + 6, z - 1]; T.rod(m, [m[0], g + 21, m[2]], 0.5, 0.25, INK, 5); for (const [e, f] of [[-3, 10], [3, 10], [-2, 15], [2, 15]]) T.rod([m[0], g + f, m[2]], [m[0] + e, g + f + 0.3, m[2]], 0.18, 0.14, INK, 4); for (const [a, b] of [[7, 5], [-7, 4], [1, -7]]) T.rod([m[0], g + 19, m[2]], [m[0] + a, g + 5.5, m[2] + b], 0.07, 0.07, INK, 3); }
  B.close(); return T.p.length ? B.geo() : null;
}

/* the casemate as one of the page's gun models (defBuild in main.js) */
export function casemateKit() {
  const S = CAS, hit = surfaceMat(); hit.emissive.set(0xffe6c4); hit.emissiveIntensity = 0.32; const scale = g => g.scale(S, S, S), pale = (g, f) => { const c = g.attributes.color; for (let i = 0; i < c.count * 3; i++) c.array[i] *= f; return g; }, body = pale(scale(casemateGeo(1, true)), 1.35), gun = pale(scale(gunGeo()), 1.5), none = new THREE.BufferGeometry(); none.setAttribute('position', new THREE.BufferAttribute(new Float32Array(0), 3));
  return { key: 'casemate', D: { guns: [[0, 0]], gy: 7 * S, elev: 0.03, big: true }, hit, mat: surfaceMat(), base: body, gun: none, barrels: gun, by: 0, bz0: 0, bw: 24 };
}

/* a fuel store: a riveted tank on two cradles, drums round it, a pump's pipe */
export function storeKit() {
  const B = new Built(), T = B.T, RED = lin(0xc04a2c), TANK = lin(0xc9c7b4), R = 3.5, hit = surfaceMat(); hit.emissive.set(0xffe6c4); hit.emissiveIntensity = 0.32; B.as(KIND.cast); for (const x of [-3.6, 3.6]) B.block(x - 0.9, -1.5, -3.6, x + 0.9, 2.6, 3.6, CON, 0.1, 0.2);
  B.as(KIND.plain); T.rod([-6.4, 4.6, 0], [6.4, 4.6, 0], R, R, TANK, 16); for (const s of [-1, 1]) { T.rod([s * 6.4, 4.6, 0], [s * 7.3, 4.6, 0], R, R * 0.55, mul(TANK, 1.1), 16); T.rod([s * 7.3, 4.6, 0], [s * 7.35, 4.6, 0], R * 0.55, 0.05, mul(TANK, 1.2), 16); } B.as(KIND.plain); for (const x of [-3.6, 0, 3.6]) T.rod([x - 0.3, 4.6, 0], [x + 0.3, 4.6, 0], R + 0.14, R + 0.14, mul(TANK, 0.55), 16); T.rod([1.6, 7.9, 0], [1.6, 9, 0], 1, 1, RED, 9); T.rod([1.6, 9, 0], [1.6, 9.06, 0], 1, 0.05, mul(RED, 1.3), 9); T.rod([-2, 7.9, 0], [-2, 9.4, 0], 0.3, 0.3, INK, 5);
  for (const [i, [x, z]] of [[-5.4, 6], [-3, 6.5], [-0.6, 5.9], [5.2, 6.2], [6.6, -5.4]].entries()) { const k = i % 2 ? RED : mul(TANK, 0.8); T.rod([x, -0.4, z], [x, 2.9, z], 1.1, 1.1, k, 10); T.rod([x, 2.9, z], [x, 2.95, z], 1.1, 0.05, mul(k, 1.3), 10); T.rod([x, 1.2, z], [x, 1.45, z], 1.2, 1.2, mul(k, 0.6), 10); }
  return { key: 'store', D: { guns: [], gy: 0, elev: 0 }, hit, mat: surfaceMat(), base: B.geo(), bw: 16 };
}
