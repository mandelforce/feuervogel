/* Three.js demo: the player's Feuervogel and the two capital ships built by hand (used by main.js), in the Feuervogel 3D style, from the parts of
   models.js (its header describes the style). The Feuervogel flies nose at -z, as the game draws it; the carrier's bow lies at -z in the game's own
   carrier units (u across, v along), the Iron Leviathan's at +z. */
import * as THREE from 'three';
import { lin, merge, INK, DARK, GLASS, GLINT, WHITE, GUN, STEEL, raw, box, cyl, rod, axle, rim, skin, solid, facet, shell, paint, hitMat, both, face, tube, foil, foilTop, fin, hatch, N, PLATE, SEAM, hash, shipHull, shipRail, turret, block, windows } from './models.js';

const { PI, sin, cos, sqrt, abs, max, min, round, floor, hypot } = Math, YEL = lin(0xd8b020), RED = lin(0xa83028);
const at = (L, x, y, z, ry = 0) => L.map(([g, c]) => [g.rotateY(ry).translate(x, y, z), c]);
const sphere = (r, x, y, z, c, sy = 1, sz = 1) => [new THREE.SphereGeometry(r, 14, 6, 0, 2 * PI, 0, PI / 2).scale(1, sy, sz).translate(x, y, z), c];

/* ================= the Feuervogel: a bird of plates: a segmented purple body with a glowing spine, green wings that end in blades, the two white
   guns on them, a long head with red eyes, two tail prongs with the engines between */
