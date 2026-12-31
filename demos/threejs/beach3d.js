/* Feuervogel 3D: what lies on level 1's beach and comes ashore there: the landing craft, small and big, afloat and burnt out; dragon's teeth, steel hedgehogs, stakes, ramps, sandbags. Shapes only: casemate3d.js's one material paints them
   (its kinds hull, burnt, cast, timber, iron). landing3d.js moves the craft, canyon.js lays the beach's things out, a chunk's in one mesh; the wrecks share one shape */
import * as THREE from 'three';
import { Built, KIND } from './casemate3d.js';
import { h2 } from './landform.js';

const TAU = Math.PI * 2, lin = h => new THREE.Color(h).toArray(), mul = (k, f) => k.map(v => v * f), mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
const HULL = lin(0x74807f), BURNT = lin(0x6b4a38), WOOD = lin(0x8a7050), IRON = lin(0x75503a), CAST = lin(0xc2b596), BAG = lin(0xa08d66), INK = lin(0x100e0c), ROPE = lin(0xa58f63), WHITE = lin(0xe4e0d2);

/* a vessel's two sides from station to station, [z, half its width, height of its rail]: bilge, knuckle, rail, and the inside down to the floor; closed at the stern. t: how thick they are */
function sides(B, S, t, floor, col) {
  const row = ([z, w, g], s) => [[s * (w - 0.5), -1.3, z], [s * (w + 0.12), 1.1, z], [s * w, g, z], [s * (w - t), g, z], [s * (w - t - 0.05), floor, z]], K = [mul(col, 0.8), col, mul(col, 1.35), mul(col, 0.62)];
  for (const s of [-1, 1]) for (let i = 0; i + 1 < S.length; i++) { const a = row(S[i], s), b = row(S[i + 1], s), o = [s * ((S[i][1] + S[i + 1][1]) / 2 - t / 2), 1, (S[i][0] + S[i + 1][0]) / 2]; for (let j = 0; j < 4; j++) { B.tri(a[j], b[j], b[j + 1], K[j], o); B.tri(a[j], b[j + 1], a[j + 1], K[j], o); } if (!i) { B.tri(a[0], a[2], a[3], K[1], [o[0], 1, 99]); B.tri(a[0], a[3], a[4], K[1], [o[0], 1, 99]); } }
  const e = S[S.length - 1], a = row(e, -1), b = row(e, 1); for (let j = 0; j < 2; j++) { B.tri(a[j], b[j], b[j + 1], K[j], [0, 1, 0]); B.tri(a[j], b[j + 1], a[j + 1], K[j], [0, 1, 0]); }
}
const star = (B, x, y, z, r) => { B.as(KIND.plain); const p = m => { const a = m * Math.PI / 5, q = m % 2 ? r * 0.42 : r; return [x + Math.sin(a) * q, y, z - Math.cos(a) * q]; }; for (let k = 0; k < 10; k++) B.tri([x, y, z], p(k), p(k + 1), WHITE, [x, y - 9, z]); };
const coil = (B, x, y, z, r) => { B.as(KIND.bag); for (let j = 0; j < 2; j++) for (let i = 0; i < 9; i++) { const p = q => [x + Math.cos(q * TAU / 9) * (r - j * 0.35), y + j * 0.28, z + Math.sin(q * TAU / 9) * (r - j * 0.35)]; B.T.rod(p(i), p(i + 1), 0.2, 0.2, ROPE, 4); } };

