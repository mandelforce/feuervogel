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
  B.close(); return T.p.length ? B.geo() : null;
}

/* the casemate as one of the page's gun models (defBuild in main.js) */
export function casemateKit() {
  const S = CAS, hit = surfaceMat(); hit.emissive.set(0xffe6c4); hit.emissiveIntensity = 0.32; const scale = g => g.scale(S, S, S), pale = (g, f) => { const c = g.attributes.color; for (let i = 0; i < c.count * 3; i++) c.array[i] *= f; return g; }, body = pale(scale(casemateGeo(1, true)), 1.35), gun = pale(scale(gunGeo()), 1.5), none = new THREE.BufferGeometry(); none.setAttribute('position', new THREE.BufferAttribute(new Float32Array(0), 3));
  return { key: 'casemate', D: { guns: [[0, 0]], gy: 7 * S, elev: 0.03, big: true }, hit, mat: surfaceMat(), base: body, gun: none, barrels: gun, by: 0, bz0: 0, bw: 24 };
}