export function feuervogelKit() {
  const P = [0x5638a4, 0x8466dc, 0x36246e, 0xb49cf4].map(lin), T = [0x1f9684, 0x4ccfae, 0x135a54, 0xa4f4d8, 0x0d3836].map(lin), BONE = lin(0xe6e2d6), n = 12, parts = [];
  parts.push(...rim(tube([[-12.6, 1.6, 1.3, 0.1], [-10, 2.7, 2], [-6.6, 3.5, 2.5], [-3, 4, 2.8], [1, 4.3, 3], [4.6, 4.2, 2.9], [7.8, 3.4, 2.5], [9.8, 2.4, 2, 0.1]], 0, 0, (i, k) => { const u = face(k, n); return u < -0.3 ? P[2] : u > 0.8 ? P[i % 2 ? 1 : 0] : u > 0.3 ? P[i % 2 ? 0 : 1] : P[i % 2 ? 2 : 0]; }, n, 0.5), 0.4));
  /* (the plates' edges, the spine) */
  for (const [z, w, h] of [[-6.6, 3.5, 2.5], [-3, 4, 2.8], [1, 4.3, 3], [4.6, 4.2, 2.9]]) parts.push(tube([[z - 0.7, w * 0.99, h * 0.99], [z + 0.25, w + 0.4, h + 0.35]], 0, 0, (i, k) => face(k, n) > 0.75 ? P[3] : P[2], n, 0.4));
  parts.push(...rim(fin(0, [[-9.6, 1.6], [-6, 3.6], [-1, 4], [5, 3.9], [8.6, 2.3]], 0.42, (i, k) => k === 0 || k > 3 ? T[2] : T[1]), 0.22), box(0.5, 0.2, 9, 0, 4, 1.6, T[3], 0, 0.02));
  /* the head: a neck, cheeks, a beak; brows over the eyes */
  parts.push(...rim(tube([[8.8, 2.2, 1.9, 0.1], [11, 2.5, 2.1, 0.3], [13.2, 2.75, 2.15, 0.35], [15, 2.2, 1.7, 0.2], [16.8, 1.1, 0.95, 0], [18, 0.25, 0.3, -0.2]], 0, 0, (i, k) => { const u = face(k, n); return i > 3 ? (u > 0 ? DARK : INK) : u < -0.3 ? P[2] : u > 0.75 ? P[3] : i === 2 ? P[3] : P[1]; }, n, 0.5), 0.35),
    ...both(s => [box(0.7, 0.5, 3, s * 1.75, 2, 13, P[2], s * -0.22, 0.1), box(0.8, 0.5, 1, s * 1.15, 2.2, 11.4, lin(0xffc860)), ...rim(fin(s * 2.4, [[12, 0.4], [10.6, 1.8], [7.6, 2.9], [9.4, 0.4]], 0.25, P[1]), 0.2)]));
  const WS = [[2.6, 8.8, -5.6, 1.9, 0], [6, 8.5, -5.4, 1.6, 0.35], [9.6, 6.6, -5.2, 1.25, 0.6], [12.8, 3.9, -5.4, 0.95, 0.7], [15.4, 0.4, -6.2, 0.65, 0.6], [17, -2.8, -7, 0.35, 0.45]];
  for (const s of [1, -1]) {
    parts.push(...rim(foil(WS, s, (i, k) => k > 3 ? T[4] : k === 0 ? T[i % 2 ? 3 : 1] : i === 0 ? (k === 1 ? P[1] : k === 2 ? P[0] : P[2]) : k === 1 ? (i === 1 ? P[0] : T[1]) : k === 2 ? T[0] : T[2]), 0.42));
    /* the blades along its trailing edge, each overlapping the next; ribs over the wing */
    [[4.8, -4.6, -8.6, 1.3], [7.4, -4.4, -11.2, 1.4], [10, -4.4, -9.8, 1.35], [12.4, -4.6, -12, 1.4], [14.6, -5, -9.6, 1.2], [16.5, -4.6, -8.6, 0.9]].forEach(([x, z0, z1, w], i) => { const y = foilTop(WS, min(x, 16)) - 0.35 - (i % 2) * 0.12, zm = z0 + (z1 - z0) * 0.55; parts.push(...rim(skin([[z0 + 1.2, w * 0.7, 0.3], [zm, w, 0.34], [z1, 0.12, 0.08]].map(([z, a, b]) => [[s * x + a, y, z], [s * x, y + b, z], [s * x - a, y, z], [s * x, y - b, z]]), (j, k) => k > 1 ? T[4] : j ? T[k ? 1 : 3] : T[k ? 0 : 2], 0.3), 0.26)); });
    for (const x of [5.6, 12.6, 14.8]) { const a = foilTop(WS, x); parts.push(box(0.35, 0.3, x < 6 ? 9 : 5.4, s * x, a + 0.02, x < 6 ? 1.2 : x < 13 ? -1 : -3, x < 6 ? P[2] : T[2], s * -0.1, 0.03)); }
    /* the gun: a white barrel in its dark cradle */
    const gy = foilTop(WS, 9.6) + 0.55; parts.push(...rim(box(2.1, 1.3, 8.2, s * 8.6, gy - 0.1, -0.2, DARK), 0.22), ...rim(skin([[-3.6, 0.8], [-2.8, 1], [3.6, 1], [4.4, 0.75]].map(([z, k]) => [[1, -0.5], [1, 0.5], [0.55, 0.95], [-0.55, 0.95], [-1, 0.5], [-1, -0.5]].map(([x, y]) => [s * 10.2 + x * k, gy + y * k + 0.1, z])), (i, k) => i === 1 ? BONE : lin(0xa8a4b4), 0.3), 0.22), rod(0.55, 0.5, 1.6, s * 10.2, gy + 0.1, 4.2, GUN, 10), rod(0.7, 0.7, 0.5, s * 10.2, gy + 0.1, 5.4, STEEL, 10), box(2.3, 0.3, 0.6, s * 9.8, gy + 1, -1.6, P[2]));
    /* the tail: a prong each side, an engine's nozzle beside it */
    parts.push(...rim(skin([[1.6, -8.4, 1.5, 1.5], [3, -12, 1.35, 1.2], [4.8, -15, 0.95, 0.8], [6.4, -18, 0.15, 0.15]].map(([x, z, w, h]) => [[w, 0], [w * 0.45, h], [-w * 0.45, h], [-w, 0], [0, -h]].map(([a, b]) => [s * x + a, 0.2 + b, z])), (i, k) => k === 1 ? P[3] : k > 2 ? P[2] : P[i % 2], 0.4), 0.3), rod(0.95, 1.25, 2.6, s * 3, -0.5, -13.4, GUN, 10), rod(0.7, 0.7, 0.1, s * 3, -0.5, -13.5, lin(0xffb060), 10));
  }
  const eyes = merge(both(s => box(0.75, 0.75, 1.3, s * 2.45, 1.25, 13.3, WHITE))).rotateY(PI);
  return { geo: merge(parts).rotateY(PI), mat: paint({ roughness: 0.5, metalness: 0.2, envMapIntensity: 0.7, emissive: 0x4a34a0, emissiveIntensity: 0.16 }), eyes, eyeMat: new THREE.MeshBasicMaterial({ color: new THREE.Color(2.2, 0.35, 0.18) }) };
}