/* a landing craft, 9 wide, 25 long, its bow with the ramp to -z: plywood sides with a steel rail and rope fenders, a planked well with benches, the coxswain aft beside the engine's cover, a gun behind a shield. wreck: burnt out, sand washed into it */
export function craftParts(open, wreck) {
  const B = new Built(), T = B.T, H = wreck ? BURNT : HULL, hull = wreck ? KIND.burnt : KIND.hull, S = [[-11.6, 3.95, 3.9], [-8.6, 4.4, 3.6], [-3, 4.65, 3.35], [3, 4.65, 3.3], [8.6, 4.5, 3.3], [11.6, 4.05, 3.35], [12.7, 3.3, 3.4]];
  B.as(hull); sides(B, S, 0.7, 0.7, H); B.block(-3.8, 0.7, 5.8, 3.8, 3.05, 12.1, mul(H, 0.85), 0.08, 0.05);
  B.as(wreck ? KIND.burnt : KIND.timber); B.block(-3.8, -0.8, -11.4, 3.8, 0.9, 5.9, wreck ? mul(H, 0.6) : mul(WOOD, 0.8), 0.05, 0.05); if (!wreck) { for (const s of [-1, 1]) B.block(s * 3.35 - 0.4, 0.9, -8, s * 3.35 + 0.4, 1.7, 5.4, WOOD, 0.05, 0.05); B.block(-0.25, 0.9, -8, 0.25, 1.5, 5.4, WOOD, 0.05, 0.05); }
  B.as(hull); for (let i = 0; i < 7; i++) for (const s of [-1, 1]) if (!wreck || h2(i, s, 5) > 0.3) B.block(s * 3.72 - 0.14, 0.8, -9.6 + i * 2.4, s * 3.72 + 0.14, 3.3, -9.3 + i * 2.4, mul(H, 0.95), 0.05, 0.02);
  /* the rail's rubbing strake and the fenders hung over the side */
  B.as(wreck ? KIND.burnt : KIND.timber); for (const s of [-1, 1]) for (let i = 0; i + 1 < S.length; i++) if (!wreck || h2(i, s, 6) > 0.25) T.rod([s * (S[i][1] + 0.12), S[i][2] - 0.35, S[i][0]], [s * (S[i + 1][1] + 0.12), S[i + 1][2] - 0.35, S[i + 1][0]], 0.24, 0.24, mul(WOOD, wreck ? 0.35 : 1.1), 5);
  if (!wreck) { B.as(KIND.bag); for (const s of [-1, 1]) for (const z of [-5.5, 0.4, 6.4]) T.rod([s * 5, 0.4, z], [s * 5, 2.7, z], 0.42, 0.36, ROPE, 6); }
  if (wreck) { B.as(KIND.iron); B.block(-1.4, 3, 7, 2.4, 3.9, 10.4, mul(IRON, 0.5), 0.5, 0.4); T.rod([0.4, 3.7, 7.4], [0.4, 3.7, 10], 0.7, 0.7, mul(IRON, 0.8), 7); for (const z of [7.6, 8.6, 9.6]) T.rod([-1, 4, z], [1.8, 4, z], 0.22, 0.22, IRON, 4); }
  else {
    B.as(KIND.hull); B.block(-1.2, 3, 6.5, 3.5, 4.35, 11.6, mul(H, 1.08), 0.4, 0.5); for (let i = 0; i < 4; i++) B.block(-0.6 + i * 0.95, 4.3, 6.8, -0.05 + i * 0.95, 4.42, 7.25, INK, 0.02, 0.02); /* (the engine's cover and its louvres) */
    for (const x of [-0.6, 2.9]) { T.rod([x, 3, 12], [x, 4.7, 12.1], 0.32, 0.3, mul(H, 0.5), 7); T.rod([x, 4.68, 12.1], [x, 4.72, 12.1], 0.24, 0.01, INK, 7); }
    /* the coxswain in his cockpit: coaming, wheel, a man in oilskins */
    for (const [a, b, c, d] of [[-3.9, 6.2, -1.5, 6.6], [-3.9, 6.2, -3.6, 9.4], [-1.8, 6.2, -1.5, 9.4]]) B.block(a, 3, b, c, 4.7, d, H, 0.05, 0.05); B.as(KIND.plain); B.block(-3.6, 3.02, 6.6, -1.8, 3.1, 9.4, INK, 0.01, 0.01); T.lump(-2.7, 3.7, 8.2, 0.95, 1.5, lin(0x4b4630), lin(0x8a7d4e), 2, -2.7, 0, 8.2, 0); T.rod([-2.7, 5.2, 8.2], [-2.7, 5.34, 8.2], 0.98, 0.94, lin(0xd6ddd9), 9); T.lump(-2.7, 5.3, 8.2, 0.76, 0.6, lin(0x9aa6a5), lin(0xc3ccc9), 3, -2.7, 4.6, 8.2, 0); T.rod([-3.3, 4.6, 7], [-2.1, 4.6, 7], 0.12, 0.12, WOOD, 4);
    /* a gun behind its shield on the starboard bow, a coil of rope, a boathook */
    B.as(KIND.steel); B.block(3.6, 3.4, -9.4, 5.1, 5, -9.1, mul(H, 0.8), 0.1, 0.1); T.rod([4.3, 4.5, -8.4], [4.3, 4.7, -12], 0.2, 0.13, lin(0x3a3f3e), 5); B.as(KIND.timber); T.rod([4.25, 3.6, -7], [4.45, 3.55, 3], 0.12, 0.1, WOOD, 4); coil(B, -2.7, 3.2, 11, 0.85); star(B, 1.15, 4.4, 9.4, 1.95);
  }
  /* the ramp: planks in a steel frame, with treads; its cables */
  const ramp = (P, tilt) => { const q = (u, v, d) => P(u, v, d), slab = (a, b, c, d, y0, y1, k) => { const R = y => [q(a, c, y), q(b, c, y), q(b, d, y), q(a, d, y)]; B.loft([R(y0), R(y1)], k, mul(k, 1.12)); }; B.as(wreck ? KIND.burnt : KIND.timber); slab(-3.4, 3.4, 0, 6.2, -0.2, 0.12, wreck ? mul(H, 0.7) : WOOD); B.as(hull); for (const s of [-1, 1]) slab(s * 3.45 - 0.25, s * 3.45 + 0.25, 0, 6.3, -0.3, 0.35, H); slab(-3.6, 3.6, 5.95, 6.4, -0.3, 0.35, H); for (let i = 1; i < 6; i++) slab(-3.2, 3.2, i, i + 0.22, 0.1, 0.3, mul(H, 0.8)); };
  if (open) { ramp((u, v, d) => [u * (1 - v * 0.004) + (wreck ? v * 0.08 : 0), 0.45 + d - v * 0.17 + (wreck ? u * 0.05 * v / 6 : 0), -11.3 - v]); B.as(KIND.iron); for (const s of [-1, 1]) if (!wreck || s > 0) T.rod([s * 3.7, 3.7, -11.4], [s * 3.4, -0.2, -17], 0.11, 0.11, mul(IRON, 0.8), 3); }
  else ramp((u, v, d) => [u, v * 0.84, -11.6 - v * 0.22 + d]);
  if (wreck) { B.as(KIND.plain); const SAND = lin(0xa8916a); for (const [x, z, r, q] of [[-2.2, -6, 2.6, 1.3], [1.8, -9, 3, 1.1], [2.4, 1, 2.3, 1.2], [-2.4, 3, 2, 0.9]]) T.lump(x, 0.7, z, r, q, mul(SAND, 0.7), SAND, x + z, x, 0, z, 0); }
  return B;
}
let wreckG = null; export const wreckGeo = () => wreckG || (wreckG = craftParts(true, true).geo());

