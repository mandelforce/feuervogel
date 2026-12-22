/* Three.js demo: the models built by hand for what stands and drives on the ground (used by main.js): the road vehicles, the trains, the ground
   defences, in the Feuervogel 3D style, from the parts of models.js (its header describes the style). Sizes, colours and pivots are the sprites'. */
import * as THREE from 'three';
import { lin, merge, INK, DARK, GLASS, GLINT, WHITE, GUN, STEEL, raw, box, cyl, rod, axle, rim, skin, solid, facet, shell, paint, hitMat, both, cross, face, tube, truckCab, truckRun, cupola, hatch } from './models.js';

const { PI, sin, cos, sqrt, abs, max } = Math, LAMP = lin(0xffe89a), RED = lin(0xb8241c), YEL = lin(0xd8b020), SKIN = lin(0xd8a878), BLACK = lin(0x1e1e22);
/* a part turned about the upright, then moved */
const at = ([g, c], x, y, z, ry = 0) => [g.rotateY(ry).translate(x, y, z), c];
/* paint lying on a curved surface: rows of [z, x from, x to], `y` the surface's height at x (and z) */
const decal = (rows, y, c, n = 6) => { const pos = [], P = (r, k) => { const x = r[1] + (r[2] - r[1]) * k / n; return [x, y(x, r[0]), r[0]]; }; for (let i = 0; i + 1 < rows.length; i++) for (let k = 0; k < n; k++) { const a = P(rows[i], k), b = P(rows[i + 1], k), d = P(rows[i + 1], k + 1), e = P(rows[i], k + 1); pos.push(...a, ...b, ...d, ...a, ...d, ...e); } return [raw(pos), c]; };
/* sandbags: one bag, and a ring of them, `n` in each of its courses (the lower ones without an outline: the upper hides it) */
const SAND = [0xb39a62, 0xcdb67e, 0x96804c, 0xbda66e].map(lin);
const bag = (l, h, w, c) => skin([[-l, 0.55], [-l * 0.72, 1], [l * 0.72, 1], [l, 0.55]].map(([x, k]) => [[0, 0], [w, 0.12], [w, 0.62], [w * 0.5, 1], [-w * 0.5, 1], [-w, 0.62], [-w, 0.12]].map(([z, y]) => [x, y * h * (0.6 + 0.4 * k), z * k])), c, 0.9);
const bags = (x, z, R, y, n, courses = 2, h = 1.5, w = 1.5) => Array.from({ length: courses * n }, (_, q) => { const j = q / n | 0, a = (q % n + j / 2) / n * 2 * PI, k = R - j * 0.3, b = at(bag(PI * k / n * 1.04, h, w, SAND[(q * 7 + j) % 4]), x + cos(a) * k, y + j * h * 0.88, z + sin(a) * k, -a + PI / 2); return j === courses - 1 ? rim(b, 0.3) : [b]; }).flat();