/* ================= the Iron Leviathan: { hull, sup (its upperworks), mat, core (the reactor's dome, its own mesh), guns' heights (at) }, bow at +z */
const LV = [[-116, 17], [-113, 20], [-102, 30], [-92, 33.4], [-76, 36], [-40, 36.6], [34, 36.2], [54, 33.6], [70, 29.6], [84, 24], [98, 16], [108, 8], [116, 0.3]];
export function leviathanKit() {
  const half = z => { let i = 1; while (i < LV.length - 1 && LV[i][0] < z) i++; const [a, b] = [LV[i - 1], LV[i]], t = max(0, min(1, (z - a[0]) / (b[0] - a[0]))); return a[1] + (b[1] - a[1]) * t; }, DK = 9, mat = paint({ roughness: 0.66, metalness: 0.28 });
  const BLUE = [0x47535f, 0x59656f, 0x37424d].map(lin), dazzle = (z, x) => { const q = (z * 0.55 + abs(x) * 1.5 + (x > 0 ? 34 : 0)) % 78; const w = (q + 78) % 78; return w < 9 ? N.turTop : w > 38 && w < 54 ? BLUE[2] : w > 60 && w < 66 ? N.house : BLUE[(floor(z / 11) + floor(abs(x) / 7)) & 1]; };
  const H = shipHull(116, 36, DK, 2.6, { n: 116, half, ink: 1.4, plate: 6, cols: 8, tint: dazzle, seam: lin(0x343f4a) }), sup = [], y = z => H.deckY(z);
  /* the turrets' rings: the outer pair on the deck, the inner on barbettes that fire over them */
  for (const z of [76, 52, -60, -84]) { const up = z === 52 || z === -60 ? 3.4 : 0.6; sup.push(...rim(cyl(9.4, 9.9, up, 0, y(z) + up / 2, z, N.house, 1, 1, 24), 0.4), cyl(10.2, 10.4, 0.3, 0, y(z) + 0.15, z, N.turLow, 1, 1, 24)); for (let i = 0; i < 12; i++) sup.push(box(0.6, 0.3, 0.6, sin(i * PI / 6) * 11.4, y(z) + 0.15, z + cos(i * PI / 6) * 11.4, N.white)); }
  /* the deckhouse, its upper storey, the armoured bridge with its lit windows and wings, the range finder; the conning tower's roof */
  const tier = (w, z0, z1, c, h0, h, top) => at(block(w, z0, z1, c, h0, h, 0.95, 0.8, top), 0, 0, 0);
  sup.push(...tier(16.4, -27.5, 30, 4, DK - 0.2, 5.4, N.roof), ...tier(12, -14, 21.5, 3, DK + 5, 4.6, N.turTop), ...tier(9.6, 1.5, 19.6, 2.8, DK + 9.4, 5.2, N.roof), ...tier(6.6, 4.5, 16.4, 2.2, DK + 14.4, 3.6, N.turTop),
    ...windows(5.4, DK + 12, 19.3, 0.15), ...windows(4, DK + 16.4, 16, 0.15), ...windows(8, DK + 7.4, 21.3, 0.1), box(33, 0.7, 4.6, 0, DK + 10, 14, N.roof), ...both(s => [...rim(box(4.6, 2.4, 5.4, s * 15.4, DK + 11.4, 14, N.house), 0.3), box(3.4, 0.9, 0.3, s * 15.4, DK + 11.8, 16.8, N.amber), box(0.3, 0.9, 9, s * 9.35, DK + 12, 10, N.amber), box(0.4, 1, 1.1, s * 16, DK + 3, 22, DARK), ...[-22, -15, -8, -1, 6, 13].map(z => box(0.4, 1, 1.6, s * 16.35, DK + 2.6, z, z % 2 ? N.amber : DARK)), box(0.5, 0.4, 52, s * 15.6, DK + 5.4, 1, N.edge)]),
    ...rim(cyl(3, 3.4, 2, 0, DK + 19, 9.5, N.tur, 1, 1, 16), 0.3), ...rim(box(15, 1.5, 2, 0, DK + 20.6, 9.5, N.turLow), 0.3), ...both(s => box(1.8, 2, 2.6, s * 7.4, DK + 20.6, 9.8, N.house)), cyl(1.6, 1.8, 0.8, 0, DK + 21.8, 9.5, N.turTop, 1, 1, 12));
  /* two funnels with sooty tops and a red band, louvres between, the mast over them */
  for (const [z, h, r] of [[-20, 9, 5.2], [-37, 14, 5.8]]) { const b = z === -20 ? DK + 5.2 : DK; sup.push(box(r * 2 + 3, 2, r * 2.4 + 2, 0, b + 0.9, z, N.steel), ...rim(cyl(1, 1.08, h, 0, b + h / 2 + 1, z, N.house, r, r * 1.2, 20), 0.45), cyl(1.03, 1.03, 1.4, 0, b + h - 1.6, z, N.red, r, r * 1.2, 20), cyl(1.1, 1.04, 2, 0, b + h + 1.4, z, DARK, r, r * 1.2, 20), cyl(0.86, 0.86, 0.15, 0, b + h + 2.45, z, INK, r, r * 1.2, 20), ...both(s => cyl(0.4, 0.4, h, s * (r + 0.7), b + h / 2 + 1, z, N.turLow, 1, 1, 7)), ...[-1, 0, 1].map(i => box(r * 1.7, 0.2, 0.5, 0, b + h + 2.6, z + i * r * 0.5, N.steel))); }
  sup.push(cyl(0.5, 0.9, 20, 0, DK + 18, -5, N.turLow, 1, 1, 8), box(17, 0.5, 0.5, 0, DK + 24, -5, N.turLow), box(10, 0.5, 0.5, 0, DK + 27, -5, N.turLow), cyl(2, 1.7, 1.6, 0, DK + 20, -5, N.tur, 1, 1, 10), ...both(s => box(0.35, 13, 0.35, s * 3, DK + 15, -7.6, N.turLow, 0, 0.2)), [new THREE.SphereGeometry(0.9, 8, 6).translate(0, DK + 28.6, -5), N.red]);
  /* the AA guns' tubs, searchlights, boats on their davits, casemates, hatches, stores */
  for (const s of [1, -1]) {
    for (const z of [16, -20]) sup.push(...rim(cyl(6.7, 6.9, 1.6, s * 24, DK + 0.7, z, N.steel, 1, 1, 18), 0.35), cyl(5.9, 5.9, 0.12, s * 24, DK + 1.56, z, DARK, 1, 1, 18));
    for (const z of [-5, 37]) { sup.push(...rim(skin([-6, -4.4, 0, 4.4, 6].map((q, i) => { const w = [0.7, 1.9, 2.3, 1.9, 0.4][i]; return [[w, 2.2], [w * 0.75, 0.5], [-w * 0.75, 0.5], [-w, 2.2]].map(([a, b]) => [s * 27 + a, DK + b, z + q]); }), (i, k) => k === 3 ? N.steel : N.white, 0.3), 0.3), ...[-2.6, 0, 2.6].map(q => box(3.4, 0.25, 0.7, s * 27, DK + 2.35, z + q, N.rust)), ...[-4, 4].map(q => box(0.5, 3.4, 0.5, s * 23.8, DK + 1.6, z + q, N.turLow)), ...[-4, 4].map(q => box(3.4, 0.5, 0.5, s * 25.4, DK + 3.4, z + q, N.turLow))); }
    sup.push(cyl(1.3, 1.5, 1.8, s * 13.4, DK + 6.4, -21, N.steel, 1, 1, 10), rod(1.5, 1.5, 1.6, s * 13.4, DK + 8.2, -21.6, N.turLow, 12), rod(1.25, 1.25, 0.15, s * 13.4, DK + 8.2, -20, N.amber, 12));
    for (const [x, z, w, l] of [[22, -92, 8, 6.4], [23, -52, 7.6, 7], [20, 62, 5.4, 5], [15.5, 87, 4, 3.6]]) sup.push(...rim(box(w, 2, l, s * x, y(z) + 0.9, z, N.house), 0.35), box(w * 0.72, 0.3, l * 0.72, s * x, y(z) + 2, z, N.turTop), box(w * 0.72, 0.2, 0.4, s * x, y(z) + 2.2, z, N.turLow));
    for (const z of [-68, -30, 46]) sup.push(...rim(solid(facet(3.4, -4.4, 4.4, 1.2).map(([a, b]) => [a, b]), 0, facet(2.8, -3.8, 3.8, 1.1), 2.6, N.tur, N.turTop), 0.3).map(([g, c]) => [g.translate(s * (half(z) - 5), y(z), z), c]), ...rim(rod(0.65, 0.55, 6, 0, 0, 1, GUN, 8), 0.2).map(([g, c]) => [g.rotateY(s * 1.1).translate(s * (half(z) - 5), y(z) + 1.6, z), c]));
    for (let i = 0; i < 9; i++) sup.push(box(0.7, 0.35, 1.5, s * (3.4 + i * 0.16), y(90 + i * 1.8) + 0.2, 90.5 + i * 1.8, i % 2 ? N.steel : DARK)); /* (the anchor chains) */
    sup.push(cyl(1.4, 1.6, 1, s * 3.4, y(89) + 0.5, 88.6, N.turLow, 1, 1, 10), ...[-104, -72, 60, 80, 96].map(z => cyl(0.7, 0.8, 1, s * (half(z) - 3.4), y(z) + 0.5, z, N.turLow, 1, 1, 8)), ...[0, 1, 2].map(i => cyl(0.9, 0.9, 1.5, s * (18.5 + i * 2.1), y(-104) + 0.7, -103, i === 1 ? N.red : N.rust2, 1, 1, 8)));
  }
  sup.push(...shipRail(H, -108, 104, 5), box(26, 0.7, 0.8, 0, y(40) + 0.5, 39.5, N.turLow), box(0.4, 7, 0.4, 0, DK + 3.4, -112, N.turLow), box(4.6, 2.6, 0.2, 2.5, DK + 5.6, -112, RED), box(4.6, 0.7, 0.24, 2.5, DK + 5.6, -112, N.white), box(3.6, 0.3, 4, 0, y(106) + 0.2, 104, N.steel));
  /* the reactor before the bridge: a ring of clamps; its dome glows (the boss's core) */
  const cy = DK + 5.4; sup.push(...rim(cyl(5.2, 5.7, 1.2, 0, cy, 25.6, N.turLow, 1, 1, 18), 0.35)); for (let i = 0; i < 8; i++) sup.push(...at([box(1.1, 1.8, 1.4, 0, 0, 4.9, i % 2 ? N.steel : YEL)], 0, cy + 0.6, 25.6, i * PI / 4));
  const core = new THREE.SphereGeometry(4.1, 18, 9, 0, 2 * PI, 0, PI / 2).scale(1, 0.8, 1).translate(0, cy + 0.5, 25.6);
  return { hull: merge([H.part]), sup: merge(sup), mat, core, at: z => y(z) + (z === 52 || z === -60 ? 3.3 : abs(z) < 30 ? 1.2 : 0.6), half };
}
/* its triple turret, for main.js's aaMount: the destroyer's turret made large, three guns; along +x there */
export function bigTurretKit() {
  const g = turret(9.4, 6.4, [[-3.9, 1.35, 15.5], [0, 1.35, 15.5], [3.9, 1.35, 15.5]]).rotateY(PI / 2); return { ring: merge([cyl(8.6, 8.8, 0.8, 0, 0.2, 0, DARK, 1, 1, 22)]), yaw: g, pitch: null, y: 3.3, z: 8, X: [-3.9, 0, 3.9], len: 15.5, mat: paint({ roughness: 0.64, metalness: 0.28 }) };
}