/* a big landing craft: 44 wide, 77 long. Its deck lies open and bare from bow to bridge (the tanks on it are models of their own), y 1 */
export function bigGeo(open) {
  const B = new Built(), T = B.T, H = lin(0x6c7b82), D = mul(H, 0.55), S = [[-34, 21.2, 5], [-26, 22, 4.5], [0, 22.1, 4.4], [24, 22, 4.6], [34, 20.4, 4.9], [38.5, 16, 5.1], [40, 12, 5.1]];
  B.as(KIND.hull); sides(B, S, 1.9, 0.9, H); B.block(-20.4, -1, -34, 20.4, 1, 25, lin(0x5c5a52), 0.02, 0.02); B.as(KIND.timber); for (let z = -32; z < 23; z += 3.4) B.block(-19.8, 1, z, 19.8, 1.2, z + 0.45, WOOD, 0.04, 0.02);
  B.as(KIND.hull); for (const s of [-1, 1]) { for (let z = -31; z < 24; z += 5) { B.block(s * 20 - 0.3, 1, z, s * 20 + 0.3, 4.4, z + 0.5, mul(H, 0.9), 0.05, 0.02); B.block(s * 22.3 - 0.3, -0.6, z + 1.2, s * 22.3 + 0.3, 3.8, z + 1.9, mul(H, 0.85), 0.1, 0.05); } T.rod([s * 22.3, 2.9, -33], [s * 22.3, 2.9, 24], 0.4, 0.4, mul(H, 0.8), 5); }
  /* aft: the deckhouse, the bridge with its windows and open top, funnel, mast */
  B.loft([[1, 0], [5, 0], [5.4, 0.4]].map(([y, i]) => [[-20.4 + i, y, 24 + i], [20.4 - i, y, 24 + i], [20 - i, y, 34], [15.6 - i, y, 38.7], [11.6 - i, y, 39.9], [-11.6 + i, y, 39.9], [-15.6 + i, y, 38.7], [-20 + i, y, 34]]), H, mul(H, 0.74));
  B.block(-7, 5.2, 25.6, 7, 9, 34.4, mul(H, 1.3), 0.3, 0.8); B.block(-5.4, 8.9, 26.2, 5.4, 11.4, 31.4, mul(H, 1.55), 0.2, 0.9); B.as(KIND.plain); B.block(-4.6, 9.7, 26, 4.6, 10.6, 26.3, INK, 0.05, 0.05); B.block(-4.6, 11.3, 27, 4.6, 11.45, 30.6, lin(0x2b2d2b), 0.02, 0.3); for (const s of [-1, 1]) for (const z of [27.5, 30.5]) T.rod([s * 6.95, 7.4, z], [s * 7.06, 7.4, z], 0.5, 0.5, INK, 8);
  T.lump(-1.6, 11.4, 28.6, 1, 1.3, lin(0x3a3a34), lin(0x6e6a4e), 1, -1.6, 0, 28.6, 0); T.lump(-1.6, 12.7, 28.6, 0.8, 0.65, lin(0x9aa6a5), WHITE, 2, -1.6, 12, 28.6, 0); T.lump(1.8, 11.4, 29, 1, 1.3, lin(0x3a3a34), lin(0x6e6a4e), 3, 1.8, 0, 29, 0); T.lump(1.8, 12.7, 29, 0.8, 0.65, lin(0x9aa6a5), WHITE, 4, 1.8, 12, 29, 0);
  B.as(KIND.hull); T.rod([0, 5, 36], [0, 11, 36.4], 1.9, 1.7, mul(H, 0.85), 10); T.rod([0, 10.2, 36.4], [0, 11.3, 36.4], 1.85, 1.85, mul(H, 0.3), 10); T.rod([0, 11.3, 36.4], [0, 11.34, 36.4], 1.5, 0.01, INK, 10); T.rod([0, 9, 32.6], [0, 19, 33], 0.3, 0.16, D, 5); T.rod([-3.4, 15.4, 32.9], [3.4, 15.4, 32.9], 0.14, 0.14, D, 4); for (const s of [-1, 1]) T.rod([s * 3.2, 15.4, 32.9], [s * 10, 5.4, 35], 0.05, 0.05, INK, 3);
  /* gun tubs, life rafts, vents, hatches, crates, ropes, the ramp's winches */
  for (const s of [-1, 1]) { const x = s * 14.4, z = 30; B.as(KIND.hull); for (let i = 0; i < 12; i++) { const p = (q, r, y) => [x + Math.cos(q * TAU / 12) * r, y, z + Math.sin(q * TAU / 12) * r], o = [p(i + 0.5, 2.85, 0)[0], 6.2, p(i + 0.5, 2.85, 0)[2]]; for (const [r, k] of [[3.1, 1], [2.6, 0.6]]) { B.tri(p(i, r, 5.2), p(i + 1, r, 5.2), p(i + 1, r, 7.2), mul(H, k), o); B.tri(p(i, r, 5.2), p(i + 1, r, 7.2), p(i, r, 7.2), mul(H, k), o); } B.tri(p(i, 3.1, 7.2), p(i + 1, 3.1, 7.2), p(i + 1, 2.6, 7.2), mul(H, 1.3), o); B.tri(p(i, 3.1, 7.2), p(i + 1, 2.6, 7.2), p(i, 2.6, 7.2), mul(H, 1.3), o); }
    B.as(KIND.steel); T.rod([x, 5.3, z], [x, 7.4, z], 0.7, 0.5, D, 7); B.block(x - 0.6, 7, z - 1, x + 0.6, 7.9, z + 1.2, D, 0.1, 0.1); T.rod([x, 7.6, z - 0.8], [x, 8.6, z - 5.2], 0.24, 0.17, mul(D, 0.8), 6);
    B.as(KIND.timber); for (const y of [0, 0.7]) for (let i = 0; i < 8; i++) { const p = q => [s * 18.6 + Math.cos(q * TAU / 8) * 1.1, 5.6 + y, 27 + Math.sin(q * TAU / 8) * 2]; T.rod(p(i), p(i + 1), 0.42, 0.42, lin(0xb79f62), 5); } B.block(s * 9.4 - 1, 5.3, 35.2, s * 9.4 + 1, 6.6, 37, WOOD, 0.08, 0.05); B.as(KIND.hull); B.block(s * 9.6 - 1.4, 5.3, 25.4, s * 9.6 + 1.4, 5.8, 27.6, mul(H, 0.9), 0.15, 0.3); T.rod([s * 6.2, 5.3, 36], [s * 6.2, 7, 36], 0.45, 0.45, H, 7); T.rod([s * 6.2, 7, 36.2], [s * 6.2, 7.2, 35], 0.75, 0.8, H, 7); B.block(s * 20.9 - 0.9, 4.6, -32, s * 20.9 + 0.9, 6, -29.6, D, 0.3, 0.3); coil(B, s * 14.6, 5.5, 35, 1.2); star(B, s * 10.4, 5.45, 31.6, 1.9); }
  B.as(KIND.hull); const ramp = (P) => { const slab = (a, b, c, d, y0, y1, k) => { const R = y => [P(a, c, y), P(b, c, y), P(b, d, y), P(a, d, y)]; B.loft([R(y0), R(y1)], k, mul(k, 1.12)); }; slab(-18.6, 18.6, 0, 13, -0.5, 0.1, H); for (let i = 0; i < 6; i++) slab(-17.8, 17.8, 1 + i * 2, 1.4 + i * 2, 0.1, 0.4, mul(H, 0.7)); for (const x of [-18.4, 0, 18.4]) slab(x - 0.4, x + 0.4, 0, 13, 0, 0.55, mul(H, 0.9)); };
  if (open) { ramp((u, v, d) => [u, 0.7 + d - v * 0.08, -34 - v]); for (const s of [-1, 1]) { B.as(KIND.iron); T.rod([s * 20.8, 5.4, -31], [s * 18.6, 0.2, -45.6], 0.22, 0.22, mul(IRON, 0.7), 4); } } else { ramp((u, v, d) => [u * 1.08, v * 0.46, -34.4 - v * 0.12 + d]); }
  return B.geo();
}