/* ================= the road vehicles: { body (on its springs, `lift` up), tyres (on the ground) } */
const RVMAT = () => paint({ roughness: 0.78, metalness: 0.1 });
const rvKit = (key, L, lift, body, run, mat = RVMAT()) => ({ key, R: { clear: lift }, L, lift, hit: hitMat(), body: merge(body), bodyMat: mat, tyres: merge(run), tyreMat: mat });
const wheel = (x, r, z, c, w = 1.7) => [axle(r, w, x, r, z, DARK, 16), axle(r * 0.56, w + 0.15, x, r, z, c, 10), axle(r * 0.22, w + 0.35, x, r, z, DARK, 6)];
/* the fuel truck: a steel tank with the flame on it behind the truck's cab */
export function ftruckKit() {
  const P1 = lin(0x7d8a70), P2 = lin(0x66725c), P3 = lin(0x4a5444), T1 = lin(0xaab2bc), T2 = lin(0x8a929e), T3 = lin(0x656d79), n = 14, H = 3.55, W = 5.05, Y = 4.7;
  const top = (o = 0) => x => Y + H * sqrt(max(0, 1 - (x / W) ** 2)) + o, parts = [
    ...rim(tube([[-12.6, 4.3, 2.9], [-12, W, H], [-7.4, W, H], [-2.8, W, H], [1.6, W, H], [2.1, 4.3, 2.9]], 0, Y, (i, k) => { const u = face(k, n); return i === 0 || i === 4 ? T3 : u > 0.85 ? T1 : u < 0 ? T3 : T2; }, n), 0.45),
    ...[-11.6, -4.9, 1.2].map(z => tube([[z - 0.3, W + 0.12, H + 0.12], [z + 0.3, W + 0.12, H + 0.12]], 0, Y, T3, n)),
    decal([[-7.6, -0.2, 0.2], [-6, -1.1, 1], [-4.4, -1.9, 1.4], [-3.4, -1.9, 2.2], [-1.4, -3.1, 2.9], [0.2, -2.9, 2.9], [0.9, -1.7, 1.7]], top(0.12), lin(0x4a0f06)),
    decal([[-6.4, -0.3, 0.3], [-4.6, -1.2, 0.8], [-3.2, -1.3, 1.6], [-1.4, -2.4, 2.2], [-0.1, -2.1, 2.1], [0.4, -1.2, 1.2]], top(0.2), lin(0xf0a818)), decal([[-3.4, -0.3, 0.2], [-1.8, -1.2, 1.1], [-0.4, -1.2, 1.2], [0.1, -0.6, 0.6]], top(0.28), lin(0xd83418)),
    ...rim(cyl(1.25, 1.35, 0.9, 0, Y + H + 0.2, -9.6, T3, 1, 1, 12), 0.25), cyl(0.8, 0.8, 0.3, 0, Y + H + 0.75, -9.6, T1, 1, 1, 10),
    box(8, 1.2, 15, 0, 1, -5.2, DARK), ...both(s => [box(0.7, 0.9, 13.6, s * 5, 2.1, -5.2, P3), box(0.8, 0.5, 0.2, s * 4.2, 0.6, -12.8, RED)]), box(5.6, 1.4, 0.5, 0, 1.6, -12.7, P2), ...[-1.6, 0, 1.6].map(x => rod(0.4, 0.4, 0.4, x, 1.6, -13.2, x ? STEEL : RED, 8)), ...truckCab(P1, P2, P3)];
  return rvKit('ftruck', 26, 2.2, parts, truckRun(P2, P3));
}
/* the armoured car: sloped plates on eight wheels, a flat turret with a long thin gun */
export function acarKit() {
  const C = [0x66724f, 0x87956f, 0x4a5439, 0x2e3524].map(lin), spots = (i, k, L) => L.some(([a, b]) => a === i && b === k), O = 0.3, parts = [];
  parts.push(...rim(solid([[-4.6, -8.8], [4.6, -8.8], [5.4, -6.5], [5.4, 7], [3.6, 11.3], [-3.6, 11.3], [-5.4, 7], [-5.4, -6.5]], O, [[-5, -9.7], [5, -9.7], [6, -7], [6, 7.2], [4, 11.6], [-4, 11.6], [-6, 7.2], [-6, -7]], 2.2, C[2], C[0]), 0.4));
  parts.push(...rim(solid([[-5, -9.7], [5, -9.7], [6, -7], [6, 7.2], [4, 11.6], [-4, 11.6], [-6, 7.2], [-6, -7]], 2.2, [[-3.4, -8.4], [3.4, -8.4], [4.1, -6.6], [4.1, 5], [2.9, 6.6], [-2.9, 6.6], [-4.1, 5], [-4.1, -6.6]], 5.2, C[0], C[1]), 0.4));
  parts.push(box(2.6, 0.7, 0.3, 0, 4.15, 8.2, DARK, 0, -0.95), box(3, 0.25, 0.9, 0, 4.7, 7.8, C[1], 0, 0.55), ...both(s => [box(1.1, 0.5, 0.25, s * 3.4, 4.2, 6.7, DARK, s * 0.75), rod(0.95, 0.95, 0.9, s * 4.1, 3, 9.3, INK, 10), rod(0.72, 0.72, 0.15, s * 4.1, 3, 10.15, LAMP, 10), box(1.9, 0.25, 6.6, s * 6, 2.35, -4.7, C[2]), box(1.9, 0.25, 6.6, s * 6, 2.35, 5, C[2]), box(0.5, 0.5, 5, s * 5.2, 3.2, -1, s > 0 ? lin(0x7a5630) : STEEL), box(0.7, 0.5, 0.2, s * 3.6, 1.6, -9.6, RED)]), ...[0, 1, 2].map(i => box(4.6, 0.2, 0.4, 0, 5.2, -7.9 + i * 0.7, DARK)), box(5.6, 1.1, 0.8, 0, 1.2, 11.5, C[3]));
  /* the turret: plates leaning in, the cross on its roof, the gun */
  const tz = -3.4; parts.push(...rim(shell(facet(3.9, tz - 3.8, tz + 3.8, 1.5, 1.8), 5.1, [[0, 1], [2.3, 0.82], [2.6, 0.72]], (i, k) => i ? C[1] : spots(i, k, [[0, 2], [0, 3], [0, 9]]) ? C[2] : C[0]), 0.4), ...cross(0, 7.78, tz - 0.6, 3.6), ...rim(box(2.4, 1.6, 1.4, 0, 6.3, tz + 4, C[2]), 0.25), ...rim(rod(0.62, 0.55, 9.4, 0.3, 6.4, tz + 4.4, GUN, 10), 0.22), rod(0.85, 0.85, 1.3, 0.3, 6.4, tz + 13.2, GUN, 10), rod(0.25, 0.25, 4, -0.8, 6.4, tz + 4.4, GUN, 6), cyl(0.08, 0.12, 5, -2.2, 9.6, tz - 2.6, DARK, 1, 1, 5));
  return rvKit('acar', 23, 1.8, parts, [box(6, 1.2, 17, 0, 2, 0.6, DARK), ...[-7, -2.7, 2.9, 7.2].flatMap(z => both(s => wheel(s * 6.35, 2.1, z, C[0], 1.6)))]);
}
/* the staff car: long black bonnet, two rows of seats with officers in them, the hood folded at the back */
const man = (x, y, z, coat, hat, brim) => [...rim(shell(facet(1.5, z - 1, z + 0.9, 0.5), y, [[0, 0.9], [1.6, 1], [2.1, 0.6]], coat), 0.22), [new THREE.SphereGeometry(0.8, 8, 6).translate(x, y + 2.9, z + 0.1), SKIN], ...(brim ? [cyl(1.15, 0.85, 0.5, x, y + 3.6, z, hat, 1, 1, 10), box(1.5, 0.12, 0.7, x, y + 3.3, z + 0.95, DARK)] : [[new THREE.SphereGeometry(1.12, 10, 5, 0, 2 * PI, 0, PI / 2).translate(x, y + 2.95, z), hat], cyl(1.15, 1.35, 0.3, x, y + 3, z, hat, 1, 1.1, 10)])].map((q, i) => i < 2 ? [q[0].translate(x, 0, 0), q[1]] : q);
export function staffKit() {
  const B1 = lin(0x33363e), B2 = lin(0x4c505a), B3 = lin(0x202228), CH = lin(0xb4bcc6), HOOD = lin(0x6e6e70), H2 = lin(0x54545a), SEAT = lin(0x5a3a26), COAT = lin(0x5c6a4c), CAP = lin(0x64745a), X = 0.5, parts = [];
  const side = [[-4.4, -9.6], [4.4, -9.6], [4.9, -7], [4.9, 2.6], [3.4, 10], [-3.4, 10], [-4.9, 2.6], [-4.9, -7]];
  parts.push(...rim(solid(side, 0.2, side.map(([x, z]) => [x * 0.96, z]), 2.9, B1, B3), 0.4), ...both(s => box(0.5, 0.7, 9.6, s * 4.5, 3, -2.2, B2)), box(8.4, 0.4, 0.6, 0, 3, -7, B2));
  /* (the seats, the men, the hood in its folds) */
  parts.push(...[-5.2, -0.8].flatMap(z => [box(7.6, 0.8, 2.4, 0, 3, z + 0.6, SEAT), ...rim(box(7.8, 2.1, 0.8, 0, 3.9, z - 1.2, SEAT), 0.2)]), ...man(-2, 3.2, 0, COAT, CAP, true), ...man(2, 3.2, 0, COAT, CAP, true), ...man(1.9, 3.2, -4.6, lin(0x6c7078), lin(0x80868e), true),
    ...[0, 1, 2].flatMap(i => rim(box(8.8 - i * 0.5, 1.1, 1.3, 0, 3.4 + (i % 2) * 0.35, -9 + i * 1.05, i % 2 ? H2 : HOOD), 0.2)));
  const hood = (z, k) => [[3.3, 0.6, z], [3.4, 2.7, z], [2.2, 4, z], [0, 4.4, z], [-2.2, 4, z], [-3.4, 2.7, z], [-3.3, 0.6, z]].map(([x, y, q]) => [x * k, y * (0.4 + 0.6 * k), q]);
  parts.push(...rim(skin([hood(2.6, 1.12), hood(9.6, 0.82)], (i, k) => k === 2 || k === 3 ? B2 : B1, 0.35), 0.4), box(0.22, 0.2, 7, 0, 4.15, 6, CH, 0, 0.09), ...both(s => [box(0.3, 0.14, 6.4, s * 1.75, 3.98, 6, CH, s * -0.07, 0.09), ...[4.2, 5.4, 6.6].map(z => box(0.2, 1.1, 0.4, s * 3.25, 2.2, z, B3))]),
    ...rim(box(3.9, 2.7, 0.5, 0, 2.2, 10, CH), 0.25), ...[-1.2, -0.4, 0.4, 1.2].map(x => box(0.3, 2.2, 0.2, x, 2.2, 10.3, B3)), ...both(s => [rod(1, 0.8, 1.2, s * 3.7, 2.7, 9.2, CH, 12), rod(0.78, 0.78, 0.15, s * 3.7, 2.7, 10.35, LAMP, 12), box(0.7, 0.5, 0.3, s * 3.4, 1.8, -9.8, RED), box(3.7, 2.2, 0.18, s * 2, 4.7, 2.5, GLINT, 0, -0.35)]), box(8.2, 0.24, 0.3, 0, 5.75, 2.1, CH), box(0.24, 2.3, 0.3, 0, 4.7, 2.5, CH, 0, -0.35), box(8.8, 0.6, 0.7, 0, 0.6, 10.7, CH), box(8.8, 0.6, 0.6, 0, 0.6, -10, CH));
  parts.push(...both(s => [...[[6.3, 3.2], [-6.5, 3]].flatMap(([zc, l]) => rim(skin([-1, -0.7, -0.25, 0.25, 0.7, 1].map((t, i) => { const y = [0.6, 2, 2.75, 2.75, 2, 0.6][i], z = zc + t * l; return [[s * 3.8, y - 0.4, z], [s * 6.2, y - 0.4, z], [s * 6.2, y, z], [s * 3.8, y + 0.15, z]]; }), B2, 0.7), 0.3)), box(1.7, 0.3, 7, s * 5.3, 0.6, -0.1, B3), box(0.1, 1.1, 1.5, s * 3.7, 4, 9, s > 0 ? RED : WHITE)])); /* (wings, running boards, the pennants on the front wings) */
  return rvKit('staff', 22, 1.6, parts.map(([g, c]) => [g.translate(X, 0, 0), c]), [box(6, 0.9, 17, X, 1.7, 0, DARK), ...[6.3, -6.5].flatMap(z => both(s => { const w = wheel(s * 5.3, 1.95, z, CH, 1.4); return w.map(([g, c]) => [g.translate(X, 0, 0), c]); }))]);
}
/* the motorcycle and its sidecar, a rider and a gunner */
export function motoKit() {
  const C = [0x6b7a56, 0x87996e, 0x4a553c].map(lin), HEL = lin(0x8a929a), COAT = lin(0x66745a), K = lin(0x3a3b40), X = -3.4, SX = 3.8;
  const body = [...man(X, 3.6, -2, COAT, HEL), ...man(SX, 2.9, -1.2, COAT, HEL),
    ...both(s => [[new THREE.CylinderGeometry(0.4, 0.55, 4, 7).rotateX(PI / 2 + 0.2).rotateY(s * 0.12).translate(X + s * 1.65, 4.9, 0.6), COAT], rod(0.34, 0.34, 0.9, X + s * 2.1, 4.6, 2.5, DARK, 6), axle(0.4, 0.8, X + s * 1.2, 2.2, 0.6, STEEL, 8), box(0.9, 1, 3.6, X + s * 1.1, 2.7, -0.2, K, 0, 0.2)]), axle(0.18, 5.2, X, 4.5, 3, GUN, 6),
    ...rim(at(shell(facet(1.15, -1, 2.8, 0.5), 2.6, [[0, 0.8], [0.9, 1], [1.5, 0.7]], C[1]), X, 0, 0), 0.22), box(1.5, 0.5, 3, X, 3.4, -2.6, DARK), rod(0.75, 0.75, 1, X, 4.1, 3.2, INK, 10), rod(0.58, 0.58, 0.12, X, 4.1, 4.15, LAMP, 10), box(0.6, 2.2, 3.6, X, 1.7, 0.2, GUN), ...[7.9, -6.6].flatMap(z => [box(1.3, 0.25, 2, X, 3.72, z, C[1]), ...[1, -1].map(q => box(1.3, 0.25, 1.4, X, 3.35, z + q * 1.5, C[0], 0, q * 0.6))]), ...both(s => box(1.1, 1.6, 2.4, X + s * 1.2, 2.6, -5.8, C[2])), ...both(s => rod(0.2, 0.2, 4.2, X + s * 0.55, 2.8, 3.2, STEEL, 6))];
  /* (the sidecar: a boat-nosed tub, its machine gun and spare wheel) */
  const tub = (z, w, y0, y1) => [[SX + w, y0 + 0.8, z], [SX + w, y1, z], [SX - w, y1, z], [SX - w, y0 + 0.8, z], [SX - w * 0.6, y0, z], [SX + w * 0.6, y0, z]];
  body.push(...rim(skin([tub(-5, 2.6, 1.5, 4.1), tub(-3.4, 3.1, 1, 4.2), tub(1.4, 3, 1, 3.9), tub(5.6, 1.9, 1.4, 3.1), tub(7.8, 0.7, 1.9, 2.6)], (i, k) => k === 1 ? (i === 3 ? C[1] : i === 2 ? C[0] : i === 1 ? DARK : C[2]) : i % 2 ? C[0] : C[2], 0.5), 0.3), box(5.4, 0.5, 0.5, SX, 4.2, 1.2, C[1]), rod(0.3, 0.24, 4.4, SX + 0.2, 5, 1.8, GUN, 8), box(0.6, 0.8, 2.2, SX + 0.2, 5, 1, GUN), axle(0.3, 5, 0.4, 1.9, -1, GUN, 6), box(1.5, 0.3, 3.6, SX + 3.4, 3.4, -2.2, C[0]));
  const wh = (x, z, r, w) => [axle(r, w, x, r, z, DARK, 16), axle(r * 0.62, w + 0.1, x, r, z, STEEL, 10), axle(r * 0.5, w + 0.14, x, r, z, DARK, 10), axle(0.3, w + 0.6, x, r, z, STEEL, 6)];
  return rvKit('moto', 20, 0, body, [...wh(X, 7.9, 1.75, 0.9), ...wh(X, -6.6, 1.75, 1), ...wh(SX + 3.4, -2.2, 1.6, 0.8)]);
}