/* ================= the carrier (the Graf Zeppelin), in the game's carrier units: its deck a painted steel one (deckPaint), everything on it built.
   `C`: { M: the centre line's u, HT: the hull's top, DT: the deck's top, deckW(v), hullW(v): half widths, GUNS: the deck guns' [u, v] } */
export const DECK_PX = 3, DECK_W = 100, DECK_H = 340; /* (the painting: pixels a unit, its size in units, centred on the centre line and v = 7) */
export function deckPaint(C, cats) {
  const c = document.createElement('canvas'); c.width = DECK_W * DECK_PX; c.height = DECK_H * DECK_PX; const x = c.getContext('2d'); x.scale(DECK_PX, DECK_PX); x.translate(DECK_W / 2, DECK_H / 2 - 7); /* (u from the centre line, v) */
  const R = (c0, u, v, w, h) => { x.fillStyle = c0; x.fillRect(u, v, w, h); }, css = (l, b = 6) => `rgb(${round(l)},${round(l + b * 0.6)},${round(l + b * 1.4)})`;
  R('#3a3f45', -50, -170, 100, 350);
  for (let v = -168, j = 0; v < 180; v += 7, j++) for (let u = -48 - (j % 2) * 5, i = 0; u < 50; u += 10, i++) { R(css(62 + hash(i, j) * 13), u, v, 9.7, 6.7); if (hash(i * 3, j * 5) < 0.09) { x.globalAlpha = 0.35; R('#5a4030', u + hash(j, i) * 5, v, 3, 6.7); x.globalAlpha = 1; } } /* (plates, rust) */
  /* the dazzle: dark arrows down the deck; wear along the middle, tyre marks where planes land */
  x.fillStyle = 'rgba(20,24,30,0.5)'; for (const v of [-150, -72, 4, 82]) for (const s of [1, -1]) { x.beginPath(); x.moveTo(s * 46, v); x.lineTo(s * 46, v + 22); x.lineTo(0, v + 86); x.lineTo(0, v + 60); x.fill(); }
  for (let i = 0; i < 26; i++) { x.globalAlpha = 0.05 + hash(i, 4) * 0.09; R(i % 3 ? '#0c0e10' : '#8a9096', -14 + hash(i, 1) * 28, -120 + hash(i, 2) * 230, 0.8 + hash(i, 6), 24 + hash(i, 3) * 60); } x.globalAlpha = 1;
  R('#d8d4c8', -0.9, -146, 0, 0); for (let v = -146; v < 160; v += 18) R('#d0ccbe', -0.8, v, 1.6, 10); for (const s of [1, -1]) for (let v = -118; v < 150; v += 9) R('rgba(200,176,80,0.75)', s * 37 - 0.3, v, 0.6, 5);
  for (const v of [-156.5, 166]) for (let u = -30; u < 30; u += 3) R(((u / 3) & 1) ? '#141418' : '#d2aa30', u, v, 3, 3.4);
  /* the walkway round the edge, dark, with a pale line inside it; the outline */
  for (const [d, w, col] of [[4.4, 0.5, '#8b959b'], [2.2, 4, '#272b31'], [0.4, 1.4, '#120e1a']]) { x.strokeStyle = col; x.lineWidth = w; x.beginPath(); for (let v = -160 + d; v <= 174 - d; v += 1) x.lineTo(max(0.1, C.deckW(v) - d), v); for (let v = 174 - d; v >= -160 + d; v -= 1) x.lineTo(-max(0.1, C.deckW(v) - d), v); x.closePath(); x.stroke(); }
  /* the elevators: two up, the aft one down in its shaft; the catapults, the arrester wires, the clan's mark */
  const oct = (v, w, h, k, fill, line) => { x.beginPath(); for (const [a, b] of [[-w, -h + k], [-w + k, -h], [w - k, -h], [w, -h + k], [w, h - k], [w - k, h], [-w + k, h], [-w, h - k]]) x.lineTo(a, v + b); x.closePath(); if (fill) { x.fillStyle = fill; x.fill(); } if (line) { x.strokeStyle = line; x.lineWidth = 0.9; x.stroke(); } };
  for (const v of [-62, 26]) { oct(v, 17, 15, 6.4, '#15171b'); oct(v, 15.6, 13.6, 5.6, '#646b74', '#8b959b'); for (let i = -2; i <= 2; i++) R('#50565f', -14, v + i * 5 - 0.25, 28, 0.5); R('#3a3f47', -0.3, v - 13, 0.6, 26); for (const s of [1, -1]) for (const q of [1, -1]) R('#d2aa30', s * 11 - 1, v + q * 11.6 - 0.6, 2, 1.2); }
  oct(117, 17.4, 15.4, 6.6, '#d2aa30'); x.save(); x.clip(); for (let i = 0; i < 22; i++) { const a = i / 22 * 2 * PI; x.fillStyle = '#141418'; x.beginPath(); x.moveTo(0, 117); x.arc(0, 117, 24, a, a + 0.14); x.fill(); } x.restore(); oct(117, 16, 14, 6, '#0b0c0f'); oct(118.6, 13.6, 11.6, 5, '#1b1e23'); R('#262a30', -9, 105, 18, 3);
  for (const u of cats) { const q = u - C.M; R('#7b858b', q - 3, -158, 6, 34); R('#50565f', q - 2.2, -157.4, 4.4, 33); R('#0e0f12', q - 0.9, -157, 1.8, 61); R('#8b959b', q - 2, -100, 4, 4); x.strokeStyle = '#0e0f12'; x.lineWidth = 1.6; x.beginPath(); x.moveTo(q, -96); x.bezierCurveTo(q, -88, 0, -90, 0, -78); x.stroke(); }
  for (const v of [144, 152, 160]) { const e = min(39, C.deckW(v) - 5); R('#0e0f12', -e, v + 0.5, e * 2, 0.5); R('#a0a8ae', -e, v, e * 2, 0.6); for (const s of [1, -1]) R('#141418', s * e - 1.5, v - 1, 3, 2.6); }
  x.translate(0, -18); for (const [r, col] of [[13.6, '#141418'], [13, '#a83028'], [9.8, '#16161b']]) { x.fillStyle = col; x.beginPath(); x.arc(0, 0, r, 0, 2 * PI); x.fill(); }
  x.fillStyle = '#e4e0d4'; x.beginPath(); { const w = [[1.1, -7.4], [1.7, -5.2], [2, -3.6], [5.2, -5.4], [8.6, -3.2], [9.2, 1.4], [7.6, -0.2], [7.2, 2.6], [5.6, 0.9], [5, 3.6], [3.4, 1.8], [1.8, 3], [2.8, 7.4], [1, 6.2], [0, 8.2]]; for (const [a, b] of [[0, -8.8], ...w, ...w.slice(0, -1).reverse().map(([a, b]) => [-a, b])]) x.lineTo(a, b); x.fill(); }
  return c;
}
export function carrierKit(C) {
  const M = C.M, HT = C.HT, DT = C.DT, st = [], pos = [], col = [], dp = [], duv = [], quad = (a, b, c, d, k) => { for (const q of [a, b, c, a, c, d]) { pos.push(...q); col.push(...k); } };
  /* the hull: plates down to the waterline, rust, scuttles; the forecastle before the flight deck */
  const V = []; for (let v = -184; v <= 170; v += 3) V.push(v); if (V[V.length - 1] < 170) V.push(170); const lv = [[1, HT], [0.985, 7], [0.95, 2.6], [0.92, 0.6], [0.88, -3]];
  for (let i = 0; i + 1 < V.length; i++) { const a = V[i], b = V[i + 1], wa = max(0.05, C.hullW(a)), wb = max(0.05, C.hullW(b)); for (const s of [1, -1]) for (let k = 0; k + 1 < lv.length; k++) { const P = (w, v, l) => [M + s * w * l[0], l[1], v], q = [P(wa, a, lv[k]), P(wa, a, lv[k + 1]), P(wb, b, lv[k + 1]), P(wb, b, lv[k])], c = k === 3 ? N.keel : hash(i, k * 5 + s) < 0.1 ? N.rust2 : k === 2 ? N.low : hash(floor(i / 3), k + s) < 0.5 ? N.side : N.house; if (s > 0) quad(q[0], q[3], q[2], q[1], c); else quad(q[0], q[1], q[2], q[3], c); }
    for (let j = 0; j < 4; j++) for (const s of [1, -1]) { const x0 = s * j / 4, x1 = s * (j + 1) / 4, q = [[M + x0 * wa, HT, a], [M + x0 * wb, HT, b], [M + x1 * wb, HT, b], [M + x1 * wa, HT, a]], c = i % 3 === 0 ? SEAM : j === 3 ? N.edge : PLATE[floor(hash(floor(i / 3), j * s) * 4)]; if (s > 0) quad(...q, c); else quad(q[0], q[3], q[2], q[1], c); } }
  { const w = C.hullW(170); quad([M - w, -3, 170], [M + w, -3, 170], [M + w, HT, 170], [M - w, HT, 170], N.low); }
  /* the flight deck: a slab, its top painted (its own mesh), its edge dark over a pale lip */
  const D = []; for (let v = -160; v <= 174; v += 2) D.push(v); const U = (u, v) => duv.push((u - M) / DECK_W + 0.5, 1 - (v - 7 + DECK_H / 2) / DECK_H);
  for (let i = 0; i + 1 < D.length; i++) { const a = D[i], b = D[i + 1], wa = C.deckW(a), wb = C.deckW(b); for (const [u, v] of [[M - wa, a], [M - wb, b], [M + wb, b], [M - wa, a], [M + wb, b], [M + wa, a]]) { dp.push(u, DT, v); U(u, v); }
    for (const s of [1, -1]) for (const [y0, y1, c, o] of [[HT - 1, DT - 1, N.steel, -1], [DT - 1, DT, N.turLow, 0]]) { const q = [[M + s * (wa + o), y0, a], [M + s * (wb + o), y0, b], [M + s * (wb + o), y1, b], [M + s * (wa + o), y1, a]]; if (s > 0) quad(q[0], q[3], q[2], q[1], c); else quad(...q, c); } }
  for (const [v, s] of [[-160, -1], [174, 1]]) { const w = C.deckW(v); if (w > 0) { const q = [[M - w, HT - 1, v], [M + w, HT - 1, v], [M + w, DT, v], [M - w, DT, v]]; if (s > 0) quad(...q, N.turLow); else quad(q[0], q[3], q[2], q[1], N.turLow); } }
  st.push([raw(pos, col), null]);
  /* the hull's sides: scuttles in two rows, the boat bays with a launch in each; the bow's gear */
  for (const s of [1, -1]) { for (let v = -120; v < 150; v += 6.4) for (const [y, p] of [[9.2, 0.8], [5, 0.6]]) if (hash(v, y + s) < p) st.push(box(0.4, 1, 1.3, M + s * (C.hullW(v) * 0.985 + 0.1), y, v, hash(v, s) < 0.3 ? N.amber : INK)); for (const v of [-60, -5, 52]) st.push(box(0.6, 4, 24, M + s * 39.9, 5.6, v, INK), box(1.4, 1.8, 16, M + s * 40, 4.8, v, N.white), box(1.6, 0.5, 26, M + s * 40.2, 8, v, N.edge)); }
  st.push(...both(s => [...[[7, -174], [12, -166]].map(([u, v]) => cyl(1.1, 1.3, 1.4, M + s * u, HT + 0.7, v, N.turLow, 1, 1, 10)), ...Array.from({ length: 7 }, (_, i) => box(0.8, 0.4, 1.5, M + s * (2.4 + i * 0.12), HT + 0.2, -178 + i * 1.8, i % 2 ? N.steel : DARK))]), ...rim(box(6, 1.6, 3.4, M, HT + 0.8, -167.4, N.house), 0.35), box(4.4, 0.3, 2.2, M, HT + 1.7, -167.4, N.turTop), box(0.5, 5, 0.5, M, HT + 2.4, -181.5, N.turLow));
  /* the sponsons of the deck guns and the light guns' tubs, on brackets; net posts along the edge */
  for (const [u, v] of C.GUNS) { const s = u > 0 ? 1 : -1, e = M + s * (min(40, C.deckW(v)) - 1), m = (u + e) / 2; st.push(...rim(cyl(8, 5.6, 5, u, DT - 4.5, v, N.steel, 1, 1, 20), 0.45), cyl(7, 7, 0.12, u, DT - 1.95, v, DARK, 1, 1, 20), box(abs(u - e), 3.4, 7, m, DT - 4.2, v, N.low)); }
  for (const v of [-100, -20, 44, 90, 140]) if (C.deckW(v) >= 42) for (const s of [1, -1]) st.push(...rim(cyl(5, 3.6, 3, M + s * 47, DT - 2.5, v, N.house, 1, 1, 14), 0.4), cyl(4.1, 4.1, 0.12, M + s * 47, DT - 0.95, v, DARK, 1, 1, 14));
  for (let v = -128; v < 170; v += 12) for (const s of [1, -1]) if (C.deckW(v) > 42 && !(s > 0 && v > -94 && v < 60)) st.push(box(0.5, 1.4, 0.5, M + s * 43.4, DT + 0.6, v, N.edge));
  /* the island, built with its front at +z, then turned to the bow: gun platforms fore and aft, the long house, the bridge, the funnel, directors, the mast */
  const I = DT, T = []; const tier = (w, z0, z1, c, y0, h, top, k = 0.95) => block(w, z0, z1, c, y0, h, k, 0.5, top);
  T.push(...tier(7, 66, 92, 2, I - 0.1, 5.1, N.roof), ...tier(7, -56, -34, 2, I - 0.1, 5.1, N.roof), ...tier(8, -32, 62, 2.4, I - 0.1, 10, N.roof, 0.97), ...tier(7.2, 40, 58.5, 2.2, I + 9.8, 6.2, N.turTop), ...tier(5, 43, 55, 1.8, I + 15.8, 3.2, N.roof), ...windows(4.3, I + 13.4, 58, 0.12), ...windows(2.8, I + 17.4, 54.6, 0.12), box(21, 0.5, 4.4, 0, I + 12.4, 52, N.roof), ...both(s => [...rim(box(3, 1.6, 4, s * 9.2, I + 13.4, 52, N.house), 0.25), box(0.3, 0.9, 11, s * 6.95, I + 13.6, 49, N.amber), ...Array.from({ length: 11 }, (_, i) => box(0.3, 1.1, 1.6, s * 7.95, I + 6.4, -26 + i * 8, hash(i, s) < 0.5 ? N.amber : DARK)), box(0.5, 0.5, 90, s * 7.6, I + 10.1, 14, N.edge), box(0.4, 9, 0.6, s * 8, I + 5, -10, N.turLow), box(0.4, 9, 0.6, s * 8, I + 5, 22, N.turLow)]));
  for (const z of [86, 74, -40, -50]) T.push(cyl(3.6, 3.8, 1.1, 1.5, I + 5.4, z, DARK, 1, 1, 16));
  T.push(...rim(cyl(1, 1.06, 13, 0, I + 16.4, -8, N.house, 5.6, 12.4, 22), 0.5), cyl(1.02, 1.03, 1.8, 0, I + 19.4, -8, N.red, 5.6, 12.4, 22), ...rim(cyl(0.9, 1.08, 3, 0, I + 24, -8, DARK, 5.6, 12.4, 22), 0.3), cyl(0.8, 0.8, 0.15, 0, I + 25.55, -8, INK, 5.6, 12.4, 22), ...[-2, -1, 0, 1, 2].map(i => box(7.6, 0.25, 0.6, 0, I + 25.7, -8 + i * 3.6, N.steel)), ...both(s => [cyl(0.45, 0.45, 13, s * 6.3, I + 16, -3, N.turLow, 1, 1, 7), cyl(0.45, 0.45, 13, s * 6.3, I + 16, -13, N.turLow, 1, 1, 7)]));
  for (const [z, r] of [[30, 4.8], [-25, 4.3]]) T.push(...rim(cyl(r * 0.8, r * 0.9, 2.4, 0, I + 11, z, N.steel, 1, 1, 16), 0.3), ...rim(sphere(r, 0, I + 12.2, z, N.turTop, 0.8), 0.35), box(r * 2.5, 1.1, 1.3, 0, I + 13.4, z + 1, N.turLow), box(r * 0.3, 1.4, 2, 0, I + 15, z, N.tur));
  T.push(cyl(0.55, 0.95, 27, 0, I + 29, 40, N.turLow, 1, 1, 8), ...both(s => box(0.4, 17, 0.4, s * 2.2, I + 24, 37.6, N.turLow, 0, 0.18)), box(19, 0.5, 0.6, 0, I + 36, 40, N.turLow), box(11, 0.5, 0.6, 0, I + 39.4, 40, N.turLow), cyl(2.3, 1.9, 1.8, 0, I + 31, 40, N.tur, 1, 1, 10), box(6, 3.4, 0.5, 0, I + 33.6, 41, N.steel), cyl(1.1, 1.3, 1, 0, I + 11, 13, N.steel, 1, 1, 10), rod(1.5, 1.5, 1.6, 0, I + 12.6, 12.4, N.turLow, 12), rod(1.25, 1.25, 0.12, 0, I + 12.6, 14, N.amber, 12));
  st.push(...at(T, 48, 0, 0, PI));
  /* stores on the deck beside the island: a crane, bombs on trolleys, drums */
  st.push(...[[33, 44], [33, 50]].flatMap(([u, v]) => [box(2.6, 0.7, 4.6, u, DT + 0.7, v, N.steel), ...[-0.8, 0.8].map(q => rod(0.6, 0.45, 3.8, u + q, DT + 1.6, v - 1.9, N.rust2, 8))]), ...[0, 1, 2, 3].map(i => cyl(1, 1, 2, 33 + (i % 2) * 2.2, DT + 1, 128 + (i >> 1) * 2.2, i % 3 ? N.rust2 : N.red, 1, 1, 10)), ...rim(box(4, 2.6, 6.4, 34, DT + 1.6, -70, YEL), 0.3), box(2.4, 1.4, 2.4, 34, DT + 3.4, -68.4, GLASS), rod(0.45, 0.3, 9, 34, DT + 4, -78, N.turLow, 6));
  const dg = new THREE.BufferGeometry(); dg.setAttribute('position', new THREE.Float32BufferAttribute(dp, 3)); dg.setAttribute('uv', new THREE.Float32BufferAttribute(duv, 2)); dg.computeVertexNormals();
  return { steel: merge(st), deck: dg, mat: paint({ roughness: 0.68, metalness: 0.25 }) };
}
/* one of the ship's people, standing (the coat white: tinted for each) */
export const sailorGeo = () => merge([box(1.1, 1.5, 0.8, 0, 0.75, 0, DARK), box(1.7, 1.5, 1.1, 0, 2.1, 0, WHITE), ...both(s => box(0.5, 1.4, 0.7, s * 1.1, 2.05, 0.2, WHITE)), box(0.95, 0.9, 0.9, 0, 3.3, 0, lin(0xd8a878)), box(1.2, 0.4, 1.2, 0, 3.85, 0, WHITE)]);