/* the beach's own things in one chunk (here: which rows are in it): null when there are none */
export function beachGeo(D, { here, wyOf, X, hAt }) {
  const B = new Built(), T = B.T, r = (a, b, k) => h2(a | 0, b | 0, k);
  /* an angle iron from a to b: two plates at a right angle */
  const angle = (a, b, w, k) => { const d = b.map((v, i) => v - a[i]), l = Math.hypot(...d), u = d.map(v => v / l), h = Math.hypot(u[0], u[2]) || 1, e = [u[2] / h, 0, -u[0] / h], f = [e[1] * u[2] - e[2] * u[1], e[2] * u[0] - e[0] * u[2], e[0] * u[1] - e[1] * u[0]], q = (g, s, K) => { const m = g.map(v => v * w), P = [a, b, b.map((v, i) => v + m[i]), a.map((v, i) => v + m[i])], o = a.map((v, i) => (v + b[i]) / 2 - (g === e ? f : e)[i] * s * 9); B.tri(P[0], P[1], P[2], K, o); B.tri(P[0], P[2], P[3], K, o); }; q(e, 1, k); q(f, -1, mul(k, 0.75)); };
  for (const q of D.obst) if (here(q.y)) { const x = X(q.x), z = wyOf(q.y), g = Math.max(-0.6, hAt(q.x, z)), K = mul(IRON, 0.7 + 0.6 * r(q.x, 1, 3));
    if (q.k === 'hog') { B.as(KIND.iron); for (let i = 0; i < 3; i++) { const a = q.a + i * TAU / 3, c = Math.cos(a) * 2.7, s = Math.sin(a) * 2.7; angle([x - c, g - 0.3, z - s], [x + c, g + 4.2, z + s], 0.85, K); } T.lump(x, g + 1.9, z, 0.85, 0.7, mul(K, 0.7), mul(K, 1.1), 1, x, g, z, 0); T.rod([x - 1.9, g + 0.15, z + 1.5], [x + 1.7, g + 0.15, z + 1.9], 0.3, 0.3, K, 4); }
    else if (q.k === 'stake') { B.as(KIND.timber); T.rod([x, -1, z], [x + 0.6, 4.4, z + 1.6], 0.58, 0.44, mul(WOOD, 0.7), 7); T.rod([x + 0.6, 4.38, z + 1.6], [x + 0.61, 4.44, z + 1.61], 0.44, 0.01, WOOD, 7); T.rod([x - 0.3, -1, z + 3.4], [x + 0.35, 2.6, z + 1.2], 0.34, 0.3, mul(WOOD, 0.6), 5); if (r(q.x, 2, 4) < 0.6) { B.as(KIND.iron); T.rod([x + 0.65, 4.5, z + 1.75], [x + 0.72, 4.9, z + 1.9], 0.95, 0.85, mul(K, 0.7), 9); T.rod([x + 0.72, 4.9, z + 1.9], [x + 0.74, 5.1, z + 1.95], 0.85, 0.05, K, 9); } } /* (some carry a mine) */
    else { B.as(KIND.timber); for (const s of [-1.6, 1.6]) T.rod([x + s, -0.6, z - 3.2], [x, 4.3, z + 2.6], 0.48, 0.42, mul(WOOD, 0.75), 6); T.rod([x, -0.6, z + 3], [x, 4.6, z + 2.4], 0.48, 0.44, mul(WOOD, 0.65), 6); T.rod([x - 1.2, 0.9, z - 1.2], [x + 1.2, 0.9, z - 1.2], 0.26, 0.26, mul(WOOD, 0.8), 5); B.as(KIND.iron); T.rod([x - 0.5, 3.9, z + 2.4], [x + 0.5, 3.9, z + 2.4], 0.55, 0.55, K, 6); } }
  /* dragon's teeth on their footing: cast in steps, chipped, leaning a little; here and there one is broken off, its iron bare */
  for (const [i, t] of D.teeth.entries()) if (here(t.y)) { const x = X(t.x), z = wyOf(t.y), g = hAt(t.x, z), n = k => r(i, k, 61), broke = n(1) < 0.16, lx = 0.3 * (n(2) - 0.5), lz = 0.3 * (n(3) - 0.5), k = mul(CAST, 0.85 + 0.3 * n(4)), top = broke ? 1.4 : 4.3;
    const ring = (y, w, e, rough = 0) => { const c = w - e; return [[-c, w], [c, w], [w, c], [w, -c], [c, -w], [-c, -w], [-w, -c], [-w, c]].map(([a, b], m) => { const f = 1 - rough * r(i * 9 + m, y * 9, 62); return [x + a * f + lx * y, g + y + rough * 1.6 * (r(i * 9 + m, 3, 63) - 0.5), z + b * f + lz * y]; }); };
    B.as(KIND.cast); B.loft([ring(-0.7, 2.15, 0.3), ring(0.2, 2.1, 0.3, 0.12)], mul(k, 0.6)); B.loft(broke ? [ring(0.1, 1.75, 0.25), ring(top, 1.4, 0.4, 0.3)] : [ring(0.1, 1.75, 0.25), ring(top - 0.3, 0.72, 0.18, 0.08), ring(top, 0.5, 0.15, 0.1)], k, mul(k, 1.35));
    if (broke) { B.as(KIND.iron); for (let j = 0; j < 4; j++) T.rod([x + lx + (j % 2 - 0.5) * 1.3, g + 1.2, z + (j > 1 ? 0.6 : -0.6)], [x + (j % 2 - 0.5) * 2 + n(j + 5) - 0.5, g + 2.5 + n(j + 9), z + (j > 1 ? 1 : -1)], 0.12, 0.1, IRON, 4); B.as(KIND.cast); for (let j = 0; j < 3; j++) T.lump(x + 2.6 * (n(j + 13) - 0.5) + 1.6, g + 0.3, z + 2.4 + 1.2 * n(j + 16), 0.6 + 0.5 * n(j + 19), 0.6, mul(k, 0.7), k, j + i, x, g, z, 0); } }
  /* the trench's parapet: bags laid like bricks, two high, a third here and there, some burst or gone */
  B.as(KIND.bag); for (const run of D.trench) for (let i = 0; i + 1 < run.length; i++) { const [xa, ya] = run[i], [xb, yb] = run[i + 1], yaw = Math.atan2(yb - ya, xb - xa); for (let row = 0; row < 3; row++) for (let j = 0; j < 4; j++) { const u = (j + 0.5 + row * 0.5) / 4, x = xa + (xb - xa) * u, y = ya + (yb - ya) * u - 4.6 - row * 0.25; if (!here(y) || r(x * 3, row, 64) < [0.04, 0.16, 0.7][row]) continue; const z = wyOf(y), q = r(x * 5, y, 65); B.bag(X(x), Math.max(hAt(x, z), 2.2) + 0.15 + row * 0.85, z, yaw + 0.35 * (q - 0.5), i * 4 + j + row, mul(BAG, 0.75 + 0.45 * q)); } }
  /* behind it: crates and a drum or two */
  for (const run of D.trench) for (let i = 1; i + 1 < run.length; i += 3) { const [x, y0] = run[i], y = y0 + 6 + 3 * r(i, x, 66); if (!here(y)) continue; const z = wyOf(y), g = hAt(x, z), n = 1 + 3 * r(x, i, 67) | 0; for (let j = 0; j < n; j++) { const a = X(x) + j * 2.1, h = 0.9 + 0.4 * r(j, x, 68); B.as(KIND.timber); B.block(a, g - 0.2, z - 0.8, a + 1.8, g + h, z + 0.7, mul(WOOD, 0.8 + 0.4 * r(j, i, 69)), 0.05, 0.05); } }
  B.close(); return B.T.p.length ? B.geo() : null;
}