/* ================= the trains: { geo (one mesh, standing on the rails), mat, deck, stack (where the smoke comes out), flak (the flak car's) } */
const RAIL = lin(0x26262b), carKit = (key, parts, o = {}) => Object.assign({ key, geo: merge(parts), mat: paint({ roughness: 0.68, metalness: 0.18 }), deck: 3.6 }, o);
/* a wagon's underframe on its two axles or bogies, buffers and couplings at its ends */
const under = (w, l, Z, r = 1.55, c = RAIL) => [box(w * 2 - 3.4, 1.2, l * 2 - 1.8, 0, 2.5, 0, RAIL), ...Z.flatMap(z => [axle(0.35, w * 2 - 2, 0, r, z, RAIL, 6), ...both(s => [axle(r, 0.7, s * (w - 0.9), r, z, c, 14), axle(r * 0.45, 0.9, s * (w - 0.9), r, z, STEEL, 8), box(0.7, 0.9, r * 2, s * (w - 0.5), 2.5, z, RAIL)])]), ...[1, -1].flatMap(q => both(s => [new THREE.CylinderGeometry(0.75, 0.75, 0.35, 10).rotateX(PI / 2).translate(s * (w - 3), 2.6, q * (l - 0.2)), STEEL]).concat([box(0.7, 0.5, 1.4, 0, 2.3, q * (l - 0.5), STEEL)]))];
/* a van with a curved roof: its section, `g` larger all round */
const vanSec = (z, g = 0) => { const h = [[7, 3.3], [7, 10.2], [6.1, 11.6], [3.4, 12.6]], p = ([x, y], s) => [s * (x + g), y + (y > 4 ? g : 0), z]; return [...h.map(q => p(q, 1)), [0, 12.95 + g, z], ...h.reverse().map(q => p(q, -1))]; };
const van = (roof, wall, ribs, rib) => { const Z = Array.from({ length: 10 }, (_, i) => -14 + i * 28 / 9); return [...rim(skin(Z.map(z => vanSec(z)), (i, k) => k > 0 && k < 7 ? roof(i, k) : wall(i), 0.5), 0.45), ...ribs.map(z => skin([vanSec(z - 0.3, 0.2), vanSec(z + 0.3, 0.2)], rib, 0.5))]; };
export function boxcarKit() {
  const R = [0x7e5836, 0x94693f, 0x6b492c].map(lin), W = [0x6a4a2e, 0x5a3e26].map(lin), D = lin(0x3c2a1c);
  return carKit('boxcar', [...van((i, k) => R[(i * 3 + (k > 3)) % 7 < 2 ? 2 : i % 2 ? 0 : 1], i => W[i % 2], [-13.6, -8, -2.6, 2.6, 8, 13.6], D), ...both(s => [box(0.35, 6.6, 6, s * 7.15, 6.9, 0, lin(0x7a5434)), box(0.5, 0.4, 13, s * 7.2, 10.2, 0, GUN), ...[-2.6, 2.6].map(z => box(0.3, 6.6, 0.4, s * 7.35, 6.9, z, D)), box(0.4, 1, 0.5, s * 7.4, 6.6, 2, STEEL)]), box(9, 0.2, 0.9, 0, 12.95, 5.3, D), ...rim(box(2.2, 0.9, 1.8, 3.2, 13, -10.8, D), 0.2), ...rim(cyl(0.75, 0.9, 1.6, -3, 13.2, 10.6, GUN, 1, 1, 10), 0.2), cyl(1.2, 1.2, 0.35, -3, 14.1, 10.6, STEEL, 1, 1, 10), ...under(8, 15, [-10.4, -6.4, 6.4, 10.4])]);
}
export function ammocarKit() {
  const R = [0x9c2c22, 0xb23e30, 0x7e2018].map(lin), W = [0x86241c, 0x741d16].map(lin), D = lin(0x4e130e), roofY = o => x => { const a = abs(x); return (a < 3.4 ? 12.95 - a / 3.4 * 0.35 : a < 6.1 ? 12.6 - (a - 3.4) / 2.7 : 11.6 - (a - 6.1) / 0.9 * 1.4) + o; };
  const chk = []; for (let r = 0; r < 2; r++) for (let i = 0; i < 8; i++) chk.push(decal([[-1.9 + r * 1.9, -6.4 + i * 1.6, -4.8 + i * 1.6], [r * 1.9, -6.4 + i * 1.6, -4.8 + i * 1.6]], roofY(0.14), (i + r) % 2 ? YEL : BLACK, 2));
  const disc = (r, o, c) => decal(Array.from({ length: 9 }, (_, i) => { const t = -1 + i / 4, w = r * sqrt(max(0.001, 1 - t * t)); return [-8.6 + t * r, -w, w]; }), roofY(o), c, 6);
  return carKit('ammocar', [...van((i, k) => R[(i * 3 + (k > 3)) % 7 < 2 ? 1 : i > 6 && k > 3 ? 2 : 0], i => W[i % 2], [-13.6, -3, 3, 13.6], D), ...chk, disc(2.7, 0.12, D), disc(2.2, 0.2, lin(0xe89428)), disc(1.2, 0.28, lin(0x7e5a10)), ...both(s => [box(0.35, 6.4, 5.4, s * 7.15, 6.8, 0, R[0]), box(0.45, 1.4, 5.4, s * 7.2, 7.2, 0, YEL), ...[-2, -0.6, 0.8, 2.2].map(z => box(0.5, 1.4, 0.65, s * 7.22, 7.2, z, BLACK)), ...[-9.5, 9.5].map(z => box(0.3, 6.6, 0.5, s * 7.15, 6.8, z, D))]), ...rim(cyl(0.75, 0.9, 1.4, 2.6, 13.1, 9.6, D, 1, 1, 10), 0.2), cyl(1.15, 1.15, 0.35, 2.6, 13.9, 9.6, STEEL, 1, 1, 10), ...under(8, 15, [-10.4, -6.4, 6.4, 10.4])]);
}
export function flatcarKit() {
  const C = [0x4d525c, 0x646a75, 0x3b3f48].map(lin), parts = [...rim(box(14, 1.1, 28.4, 0, 3, 0, C[0]), 0.45)];
  for (let i = 0; i < 9; i++) parts.push(box(13.4, 0.12, 2.85, 0, 3.58, -12.7 + i * 3.17, C[(i * 2) % 3])); /* (steel plates) */
  parts.push(...both(s => [box(0.5, 0.9, 28, s * 6.8, 3.9, 0, C[2]), ...[-12, -6, 6, 12].map(z => box(0.6, 1.5, 0.7, s * 6.9, 4, z, STEEL))]), ...[1, -1].map(q => box(13.6, 1, 0.5, 0, 4, q * 13.9, C[2])), ...under(8, 15, [-10.4, -6.4, 6.4, 10.4]));
  const K = carKit('flatcar', parts);
  const crate = (x, z, ry) => [...rim(at(box(3, 1.6, 2, 0, 0, 0, lin(0x66724f)), x, 4.4, z, ry), 0.25), at(box(3.1, 0.2, 0.5, 0, 0, 0, YEL), x, 5.2, z, ry)];
  K.flak = { bags: merge([...bags(0, 0, 5.6, 3.6, 11, 1, 1.6, 1.25), ...crate(3.6, -11, 0.1), ...crate(-3.4, 11, 0.3), ...crate(-4, -10.6, 1.4)]) }; /* (not on the tank car) */
  return K;
}
/* the steam engine: tender, cab, boiler, the driving wheels with their rods, the cowcatcher */
export function locoKit() {
  const G = [0x5a5f69, 0x7a808b, 0x42464f].map(lin), R = [0x7c2219, 0x9a3024, 0x5a1610].map(lin), COAL = [0x17171b, 0x26272c, 0x0e0e11].map(lin), GOLD = lin(0xd09a24), GOLD2 = lin(0x8a6414), n = 16, BY = 8.9, RB = 4.75, W = lin(0xa8382a), parts = [];
  /* the tender: a steel box full of coal */
  parts.push(...rim(solid([[-6.4, -20.6], [6.4, -20.6], [6.4, -9.6], [-6.4, -9.6]], 3.4, [[-6.7, -20.8], [6.7, -20.8], [6.7, -9.4], [-6.7, -9.4]], 9.6, G[0], G[1]), 0.45), box(11.4, 0.2, 9.4, 0, 9.65, -15, COAL[2]));
  for (let i = 0; i < 26; i++) { const a = i * 2.4, q = sqrt((i + 0.5) / 26), r = 1 + (i * 7 % 5) * 0.14; parts.push([new THREE.IcosahedronGeometry(r, 0).rotateX(i).rotateZ(i * 1.7).scale(1, 0.8, 1).translate(cos(a) * q * 4.9, 9.9 + (1 - q) * 1.1, -15 + sin(a) * q * 4), COAL[i % 3 ? i % 2 : 1]]); }
  parts.push(...both(s => [box(0.3, 0.5, 11, s * 6.8, 9.7, -15, G[1]), ...[-18, -12].map(z => box(0.25, 5.4, 0.4, s * 6.7, 6.5, z, G[2]))]));
  /* the cab: sides with windows, a rounded roof in two reds, a hatch */
  const cab = (z, g = 0) => [[7 + g, 4], [7 + g, 11.4], [5.6 + g, 12.9 + g], [2.4, 13.7 + g], [-2.4, 13.7 + g], [-5.6 - g, 12.9 + g], [-7 - g, 11.4], [-7 - g, 4]].map(([x, y]) => [x, y, z]);
  parts.push(...rim(skin([cab(-7.6), cab(-3.9), cab(-0.4)], (i, k) => k > 0 && k < 6 ? R[k === 3 ? 1 : (i + k) % 2 ? 0 : 1] : R[2], 0.5), 0.45), skin([cab(-4.2, 0.2), cab(-3.6, 0.2)], R[2], 0.5), box(3, 0.35, 2.2, 0, 13.85, -5.9, R[2]), ...both(s => [box(0.2, 2.6, 3, s * 7.05, 9.4, -4, LAMP), box(0.24, 2.6, 0.3, s * 7.1, 9.4, -4, R[2]), box(2.3, 1.5, 0.2, s * 4.4, 11, -0.35, LAMP)]));
  /* the boiler: a round barrel with bands, the smokebox and its door */
  parts.push(...rim(tube([[-0.6, RB, RB], [4, RB, RB], [9, RB, RB], [12.6, RB, RB], [13, RB + 0.15, RB + 0.15], [18, RB + 0.15, RB + 0.15], [18.5, RB - 0.8, RB - 0.8]], 0, BY, (i, k) => { const u = face(k, n); return i > 2 ? COAL[1] : u > 0.85 ? G[1] : u < -0.2 ? G[2] : G[0]; }, n), 0.45), ...[1.6, 6.4, 11.2].map(z => tube([[z - 0.3, RB + 0.16, RB + 0.16], [z + 0.3, RB + 0.16, RB + 0.16]], 0, BY, lin(0x969ca6), n)),
    rod(3.4, 3, 0.4, 0, BY, 18.4, G[2], 16), rod(0.6, 0.5, 0.6, 0, BY, 18.7, STEEL, 8), ...rim(cyl(1.75, 2.1, 1.7, 0, BY + RB + 0.4, 4, GOLD2, 1, 1, 14), 0.25), [new THREE.SphereGeometry(1.75, 14, 6, 0, 2 * PI, 0, PI / 2).translate(0, BY + RB + 1.2, 4), GOLD], ...rim(cyl(1.5, 1.8, 1.5, 0, BY + RB + 0.3, 9, G[2], 1, 1, 12), 0.25), cyl(0.9, 1.5, 0.6, 0, BY + RB + 1.3, 9, G[1], 1, 1, 12),
    ...rim(cyl(1.5, 1.35, 4, 0, BY + RB + 1.5, 15.4, COAL[0], 1, 1, 14), 0.25), cyl(1.95, 1.7, 0.7, 0, BY + RB + 3.6, 15.4, G[2], 1, 1, 14), cyl(1.25, 1.25, 0.1, 0, BY + RB + 3.97, 15.4, INK, 1, 1, 12), ...rim(rod(1.1, 1.1, 1.2, 0, BY + RB + 0.6, 17.6, GUN, 12), 0.2), rod(0.85, 0.85, 0.15, 0, BY + RB + 0.6, 18.75, LAMP, 12));
  /* the running boards, pipes, cylinders; the wheels and rods; the cowcatcher */
  parts.push(...both(s => [...rim(box(2.6, 0.6, 18.4, s * 6, 5.6, 9, G[2]), 0.3), rod(0.3, 0.3, 17, s * 5.2, BY + 1.4, 0.4, STEEL, 6), ...rim(rod(1.5, 1.5, 4, s * 7.2, 3.6, 14.6, R[2], 12), 0.25), box(0.35, 0.7, 13, s * 8.75, 2.9, 7.6, lin(0xa4aab4)), ...[2.2, 7.6, 13].flatMap(z => [axle(2.55, 0.8, s * 7.9, 2.55, z, W, 18), axle(1.8, 0.86, s * 7.9, 2.55, z, R[2], 14), axle(0.8, 1.2, s * 7.9, 2.55, z, W, 10), axle(0.4, 1.9, s * 7.9, 2.9, z, STEEL, 8)]), ...[-18.4, -12].flatMap(z => [axle(1.7, 0.8, s * 7.4, 1.7, z, W, 14), axle(0.7, 1, s * 7.4, 1.7, z, R[2], 8)]), ...[[0.9], [2.6], [4.3]].map(([x]) => { const z = 21 - x * 0.55; return [new THREE.CylinderGeometry(0.28, 0.34, 4.6, 6).rotateX(-0.75).translate(s * x, 2, z - 0.6), W]; })]),
    box(10, 2.8, 36, 0, 3, -1.6, RAIL), ...rim(box(13, 1.6, 1.4, 0, 4, 18.8, W), 0.3), ...rim(solid([[-6, 18.6], [6, 18.6], [1, 21.4], [-1, 21.4]], 0.5, [[-5.4, 18.4], [5.4, 18.4], [0.9, 19.4], [-0.9, 19.4]], 3.4, COAL[0], COAL[1]), 0.3), box(0.8, 0.5, 1.4, 0, 2.6, -21.2, STEEL));
  return carKit('loco', parts, { stack: new THREE.Vector3(0, BY + RB + 4.2, 15.4) });
}
/* the armoured diesel: sloped plates down over its wheels, two gun cupolas, the driver's cab at the front */
export function locoDKit() {
  const C = [0x5c6a4a, 0x7c8b66, 0x454f38, 0x2b3024].map(lin), D2 = lin(0x3a3d46), D3 = lin(0x52565f), parts = [];
  const lo = [[-7.7, -20], [7.7, -20], [8.1, -18], [8.1, 13], [5.6, 20], [-5.6, 20], [-8.1, 13], [-8.1, -18]], mid = lo.map(([x, z]) => [x * 0.99, z]), hi = [[-5.2, -18.6], [5.2, -18.6], [5.6, -17.4], [5.6, 11.4], [4, 15.6], [-4, 15.6], [-5.6, 11.4], [-5.6, -17.4]];
  parts.push(...rim(solid(lo, 1.4, mid, 6.2, C[2], C[0]), 0.45), ...rim(solid(mid, 6.2, hi, 10, C[0], C[1]), 0.45), box(11, 2, 38, 0, 2, 0, RAIL));
  parts.push(...both(s => [...[-15, -9.6, -4.2, 1.2, 6.6].map(z => box(0.25, 4.4, 0.35, s * 8.1, 3.9, z, C[3])), ...[-12, -6, 6, 12].flatMap(z => [axle(1.6, 0.9, s * 7.4, 1.6, z, DARK, 14), axle(0.7, 1.4, s * 7.5, 1.6, z, STEEL, 8)]), ...[-14.6, -4, 4.6].map(z => box(0.4, 0.5, 2.2, s * 7, 8, z, DARK, 0, 0)), box(1.5, 0.16, 2.6, s * 3.6, 10.05, 0.4, DARK), box(0.45, 0.4, 28, s * 5.3, 10.1, -3.4, C[2])]));
  /* (the engine's grilles at the back, plate seams, patches) */
  for (let i = 0; i < 5; i++) parts.push(box(6.6, 0.18, 0.45, 0, 10.05, -17.4 + i * 0.95, DARK)); for (const z of [-12.8, -3, 9]) parts.push(box(10.8, 0.14, 0.35, 0, 10.05, z, C[2])); parts.push(box(4.4, 0.12, 2.6, -2.8, 10.02, -4.8, C[2]), box(3.6, 0.12, 2.2, 2.8, 10.02, -1.6, C[0]));
  for (const z of [-9, 5.2]) parts.push(cyl(3.6, 3.8, 0.4, 0, 10.2, z, C[3], 1, 1, 18), ...rim(shell(facet(3.1, z - 3.1, z + 3.1, 1.2), 10.3, [[0, 1], [1.5, 0.95], [2.2, 0.72]], (i, k) => i ? D3 : D2), 0.35), ...hatch(-0.4, 12.55, z - 0.6, 1.9, 1.9, [D3, D3, D2, DARK]), ...both(s => rim(rod(0.42, 0.36, 4.6, s * 1.1, 11.5, z + 2.6, GUN, 8), 0.2)), box(3, 0.9, 0.5, 0, 11.5, z + 3, DARK));
  /* the driver's cab: its slit windscreen, the lamp on the nose, a red buffer beam */
  parts.push(...rim(solid([[-4.6, 9.8], [4.6, 9.8], [4.6, 14.2], [3.6, 15.4], [-3.6, 15.4], [-4.6, 14.2]], 9.9, [[-3.9, 10.4], [3.9, 10.4], [3.9, 13.2], [3.2, 14], [-3.2, 14], [-3.9, 13.2]], 12.4, C[0], C[1]), 0.4), ...both(s => [box(3.1, 1.2, 0.25, s * 1.8, 11.4, 14.8, GLINT, 0, -0.5), box(0.25, 1, 2.2, s * 4.35, 11.3, 11.8, GLASS)]), ...rim(rod(1.1, 1.1, 1.3, 0, 8.1, 17.6, GUN, 12), 0.25), rod(0.85, 0.85, 0.15, 0, 8.1, 18.85, LAMP, 12), ...both(s => rod(0.7, 0.7, 0.2, s * 4.5, 4.6, 19.95, LAMP, 10)), box(9.6, 1.4, 0.8, 0, 2.7, 20.1, RED), box(0.8, 0.5, 1.2, 0, 2.3, -20.4, STEEL));
  return carKit('locoD', parts);
}

/* ================= the guns on a mount: { yaw: parts that turn, pitch: parts that are raised too, their origin at the trunnion [y, z] }, the barrels along +z */
const GREY = [0x6e737c, 0x8f959e, 0x50555e, 0x2f3238].map(lin);
/* the flak: a turntable, a gun cradle between its cheeks, a sloped shield, one thick barrel, a twin or four */
function flakGun(n, L = 14, C = GREY) {
  const X = n === 1 ? [0] : n === 2 ? [-1.75, 1.75] : [-3.3, -1.1, 1.1, 3.3], r = n === 1 ? 0.95 : n === 2 ? 0.62 : 0.5, w = n === 4 ? 4.4 : n === 2 ? 2.9 : 1.9, z0 = -0.8, y0 = 3.3, len = L - z0 - 0.8, gap = w - 0.4;
  const yaw = [...rim(cyl(3.9, 4.3, 0.9, 0, 0.5, 0, C[2], 1, 1, 16), 0.3), ...both(s => [...rim(skin([[-0.35], [0.35]].map(([q]) => [[-2.6, 0.9], [1.8, 0.9], [1, 4], [-1.6, 4]].map(([z, y]) => [s * w + q, y, z])), C[0], 0.3), 0.22), ...rim(skin([[1.9, 0.9, 0], [2.4, 4.6, 0]].map(([z, y]) => [[s * gap, y, z], [s * 4.9, y, z - 0.9], [s * 4.9, y, z - 0.5], [s * gap, y, z + 0.4]]), C[1], 0.3), 0.25), box(1.5, 0.35, 1.5, s * (w + 1.4), 1.7, -2.4, DARK), box(0.35, 1.6, 1.4, s * (w + 1.4), 2.4, -3.2, C[2])]), box(1, 0.8, 0.9, w + 1, 3.6, 0.4, GUN)];
  const pitch = [...rim(box(w * 2 - 0.9, 1.9, 4, 0, 0, -0.4, C[2]), 0.22), box(w * 2 - 1.2, 0.2, 2.6, 0, 1.02, -0.6, C[1]), ...X.flatMap(x => [...rim(rod(r * 1.15, r, len, x, 0, 0.6, GUN, 9), n === 1 ? 0.28 : 0.18), rod(r * 1.5, r * 1.35, 1.8, x, 0, len - 1, DARK, 9), rod(r * 1.35, r * 1.35, 2.2, x, 0, 1.6, STEEL, 9), ...(n < 4 ? [box(r * 1.6, 0.9, 1.6, x, 1.3, -1.3, C[3])] : [])])];
  return { yaw, pitch, y: y0, z: z0, X, len: len + 1.6 };
}
/* an armoured dome with its guns: the bunker's, the AA fort's, the cupola's; a slit for the guns, a hatch, a sight */
function domeGun({ R, zb, zf, H, X, r, L, C = GREY, y, marks = RED, brake = 1.55 }) {
  const lean = (zb + zf) / 2, plan = Array.from({ length: 16 }, (_, i) => { const a = (i + 0.5) / 16 * 2 * PI; return [cos(a) * R, lean + sin(a) * (zf - zb) / 2]; }), w = max(...X) + r + 0.9;
  const yaw = [cyl(R * 0.95, R, 0.5, 0, 0.2, lean, C[3], 1, (zf - zb) / 2 / R, 18), ...rim(shell(plan, 0.3, [[0, 0.98], [H * 0.3, 1], [H * 0.68, 0.86], [H * 0.92, 0.56], [H, 0.3]], (i, k) => i === 0 ? C[2] : (i * 3 + k * 5) % 11 < 3 ? C[0] : i > 1 ? C[1] : C[0]), 0.45), ...hatch(-R * 0.28, H * 0.9 + 0.3, lean - R * 0.4, R * 0.42, R * 0.42, C), ...both(s => box(0.35, H * 0.24, R * 0.3, s * R * 0.985, H * 0.42, lean, marks)), box(R * 0.3, H * 0.16, R * 0.25, R * 0.42, H * 0.9 + 0.2, lean + R * 0.1, GUN), box(R * 0.24, H * 0.1, 0.2, R * 0.42, H * 0.92 + 0.2, lean + R * 0.24, GLINT), ...rim(shell(facet(w, zf - R * 0.45, zf + 0.5, 0.5), y - r - 0.8, [[0, 0.9], [0.6, 1], [r * 2 + 1, 1], [r * 2 + 1.6, 0.88]], C[2]), 0.25)];
  const z = zf - 0.6, len = L - z, pitch = X.flatMap(x => [...rim(rod(r * 1.2, r, len, x, 0, 0, GUN, 12), 0.26), rod(r * 1.45, r * 1.45, len * 0.24, x, 0, 0.6, C[0], 12), ...rim(rod(r * brake, r * brake, r * 2.6, x, 0, len - r * 2.6, GUN, 12), 0.26), rod(r * brake * 1.05, r * brake * 1.05, r * 0.5, x, 0, len - r * 1.6, STEEL, 12), rod(r * 0.8, r * 0.8, 0.1, x, 0, len + 0.02, INK, 10)]);
  return { yaw, pitch, y, z, X, len };
}
/* the ships' mounts (used by the carrier, the Leviathan and the flak car; main.js's aaMount turns them to +x): heavy, a flak twin; turret, a twin gun house; light, one small gun */
export function mountKit(kind) {
  let ring, G;
  if (kind === 'heavy') { ring = rim(cyl(5.2, 5.6, 1.2, 0, 0.6, 0, GREY[3], 1, 1, 18), 0.25); G = flakGun(2, 10.6); for (const [g] of G.yaw) g.translate(0, 0.9, 0); G.y += 0.9; }
  else if (kind === 'turret') { ring = [cyl(3.3, 3.5, 0.8, 0, 0.4, 0, GREY[3], 1, 1, 14)];
    G = { y: 2.3, z: 2.2, X: [-1.1, 1.1], len: 8.4, yaw: [...rim(solid([[-2.7, -3.4], [2.7, -3.4], [2.9, 0.4], [2.1, 3.1], [-2.1, 3.1], [-2.9, 0.4]], 0.8, [[-2.3, -3], [2.3, -3], [2.4, 0], [1.7, 1.8], [-1.7, 1.8], [-2.4, 0]], 3.6, GREY[0], GREY[1]), 0.3), ...hatch(-0.9, 3.7, -1.6, 1.3, 1.3, GREY), box(0.9, 0.5, 0.7, 1.2, 3.8, -0.2, GUN), ...both(s => box(0.25, 0.5, 1.6, s * 2.75, 2.5, -1.2, GREY[2]))], pitch: [-1.1, 1.1].flatMap(x => [...rim(rod(0.55, 0.45, 8, x, 0, 0, GUN, 9), 0.16), rod(0.7, 0.7, 1.6, x, 0, 0, GREY[2], 9), rod(0.62, 0.62, 1, x, 0, 7.2, DARK, 9)]) }; }
  else { ring = [cyl(0.9, 1.3, 1.8, 0, 0.9, 0, GREY[3], 1, 1, 8)]; G = { y: 2.3, z: 0, X: [0], len: 5.2, yaw: both(s => box(1.2, 2.2, 0.3, s * 0.95, 2.6, 1.1, GREY[0], s * 0.25)), pitch: [box(1, 1, 2.6, 0, 0, 0.1, GREY[2]), rod(0.3, 0.24, 4.6, 0, 0, 1, GUN, 7), rod(0.42, 0.42, 0.8, 0, 0, 4.8, DARK, 7)] }; }
  const q = g => merge(g).rotateY(PI / 2); return { ring: q(ring), yaw: q(G.yaw), pitch: q(G.pitch), y: G.y, z: G.z, X: G.X, len: G.len, mat: paint({ roughness: 0.6, metalness: 0.3 }) };
}

/* ================= the ground defences: { D (where the guns stand, how high, how far raised), base, gun (turns), barrels (raised, at by and bz0), ... }, one material for all of a kit */
const CON = [0x85827a, 0x9d9a90, 0x6a6862, 0x4b4a47].map(lin), HOLE = lin(0x2a2b30), OLIVE = lin(0x66724f);
const pit = (R, n, floor, rimC) => [cyl(R + 0.6, R + 0.9, 0.4, 0, 0.2, 0, rimC, 1, 1, 24), cyl(R - 2.6, R - 2.4, 0.12, 0, 0.44, 0, floor, 1, 1, 20), ...bags(0, 0, R - 0.35, 0.2, n, 2, 1.75, 1.6)];
const crate = (x, y, z, w, h, l, ry, c = OLIVE, stripe = YEL) => [...rim(at(box(w, h, l, 0, h / 2, 0, c), x, y, z, ry), 0.25), at(box(w * 1.03, h * 1.04, l * 0.22, 0, h / 2, 0, stripe), x, y, z, ry)];
const oct = (w, c) => [[-w, -w + c], [-w + c, -w], [w - c, -w], [w, -w + c], [w, w - c], [w - c, w], [-w + c, w], [-w, w - c]].reverse();
/* hazard stripes along an edge: from x0 to x1 at z (or turned) */
const hazard = (x0, x1, y, z, turn = false, n = 6, h = 0.5) => Array.from({ length: n }, (_, i) => { const x = x0 + (x1 - x0) * (i + 0.5) / n, w = abs(x1 - x0) / n; return turn ? box(1.1, h, w, z, y, x, i % 2 ? BLACK : YEL) : box(w, h, 1.1, x, y, z, i % 2 ? BLACK : YEL); });
const defence = (key, D, base, bw, G, o = {}) => Object.assign({ key, D: Object.assign({ guns: G ? [[0, 0]] : [], gy: 0.4, elev: 0 }, D), hit: hitMat(), mat: paint({ roughness: 0.8, metalness: 0.1 }), base: base && merge(base), bw }, G ? { gun: merge(G.yaw), barrels: merge(G.pitch), by: G.y, bz0: G.z, nBar: G.X.length } : {}, o);
const DEFS = {
  flak: () => defence('flak', { elev: 0.75 }, pit(12.2, 15, lin(0x3a2f1e), lin(0x5c4a30)), 26, flakGun(1, 14.4)),
  flak2: () => defence('flak2', { elev: 0.75 }, [...pit(12.2, 15, lin(0x3a2f1e), lin(0x5c4a30)), ...crate(-6.6, 0.4, 4.6, 2.6, 1.3, 1.7, 0.9)], 26, flakGun(2, 14.4)),
  flak4: () => defence('flak4', { elev: 0.75 }, [...pit(12.2, 15, lin(0x3a2f1e), lin(0x5c4a30)), ...crate(-6.8, 0.4, 4.4, 2.6, 1.3, 1.7, 0.9), ...crate(6.4, 0.4, -5, 2.6, 1.3, 1.7, 0.7)], 26, flakGun(4, 14.4)),
  flakZ: () => defence('flakZ', { elev: 0.7 }, [...pit(12, 15, lin(0x26281e), lin(0x4e4632)), ...crate(8.2, 2.4, -8.4, 4.6, 2, 3.6, 0), ...crate(-8.4, 2.4, 5.4, 4.6, 2, 3.4, 0)], 26, flakGun(2, 16.4, [0x868c96, 0xb0b6be, 0x5e636c, 0x33363c].map(lin))),
  bunker() {
    const b = [...rim(solid(oct(12.3, 2.4), 0, oct(11.4, 2.6), 6, CON[2], CON[0]), 0.45), cyl(7.4, 7.6, 0.3, 0, 6.1, 0, HOLE, 1, 1, 24), ...both(s => [box(4.4, 0.16, 6, s * 9, 6.06, 0, CON[1]), box(0.3, 1.1, 6.4, s * 11.85, 3.7, 0, INK), box(0.7, 0.4, 7.4, s * 11.8, 4.6, 0, CON[1])]), box(7, 1.1, 0.3, 0, 3.7, 11.9, INK), box(8, 0.4, 0.7, 0, 4.6, 11.8, CON[1]), box(4.6, 4.4, 0.3, 0, 2.2, -12.1, GUN), ...hazard(-3.6, 3.6, 6.1, -10.4)];
    for (const [sx, sz] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) for (const [dx, dz, y, ry, i] of [[10.6, 8.2, 5.9, PI / 2, 0], [8.2, 10.6, 5.9, 0, 1], [9.4, 9.4, 7.2, PI / 4, 2]]) b.push(...rim(at(bag(2.3, 1.5, 1.45, SAND[(i + sx + sz + 4) % 4]), sx * dx, y, sz * dz, ry * sx * sz), 0.3));
    return defence('bunker', { gy: 6, elev: 0.06 }, b, 26, domeGun({ R: 6.6, zb: -7.6, zf: 5.2, H: 4.4, X: [0], r: 1.45, L: 15.8, y: 2.1 }));
  },
  aatower() {
    const wall = [[-19.4, -19.4], [19.4, -19.4], [19.4, 19.4], [-19.4, 19.4]], b = [...rim(solid(wall, 0, wall.map(([x, z]) => [x * 0.965, z * 0.965]), 11.6, CON[2], CON[0]), 0.5), ...rim(solid(wall, 11.4, wall, 13, CON[1], CON[0]), 0.5)];
    /* (its sides: slits under lintels, buttresses, stains, the hazard band at the parapet, a steel door) */
    for (let q = 0; q < 4; q++) { const T = p => p.map(([g, c]) => [g.rotateY(q * PI / 2), c]); b.push(...T([...[-8, 8].flatMap(x => [box(6.4, 1.3, 0.3, x, 7.4, 19.1, INK), box(7.4, 0.5, 0.8, x, 8.5, 19.1, CON[1]), box(0.9, 2.8, 0.06, x - 2.2, 5.2, 19.25, CON[3])]), ...[-17.6, -1.6, 1.6, 17.6].map(x => box(1.3, 11.4, 0.9, x, 5.7, 19.2, CON[0])), box(37.8, 1.1, 0.5, 0, 0.55, 19.4, CON[3]), ...hazard(-6, 6, 13.1, 18.6, false, 8, 0.35), ...(q === 2 ? [box(3, 5, 0.4, 0, 2.6, 19.3, GUN)] : [])])); }
    /* (its deck: a round of sandbags at each gun, plates between them, the fire director's hut with its red lamp) */
    for (const [x, z] of [[-12, -12], [12, -12], [-12, 12], [12, 12]]) b.push(at(cyl(5.4, 5.6, 0.2, 0, 13.05, 0, HOLE, 1, 1, 18), x, 0, z), ...bags(x, z, 6.4, 12.9, 11, 1, 1.7, 1.35));
    b.push(...both(s => [box(4.6, 0.16, 13, s * 12, 13.05, 0, CON[2]), box(5, 0.24, 1.1, 0, 13.1, s * 9, GUN), box(5, 0.24, 1.1, 0, 13.1, s * 12, GUN)]), ...rim(solid(oct(4.6, 1), 13, oct(4.2, 1), 15.6, GREY[2], GREY[1]), 0.4), box(5.6, 0.9, 0.3, 0, 14.6, 4.55, INK), box(5.6, 0.9, 0.3, 0, 14.6, -4.55, INK), ...rim(box(6.6, 1.1, 1.3, 0, 16.4, 0, GREY[0]), 0.25), ...both(s => box(0.3, 0.8, 0.9, s * 3.4, 16.4, 0.5, GLINT)), cyl(0.8, 0.9, 0.7, -2.6, 16, 2.6, RED, 1, 1, 10), cyl(0.09, 0.13, 6, 2.8, 18.4, -2.8, DARK, 1, 1, 5));
    return defence('aatower', { guns: [[-12, -12], [12, -12], [-12, 12], [12, 12]], gy: 13, elev: 0.6 }, b, 40, domeGun({ R: 4.5, zb: -5, zf: 3.7, H: 3.8, X: [-1.5, 1.5], r: 0.62, L: 12.8, y: 1.9 }));
  },
  fortgun() {
    const b = [...rim(solid(oct(16.4, 7.4), 0, oct(15.2, 7), 4.6, CON[2], CON[1]), 0.5), ...rim(cyl(12, 12.6, 0.8, 0, 4.8, 0, CON[0], 1, 1, 28), 0.3), cyl(10.2, 10.4, 0.3, 0, 5.2, 0, HOLE, 1, 1, 26)];
    for (let i = 0; i < 8; i++) { const a = (i + 0.5) * PI / 4; b.push(at(box(1.8, 0.4, 1.8, 0, 0, 0, YEL), sin(a) * 13.3, 4.75, cos(a) * 13.3, a), at(box(5, 0.9, 0.3, 0, 0, 0, INK), sin(a - PI / 8) * 15.95, 2.8, cos(a - PI / 8) * 15.95, a - PI / 8)); }
    return defence('fortgun', { gy: 5, elev: 0.05, big: true }, b, 34, domeGun({ R: 9.5, zb: -12.5, zf: 8.4, H: 6.8, X: [0], r: 2.2, L: 21.8, y: 3.2, C: [0x7c828c, 0xa0a6b0, 0x5a5f69, 0x34373e].map(lin) }));
  },
  sam() {
    const b = [...rim(solid(oct(15.4, 5), 0, oct(14.9, 5), 1.3, CON[2], CON[0]), 0.45), cyl(10.4, 10.6, 0.2, 0, 1.35, 0, HOLE, 1, 1, 26), cyl(8.6, 8.6, 0.25, 0, 1.38, 0, lin(0x3a3c43), 1, 1, 24), ...hazard(-4, 4, 1.4, 14), ...hazard(-4, 4, 1.4, -14), ...hazard(-4, 4, 1.4, 14, true), ...hazard(-4, 4, 1.4, -14, true)];
    b.push(...crate(-9.8, 1.3, -10, 5.4, 2.4, 4.6, 0.15, OLIVE, RED), ...rim(cyl(2.2, 2.3, 3, 10, 2.8, -10, lin(0x3f6f98), 1, 1, 14), 0.3), cyl(1.8, 1.8, 0.2, 10, 4.35, -10, lin(0x6a9cc4), 1, 1, 12), ...rim(cyl(1.6, 1.7, 2.6, -10.6, 2.6, 10, RED, 1, 1, 12), 0.3), cyl(0.7, 0.7, 0.5, -10.6, 4.1, 10, STEEL, 1, 1, 8), ...rim([new THREE.SphereGeometry(2.6, 12, 6, 0, 2 * PI, 0, PI / 2).translate(9.8, 1.4, 9.6), GREY[1]], 0.3));
    /* the launcher: the crew's armoured box behind, a cradle; three missiles on their rails, or two, the third just fired */
    const yaw = [...rim(cyl(6.4, 6.8, 1.1, 0, 0.6, -2, GREY[3], 1, 1, 20), 0.3), ...rim(solid([[-5, -16], [5, -16], [6.2, -13.4], [6.2, -9.4], [-6.2, -9.4], [-6.2, -13.4]].reverse(), 0.4, [[-3.6, -15], [3.6, -15], [4.6, -13], [4.6, -10.4], [-4.6, -10.4], [-4.6, -13]].reverse(), 4.4, GREY[0], GREY[1]), 0.4), box(3, 0.9, 0.3, -1.4, 3.1, -9.7, GLINT), ...hatch(1.8, 4.5, -12.6, 2.2, 2.2, GREY), box(2, 1.4, 1.6, -2.2, 4.8, -13, GUN), ...both(s => [...rim(skin([[-0.45], [0.45]].map(([q]) => [[-8, 0.6], [2, 0.6], [-1.4, 4.4], [-6.4, 4.4]].map(([z, y]) => [s * 7.6 + q, y, z])), GREY[2], 0.3), 0.25), box(1.6, 0.8, 9.4, s * 7.6, 0.9, -3, GREY[3])])];
    const MIS = lin(0xb8b4a6), M2 = lin(0x98948a), n = 10, mis = x => [...rim(tube([[0, 1.3, 1.3], [4, 1.75, 1.75], [6, 1.75, 1.75], [18, 1.75, 1.75]], x, 1.9, (i, k) => i === 1 ? YEL : face(k, n) < -0.2 ? M2 : MIS, n), 0.25), [new THREE.ConeGeometry(1.75, 4.4, n).rotateX(PI / 2).translate(x, 1.9, 20.2), RED], ...[0, 1, 2, 3].map(i => [new THREE.BoxGeometry(0.22, 2, 3).translate(0, 1.7, 0).rotateZ(PI / 4 + i * PI / 2).translate(x, 1.9, 1.8), GREY[2]])];
    const rails = [...[-5, 0, 5].map(x => box(1.3, 0.8, 21, x, -0.2, 10, GREY[3])), ...[3, 11.4, 18].flatMap(z => rim(box(15.2, 0.9, 1.4, 0, -0.5, z, GREY[0]), 0.22)), ...rim(box(15.6, 3, 1.3, 0, 0.8, -0.9, GREY[1]), 0.3), ...both(s => box(0.8, 1.6, 18, s * 7.8, 0.2, 9.4, GREY[2]))], fit = X => { const g = merge([...rails.map(([q, c]) => [q.clone(), c]), ...X.flatMap(mis)]); return g.scale(1, 1, 0.98); };
    return defence('sam', { gy: 1.3, elev: 0.3 }, b, 32, { yaw, pitch: [[fit([-5, 0, 5]), null]], y: 3.9, z: -4.6, X: [-5, 0, 5] }, { empty: fit([0, 5]) });
  },
  search() {
    const K = defence('search', { bh: 2.2 }, [...rim(cyl(6, 6.4, 1.4, 0, 0.8, 0, CON[0], 1, 1, 16), 0.4), ...rim(cyl(3.4, 4, 0.9, 0, 1.9, 0, GREY[2], 1, 1, 14), 0.25), box(2.4, 1.4, 1.8, -4, 2, -3, OLIVE), ...both(s => box(1, 0.7, 2.6, s * 5.2, 1.6, 1.4, GREY[3]))], 14, null);
    K.lamp = merge([...rim(rod(2.7, 3.1, 4, 0, 0, -2, GREY[0], 16), 0.35), rod(3.3, 3.3, 0.7, 0, 0, 1.4, GREY[1], 16), rod(1.4, 2.4, 1, 0, 0, -2.9, GREY[2], 12), ...both(s => [...rim(box(0.7, 3.4, 1.6, s * 3.6, -1.2, 0, GREY[2]), 0.2), axle(0.5, 0.8, s * 3.9, 0, 0, STEEL, 8)]), ...[-1, 0, 1].map(i => box(0.4, 0.5, 2.4, i * 1.2, 2.8, -0.6, GREY[3]))]);
    K.lens = new THREE.CircleGeometry(2.75, 20).translate(0, 0, 2.15); return K;
  },
  radar() {
    const w = [[-10.4, -10.4], [10.4, -10.4], [10.4, 10.4], [-10.4, 10.4]], b = [...rim(solid(w, 0, w.map(([x, z]) => [x * 0.96, z * 0.96]), 4.5, CON[2], CON[0]), 0.45), box(17, 0.2, 0.5, 0, 4.55, 7.6, CON[2]), box(4.4, 0.2, 18, -7.4, 4.55, 0, CON[1]), cyl(4.6, 4.8, 0.4, 0, 4.6, 0, HOLE, 1, 1, 18), box(3, 3.4, 0.3, 4, 1.8, 10.2, GUN), box(4, 1, 0.3, -4, 2.8, 10.2, INK), ...rim(box(4, 1.8, 3, 6.6, 5.2, -6.6, GREY[2]), 0.25), ...[-1, 0, 1].map(i => box(3.2, 0.2, 0.4, 6.6, 6.15, -6.6 + i, INK)), ...both(s => box(0.3, 1, 5, s * 10.2, 2.8, -2, INK))], n = 9;
    /* the antenna: a curved lattice on a mast, a feed on its arm, a red lamp */
    const ant = [...rim(box(2.4, 1.8, 2.4, 0, 0.6, -1, GREY[2]), 0.25), box(0.5, 0.5, 4.6, 0, 1.4, 1.6, GUN), ...rim(box(1.2, 1.2, 1.2, 0, 1.8, 3.6, RED), 0.2)], px = i => -9.4 + 18.8 * i / n, pz = x => -2.4 + (x / 9.4) ** 2 * 1.8;
    for (const y of [1.6, 3.4, 5.2, 7]) for (let i = 0; i < n; i++) { const x0 = px(i), x1 = px(i + 1), z0 = pz(x0), z1 = pz(x1); ant.push([new THREE.BoxGeometry(sqrt((x1 - x0) ** 2 + (z1 - z0) ** 2) + 0.1, y === 1.6 || y === 7 ? 0.8 : 0.35, y === 1.6 || y === 7 ? 0.8 : 0.35).rotateY(-Math.atan2(z1 - z0, x1 - x0)).translate((x0 + x1) / 2, y, (z0 + z1) / 2), y === 7 ? lin(0xc4c9d0) : GREY[1]]); }
    for (let i = 0; i <= n; i++) ant.push(box(0.4, 5.6, 0.4, px(i), 4.3, pz(px(i)), i % 3 ? GREY[0] : GREY[1])); ant.push(box(18.8, 5.2, 0.12, 0, 4.3, -2.6, GREY[3]));
    const K = defence('radar', { bh: 4.5 }, b, 24, null); K.ant = merge(ant); K.mast = merge([...rim(cyl(1, 1.6, 4, 0, 6.5, 0, GREY[0], 1, 1, 10), 0.25), ...[0, 1, 2].map(i => at(box(0.5, 3.4, 0.5, 0, 0, 1.8, GREY[2], 0, -0.4), 0, 6, 0, i * 2 * PI / 3))]); return K;
  },
  arty() {
    const O = [0x66724f, 0x86956e, 0x4a5439].map(lin), b = []; for (let i = 0; i < 9; i++) { const a = PI + (i - 0.6) / 7.8 * PI, x = cos(a) * 10.1, z = -0.6 + sin(a) * 7.9; for (const j of [0, 1]) { const q = at(bag(2.1, 1.6, 1.5, SAND[(i * 3 + j) % 4]), x, 0.1 + j * 1.4, z, -a + PI / 2 + (j ? 0.12 : 0)); b.push(...(j ? rim(q, 0.3) : [q])); } }
    b.push(...both(s => [...rim(at(box(1.1, 0.9, 9, 0, 0, 0, O[2]), s * 3, 1, -3.4, s * -0.42), 0.25), box(2, 1.4, 1, s * 4.8, 1, -7.4, O[0]), axle(2.6, 1.6, s * 5.6, 2.6, 4.4, DARK, 16), axle(1.5, 1.75, s * 5.6, 2.6, 4.4, O[0], 12), axle(0.6, 2, s * 5.6, 2.6, 4.4, O[2], 8)]), axle(0.6, 10, 0, 2.6, 4.4, GUN, 8), ...crate(6.6, 0.1, -3.4, 2.8, 1.6, 2, 0.5));
    return defence('arty', { guns: [[0, 2]], gy: 2.6, elev: 0.2 }, b, 24, { y: 0.8, z: 0, X: [0], yaw: [...both(s => [...rim(skin([[2, -1.4], [1, 4.4]].map(([z, y]) => [[s * 1.3, y, z], [s * 5, y, z - 1.1], [s * 5, y, z - 0.6], [s * 1.3, y, z + 0.5]]), O[1], 0.3), 0.25), box(0.7, 2.6, 3.4, s * 1.6, 0, 0, O[2])]), box(2.6, 1, 0.5, 0, 3.7, 1.6, O[1])], pitch: [...rim(box(2.4, 2.4, 3.6, 0, 0, -1.6, O[0]), 0.25), ...rim(rod(1.35, 1.05, 13.6, 0, 0, 0, GUN, 12), 0.25), rod(1.7, 1.7, 5, 0, 0, 0.4, O[2], 12), ...rim(rod(1.6, 1.6, 2.2, 0, 0, 12.4, GUN, 12), 0.25), rod(1.7, 1.7, 0.5, 0, 0, 13.2, STEEL, 12), rod(0.8, 0.8, 0.1, 0, 0, 14.6, INK, 10)] });
  },
  popup() { /* the hatch: a hazard ring in the ground, two steel doors that slide apart, a turret that rises between them */
    const ring = [cyl(8.4, 8.7, 0.3, 0, 0.2, 0, CON[3], 1, 1, 24), cyl(6.4, 6.4, 0.12, 0, 0.36, 0, INK, 1, 1, 22)]; for (let i = 0; i < 16; i++) { const a = i * PI / 8; ring.push(at(box(2.9, 0.16, 1.3, 0, 0, 0, i % 2 ? YEL : BLACK), sin(a) * 7.4, 0.36, cos(a) * 7.4, a)); }
    const K = defence('popup', {}, ring, 17, null), G = domeGun({ R: 5.5, zb: -5.6, zf: 5, H: 4.8, X: [-1.5, 1.5], r: 0.75, L: 13, y: 2.6 }); /* (on its shaft) */
    K.door = merge([...rim(box(6, 0.7, 10, 0, 0, 0, GREY[2]), 0.25), ...[-3, 0, 3].map(z => box(5, 0.2, 0.5, 0, 0.42, z, GREY[0])), box(0.6, 0.2, 9.6, 2.5, 0.42, 0, YEL)]); K.pop = merge([cyl(5.3, 5.3, 2.4, 0, -0.4, 0, GREY[3], 1, 1, 16), ...G.yaw]); K.popGun = merge(G.pitch); K.popAt = [G.y, G.z]; return K;
  },
};
export const DEF_KEYS = Object.keys(DEFS), defModel = key => DEFS[key]();
